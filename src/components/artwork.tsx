"use client";

import { useState } from "react";
import { initials } from "@/lib/format";
import type { Track } from "@/lib/types";

export function Artwork({
  track,
  className = "",
  imgClassName = "",
  priority = false,
}: {
  track: Track | null;
  className?: string;
  imgClassName?: string;
  priority?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const src = track?.artwork && !failed ? track.artwork : "";
  const label = track ? `${track.title} — ${track.artist}` : "Sin pista";

  return (
    <div
      className={`relative overflow-hidden bg-panel-2 ${className}`}
      style={{ perspective: "800px" }}
      aria-label={label}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={`Portada de ${label}`}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          onError={() => setFailed(true)}
          className={`h-full w-full object-cover ${imgClassName}`}
        />
      ) : (
        <div
          className="flex h-full w-full items-center justify-center"
          style={{
            background:
              "conic-gradient(from 210deg at 40% 35%, #2a1109, #ff5a2c 28%, #ffc24b 46%, #123c34 68%, #0d0d11 92%)",
          }}
        >
          <span className="font-display text-2xl font-extrabold tracking-tight text-ink/85">
            {initials(track?.artist || "AURALIS")}
          </span>
        </div>
      )}
    </div>
  );
}
