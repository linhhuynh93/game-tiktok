/** Maps server field coords (x/z) to Three.js world space (portrait board). */
export const SERVER_TO_WORLD = { x: 0.075, z: -0.18 } as const;

export function serverToWorld(x: number, z: number): [number, number, number] {
  return [x * SERVER_TO_WORLD.x, 0, z * SERVER_TO_WORLD.z];
}

export function formatTimeMs(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, "0")}`;
}