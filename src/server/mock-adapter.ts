import type { LiveEvent, LiveEventAdapter } from "../shared/types.js";

/** Deterministic local live-event source for Phase 1 (no TikTok credentials). */
export class MockLiveEventAdapter implements LiveEventAdapter {
  readonly name = "mock";
  private timer: ReturnType<typeof setInterval> | null = null;
  private cb: ((event: LiveEvent) => void) | null = null;
  private seq = 0;
  private enabled = false;

  start(onEvent: (event: LiveEvent) => void): void {
    this.cb = onEvent;
    this.enabled = true;
    if (this.timer) return;
    this.timer = setInterval(() => {
      try {
        this.seq += 1;
        const event: LiveEvent = {
          kind: "like",
          source: "mock",
          eventId: `mock-like-${this.seq}`,
          userId: `mock-user-${(this.seq % 5) + 1}`,
          displayName: `MockUser${(this.seq % 5) + 1}`,
          count: 1,
        };
        this.cb?.(event);
      } catch {
        /* swallow — must not crash */
      }
    }, 15_000);
  }

  stop(): void {
    this.enabled = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.cb = null;
  }

  inject(event: LiveEvent): void {
    try {
      this.cb?.(event);
    } catch {
      /* swallow */
    }
  }
}