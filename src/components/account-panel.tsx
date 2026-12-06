"use client";

import { useState } from "react";
import { initials } from "@/lib/format";
import { useStore } from "@/lib/store";
import { AppleIcon, CheckIcon, GoogleIcon, ShieldIcon } from "./icons";

const PROVIDER_LABEL: Record<string, string> = {
  google: "Google",
  apple: "Apple",
  guest: "Sesión local",
};

export function AccountPanel() {
  const { identity, account, providers, signInWith, signOut, notify, authReady } = useStore();
  const [hint, setHint] = useState<"google" | "apple" | null>(null);
  const withProvider = Boolean(account && account.provider !== "guest");
  const status = hint ? providers?.[hint] : null;

  const attempt = (provider: "google" | "apple") => {
    const ok = signInWith(provider);
    if (!ok) setHint(provider);
  };

  return (
    <div className="mt-5 border-t border-line/70 pt-5">
      <div className="flex items-center gap-2">
        <ShieldIcon width={15} height={15} className="text-mint" />
        <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-muted">
          servicios de cuenta
        </p>
        {!authReady && (
          <span className="ml-auto h-2 w-2 animate-ping rounded-full bg-amber/70" aria-hidden="true" />
        )}
      </div>

      {withProvider ? (
        <div className="mt-3 rounded-2xl border border-mint/35 bg-mint/[0.07] p-4">
          <div className="flex items-center gap-3">
            {account?.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={account.avatarUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="h-11 w-11 rounded-full object-cover"
              />
            ) : (
              <span
                className="grid h-11 w-11 place-items-center rounded-full font-display text-base font-extrabold text-ink"
                style={{ background: `hsl(${identity.hue} 88% 62%)` }}
              >
                {initials(identity.nickname)}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 truncate font-display text-[15px] font-bold text-bone">
                {identity.nickname}
                <span className="rounded-full border border-mint/50 bg-mint/15 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-mint">
                  {identity.provider === "apple" ? (
                    <span className="flex items-center gap-1">
                      <AppleIcon size={9} /> Apple
                    </span>
                  ) : (
                    <span className="flex items-center gap-1">
                      <GoogleIcon size={9} /> Google
                    </span>
                  )}
                </span>
              </p>
              <p className="truncate font-mono text-[11px] text-muted">
                {identity.email || "correo privado (relay de Apple)"}
              </p>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-mint">
              <CheckIcon width={12} height={12} /> verificado
            </span>
            <button
              type="button"
              onClick={() => void signOut()}
              className="ml-auto rounded-full border border-line px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-muted transition-colors hover:border-rose/50 hover:text-rose"
            >
              Cerrar sesión
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => attempt("google")}
              className="flex items-center justify-center gap-2.5 rounded-xl border border-line bg-bone px-4 py-3 text-[13px] font-semibold text-ink transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_40px_-20px_rgba(244,240,232,0.8)] active:translate-y-0"
            >
              <GoogleIcon size={17} />
              Continuar con Google
            </button>
            <button
              type="button"
              onClick={() => attempt("apple")}
              className="flex items-center justify-center gap-2.5 rounded-xl border border-line bg-ink px-4 py-3 text-[13px] font-semibold text-bone transition-all duration-200 hover:-translate-y-0.5 hover:border-bone/50 active:translate-y-0"
            >
              <AppleIcon size={17} />
              Continuar con Apple
            </button>
          </div>

          <p className="mt-3 text-[12.5px] leading-relaxed text-muted">
            Al iniciar sesión <span className="text-bone">fusionamos</span> tu actividad local
            (me gusta, guardados, valoraciones, comentarios e historial) con tu cuenta. Mientras
            tanto usas una sesión de dispositivo:{" "}
            <span className="font-mono text-[11.5px] text-mint">
              {PROVIDER_LABEL[identity.provider]}
            </span>
            .
          </p>
        </>
      )}

      {hint && status && (
        <div className="mt-3 rounded-2xl border border-amber/40 bg-amber/[0.07] p-4">
          <p className="font-display text-[13.5px] font-bold text-amber">
            {hint === "google" ? "Google" : "Apple"} aún no está configurado en este servidor
          </p>
          <p className="mt-2 text-[12.5px] leading-relaxed text-bone/85">
            {status.hint ??
              "Añade las credenciales del proveedor como variables de entorno y reinicia el servidor."}
          </p>
          <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
            variables requeridas
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {status.needs.map((need) => (
              <code
                key={need}
                className="rounded-md border border-line bg-ink/70 px-2 py-1 font-mono text-[10.5px] text-amber"
              >
                {need}
              </code>
            ))}
          </div>
          <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
            redirect uri a registrar
          </p>
          <div className="mt-1.5 flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-md border border-line bg-ink/70 px-2 py-1.5 font-mono text-[10.5px] text-bone">
              {status.redirectUri}
            </code>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard
                  ?.writeText(status.redirectUri)
                  .then(() => notify("Redirect URI copiada", "ok"))
                  .catch(() => notify("No se pudo copiar", "warn"));
              }}
              className="shrink-0 rounded-md border border-line px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-muted transition-colors hover:text-bone"
            >
              copiar
            </button>
          </div>
          <button
            type="button"
            onClick={() => setHint(null)}
            className="mt-3 font-mono text-[10px] uppercase tracking-[0.16em] text-muted/80 transition-colors hover:text-bone"
          >
            cerrar
          </button>
        </div>
      )}
    </div>
  );
}
