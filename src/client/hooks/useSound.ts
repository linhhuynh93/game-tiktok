import { useCallback, useRef, useState } from "react";

function clickTone(ctx: AudioContext, freq: number, gain = 0.08): void {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = "sine";
  o.frequency.value = freq;
  g.gain.value = gain;
  o.connect(g);
  g.connect(ctx.destination);
  const t = ctx.currentTime;
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  o.start(t);
  o.stop(t + 0.12);
}

export function useSound() {
  const [enabled, setEnabled] = useState(false);
  const ctxRef = useRef<AudioContext | null>(null);

  const ensureCtx = useCallback((): AudioContext | null => {
    if (!enabled) return null;
    if (!ctxRef.current) {
      try {
        ctxRef.current = new AudioContext();
      } catch {
        return null;
      }
    }
    return ctxRef.current;
  }, [enabled]);

  const toggle = useCallback(() => {
    setEnabled((v) => !v);
  }, []);

  const playClick = useCallback(() => {
    const ctx = ensureCtx();
    if (ctx) clickTone(ctx, 520);
  }, [ensureCtx]);

  const playSkill = useCallback(() => {
    const ctx = ensureCtx();
    if (ctx) {
      clickTone(ctx, 280, 0.06);
      setTimeout(() => clickTone(ctx!, 420, 0.05), 60);
    }
  }, [ensureCtx]);

  return { enabled, toggle, playClick, playSkill };
}