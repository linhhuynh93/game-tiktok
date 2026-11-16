import { useMemo } from "react";

export function useObsMode(): boolean {
  return useMemo(() => {
    if (typeof window === "undefined") return false;
    const q = new URLSearchParams(window.location.search);
    return q.get("obs") === "1";
  }, []);
}

export function obsWsSessionKey(): string {
  return "castle-war-reconnect-obs";
}

export function dashboardWsSessionKey(): string {
  return "castle-war-reconnect-dashboard";
}