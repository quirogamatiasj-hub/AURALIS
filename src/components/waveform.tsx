"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "./motion";

interface WaveformProps {
  getBands: () => Float32Array | null;
  playing: boolean;
  className?: string;
  bars?: number;
  mirrored?: boolean;
}

/** Lightweight 2D spectrum used in the player bar and section headers. */
export function Waveform({
  getBands,
  playing,
  className = "",
  bars = 48,
  mirrored = true,
}: WaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reduced = useReducedMotion();
  const stateRef = useRef({ getBands, playing });
  stateRef.current = { getBands, playing };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let time = 0;
    const fallback = new Float32Array(bars);
    const smoothValues = new Float32Array(bars);

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width * ratio));
      canvas.height = Math.max(1, Math.floor(rect.height * ratio));
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const draw = () => {
      raf = requestAnimationFrame(draw);
      time += 0.016;
      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      ctx.clearRect(0, 0, w, h);

      const bands = stateRef.current.getBands();
      let sum = 0;
      if (bands) for (let i = 0; i < bands.length; i++) sum += bands[i];
      const silent = !bands || sum < 0.6;

      for (let i = 0; i < bars; i++) {
        let value: number;
        if (silent) {
          const t = i / bars;
          value =
            (Math.abs(Math.sin(time * 1.6 + i * 0.42)) * 0.5 +
              Math.abs(Math.sin(time * 0.9 + i * 0.17)) * 0.35) *
            (stateRef.current.playing ? 0.85 : 0.25) *
            (1 - t * 0.35);
          fallback[i] = value;
        } else {
          const srcIndex = Math.floor(Math.pow(i / bars, 1.6) * (bands as Float32Array).length);
          value = (bands as Float32Array)[Math.min(srcIndex, (bands as Float32Array).length - 1)];
        }
        smoothValues[i] += (value - smoothValues[i]) * 0.22;
      }

      const gap = 2;
      const barWidth = Math.max(1.5, (w - gap * (bars - 1)) / bars);
      for (let i = 0; i < bars; i++) {
        const v = Math.max(0.03, smoothValues[i]);
        const x = i * (barWidth + gap);
        const gradient = ctx.createLinearGradient(0, 0, 0, h);
        gradient.addColorStop(0, "#ffc24b");
        gradient.addColorStop(0.55, "#ff5a2c");
        gradient.addColorStop(1, "#ff2d6f");
        ctx.fillStyle = gradient;
        if (mirrored) {
          const barHeight = v * h * 0.48;
          ctx.fillRect(x, h / 2 - barHeight, barWidth, barHeight * 2);
        } else {
          const barHeight = v * h * 0.92;
          ctx.fillRect(x, h - barHeight, barWidth, barHeight);
        }
      }
    };

    if (reduced) {
      const rect = canvas.getBoundingClientRect();
      ctx.clearRect(0, 0, rect.width, rect.height);
      for (let i = 0; i < bars; i++) {
        ctx.fillStyle = i % 3 === 0 ? "#ff5a2c" : "#2a2a33";
        ctx.fillRect(i * ((rect.width - 2 * (bars - 1)) / bars + 2), rect.height * 0.3, 2, rect.height * 0.4);
      }
    } else {
      draw();
    }

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [bars, mirrored, reduced]);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
