"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { setDeferredPrompt, type BeforeInstallPromptEvent } from "@/lib/install";
import { PlayerProvider, usePlayer } from "@/lib/player";
import { StoreProvider, useStore } from "@/lib/store";
import { CloseIcon, LogoMark } from "./icons";
import { Nav } from "./nav";
import { PlayerBar } from "./player-bar";

function ScrollProgress() {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);
  return (
    <div className="fixed inset-x-0 top-0 z-[65] h-[2px] bg-transparent" aria-hidden="true">
      <div
        className="h-full bg-gradient-to-r from-ember via-amber to-mint transition-[width] duration-150 ease-out"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}

function Toasts() {
  const { toasts, dismiss } = useStore();
  return (
    <div
        className="pointer-events-none fixed right-3 z-[62] flex w-[min(340px,calc(100vw-1.5rem))] flex-col gap-2"
        style={{ bottom: "calc(104px + env(safe-area-inset-bottom, 0px))" }}
      >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-start gap-3 rounded-xl border border-line bg-panel/95 px-4 py-3 shadow-[0_20px_60px_-24px_rgba(0,0,0,0.95)] backdrop-blur-md"
          style={{ animation: "rise 0.4s cubic-bezier(0.16,1,0.3,1) both" }}
          role="status"
        >
          <span
            className={`mt-1 h-8 w-[3px] shrink-0 rounded-full ${
              toast.tone === "ok" ? "bg-mint" : toast.tone === "warn" ? "bg-rose" : "bg-amber"
            }`}
            aria-hidden="true"
          />
          <p className="flex-1 text-[13px] leading-snug text-bone">{toast.message}</p>
          <button
            type="button"
            onClick={() => dismiss(toast.id)}
            className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-muted transition-colors hover:text-bone"
            aria-label="Cerrar aviso"
          >
            <CloseIcon width={12} height={12} />
          </button>
        </div>
      ))}
    </div>
  );
}

function Footer() {
  return (
    <footer className="bar-bottom-gap relative overflow-hidden border-t border-line/80 bg-ink pt-16">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-3">
              <LogoMark size={30} />
              <span className="font-display text-lg font-extrabold tracking-[-0.02em] text-bone">
                AURALIS
              </span>
            </div>
            <p className="mt-4 max-w-sm text-[13.5px] leading-relaxed text-muted">
              Radio inmersiva construida con streaming abierto, visualización 3D reactiva al audio y
              una comunidad que comenta, califica y guarda cada pista.
            </p>
            <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.22em] text-muted/70">
              v1.0 · hecha para android & escritorio
            </p>
          </div>

          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-ember">secciones</p>
            <ul className="mt-4 space-y-2">
              {[
                ["#consola", "Consola 3D"],
                ["#descubrir", "Descubrir"],
                ["#buscar", "Buscador"],
                ["#comentarios", "Comentarios"],
                ["#comunidad", "Comunidad"],
                ["#biblioteca", "Biblioteca"],
              ].map(([href, label]) => (
                <li key={href}>
                  <a
                    href={href}
                    className="group inline-flex items-center gap-2 text-[13.5px] text-muted transition-colors hover:text-bone"
                  >
                    <span className="h-px w-0 bg-ember transition-all duration-300 group-hover:w-4" />
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-mint">fuentes</p>
            <ul className="mt-4 space-y-2 text-[13.5px] text-muted">
              <li>
                <a
                  href="https://audius.co"
                  target="_blank"
                  rel="noreferrer"
                  className="transition-colors hover:text-bone"
                >
                  Audius · pistas completas
                </a>
              </li>
              <li>
                <a
                  href="https://developers.deezer.com/api"
                  target="_blank"
                  rel="noreferrer"
                  className="transition-colors hover:text-bone"
                >
                  Deezer · chart y previews
                </a>
              </li>
              <li>
                <a
                  href="/api/catalog?limit=5"
                  target="_blank"
                  rel="noreferrer"
                  className="transition-colors hover:text-bone"
                >
                  /api/catalog (JSON)
                </a>
              </li>
              <li>
                <a
                  href="/api/feed"
                  target="_blank"
                  rel="noreferrer"
                  className="transition-colors hover:text-bone"
                >
                  /api/feed (JSON)
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-14 overflow-hidden">
          <p
            className="select-none whitespace-nowrap font-display text-[clamp(3.5rem,15vw,13rem)] font-extrabold leading-[0.8] tracking-[-0.05em] text-bone/[0.06]"
            aria-hidden="true"
          >
            AURALIS · AURALIS · AURALIS
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line/70 py-6">
          <p className="font-mono text-[10.5px] text-muted">
            © {new Date().getFullYear()} AURALIS — la música pertenece a sus artistas.
          </p>
          <p className="font-mono text-[10.5px] text-muted/70">
            Next.js · Three.js · Web Audio · Drizzle · PostgreSQL
          </p>
        </div>
      </div>
    </footer>
  );
}

/** Keeps the sound-quality settings in sync with the signed account. */
function QualitySync() {
  const { account } = useStore();
  const { quality, setQuality } = usePlayer();
  const appliedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!account || appliedRef.current === account.id) return;
    appliedRef.current = account.id;
    if (account.prefs) setQuality(account.prefs);
  }, [account, setQuality]);

  useEffect(() => {
    if (!account) return;
    const timer = window.setTimeout(() => {
      void fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prefs: quality }),
      }).catch(() => {});
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [quality, account]);

  return null;
}

function PlatformHooks() {
  const { notify } = useStore();

  useEffect(() => {
    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setDeferredPrompt(null);
      notify("AURALIS instalada. Búscala en tu pantalla de inicio", "ok");
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [notify]);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    const onLoad = () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    };
    window.addEventListener("load", onLoad);
    return () => window.removeEventListener("load", onLoad);
  }, []);

  return null;
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <StoreProvider>
      <PlayerProvider>
        <div className="relative min-h-screen bg-ink">
          {/* layered ambient background */}
          <div className="pointer-events-none fixed inset-0 z-0" aria-hidden="true">
            <div
              className="absolute inset-0 opacity-70"
              style={{
                background:
                  "radial-gradient(1200px 600px at 12% -8%, rgba(255,90,44,0.16), transparent 60%), radial-gradient(900px 520px at 92% 8%, rgba(87,230,194,0.10), transparent 62%), radial-gradient(1000px 700px at 50% 108%, rgba(255,194,75,0.10), transparent 60%)",
              }}
            />
            <div
              className="absolute inset-0 opacity-[0.35]"
              style={{
                backgroundImage:
                  "linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px)",
                backgroundSize: "96px 100%",
              }}
            />
          </div>

          <div className="relative z-10">
            <ScrollProgress />
            <Nav />
            <main>{children}</main>
            <Footer />
          </div>

          <PlayerBar />
          <Toasts />
          <PlatformHooks />
          <QualitySync />
          <div className="noise-overlay" aria-hidden="true" />
        </div>
      </PlayerProvider>
    </StoreProvider>
  );
}
