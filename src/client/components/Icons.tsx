import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

const base = (size = 18) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
});

export function IconCastle({ size, ...p }: IconProps) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M4 20V9l4-3v3l4-3v3l4-3v11" />
      <path d="M3 20h18" />
    </svg>
  );
}

export function IconSword({ size, ...p }: IconProps) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M4 20L18 6" />
      <path d="M14 6l4 4" />
      <path d="M6 18l2 2" />
    </svg>
  );
}

export function IconWifi({ size, connected, ...p }: IconProps & { connected?: boolean }) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M2 8.5a14 14 0 0 1 20 0" opacity={connected ? 1 : 0.35} />
      <path d="M5 12.5a9.5 9.5 0 0 1 14 0" opacity={connected ? 1 : 0.5} />
      <path d="M8.5 16.5a5 5 0 0 1 7 0" opacity={connected ? 1 : 0.65} />
      <circle cx="12" cy="20" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function IconObs({ size, ...p }: IconProps) {
  return (
    <svg {...base(size)} {...p}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <circle cx="12" cy="12" r="3.5" />
      <circle cx="17" cy="8" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}