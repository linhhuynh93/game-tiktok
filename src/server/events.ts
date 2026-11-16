import {
  ALIAS_CACHE_MAX,
  EVENT_DEDUP_MAX_ENTRIES,
  EVENT_DEDUP_TTL_MS,
  LIVE_EVENT_LIMITS,
  RATE_LIMITS,
} from "../shared/config.js";
import type { EventIngestResult, LiveEvent } from "../shared/types.js";
import { clampEnergy } from "./combat.js";
import { normalizeAudienceKey } from "./structures.js";
import { RateLimiter } from "./rate-limit.js";
import type { MatchEngine } from "./match.js";

interface DedupEntry {
  at: number;
}

interface PendingGiftCombo {
  startedAt: number;
  userId: string;
  source: string;
  partialCount: number;
}

interface LikeWindow {
  energy: number;
  windowStart: number;
}

const FOLLOW_CACHE_MAX = 5000;
const FOLLOW_TTL_MS = 3_600_000;
const LIKE_CACHE_MAX = 5000;
const PENDING_GIFT_MAX = 1000;

export class LiveEventProcessor {
  /** Global replay ledger — survives match reset. */
  private dedup = new Map<string, DedupEntry>();
  private comboDedup = new Map<string, DedupEntry>();
  private aliasCache = new Map<string, string>();
  private followedKeys = new Map<string, number>();
  private likeAccumulator = new Map<string, LikeWindow>();
  private pendingGifts = new Map<string, PendingGiftCombo>();
  private missingIdLimiter = new RateLimiter(
    RATE_LIMITS.eventsMissingIdPerMinute,
    60_000,
    5_000,
  );
  private sourceLimiter = new RateLimiter(
    RATE_LIMITS.eventsPerSourcePerSecond,
    1000,
    10_000,
  );

  constructor(private readonly match: MatchEngine) {}

  ingest(event: LiveEvent, now = Date.now()): EventIngestResult {
    if (!this.match.canAcceptLiveMutation(now)) {
      return { status: "rejected", reason: "match_paused_or_finished" };
    }

    const audienceKey = normalizeAudienceKey(event.source, event.userId);
    if (!this.sourceLimiter.allow(`src:${event.source}`, now)) {
      return { status: "rejected", reason: "rate_limited_source" };
    }

    this.rememberAlias(audienceKey, event.displayName);

    const stableId = this.stableEventId(event);
    if (stableId) {
      const dkey = JSON.stringify([event.source, stableId]);
      const dup = this.dedup.get(dkey);
      if (dup && now - dup.at < EVENT_DEDUP_TTL_MS) {
        return { status: "ignored", reason: "duplicate", eventId: stableId };
      }
      this.dedup.set(dkey, { at: now });
      this.pruneDedup(now);
    } else if (!this.missingIdLimiter.allow(`noid:${audienceKey}`, now)) {
      return { status: "rejected", reason: "missing_event_id_rate" };
    }

    switch (event.kind) {
      case "comment":
        return this.handleComment(event, now, stableId, audienceKey);
      case "like":
        return this.handleLike(event, now, stableId, audienceKey);
      case "follow":
        return this.handleFollow(event, now, stableId, audienceKey);
      case "gift":
        return this.handleGift(event, now, stableId, audienceKey);
      default:
        return { status: "rejected", reason: "unknown_kind" };
    }
  }

  private stableEventId(event: LiveEvent): string | undefined {
    if ("eventId" in event && event.eventId) return event.eventId;
    if (event.kind === "gift" && event.comboId && event.comboFinal) {
      return `${event.comboId}\x1ffinal`;
    }
    return undefined;
  }

  private rememberAlias(key: string, displayName: string): void {
    if (this.aliasCache.size >= ALIAS_CACHE_MAX) {
      const first = this.aliasCache.keys().next().value;
      if (first) this.aliasCache.delete(first);
    }
    this.aliasCache.set(key, displayName.slice(0, 64));
  }

  private pruneDedup(now: number): void {
    if (this.dedup.size <= EVENT_DEDUP_MAX_ENTRIES) return;
    for (const [k, v] of this.dedup) {
      if (now - v.at > EVENT_DEDUP_TTL_MS) this.dedup.delete(k);
    }
    while (this.dedup.size > EVENT_DEDUP_MAX_ENTRIES) {
      const k = this.dedup.keys().next().value;
      if (k) this.dedup.delete(k);
    }
  }

  private pruneFollowed(now: number): void {
    for (const [k, at] of this.followedKeys) {
      if (now - at > FOLLOW_TTL_MS) this.followedKeys.delete(k);
    }
    while (this.followedKeys.size > FOLLOW_CACHE_MAX) {
      const k = this.followedKeys.keys().next().value;
      if (k) this.followedKeys.delete(k);
    }
  }

  private handleComment(
    event: Extract<LiveEvent, { kind: "comment" }>,
    now: number,
    eventId: string | undefined,
    audienceKey: string,
  ): EventIngestResult {
    let player = this.match.findPlayerByAudienceKey(audienceKey);
    if (!player) {
      const spawned = this.match.findOrCreateAudiencePlayer(
        event.source,
        event.userId,
        event.displayName,
      );
      if (!spawned.ok) {
        return { status: "rejected", reason: spawned.reason, eventId };
      }
      player = spawned.player;
      this.followedKeys.set(audienceKey, now);
    }
    if (
      !this.match.rateLimitCommand(player.id, now) ||
      !this.match.rateLimitCommand(`evt:${event.source}`, now)
    ) {
      return { status: "rejected", reason: "command_rate", eventId };
    }
    const err = this.match.applySpectatorCommand(player.id, event.text, now);
    if (err) {
      return { status: "ignored", reason: err, eventId };
    }
    this.match.pushFeed("comment", `${player.displayName}: ${event.text}`, now);
    return { status: "accepted", eventId };
  }

  private handleLike(
    event: Extract<LiveEvent, { kind: "like" }>,
    now: number,
    eventId: string | undefined,
    audienceKey: string,
  ): EventIngestResult {
    if (!Number.isFinite(event.count) || event.count <= 0) {
      return { status: "rejected", reason: "invalid_count", eventId };
    }
    const spawned = this.match.findOrCreateAudiencePlayer(
      event.source,
      event.userId,
      event.displayName,
    );
    if (!spawned.ok) {
      return { status: "rejected", reason: spawned.reason, eventId };
    }
    const player = spawned.player;

    const acc = this.likeAccumulator.get(audienceKey) ?? {
      energy: 0,
      windowStart: now,
    };
    if (now - acc.windowStart > LIVE_EVENT_LIMITS.likeBurstWindowMs) {
      acc.energy = 0;
      acc.windowStart = now;
    }
    const burstCap = LIVE_EVENT_LIMITS.likeEnergyPerBurst;
    const room = Math.max(0, burstCap - acc.energy);
    const add = Math.min(room, Math.ceil(event.count));
    acc.energy += add;
    if (this.likeAccumulator.size > LIKE_CACHE_MAX) {
      const k = this.likeAccumulator.keys().next().value;
      if (k) this.likeAccumulator.delete(k);
    }
    this.likeAccumulator.set(audienceKey, acc);
    player.energy += add;
    clampEnergy(player);
    return { status: "accepted", eventId };
  }

  private handleFollow(
    event: Extract<LiveEvent, { kind: "follow" }>,
    now: number,
    eventId: string | undefined,
    audienceKey: string,
  ): EventIngestResult {
    this.pruneFollowed(now);
    const existing = this.match.findPlayerByAudienceKey(audienceKey);
    if (existing) {
      return { status: "ignored", reason: "already_joined", eventId };
    }
    if (this.followedKeys.has(audienceKey)) {
      const p = this.match.findPlayerByAudienceKey(audienceKey);
      if (p) return { status: "ignored", reason: "follow_once", eventId };
    }

    const spawned = this.match.spawnAudiencePlayer(
      audienceKey,
      event.userId,
      event.displayName,
    );
    if (!spawned.ok) {
      return { status: "rejected", reason: spawned.reason, eventId };
    }
    this.followedKeys.set(audienceKey, now);
    spawned.player.energy += LIVE_EVENT_LIMITS.followSpawnEnergy;
    clampEnergy(spawned.player);
    this.match.pushFeed("follow", `${event.displayName} joined the battle`, now);
    return { status: "accepted", eventId };
  }

  private handleGift(
    event: Extract<LiveEvent, { kind: "gift" }>,
    now: number,
    eventId: string | undefined,
    audienceKey: string,
  ): EventIngestResult {
    if (!Number.isFinite(event.diamondValue) || event.diamondValue < 0) {
      return { status: "rejected", reason: "invalid_value", eventId };
    }

    if (event.comboId && !event.comboFinal) {
      const comboKey = JSON.stringify([event.source, event.userId, event.comboId]);
      const p =
        this.pendingGifts.get(comboKey) ??
        ({
          startedAt: now,
          userId: event.userId,
          source: event.source,
          partialCount: 0,
        } satisfies PendingGiftCombo);
      p.partialCount += 1;
      if (this.pendingGifts.size > PENDING_GIFT_MAX) {
        const k = this.pendingGifts.keys().next().value;
        if (k) this.pendingGifts.delete(k);
      }
      this.pendingGifts.set(comboKey, p);
      return {
        status: "pending",
        reason: "combo_in_progress",
        eventId: event.eventId ?? event.comboId,
      };
    }

    if (event.comboId && event.comboFinal) {
      const comboKey = JSON.stringify([event.source, event.userId, event.comboId]);
      const completed = this.comboDedup.get(comboKey);
      if (completed && now - completed.at < EVENT_DEDUP_TTL_MS) {
        return { status: "ignored", reason: "combo_duplicate", eventId };
      }
      if (!event.eventId && !event.comboFinal) {
        return { status: "rejected", reason: "combo_missing_identity", eventId };
      }
      this.comboDedup.set(comboKey, { at: now });
      while (this.comboDedup.size > EVENT_DEDUP_MAX_ENTRIES) {
        this.comboDedup.delete(this.comboDedup.keys().next().value!);
      }
      this.pendingGifts.delete(comboKey);
    } else if (!event.eventId) {
      return { status: "rejected", reason: "gift_missing_event_id", eventId };
    }

    const spawned = this.match.findOrCreateAudiencePlayer(
      event.source,
      event.userId,
      event.displayName,
    );
    if (!spawned.ok) {
      return { status: "rejected", reason: spawned.reason, eventId };
    }
    const player = spawned.player;

    if (player.cooldowns.giftBuffCooldownMs > 0) {
      return { status: "ignored", reason: "gift_buff_on_cooldown", eventId };
    }

    player.cooldowns.giftBuffRemainingMs = LIVE_EVENT_LIMITS.giftBuffDurationMs;
    player.cooldowns.giftBuffCooldownMs = LIVE_EVENT_LIMITS.giftBuffCooldownMs;
    player.energy += LIVE_EVENT_LIMITS.giftEnergyBase + Math.min(30, Math.floor(event.diamondValue / 10));
    clampEnergy(player);
    this.match.pushFeed(
      "gift",
      `${event.displayName} sent ${event.giftName}`,
      now,
    );
    return { status: "accepted", eventId };
  }

  /** Clears per-match follow/like pending state only — not global dedup. */
  resetMatchCaches(): void {
    this.followedKeys.clear();
    this.likeAccumulator.clear();
    this.pendingGifts.clear();
  }
}