"use client";

import { useEffect, useState } from "react";
import { initials } from "@/lib/format";
import { onFocusTrack, requestInstall } from "@/lib/events";
import { usePlayer } from "@/lib/player";
import { useStore } from "@/lib/store";
import type { Track } from "@/lib/types";
import { AccountPanel } from "./account-panel";
import { Artwork } from "./artwork";
import { CloseIcon, DownloadIcon, LogoMark, SearchIcon, UserIcon } from "./icons";
import { EqBars } from "./track-card";

const LINKS = [
  { href: "#consola", label: "Consola" },
  { href: "#descubrir", label: "Descubrir" },
  { href: "#buscar", label: "Buscar" },
  { href: "#comentarios", label: "Comentarios" },
  { href: "#comunidad", label: "Comunidad" },
  { href: "#biblioteca", label: "Biblioteca" },
  { href: "#info", label: "Info" },
];

export function Nav() {
  const { current, status, toggle } = usePlayer();
  const { profile, updateProfile } = useStore();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [focused, setFocused] = useState<Track | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => onFocusTrack((track) => setFocused(track)), []);

  return (
    <>
      <header
        className={`pt-safe fixed inset-x-0 top-0 z-50 transition-all duration-500 ${
          scrolled
            ? "border-b border-line/80 bg-ink/85 backdrop-blur-xl"
            : "border-b border-transparent bg-transparent"
        }`}
      >
        <div className="mx-auto flex h-[68px] max-w-[1440px] items-center gap-4 px-4 sm:px-6 lg:px-10">
          <a href="#consola" className="group flex items-center gap-3" aria-label="AURALIS inicio">
            <span className="relative">
              <LogoMark
                size={32}
                className="transition-transform duration-700 group-hover:rotate-[18deg]"
              />
              {status === "playing" && (
                <span className="absolute inset-0 animate-pulse-ring rounded-full border border-ember/60" />
              )}
            </span>
            <span className="leading-none">
              <span className="block font-display text-[19px] font-extrabold tracking-[-0.02em] text-bone">
                AURALIS
              </span>
              <span className="mt-0.5 block font-mono text-[9px] uppercase tracking-[0.34em] text-ember">
                radio 3d
              </span>
            </span>
          </a>

          <nav className="ml-6 hidden items-center gap-1 xl:flex">
            {LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="group relative rounded-full px-3 py-2 font-mono text-[11px] uppercase tracking-[0.16em] text-muted transition-colors duration-200 hover:text-bone"
              >
                {link.label}
                <span className="absolute inset-x-3 bottom-1 h-px origin-left scale-x-0 bg-ember transition-transform duration-300 group-hover:scale-x-100" />
              </a>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            {current && (
              <button
                type="button"
                onClick={toggle}
                className="hidden items-center gap-2.5 rounded-full border border-line bg-panel/80 py-1.5 pl-1.5 pr-3.5 transition-colors duration-300 hover:border-ember/60 md:flex"
                aria-label={status === "playing" ? "Pausar" : "Reproducir"}
              >
                <Artwork track={current} className="h-7 w-7 rounded-full" />
                <span className="max-w-[130px] truncate text-[12px] font-semibold text-bone">
                  {current.title}
                </span>
                <EqBars active={status === "playing" || status === "loading"} paused={status !== "playing"} />
              </button>
            )}

            <a
              href="#buscar"
              className="grid h-10 w-10 place-items-center rounded-full border border-line bg-panel/70 text-muted transition-all duration-200 hover:-translate-y-0.5 hover:border-ember/60 hover:text-bone sm:h-9 sm:w-9"
              aria-label="Ir al buscador"
            >
              <SearchIcon width={17} height={17} />
            </a>

            <button
              type="button"
              onClick={() => requestInstall()}
              className="hidden h-9 items-center gap-2 rounded-full border border-mint/40 bg-mint/10 px-3.5 font-mono text-[10px] uppercase tracking-[0.18em] text-mint transition-all duration-200 hover:-translate-y-0.5 hover:bg-mint/20 sm:flex"
            >
              <DownloadIcon width={15} height={15} />
              Instalar
            </button>

            <button
              type="button"
              onClick={() => setOpen(true)}
              className="flex h-10 items-center gap-2 rounded-full border border-line bg-panel/70 pl-1 pr-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-ember/60 sm:h-9"
              aria-label="Abrir perfil de oyente"
            >
              <span
                className="grid h-7 w-7 place-items-center rounded-full font-mono text-[10px] font-bold text-ink"
                style={{ background: `hsl(${profile.hue} 88% 62%)` }}
              >
                {initials(profile.nickname || "A")}
              </span>
              <span className="hidden max-w-[92px] truncate text-[12px] font-semibold text-bone lg:block">
                {profile.nickname || "Oyente"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMenu((m) => !m)}
              className="grid h-10 w-10 place-items-center rounded-full border border-line bg-panel/70 text-muted transition-colors hover:text-bone sm:h-9 sm:w-9 xl:hidden"
              aria-label="Menú"
              aria-expanded={menu}
            >
              <span className="space-y-1">
                <span className="block h-px w-4 bg-current" />
                <span className="block h-px w-4 bg-current" />
                <span className="block h-px w-4 bg-current" />
              </span>
            </button>
          </div>
        </div>

        <div
          className={`overflow-hidden border-t border-line/70 bg-ink/95 backdrop-blur-xl transition-[max-height] duration-500 xl:hidden ${
            menu ? "max-h-96" : "max-h-0"
          }`}
        >
          <nav className="mx-auto grid max-w-[1440px] grid-cols-2 gap-1 px-4 py-4 sm:px-6">
            {LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMenu(false)}
                className="rounded-lg border border-line/60 bg-panel/60 px-3 py-2.5 font-mono text-[11px] uppercase tracking-[0.16em] text-muted transition-colors hover:border-ember/50 hover:text-bone"
              >
                {link.label}
              </a>
            ))}
          </nav>
        </div>
      </header>

      <ProfileDialog
        open={open}
        onClose={() => setOpen(false)}
        profile={profile}
        onSave={updateProfile}
        focused={focused}
      />
    </>
  );
}

function ProfileDialog({
  open,
  onClose,
  profile,
  onSave,
  focused,
}: {
  open: boolean;
  onClose: () => void;
  profile: { id: string; nickname: string; hue: number };
  onSave: (patch: { nickname?: string; hue?: number }) => void;
  focused: Track | null;
}) {
  const [nickname, setNickname] = useState(profile.nickname);
  const [hue, setHue] = useState(profile.hue);

  useEffect(() => {
    setNickname(profile.nickname);
    setHue(profile.hue);
  }, [profile, open]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    if (open) window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] grid place-items-center p-4">
      <button
        type="button"
        aria-label="Cerrar"
        onClick={onClose}
        className="absolute inset-0 bg-ink/80 backdrop-blur-sm"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Perfil de oyente"
        className="panel relative w-full max-w-md rounded-3xl p-6 shadow-[0_40px_120px_-30px_rgba(0,0,0,0.9)]"
        style={{ animation: "rise 0.45s cubic-bezier(0.16,1,0.3,1) both" }}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full border border-line text-muted transition-colors hover:text-bone"
          aria-label="Cerrar perfil"
        >
          <CloseIcon width={16} height={16} />
        </button>

        <div className="flex items-center gap-4">
          <span
            className="grid h-16 w-16 place-items-center rounded-2xl font-display text-2xl font-extrabold text-ink transition-colors duration-300"
            style={{ background: `hsl(${hue} 88% 62%)` }}
          >
            {initials(nickname || "A")}
          </span>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-muted">
              Tu identidad local
            </p>
            <p className="font-display text-lg font-bold text-bone">
              {nickname || "Oyente anónimo"}
            </p>
          </div>
        </div>

        <AccountPanel />

        <label className="mt-6 block">
          <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            Apodo local
          </span>
          <input
            value={nickname}
            maxLength={24}
            onChange={(event) => setNickname(event.target.value)}
            className="mt-2 w-full rounded-xl border border-line bg-ink/70 px-4 py-3 text-[14px] text-bone outline-none transition-colors focus:border-ember/70"
            placeholder="Cómo te ven en los comentarios"
          />
        </label>

        <label className="mt-4 block">
          <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            Color de avatar · {hue}°
          </span>
          <input
            type="range"
            min={0}
            max={359}
            value={hue}
            onChange={(event) => setHue(Number(event.target.value))}
            className="slider mt-2 w-full"
            style={{ ["--fill" as string]: `${(hue / 359) * 100}%` }}
            aria-label="Color del avatar"
          />
        </label>

        <p className="mt-4 rounded-xl border border-line/70 bg-ink/50 p-3 font-mono text-[10.5px] leading-relaxed text-muted">
          ID de oyente: {profile.id || "generando…"}
          <br />
          Tus me gusta, guardados, votos y comentarios se guardan con esta ID en la base de datos.
        </p>

        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={() => {
              onSave({ nickname: nickname.trim() || "Oyente", hue });
              onClose();
            }}
            className="flex-1 rounded-xl bg-ember px-4 py-3 font-display text-[13px] font-bold uppercase tracking-[0.1em] text-ink transition-all duration-200 hover:-translate-y-0.5 hover:bg-amber active:translate-y-0"
          >
            Guardar perfil
          </button>
          <a
            href="#biblioteca"
            onClick={onClose}
            className="grid place-items-center rounded-xl border border-line px-4 text-muted transition-colors hover:text-bone"
            aria-label="Ir a mi biblioteca"
          >
            <UserIcon width={18} height={18} />
          </a>
        </div>

        {focused && (
          <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
            Último foco: {focused.title}
          </p>
        )}
      </div>
    </div>
  );
}
