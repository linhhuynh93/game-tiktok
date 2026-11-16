import {
  ALIAS_CACHE_MAX,
  EVENT_DEDUP_MAX_ENTRIES,
  EVENT_DEDUP_TTL_MS,
  LIVE_EVENT_LIMITS,
  RATE_LIMITS,
} from "../shared/config.js";
import type { EventIngestResult, LiveEvent } from "../shared/types.js";
import { parseSpectatorCommand, applyCommandToPlayer } from "./commands.js";
import { RateLimiter } from "./rate-limit.js";
import type { MatchEngine } from "./match.js";

interface DedupEntry {
  at: number;
}

interface PendingGiftCombo {
  startedAt: number;
  userId: string;
  partialCount: number;
}

export class LiveEventProcessor {
  private dedup = new Map<string, DedupEntry>();
  private aliasCache = new Map<string, string>();
  private followedUsers = new Set<string>();
  private likeAccumulator = new Map<string, { energy: number; windowStart: number }>();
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
    const sourceKey = `${event.source}:${event.userId}`;
    if (!this.sourceLimiter.allow(`src:${event.source}`, now)) {
      return { status: "rejected", reason: "rate_limited_source" };
    }

    this.rememberAlias(sourceKey, event.displayName);

    const stableId = this.stableEventId(event);
    if (stableId) {
      const dkey = `${event.source}:${stableId}`;
      const dup = this.dedup.get(dkey);
      if (dup && now - dup.at < EVENT_DEDUP_TTL_MS) {
        return { status: "ignored", reason: "duplicate", eventId: stableId };
      }
      this.dedup.set(dkey, { at: now });
      this.pruneDedup(now);
    } else if (!this.missingIdLimiter.allow(`noid:${sourceKey}`, now)) {
      return { status: "rejected", reason: "missing_event_id_rate" };
    }

    switch (event.kind) {
      case "comment":
        return this.handleComment(event, now, stableId);
      case "like":
        return this.handleLike(event, now, stableId);
      case "follow":
        return this.handleFollow(event, now, stableId);
      case "gift":
        return this.handleGift(event, now, stableId);
      default:
        return { status: "rejected", reason: "unknown_kind" };
    }
  }

  private stableEventId(event: LiveEvent): string | undefined {
    if ("eventId" in event && event.eventId) return event.eventId;
    if (event.kind === "gift" && event.comboId && event.comboFinal) {
      return `${event.comboId}:final`;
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

  private handleComment(
    event: Extract<LiveEvent, { kind: "comment" }>,
    now: number,
    eventId?: string,
  ): EventIngestResult {
    const player = this.match.findPlayerByExternalId(event.userId);
    if (!player) {
      return { status: "ignored", reason: "no_player_for_comment", eventId };
    }
    const cmd = parseSpectatorCommand(event.text);
    if (!cmd) {
      return { status: "ignored", reason: "invalid_command", eventId };
    }
    if (
      !this.match.rateLimitCommand(player.id, now) ||
      !this.match.rateLimitCommand(`evt:${event.source}`, now)
    ) {
      return { status: "rejected", reason: "command_rate", eventId };
    }
    applyCommandToPlayer(player, cmd, (id, intent) => {
      this.match.setPlayerIntent(id, intent);
    });
    this.match.pushFeed("comment", `${player.displayName}: ${event.text}`, now);
    return { status: "accepted", eventId };
  }

  private handleLike(
    event: Extract<LiveEvent, { kind: "like" }>,
    _now: number,
    eventId?: string,
  ): EventIngestResult {
    const player = this.match.findOrCreateAudiencePlayer(
      event.userId,
      event.displayName,
    );
    const key = event.userId;
    const acc = this.likeAccumulator.get(key) ?? {
      energy: 0,
      windowStart: Date.now(),
    };
    const energy = Math.min(
      event.count * LIVE_EVENT_LIMITS.likeEnergyPerBurst,
      LIVE_EVENT_LIMITS.likeEnergyPerBurst * 5,
    );
    acc.energy += energy;
    this.likeAccumulator.set(key, acc);
    player.energy += energy;
    return { status: "accepted", eventId };
  }

  private handleFollow(
    event: Extract<LiveEvent, { kind: "follow" }>,
    now: number,
    eventId?: string,
  ): EventIngestResult {
    const uid = `${event.source}:${event.userId}`;
    if (this.followedUsers.has(uid)) {
      return { status: "ignored", reason: "follow_once", eventId };
    }
    this.followedUsers.add(uid);
    const player = this.match.spawnAudiencePlayer(
      event.userId,
      event.displayName,
    );
    player.energy += LIVE_EVENT_LIMITS.followSpawnEnergy;
    this.match.pushFeed("follow", `${event.displayName} joined the battle`, now);
    return { status: "accepted", eventId };
  }

  private handleGift(
    event: Extract<LiveEvent, { kind: "gift" }>,
    now: number,
    eventId?: string,
  ): EventIngestResult {
    if (!event.eventId && event.comboId && !event.comboFinal) {
      const p = this.pendingGifts.get(event.comboId) ?? {
        startedAt: now,
        userId: event.userId,
        partialCount: 0,
      };
      p.partialCount += 1;
      this.pendingGifts.set(event.comboId, p);
      return { status: "pending", reason: "combo_in_progress", eventId: event.comboId };
    }

    if (event.comboId && !event.comboFinal && !event.eventId) {
      return { status: "pending", reason: "combo_await_final" };
    }

    const player = this.match.findOrCreateAudiencePlayer(
      event.userId,
      event.displayName,
    );

    if (player.cooldowns.giftBuffMs > 0) {
      player.energy += Math.min(
        LIVE_EVENT_LIMITS.giftEnergyBase,
        Math.ceil(event.diamondValue / 10),
      );
      return { status: "ignored", reason: "gift_buff_on_cooldown", eventId };
    }

    player.energy += LIVE_EVENT_LIMITS.giftEnergyBase + Math.min(50, event.diamondValue);
    player.cooldowns.giftBuffMs = LIVE_EVENT_LIMITS.giftBuffCooldownMs;
    this.match.pushFeed(
      "gift",
      `${event.displayName} sent ${event.giftName}`,
      now,
    );
    if (event.comboId) {
      this.pendingGifts.delete(event.comboId);
    }
    return { status: "accepted", eventId };
  }

  reset(): void {
    this.dedup.clear();
    this.followedUsers.clear();
    this.likeAccumulator.clear();
    this.pendingGifts.clear();
  }
}