type Bucket = { windowStart: number; count: number };

export class RateLimiter {
  private buckets = new Map<string, Bucket>();

  constructor(
    private readonly maxPerWindow: number,
    private readonly windowMs: number,
    private readonly maxKeys: number,
  ) {}

  allow(key: string, now = Date.now()): boolean {
    if (this.buckets.size > this.maxKeys) {
      this.prune(now);
    }
    let b = this.buckets.get(key);
    if (!b || now - b.windowStart >= this.windowMs) {
      b = { windowStart: now, count: 0 };
      this.buckets.set(key, b);
    }
    if (b.count >= this.maxPerWindow) {
      return false;
    }
    b.count += 1;
    return true;
  }

  private prune(now: number): void {
    for (const [k, b] of this.buckets) {
      if (now - b.windowStart > this.windowMs * 2) {
        this.buckets.delete(k);
      }
    }
    if (this.buckets.size > this.maxKeys) {
      const keys = [...this.buckets.keys()].slice(0, this.buckets.size - this.maxKeys);
      for (const k of keys) {
        this.buckets.delete(k);
      }
    }
  }
}