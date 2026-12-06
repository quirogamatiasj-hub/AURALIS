import type { Profile } from "./types";

const KEY = "auralis.profile.v1";

const ADJ = ["Solar", "Nocturno", "Eléctrico", "Nómada", "Vinílico", "Ámbar", "Neón", "Salvaje", "Grave", "Etéreo"];
const NOUN = ["Oyente", "Zorro", "Cuervo", "Farol", "Eco", "Cometa", "Tambor", "Prisma", "Cactus", "Búho"];

function randomId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `u-${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`;
}

export function makeNickname() {
  const a = ADJ[Math.floor(Math.random() * ADJ.length)];
  const n = NOUN[Math.floor(Math.random() * NOUN.length)];
  return `${a}${n}${Math.floor(Math.random() * 90 + 10)}`;
}

export function createProfile(): Profile {
  return {
    id: randomId(),
    nickname: makeNickname(),
    hue: Math.floor(Math.random() * 360),
  };
}

export function loadProfile(): Profile {
  if (typeof window === "undefined") {
    return { id: "server", nickname: "AURALIS", hue: 18 };
  }
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Profile>;
      if (parsed.id && parsed.nickname) {
        return { id: parsed.id, nickname: parsed.nickname, hue: parsed.hue ?? 18 };
      }
    }
  } catch {
    /* ignore */
  }
  const profile = createProfile();
  try {
    window.localStorage.setItem(KEY, JSON.stringify(profile));
  } catch {
    /* ignore */
  }
  return profile;
}

export function saveProfile(profile: Profile) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(profile));
    window.dispatchEvent(new CustomEvent("auralis:profile", { detail: profile }));
  } catch {
    /* ignore */
  }
}
