export type Source = "audius" | "deezer";

export interface Track {
  /** Stable key used across the whole app + database: "<source>:<remoteId>" */
  id: string;
  source: Source;
  remoteId: string;
  title: string;
  artist: string;
  artwork: string;
  genre: string;
  duration: number;
  /** extra info shown in the "información" panel */
  album?: string;
  plays?: number;
  likes?: number;
  released?: string;
  bpm?: number | null;
  explicit?: boolean;
}

export interface CommentItem {
  id: string;
  userId: string;
  nickname: string;
  hue: number;
  trackId: string;
  trackTitle?: string;
  trackArtist?: string;
  artwork?: string | null;
  parentId: string | null;
  body: string;
  seed: number;
  likes: number;
  likedByMe: boolean;
  createdAt: string;
}

export interface RatingAggregate {
  count: number;
  average: number;
  distribution: number[]; // index 0 => 1 star
}

export interface SocialSnapshot {
  trackId: string;
  aggregate: RatingAggregate;
  myRating: number;
  liked: boolean;
  saved: boolean;
  likes: number;
  saves: number;
  plays: number;
  comments: CommentItem[];
}

export interface Profile {
  id: string;
  nickname: string;
  hue: number;
}

export interface AccountView {
  id: string;
  provider: string; // google | apple | guest
  email: string | null;
  nickname: string;
  avatarUrl: string | null;
  hue: number;
  prefs: import("./quality").AudioQuality | null;
  createdAt: string;
}

export interface ProviderStatus {
  configured: boolean;
  redirectUri: string;
  needs: string[];
  hint?: string;
}

export interface ProvidersStatus {
  google: ProviderStatus;
  apple: ProviderStatus;
}

export interface Identity {
  id: string;
  nickname: string;
  hue: number;
  avatarUrl: string | null;
  provider: "google" | "apple" | "guest";
  email: string | null;
}

export const GENRES = [
  "Todo",
  "Electronic",
  "House",
  "Techno",
  "Trance",
  "Drum & Bass",
  "Hip-Hop/Rap",
  "Trap",
  "Reggaeton",
  "Pop",
  "Rock",
  "Metal",
  "Alternative",
  "Indie",
  "Jazz",
  "Ambient",
  "World",
  "Soundtrack",
] as const;

export type Genre = (typeof GENRES)[number];
