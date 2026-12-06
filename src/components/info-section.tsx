"use client";

import { useEffect, useState } from "react";
import { onInstallRequest } from "@/lib/events";
import { hasDeferredPrompt, isStandalone, promptInstall } from "@/lib/install";
import { useStore } from "@/lib/store";
import {
  AndroidIcon,
  BoltIcon,
  CheckIcon,
  DownloadIcon,
  FaderIcon,
  InfoIcon,
  ShieldIcon,
  WaveIcon,
} from "./icons";
import { Counter, Reveal } from "./motion";

const FEATURES = [
  {
    icon: WaveIcon,
    title: "Streaming real, sin claves",
    body: "Audius sirve pistas completas de artistas independientes; Deezer aporta previews oficiales del chart. Todo pasa por nuestro proxy con soporte de rango.",
    color: "text-ember",
  },
  {
    icon: BoltIcon,
    title: "Visualización 3D reactiva",
    body: "Un núcleo icosaédrico deformado por shaders, 96 bandas en anillo, halo de partículas y parallax: todo alimentado por el AnalyserNode de Web Audio.",
    color: "text-amber",
  },
  {
    icon: InfoIcon,
    title: "Comentarios con reproductor",
    body: "Hilo por pista con respuestas, votos, orden por popularidad y lectura en voz alta mediante la síntesis de voz del dispositivo.",
    color: "text-mint",
  },
  {
    icon: CheckIcon,
    title: "Califica, gusta, guarda",
    body: "Estrellas de 1 a 5 con distribución agregada, me gusta, guardados e historial persistidos en PostgreSQL por oyente.",
    color: "text-rose",
  },
  {
    icon: ShieldIcon,
    title: "Cuentas de Google y Apple",
    body: "OIDC con verificación de firma JWKS en el servidor, cookie de sesión firmada y fusión automática de tu actividad local al iniciar sesión.",
    color: "text-mint",
  },
  {
    icon: FaderIcon,
    title: "Calidad de sonido",
    body: "Ecualizador de 5 bandas, preamplificador, normalizador dinámico y mezcla mono, más lectura real de kbps, códec y muestreo del stream.",
    color: "text-amber",
  },
];

const ENDPOINTS = [
  { method: "GET", path: "/api/catalog", detail: "Tendencias o búsqueda · ?q=&genre=&source=&limit=" },
  { method: "GET", path: "/api/stream/[source]/[id]", detail: "Audio proxy con Range (o ?mode=redirect)" },
  { method: "GET", path: "/api/social/[trackId]", detail: "Comentarios, notas, me gusta, guardados y plays" },
  { method: "POST", path: "/api/social", detail: "react · rate · comment · commentLike · commentDelete · play · profile" },
  { method: "GET", path: "/api/feed", detail: "Muro de la comunidad + top valoradas + estadísticas" },
  { method: "GET", path: "/api/library", detail: "Tus estanterías · ?kind=like|save|history" },
  { method: "GET", path: "/api/auth/[provider]", detail: "google · apple → 302 al proveedor con state y nonce" },
  { method: "POST", path: "/api/auth/[provider]/callback", detail: "canje de código, id_token verificado y cookie de sesión" },
  { method: "POST", path: "/api/auth/session", detail: "cuenta invitado, cierre de sesión y preferencias de audio" },
];

const STEPS = [
  "Abre AURALIS en Chrome (o Edge) desde tu Android.",
  "Toca el botón Instalar — o el menú ⋮ → “Añadir a la pantalla de inicio”.",
  "La app arranca a pantalla completa, con su icono, controles en la pantalla de bloqueo y audio en segundo plano.",
];

const APK_PATH = "/releases/auralis-release.apk";

const NETLIFY_ENV = [
  { name: "DATABASE_URL", hint: "PostgreSQL alojado (Neon, Supabase, Railway…)" },
  { name: "AUTH_SECRET", hint: "cadena larga aleatoria: firma las cookies de sesión" },
  { name: "GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET", hint: "OAuth de Google (opcional)" },
  { name: "APPLE_CLIENT_ID / TEAM_ID / KEY_ID / PRIVATE_KEY", hint: "Sign in with Apple (opcional)" },
  { name: "ANDROID_CERT_SHA256", hint: "fingerprint del keystore, solo para el APK TWA" },
];

/** Guía de publicación en Netlify con la URL pública detectada en vivo. */
function NetlifyCard() {
  const { notify } = useStore();
  const [origin, setOrigin] = useState("");
  const [onNetlify, setOnNetlify] = useState(false);

  useEffect(() => {
    setOrigin(window.location.origin);
    setOnNetlify(window.location.hostname.endsWith("netlify.app"));
  }, []);

  return (
    <div className="rounded-3xl border border-line/80 bg-ink/60 p-6">
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-mint/40 bg-mint/10 text-mint">
          <BoltIcon width={20} height={20} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-lg font-bold text-bone">Publicar en Netlify</h3>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
            https · edge global · funciones serverless para /api
          </p>
        </div>
        <span
          className={`rounded-full border px-3 py-1 font-mono text-[9.5px] uppercase tracking-[0.16em] ${
            onNetlify ? "border-mint/50 bg-mint/10 text-mint" : "border-line text-muted"
          }`}
        >
          {onNetlify ? "corriendo en netlify" : "pendiente de publicar"}
        </span>
      </div>

      <ol className="mt-4 space-y-2.5">
        {[
          "Sube este proyecto a GitHub y en Netlify: Add new site → Import an existing project.",
          "Netlify detecta Next.js: build “npm run build”, publish “.next”. El archivo netlify.toml ya fija Node 20 y el plugin oficial.",
          "En Site configuration → Environment variables define DATABASE_URL y AUTH_SECRET (y las OAuth si las usas).",
          "Crea las tablas una sola vez: en tu máquina, con DATABASE_URL apuntando a tu base alojada, ejecuta “npx drizzle-kit push”.",
          "Deploy. Tu app queda en https://tu-sitio.netlify.app, lista para instalarse en Android y para generar el APK.",
        ].map((step, i) => (
          <li key={step} className="flex items-start gap-3">
            <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border border-mint/50 bg-mint/10 font-mono text-[10px] font-bold text-mint">
              {i + 1}
            </span>
            <span className="text-[13px] leading-relaxed text-bone/85">{step}</span>
          </li>
        ))}
      </ol>

      <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.24em] text-muted">
        variables de entorno
      </p>
      <div className="mt-2 space-y-1.5">
        {NETLIFY_ENV.map((item) => (
          <div
            key={item.name}
            className="flex flex-wrap items-baseline gap-x-3 rounded-lg border border-line/70 bg-graphite px-3 py-2"
          >
            <code className="font-mono text-[11px] text-mint">{item.name}</code>
            <span className="font-mono text-[10px] text-muted">{item.hint}</span>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <code className="min-w-0 flex-1 truncate rounded-xl border border-line bg-graphite px-3 py-2.5 font-mono text-[11px] text-bone">
          {origin || "…"}
        </code>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard
              ?.writeText(origin)
              .then(() => notify("URL copiada: es la que usará el APK", "ok"))
              .catch(() => notify("No se pudo copiar la URL", "warn"));
          }}
          className="shrink-0 rounded-xl border border-line px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.16em] text-muted transition-colors hover:border-mint/50 hover:text-bone"
        >
          copiar
        </button>
      </div>

      <p className="mt-3 font-mono text-[10.5px] leading-relaxed text-muted">
        En Netlify el reproductor usa por defecto transporte “cdn” (el audio baja directo del CDN
        sin consumir tiempo de función); puedes volver al proxy desde Calidad de sonido. La base
        de datos vive fuera: sin DATABASE_URL la música suena igual y la parte social queda en
        espera.
      </p>
    </div>
  );
}

/** Live status of the distributable APK: the site itself never ships one. */
function ApkCard() {
  const { notify } = useStore();
  const [origin, setOrigin] = useState("");
  const [apkState, setApkState] = useState<"checking" | "available" | "missing">("checking");

  useEffect(() => {
    setOrigin(window.location.origin);
    let alive = true;
    fetch(APK_PATH, { method: "HEAD", cache: "no-store" })
      .then((res) => alive && setApkState(res.ok ? "available" : "missing"))
      .catch(() => alive && setApkState("missing"));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="rounded-3xl border border-line/80 bg-ink/60 p-6">
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-amber/40 bg-amber/10 text-amber">
          <DownloadIcon width={20} height={20} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-lg font-bold text-bone">APK para Android</h3>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
            la página no incluye el binario: se genera desde tu url pública
          </p>
        </div>
        <span
          className={`rounded-full border px-3 py-1 font-mono text-[9.5px] uppercase tracking-[0.16em] ${
            apkState === "available"
              ? "border-mint/50 bg-mint/10 text-mint"
              : apkState === "checking"
                ? "border-line text-muted"
                : "border-amber/40 bg-amber/10 text-amber"
          }`}
        >
          {apkState === "available"
            ? "apk disponible"
            : apkState === "checking"
              ? "comprobando…"
              : "sin apk aún"}
        </span>
      </div>

      <p className="mt-4 text-[13.5px] leading-relaxed text-bone/85">
        Esta web es una PWA: en Android se instala desde Chrome sin APK ni tienda. El APK es un
        casco (Trusted Web Activity) que abre tu sitio, por eso{" "}
        <span className="text-amber">debe existir una URL HTTPS pública y estable</span>: el
        generador lee el manifiesto desde ahí y el APK queda enlazado a ese dominio.
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <code className="min-w-0 flex-1 truncate rounded-xl border border-line bg-graphite px-3 py-2.5 font-mono text-[11px] text-mint">
          {origin || "…"}
        </code>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard
              ?.writeText(origin)
              .then(() => notify("URL pública copiada: pégala en PWABuilder", "ok"))
              .catch(() => notify("No se pudo copiar la URL", "warn"));
          }}
          className="shrink-0 rounded-xl border border-line px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.16em] text-muted transition-colors hover:border-mint/50 hover:text-bone"
        >
          copiar url
        </button>
        {apkState === "available" ? (
          <a
            href={APK_PATH}
            download="auralis-release.apk"
            className="flex shrink-0 items-center gap-2 rounded-xl bg-mint px-4 py-2.5 font-display text-[12px] font-bold uppercase tracking-[0.1em] text-ink transition-all duration-200 hover:-translate-y-0.5 hover:bg-bone"
          >
            <DownloadIcon width={15} height={15} />
            Descargar APK
          </a>
        ) : (
          <a
            href="https://www.pwabuilder.com"
            target="_blank"
            rel="noreferrer"
            className="flex shrink-0 items-center gap-2 rounded-xl border border-mint/40 bg-mint/10 px-4 py-2.5 font-display text-[12px] font-bold uppercase tracking-[0.1em] text-mint transition-all duration-200 hover:-translate-y-0.5 hover:bg-mint/20"
          >
            Generar en PWABuilder
          </a>
        )}
      </div>

      <ol className="mt-5 space-y-2.5">
        {[
          "Publica el sitio en Netlify (gratis y con HTTPS): conecta tu repositorio, Next.js se detecta solo, define las variables de entorno y despliega → https://tu-sitio.netlify.app.",
          "Con esa URL definitiva, pégala en PWABuilder → “Android package”, o usa Bubblewrap en tu máquina: obtienes el APK firmado y su .aab para Play Store.",
          "Sube el binario a public/releases/auralis-release.apk y redeploya en Netlify: este panel activará la descarga directa desde la propia app.",
        ].map((step, i) => (
          <li key={step} className="flex items-start gap-3">
            <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border border-amber/50 bg-amber/10 font-mono text-[10px] font-bold text-amber">
              {i + 1}
            </span>
            <span className="text-[13px] leading-relaxed text-bone/85">{step}</span>
          </li>
        ))}
      </ol>

      <p className="mt-4 border-t border-line/70 pt-3 font-mono text-[10.5px] leading-relaxed text-muted">
        Para pantalla completa sin barra de direcciones: publica el fingerprint SHA-256 de tu
        keystore como ANDROID_CERT_SHA256 — la app ya sirve{" "}
        <code className="text-bone">/.well-known/assetlinks.json</code> listo para la verificación
        TWA.
      </p>
    </div>
  );
}

export function InfoSection() {
  const { notify } = useStore();
  const [installable, setInstallable] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    setInstalled(isStandalone());
    setInstallable(hasDeferredPrompt());
    const onAvailable = (event: Event) =>
      setInstallable(Boolean((event as CustomEvent<boolean>).detail));
    window.addEventListener("auralis:installable", onAvailable);
    return () => window.removeEventListener("auralis:installable", onAvailable);
  }, []);

  useEffect(
    () =>
      onInstallRequest(() => {
        document.getElementById("info")?.scrollIntoView({ behavior: "smooth", block: "start" });
        if (hasDeferredPrompt()) {
          void promptInstall().then((accepted) =>
            notify(accepted ? "AURALIS instalada en tu dispositivo" : "Instalación cancelada", accepted ? "ok" : "info"),
          );
        } else {
          window.setTimeout(
            () => notify("Usa el menú del navegador → Añadir a la pantalla de inicio", "info"),
            700,
          );
        }
      }),
    [notify],
  );

  return (
    <section id="info" className="relative border-t border-line/70 bg-graphite/50">
      <div className="mx-auto max-w-[1440px] px-4 py-20 sm:px-6 lg:px-10">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-16">
          {/* android / apk */}
          <div>
            <Reveal>
              <p className="font-mono text-[10px] uppercase tracking-[0.34em] text-mint">
                07 — android & api
              </p>
            </Reveal>
            <Reveal delay={70}>
              <h2 className="mt-3 font-display text-[clamp(2rem,4.6vw,3.6rem)] font-extrabold leading-[0.94] tracking-[-0.03em] text-bone">
                Llévala en el bolsillo,
                <br />
                <span className="text-mint">sin tienda de por medio</span>
              </h2>
            </Reveal>

            <Reveal delay={120} className="mt-8">
              <div className="panel relative overflow-hidden rounded-3xl p-6">
                <div
                  className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full glow-mint opacity-40"
                  aria-hidden="true"
                />
                <div className="flex items-start gap-4">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-mint/40 bg-mint/10 text-mint">
                    <AndroidIcon width={24} height={24} />
                  </span>
                  <div>
                    <h3 className="font-display text-xl font-bold text-bone">
                      {installed ? "Ya la tienes instalada" : "Instalar en Android"}
                    </h3>
                    <p className="mt-1 text-[13.5px] leading-relaxed text-muted">
                      AURALIS se entrega como aplicación web progresiva: mismo código, mismo
                      reproductor, misma base de datos, pero con icono propio, arranque a pantalla
                      completa y controles en la pantalla de bloqueo gracias a la Media Session API.
                    </p>
                  </div>
                </div>

                {/* home-screen preview of the launcher icon */}
                <div className="mt-6 flex flex-wrap items-center gap-5 rounded-2xl border border-line/70 bg-ink/60 p-5">
                  <div
                    className="relative grid h-36 w-32 shrink-0 place-items-center overflow-hidden rounded-3xl border border-line/80"
                    style={{
                      backgroundImage:
                        "linear-gradient(rgba(8,8,10,0.30), rgba(8,8,10,0.62)), url('/icons/app-photo.jpg')",
                      backgroundSize: "cover",
                      backgroundPosition: "center",
                    }}
                    aria-label="Vista previa del icono en la pantalla de inicio"
                  >
                    <span
                      className="pointer-events-none absolute inset-x-6 top-3 h-px bg-bone/25"
                      aria-hidden="true"
                    />
                    <span className="flex flex-col items-center gap-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/icons/icon-512.png"
                        alt="Icono de AURALIS: auriculares negros sobre un libro abierto"
                        width={64}
                        height={64}
                        className="h-16 w-16 rounded-[26%] shadow-[0_14px_34px_-10px_rgba(0,0,0,0.95)]"
                      />
                      <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-bone/85">
                        AURALIS
                      </span>
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-muted">
                      icono de la aplicación
                    </p>
                    <p className="mt-2 text-[13px] leading-relaxed text-bone/85">
                      Auriculares negros sobre papel impreso: la misma foto alimenta el icono del
                      launcher, el favicon y la tarjeta al compartir. Android la recorta según el
                      launcher (círculo, squircle o gota).
                    </p>
                    <div className="mt-3 flex items-center gap-4">
                      <span className="flex flex-col items-center gap-1.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src="/icons/icon-512-maskable.png"
                          alt="Variante maskable del icono con margen seguro"
                          width={44}
                          height={44}
                          className="h-11 w-11 rounded-full border border-line/70"
                        />
                        <span className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-muted">
                          maskable
                        </span>
                      </span>
                      <span className="flex flex-col items-center gap-1.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src="/icons/icon-512.png"
                          alt="Variante any del icono"
                          width={44}
                          height={44}
                          className="h-11 w-11 rounded-[26%] border border-line/70"
                        />
                        <span className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-muted">
                          any
                        </span>
                      </span>
                      <span className="flex flex-col items-center gap-1.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src="/icons/apple-touch-icon.png"
                          alt="Icono para iOS"
                          width={44}
                          height={44}
                          className="h-11 w-11 rounded-xl border border-line/70"
                        />
                        <span className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-muted">
                          ios 180
                        </span>
                      </span>
                    </div>
                  </div>
                </div>

                <ol className="mt-6 space-y-3">
                  {STEPS.map((step, i) => (
                    <li key={step} className="flex items-start gap-3">
                      <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border border-mint/50 bg-mint/10 font-mono text-[10px] font-bold text-mint">
                        {i + 1}
                      </span>
                      <span className="text-[13.5px] leading-relaxed text-bone/85">{step}</span>
                    </li>
                  ))}
                </ol>

                <div className="mt-6 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (hasDeferredPrompt()) {
                        void promptInstall().then((accepted) =>
                          notify(
                            accepted ? "Instalación completada" : "Instalación cancelada",
                            accepted ? "ok" : "info",
                          ),
                        );
                      } else {
                        notify(
                          installable
                            ? "Preparando el instalador…"
                            : "Chrome mostrará el aviso automáticamente; también puedes usar ⋮ → Añadir a la pantalla de inicio",
                          "info",
                        );
                      }
                    }}
                    className="flex items-center gap-2 rounded-full bg-mint px-5 py-3 font-display text-[12.5px] font-bold uppercase tracking-[0.1em] text-ink transition-all duration-200 hover:-translate-y-0.5 hover:bg-bone active:translate-y-0"
                  >
                    <DownloadIcon width={16} height={16} />
                    {installed ? "Abrir como app" : "Instalar AURALIS"}
                  </button>
                  <a
                    href="/manifest.webmanifest"
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 rounded-full border border-line px-5 py-3 font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted transition-colors hover:border-mint/50 hover:text-bone"
                  >
                    manifest.webmanifest
                  </a>
                </div>
              </div>
            </Reveal>

            <Reveal delay={150} className="mt-6">
              <NetlifyCard />
            </Reveal>

            <Reveal delay={160} className="mt-6">
              <ApkCard />
            </Reveal>

            <Reveal delay={170} className="mt-6">
              <div className="rounded-3xl border border-line/80 bg-ink/60 p-6">
                <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-amber">
                  ¿necesitas un .apk firmado?
                </p>
                <p className="mt-3 text-[13.5px] leading-relaxed text-bone/85">
                  Esta build se sirve como PWA desde el servidor. Para empaquetarla como APK de
                  Android (Trusted Web Activity) apunta Bubblewrap o PWABuilder al manifiesto
                  público — el resultado es un <span className="text-amber">app-release-signed.apk</span>{" "}
                  instalable y publicable en Play Store:
                </p>
                <pre className="mt-4 overflow-x-auto rounded-xl border border-line bg-graphite p-4 font-mono text-[11.5px] leading-relaxed text-mint">
                  <code>{`npm i -g @bubblewrap/cli
bubblewrap init --manifest https://TU-DOMINIO/manifest.webmanifest
bubblewrap build   # → app-release-bundle.aab / app-release-signed.apk`}</code>
                </pre>
                <p className="mt-3 font-mono text-[10.5px] leading-relaxed text-muted">
                  Alternativa sin CLI: pwabuilder.com → pega la URL → “Android package” → descarga
                  el APK firmado.
                </p>
              </div>
            </Reveal>
          </div>

          {/* api + features */}
          <div className="space-y-6">
            <Reveal>
              <div className="panel rounded-3xl p-6">
                <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-muted">
                  api de la app
                </p>
                <div className="mt-4 space-y-1.5">
                  {ENDPOINTS.map((endpoint) => (
                    <div
                      key={endpoint.path}
                      className="group flex flex-wrap items-center gap-3 rounded-xl border border-transparent px-3 py-2.5 transition-colors duration-300 hover:border-line hover:bg-ink/50"
                    >
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono text-[9.5px] font-bold uppercase tracking-[0.12em] ${
                          endpoint.method === "GET"
                            ? "bg-mint/15 text-mint"
                            : "bg-amber/15 text-amber"
                        }`}
                      >
                        {endpoint.method}
                      </span>
                      <code className="font-mono text-[12px] text-bone">{endpoint.path}</code>
                      <span className="w-full font-mono text-[10.5px] leading-relaxed text-muted sm:ml-auto sm:w-auto sm:max-w-[46%] sm:text-right">
                        {endpoint.detail}
                      </span>
                    </div>
                  ))}
                </div>
                <p className="mt-4 border-t border-line/70 pt-4 text-[12.5px] leading-relaxed text-muted">
                  Upstream: <span className="text-bone">api.audius.co</span> (descubrimiento,
                  tendencias, búsqueda y stream firmado) y{" "}
                  <span className="text-bone">api.deezer.com</span> (chart, búsqueda y previews).
                  Las claves nunca viajan al navegador: el proxy vive en el servidor.
                </p>
              </div>
            </Reveal>

            <div className="grid gap-3 sm:grid-cols-2">
              {FEATURES.map((feature, i) => {
                const Icon = feature.icon;
                return (
                  <Reveal key={feature.title} delay={i * 70}>
                    <article className="group h-full rounded-2xl border border-line/80 bg-panel/45 p-5 transition-all duration-300 hover:-translate-y-1 hover:border-ember/45 hover:bg-panel/75">
                      <span className={`grid h-10 w-10 place-items-center rounded-xl border border-line bg-ink/60 ${feature.color}`}>
                        <Icon width={18} height={18} />
                      </span>
                      <h3 className="mt-4 font-display text-[15px] font-bold text-bone">
                        {feature.title}
                      </h3>
                      <p className="mt-2 text-[13px] leading-relaxed text-muted">{feature.body}</p>
                    </article>
                  </Reveal>
                );
              })}
            </div>

            {/* vinyl + numbers */}
            <Reveal>
              <div className="relative overflow-hidden rounded-3xl border border-line/80 bg-ink/70 p-6">
                <div className="flex items-center gap-6">
                  <div
                    className="vinyl relative h-28 w-28 shrink-0 animate-spin-slow rounded-full"
                    aria-hidden="true"
                  >
                    <span className="absolute inset-[36%] rounded-full bg-ember" />
                    <span className="absolute inset-[47%] rounded-full bg-ink" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-muted">
                      pila técnica
                    </p>
                    <p className="mt-2 text-[13.5px] leading-relaxed text-bone/85">
                      Next.js App Router · React 19 · Three.js (WebGL + shaders propios) · Web Audio
                      API · Tailwind CSS 4 · Drizzle ORM · PostgreSQL · Media Session API.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-5">
                      <div>
                        <p className="font-display text-2xl font-extrabold text-ember">
                          <Counter value={96} />
                        </p>
                        <p className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-muted">
                          bandas 3d
                        </p>
                      </div>
                      <div>
                        <p className="font-display text-2xl font-extrabold text-amber">
                          <Counter value={1400} />
                        </p>
                        <p className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-muted">
                          partículas
                        </p>
                      </div>
                      <div>
                        <p className="font-display text-2xl font-extrabold text-mint">
                          <Counter value={60} />
                          <span className="text-base">fps</span>
                        </p>
                        <p className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-muted">
                          objetivo
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}
