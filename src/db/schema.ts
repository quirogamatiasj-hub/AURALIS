import {
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/** Listeners / local identities. The id is generated in the browser. */
export const profiles = pgTable("profiles", {
  id: text("id").primaryKey(),
  nickname: text("nickname").notNull(),
  hue: integer("hue").notNull().default(18),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Denormalised cache of every track the community interacted with. */
export const tracks = pgTable(
  "tracks",
  {
    id: text("id").primaryKey(), // "audius:<id>" | "deezer:<id>"
    source: text("source").notNull(),
    remoteId: text("remote_id").notNull(),
    title: text("title").notNull(),
    artist: text("artist").notNull(),
    artwork: text("artwork"),
    genre: text("genre"),
    duration: integer("duration").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("tracks_remote_idx").on(t.source, t.remoteId)],
);

/** "Me gusta" (kind = like) and "Guardado" (kind = save). */
export const reactions = pgTable(
  "reactions",
  {
    userId: text("user_id").notNull(),
    trackId: text("track_id").notNull(),
    kind: text("kind").notNull(), // like | save
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.trackId, t.kind] })],
);

/** 1-5 star rating, one per listener per track. */
export const ratings = pgTable(
  "ratings",
  {
    userId: text("user_id").notNull(),
    trackId: text("track_id").notNull(),
    stars: integer("stars").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.trackId] })],
);

export const comments = pgTable("comments", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  nickname: text("nickname").notNull(),
  hue: integer("hue").notNull().default(18),
  trackId: text("track_id").notNull(),
  parentId: text("parent_id"),
  body: text("body").notNull(),
  seed: integer("seed").notNull().default(0), // 1 = demo comment from the community seed
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const commentLikes = pgTable(
  "comment_likes",
  {
    commentId: text("comment_id").notNull(),
    userId: text("user_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.commentId, t.userId] })],
);

/** Play history / play counter. */
export const plays = pgTable("plays", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  trackId: text("track_id").notNull(),
  seconds: integer("seconds").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Accounts: Google, Apple (Sign in with Apple) or local guest. */
export const accounts = pgTable(
  "accounts",
  {
    id: text("id").primaryKey(),
    provider: text("provider").notNull(), // google | apple | guest
    providerUserId: text("provider_user_id"),
    email: text("email"),
    emailVerified: integer("email_verified").notNull().default(0),
    nickname: text("nickname").notNull(),
    avatarUrl: text("avatar_url"),
    hue: integer("hue").notNull().default(18),
    guestId: text("guest_id"),
    prefs: jsonb("prefs"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("accounts_provider_uid_idx").on(t.provider, t.providerUserId)],
);

/** Aggregate play counter per track (kept in sync with `plays`). */
export const trackStats = pgTable("track_stats", {
  trackId: text("track_id").primaryKey(),
  plays: integer("plays").notNull().default(0),
  seconds: real("seconds").notNull().default(0),
});
