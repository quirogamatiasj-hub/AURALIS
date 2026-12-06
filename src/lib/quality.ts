import type { Source } from "./types";

export interface AudioQuality {
  presetId: string;
  /** five band gains in dB, low → high */
  bands: number[];
  /** pre-amp trim, 0.5 – 1.6 */
  gain: number;
  /** dynamic compressor (loudness normaliser) */
  normalize: boolean;
  /** downmix to a single channel (phone speakers) */
  mono: boolean;
  /** preferred catalogue: full tracks, previews or automatic */
  source: Source | "auto";
}

export const EQ_BANDS: {
  freq: number;
  type: BiquadFilterType;
  label: string;
  q?: number;
}[] = [
  { freq: 80, type: "lowshelf", label: "80 Hz" },
  { freq: 250, type: "peaking", label: "250 Hz", q: 1 },
  { freq: 1000, type: "peaking", label: "1 kHz", q: 1 },
  { freq: 4000, type: "peaking", label: "4 kHz", q: 1.2 },
  { freq: 12000, type: "highshelf", label: "12 kHz" },
];

export interface Preset extends AudioQuality {
  id: string;
  name: string;
  hint: string;
}

export const PRESETS: Preset[] = [
  {
    id: "flat",
    name: "Plano",
    hint: "Señal directa, sin colorear",
    presetId: "flat",
    bands: [0, 0, 0, 0, 0],
    gain: 1,
    normalize: false,
    mono: false,
    source: "auto",
  },
  {
    id: "bass",
    name: "Graves+",
    hint: "Altavoz de móvil o auriculares pequeños",
    presetId: "bass",
    bands: [6, 2, 0, 0, 1],
    gain: 1.05,
    normalize: true,
    mono: false,
    source: "auto",
  },
  {
    id: "vocal",
    name: "Voces",
    hint: "Realza la voz y el detalle medio",
    presetId: "vocal",
    bands: [-2, -1, 3, 2, 0],
    gain: 1,
    normalize: true,
    mono: false,
    source: "auto",
  },
  {
    id: "bright",
    name: "Brillo",
    hint: "Abre agudos y aire",
    presetId: "bright",
    bands: [0, 0, 1, 3, 5],
    gain: 1,
    normalize: false,
    mono: false,
    source: "auto",
  },
  {
    id: "night",
    name: "Nocturno",
    hint: "Comprime el rango dinámico",
    presetId: "night",
    bands: [2, 0, 0, 0, -2],
    gain: 0.85,
    normalize: true,
    mono: false,
    source: "auto",
  },
  {
    id: "phone",
    name: "Altavoz móvil",
    hint: "Mono + recorte de graves para el altavoz",
    presetId: "phone",
    bands: [-5, -2, 2, 3, 1],
    gain: 1.15,
    normalize: true,
    mono: true,
    source: "auto",
  },
];

export const DEFAULT_QUALITY: AudioQuality = PRESETS[0];

export const QUALITY_KEY = "auralis.quality.v1";

export function loadQuality(): AudioQuality {
  if (typeof window === "undefined") return DEFAULT_QUALITY;
  try {
    const raw = window.localStorage.getItem(QUALITY_KEY);
    if (!raw) return DEFAULT_QUALITY;
    const parsed = JSON.parse(raw) as Partial<AudioQuality>;
    return {
      presetId: parsed.presetId ?? DEFAULT_QUALITY.presetId,
      bands:
        Array.isArray(parsed.bands) && parsed.bands.length === EQ_BANDS.length
          ? parsed.bands.map((b) => clampGain(Number(b)))
          : DEFAULT_QUALITY.bands,
      gain: clampGainValue(parsed.gain),
      normalize: Boolean(parsed.normalize),
      mono: Boolean(parsed.mono),
      source: parsed.source === "deezer" || parsed.source === "audius" ? parsed.source : "auto",
    };
  } catch {
    return DEFAULT_QUALITY;
  }
}

export function saveQuality(quality: AudioQuality) {
  try {
    window.localStorage.setItem(QUALITY_KEY, JSON.stringify(quality));
  } catch {
    /* ignore */
  }
}

export function clampGain(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(-12, Math.min(12, value));
}

function clampGainValue(value: unknown) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 1;
  return Math.max(0.4, Math.min(1.8, n));
}
