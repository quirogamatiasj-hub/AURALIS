import type { Track } from "./types";

const FOCUS_EVENT = "auralis:focus-track";
const INSTALL_EVENT = "auralis:install";

export function focusTrack(track: Track) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<Track>(FOCUS_EVENT, { detail: track }));
}

export function onFocusTrack(handler: (track: Track) => void) {
  if (typeof window === "undefined") return () => {};
  const listener = (event: Event) => {
    const detail = (event as CustomEvent<Track>).detail;
    if (detail) handler(detail);
  };
  window.addEventListener(FOCUS_EVENT, listener);
  return () => window.removeEventListener(FOCUS_EVENT, listener);
}

export function requestInstall() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(INSTALL_EVENT));
}

const QUALITY_EVENT = "auralis:open-quality";

export function requestQuality() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(QUALITY_EVENT));
}

export function onQualityRequest(handler: () => void) {
  if (typeof window === "undefined") return () => {};
  const listener = () => handler();
  window.addEventListener(QUALITY_EVENT, listener);
  return () => window.removeEventListener(QUALITY_EVENT, listener);
}

export function onInstallRequest(handler: () => void) {
  if (typeof window === "undefined") return () => {};
  const listener = () => handler();
  window.addEventListener(INSTALL_EVENT, listener);
  return () => window.removeEventListener(INSTALL_EVENT, listener);
}
