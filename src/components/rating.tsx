"use client";

import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import type { Track } from "@/lib/types";
import { StarIcon } from "./icons";

export function Stars({
  value,
  onRate,
  size = 18,
  label,
}: {
  value: number;
  onRate?: (stars: number) => void;
  size?: number;
  label?: string;
}) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div
      className="inline-flex items-center gap-0.5"
      role={onRate ? "radiogroup" : "img"}
      aria-label={label || `Valoración ${value.toFixed(1)} de 5`}
      onMouseLeave={() => setHover(0)}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= Math.round(shown);
        return onRate ? (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={Math.round(value) === star}
            aria-label={`${star} estrella${star > 1 ? "s" : ""}`}
            onMouseEnter={() => setHover(star)}
            onFocus={() => setHover(star)}
            onBlur={() => setHover(0)}
            onClick={() => onRate(star === value ? 0 : star)}
            className="group/star rounded p-0.5 text-amber/70 transition-transform duration-200 hover:scale-125 hover:text-amber focus:outline-none focus-visible:ring-2 focus-visible:ring-ember/60 active:scale-95"
          >
            <StarIcon
              width={size}
              height={size}
              filled={filled}
              className={filled ? "text-amber" : "text-line"}
            />
          </button>
        ) : (
          <StarIcon
            key={star}
            width={size}
            height={size}
            filled={filled}
            className={filled ? "text-amber" : "text-line"}
          />
        );
      })}
    </div>
  );
}

export function RatingPanel({ track }: { track: Track | null }) {
  const { social, loadSocial, rate, profile } = useStore();
  const state = track ? social(track.id) : null;

  useEffect(() => {
    if (track && profile.id) void loadSocial(track);
  }, [track, profile.id, loadSocial]);

  if (!track || !state) return null;
  const total = state.aggregate.count || 1;

  return (
    <div className="panel rounded-2xl p-5">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-muted">
            Califica esta canción
          </p>
          <div className="mt-2 flex items-center gap-3">
            <span className="font-display text-4xl font-extrabold leading-none text-bone">
              {state.aggregate.average.toFixed(1)}
            </span>
            <div>
              <Stars value={state.aggregate.average} size={14} />
              <p className="mt-1 font-mono text-[11px] text-muted">
                {state.aggregate.count} valoración{state.aggregate.count === 1 ? "" : "es"}
              </p>
            </div>
          </div>
        </div>
        <div className="text-right">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">Tu nota</p>
          <Stars
            value={state.myRating}
            size={22}
            onRate={(stars) => void rate(track, stars)}
            label="Tu calificación"
          />
        </div>
      </div>

      <div className="mt-5 space-y-1.5">
        {[5, 4, 3, 2, 1].map((star) => {
          const count = state.aggregate.distribution[star - 1] ?? 0;
          const pct = Math.round((count / total) * 100);
          return (
            <div key={star} className="flex items-center gap-3">
              <span className="w-8 font-mono text-[11px] text-muted">{star}★</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line/70">
                <div
                  className="h-full rounded-full transition-[width] duration-700 ease-out"
                  style={{
                    width: `${pct}%`,
                    background: `linear-gradient(90deg, #ff5a2c, #ffc24b ${40 + pct / 2}%)`,
                  }}
                />
              </div>
              <span className="w-8 text-right font-mono text-[11px] text-muted">{count}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
