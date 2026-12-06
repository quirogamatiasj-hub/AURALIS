export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let deferred: BeforeInstallPromptEvent | null = null;

export function setDeferredPrompt(event: BeforeInstallPromptEvent | null) {
  deferred = event;
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("auralis:installable", { detail: Boolean(event) }));
  }
}

export function hasDeferredPrompt() {
  return Boolean(deferred);
}

export function isStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    // iOS Safari
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false;
  try {
    await deferred.prompt();
    const choice = await deferred.userChoice;
    deferred = null;
    return choice.outcome === "accepted";
  } catch {
    return false;
  }
}
