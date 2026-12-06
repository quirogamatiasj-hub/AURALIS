"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { getSnapshot, postSocial, trackMeta } from "./api";
import { loadProfile, saveProfile as persistProfile } from "./identity";
import type {
  AccountView,
  CommentItem,
  Identity,
  Profile,
  ProvidersStatus,
  RatingAggregate,
  SocialSnapshot,
  Track,
} from "./types";

export interface TrackSocial {
  loaded: boolean;
  liked: boolean;
  saved: boolean;
  likes: number;
  saves: number;
  plays: number;
  myRating: number;
  aggregate: RatingAggregate;
  comments: CommentItem[];
}

const EMPTY: TrackSocial = {
  loaded: false,
  liked: false,
  saved: false,
  likes: 0,
  saves: 0,
  plays: 0,
  myRating: 0,
  aggregate: { count: 0, average: 0, distribution: [0, 0, 0, 0, 0] },
  comments: [],
};

export interface Toast {
  id: number;
  message: string;
  tone: "ok" | "warn" | "info";
}

interface StoreValue {
  profile: Profile;
  updateProfile: (patch: Partial<Profile>) => void;
  account: AccountView | null;
  identity: Identity;
  providers: ProvidersStatus | null;
  authReady: boolean;
  signInWith: (provider: "google" | "apple") => boolean;
  signInAsGuest: () => Promise<void>;
  signOut: () => Promise<void>;
  social: (trackId: string) => TrackSocial;
  loadSocial: (track: Track, force?: boolean) => Promise<void>;
  toggleLike: (track: Track) => Promise<void>;
  toggleSave: (track: Track) => Promise<void>;
  rate: (track: Track, stars: number) => Promise<void>;
  publishComment: (track: Track, body: string, parentId?: string | null) => Promise<CommentItem | null>;
  likeComment: (track: Track, commentId: string) => Promise<void>;
  deleteComment: (track: Track, commentId: string) => Promise<void>;
  mutate: (trackId: string, fn: (prev: TrackSocial) => TrackSocial) => void;
  toasts: Toast[];
  notify: (message: string, tone?: Toast["tone"]) => void;
  dismiss: (id: number) => void;
  bumpPlay: (trackId: string) => void;
}

const StoreContext = createContext<StoreValue | null>(null);

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore debe usarse dentro de <StoreProvider>");
  return ctx;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile>({ id: "", nickname: "", hue: 18 });
  const [account, setAccount] = useState<AccountView | null>(null);
  const [providers, setProviders] = useState<ProvidersStatus | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const accountRef = useRef<AccountView | null>(null);
  accountRef.current = account;
  const [data, setData] = useState<Record<string, TrackSocial>>({});
  const [toasts, setToasts] = useState<Toast[]>([]);
  const inFlight = useRef<Set<string>>(new Set());
  const toastId = useRef(0);
  const profileRef = useRef(profile);
  profileRef.current = profile;

  const identity: Identity = useMemo(
    () => ({
      id: account?.id || profile.id,
      nickname: account?.nickname || profile.nickname || "Oyente",
      hue: account?.hue ?? profile.hue ?? 18,
      avatarUrl: account?.avatarUrl ?? null,
      provider: (account?.provider as Identity["provider"]) ?? "guest",
      email: account?.email ?? null,
    }),
    [account, profile],
  );
  const identityRef = useRef(identity);
  identityRef.current = identity;

  useEffect(() => {
    const loaded = loadProfile();
    setProfile(loaded);
    profileRef.current = loaded;
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch("/api/auth/session", { cache: "no-store" });
        const data = res.ok
          ? ((await res.json()) as { account: AccountView | null; providers: ProvidersStatus })
          : null;
        if (cancelled) return;
        if (data?.providers) setProviders(data.providers);
        if (data?.account) {
          setAccount(data.account);
          return;
        }
        // no session yet → register this device as a guest account
        const guestRes = await fetch("/api/auth/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            guestId: loaded.id,
            nickname: loaded.nickname,
            hue: loaded.hue,
          }),
        });
        const guestData = guestRes.ok
          ? ((await guestRes.json()) as { account?: AccountView })
          : null;
        if (!cancelled && guestData?.account) setAccount(guestData.account);
      } catch {
        /* offline: the local identity keeps working */
      } finally {
        if (!cancelled) {
          setAuthReady(true);
          void postSocial({
            action: "profile",
            userId: loaded.id,
            nickname: loaded.nickname,
            hue: loaded.hue,
          }).catch(() => {});
        }
      }
    })();

    const onProfile = (event: Event) => {
      const detail = (event as CustomEvent<Profile>).detail;
      if (detail) setProfile(detail);
    };
    window.addEventListener("auralis:profile", onProfile);
    return () => {
      cancelled = true;
      window.removeEventListener("auralis:profile", onProfile);
    };
  }, []);


  const currentUserId = useCallback(
    () => accountRef.current?.id || profileRef.current.id || "",
    [],
  );

  const notify = useCallback((message: string, tone: Toast["tone"] = "ok") => {
    const id = ++toastId.current;
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  /* OAuth return: ?cuenta=google&fusion=12 */
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const provider = params.get("cuenta");
    if (!provider) return;
    const merged = Number(params.get("fusion") || "0");
    const failure = params.get("auth");
    window.setTimeout(() => {
      if (failure && failure !== "cancelado") {
        notify(`No se pudo iniciar sesión: ${decodeURIComponent(failure)}`, "warn");
      } else if (failure === "cancelado") {
        notify("Inicio de sesión cancelado", "info");
      } else {
        notify(
          merged > 0
            ? `Sesión iniciada con ${provider} · ${merged} elementos fusionados`
            : `Sesión iniciada con ${provider}`,
          "ok",
        );
      }
    }, 700);
    params.delete("cuenta");
    params.delete("fusion");
    params.delete("auth");
    const qs = params.toString();
    window.history.replaceState(
      {},
      "",
      `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`,
    );
  }, [notify]);

  const mutate = useCallback((trackId: string, fn: (prev: TrackSocial) => TrackSocial) => {
    setData((prev) => ({ ...prev, [trackId]: fn(prev[trackId] ?? EMPTY) }));
  }, []);

  const social = useCallback((trackId: string) => data[trackId] ?? EMPTY, [data]);

  const applySnapshot = useCallback((trackId: string, snapshot: SocialSnapshot) => {
    setData((prev) => ({
      ...prev,
      [trackId]: {
        loaded: true,
        liked: snapshot.liked,
        saved: snapshot.saved,
        likes: snapshot.likes,
        saves: snapshot.saves,
        plays: snapshot.plays,
        myRating: snapshot.myRating,
        aggregate: snapshot.aggregate,
        comments: snapshot.comments,
      },
    }));
  }, []);

  const loadSocial = useCallback(
    async (track: Track, force = false) => {
      const uid = currentUserId();
      if (!uid) return;
      const key = `${track.id}:${force ? "f" : "n"}`;
      if (inFlight.current.has(key)) return;
      inFlight.current.add(key);
      try {
        const snapshot = await getSnapshot(track.id, uid);
        applySnapshot(track.id, snapshot);
      } catch {
        mutate(track.id, (prev) => ({ ...prev, loaded: prev.loaded }));
      } finally {
        inFlight.current.delete(key);
      }
    },
    [applySnapshot, currentUserId, mutate],
  );

  const toggleLike = useCallback(
    async (track: Track) => {
      const uid = currentUserId();
      if (!uid) return;
      const current = data[track.id] ?? EMPTY;
      mutate(track.id, (prev) => ({
        ...prev,
        liked: !prev.liked,
        likes: Math.max(0, prev.likes + (prev.liked ? -1 : 1)),
      }));
      try {
        const result = await postSocial<{ active: boolean; count: number }>({
          action: "react",
          userId: uid,
          trackId: track.id,
          kind: "like",
          track: trackMeta(track),
        });
        mutate(track.id, (prev) => ({ ...prev, liked: result.active, likes: result.count }));
        notify(result.active ? `Te gusta "${track.title}"` : "Quitaste tu me gusta", result.active ? "ok" : "info");
      } catch {
        mutate(track.id, () => current);
        notify("No se pudo registrar tu me gusta", "warn");
      }
    },
    [currentUserId, data, mutate, notify],
  );

  const toggleSave = useCallback(
    async (track: Track) => {
      const uid = currentUserId();
      if (!uid) return;
      const current = data[track.id] ?? EMPTY;
      mutate(track.id, (prev) => ({
        ...prev,
        saved: !prev.saved,
        saves: Math.max(0, prev.saves + (prev.saved ? -1 : 1)),
      }));
      try {
        const result = await postSocial<{ active: boolean; count: number }>({
          action: "react",
          userId: uid,
          trackId: track.id,
          kind: "save",
          track: trackMeta(track),
        });
        mutate(track.id, (prev) => ({ ...prev, saved: result.active, saves: result.count }));
        notify(
          result.active ? `Guardada en tu biblioteca` : "Quitada de tu biblioteca",
          result.active ? "ok" : "info",
        );
      } catch {
        mutate(track.id, () => current);
        notify("No se pudo guardar la pista", "warn");
      }
    },
    [currentUserId, data, mutate, notify],
  );

  const rate = useCallback(
    async (track: Track, stars: number) => {
      const uid = currentUserId();
      if (!uid) return;
      const previous = data[track.id]?.myRating ?? 0;
      mutate(track.id, (prev) => ({ ...prev, myRating: stars }));
      try {
        const result = await postSocial<{ myRating: number; aggregate: RatingAggregate }>({
          action: "rate",
          userId: uid,
          trackId: track.id,
          stars,
          track: trackMeta(track),
        });
        mutate(track.id, (prev) => ({
          ...prev,
          myRating: result.myRating,
          aggregate: result.aggregate,
        }));
        notify(
          stars === 0 ? "Valoración eliminada" : `Calificaste con ${stars}★`,
          "ok",
        );
      } catch {
        mutate(track.id, (prev) => ({ ...prev, myRating: previous }));
        notify("No se pudo guardar la valoración", "warn");
      }
    },
    [currentUserId, data, mutate, notify],
  );

  const publishComment = useCallback(
    async (track: Track, body: string, parentId?: string | null) => {
      const uid = currentUserId();
      if (!uid || !body.trim()) return null;
      try {
        const comment = await postSocial<CommentItem>({
          action: "comment",
          userId: uid,
          nickname: identityRef.current.nickname,
          hue: identityRef.current.hue,
          trackId: track.id,
          parentId: parentId ?? null,
          body,
          track: trackMeta(track),
        });
        mutate(track.id, (prev) => ({ ...prev, comments: [comment, ...prev.comments] }));
        notify(parentId ? "Respuesta publicada" : "Comentario publicado", "ok");
        return comment;
      } catch {
        notify("No se pudo publicar el comentario", "warn");
        return null;
      }
    },
    [currentUserId, mutate, notify],
  );

  const likeComment = useCallback(
    async (track: Track, commentId: string) => {
      const uid = currentUserId();
      if (!uid) return;
      mutate(track.id, (prev) => ({
        ...prev,
        comments: prev.comments.map((c) =>
          c.id === commentId
            ? { ...c, likedByMe: !c.likedByMe, likes: Math.max(0, c.likes + (c.likedByMe ? -1 : 1)) }
            : c,
        ),
      }));
      try {
        const result = await postSocial<{ liked: boolean; likes: number }>({
          action: "commentLike",
          userId: uid,
          commentId,
        });
        mutate(track.id, (prev) => ({
          ...prev,
          comments: prev.comments.map((c) =>
            c.id === commentId ? { ...c, likedByMe: result.liked, likes: result.likes } : c,
          ),
        }));
      } catch {
        notify("No se pudo votar el comentario", "warn");
      }
    },
    [currentUserId, mutate, notify],
  );

  const deleteComment = useCallback(
    async (track: Track, commentId: string) => {
      const uid = currentUserId();
      if (!uid) return;
      try {
        await postSocial({ action: "commentDelete", userId: uid, commentId });
        mutate(track.id, (prev) => ({
          ...prev,
          comments: prev.comments.filter((c) => c.id !== commentId && c.parentId !== commentId),
        }));
        notify("Comentario eliminado", "info");
      } catch (error) {
        const message = error instanceof Error ? error.message : "No se pudo eliminar";
        notify(message, "warn");
      }
    },
    [currentUserId, mutate, notify],
  );

  const bumpPlay = useCallback((trackId: string) => {
    mutate(trackId, (prev) => ({ ...prev, plays: prev.plays + 1 }));
  }, [mutate]);

  const signInWith = useCallback(
    (provider: "google" | "apple") => {
      const status = providers?.[provider];
      if (!status?.configured) {
        notify(
          `${provider === "google" ? "Google" : "Apple"} no está configurado en este servidor`,
          "warn",
        );
        return false;
      }
      window.location.href = `/api/auth/${provider}?guest=${encodeURIComponent(
        profileRef.current.id,
      )}`;
      return true;
    },
    [providers, notify],
  );

  const signInAsGuest = useCallback(async () => {
    const local = profileRef.current;
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guestId: local.id,
          nickname: local.nickname,
          hue: local.hue,
        }),
      });
      const data = res.ok ? ((await res.json()) as { account?: AccountView }) : null;
      if (data?.account) {
        setAccount(data.account);
        notify("Cuenta de oyente activa en este dispositivo", "ok");
      }
    } catch {
      notify("Sin conexión con el servidor de cuentas", "warn");
    }
  }, [notify]);

  const signOut = useCallback(async () => {
    try {
      await fetch("/api/auth/session", { method: "DELETE" });
    } catch {
      /* ignore */
    }
    setAccount(null);
    notify("Sesión cerrada. Tu biblioteca quedó en la cuenta anterior.", "info");
  }, [notify]);

  const updateProfile = useCallback((patch: Partial<Profile>) => {
    setProfile((prev) => {
      const next = { ...prev, ...patch };
      persistProfile(next);
      void postSocial({
        action: "profile",
        userId: next.id,
        nickname: next.nickname,
        hue: next.hue,
      }).catch(() => {});
      return next;
    });
  }, []);

  const value = useMemo<StoreValue>(
    () => ({
      profile,
      updateProfile,
      account,
      identity,
      providers,
      authReady,
      signInWith,
      signInAsGuest,
      signOut,
      social,
      loadSocial,
      toggleLike,
      toggleSave,
      rate,
      publishComment,
      likeComment,
      deleteComment,
      mutate,
      toasts,
      notify,
      dismiss,
      bumpPlay,
    }),
    [
      profile, updateProfile, account, identity, providers, authReady, signInWith,
      signInAsGuest, signOut, social, loadSocial, toggleLike, toggleSave, rate,
      publishComment, likeComment, deleteComment, mutate, toasts, notify, dismiss, bumpPlay,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
