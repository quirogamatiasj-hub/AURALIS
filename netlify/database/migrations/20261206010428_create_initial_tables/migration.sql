CREATE TABLE "accounts" (
	"id" text PRIMARY KEY,
	"provider" text NOT NULL,
	"provider_user_id" text,
	"email" text,
	"email_verified" integer DEFAULT 0 NOT NULL,
	"nickname" text NOT NULL,
	"avatar_url" text,
	"hue" integer DEFAULT 18 NOT NULL,
	"guest_id" text,
	"prefs" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_login_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "comment_likes" (
	"comment_id" text,
	"user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "comment_likes_pkey" PRIMARY KEY("comment_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "comments" (
	"id" text PRIMARY KEY,
	"user_id" text NOT NULL,
	"nickname" text NOT NULL,
	"hue" integer DEFAULT 18 NOT NULL,
	"track_id" text NOT NULL,
	"parent_id" text,
	"body" text NOT NULL,
	"seed" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "plays" (
	"id" text PRIMARY KEY,
	"user_id" text NOT NULL,
	"track_id" text NOT NULL,
	"seconds" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "profiles" (
	"id" text PRIMARY KEY,
	"nickname" text NOT NULL,
	"hue" integer DEFAULT 18 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ratings" (
	"user_id" text,
	"track_id" text,
	"stars" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ratings_pkey" PRIMARY KEY("user_id","track_id")
);
--> statement-breakpoint
CREATE TABLE "reactions" (
	"user_id" text,
	"track_id" text,
	"kind" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reactions_pkey" PRIMARY KEY("user_id","track_id","kind")
);
--> statement-breakpoint
CREATE TABLE "track_stats" (
	"track_id" text PRIMARY KEY,
	"plays" integer DEFAULT 0 NOT NULL,
	"seconds" real DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tracks" (
	"id" text PRIMARY KEY,
	"source" text NOT NULL,
	"remote_id" text NOT NULL,
	"title" text NOT NULL,
	"artist" text NOT NULL,
	"artwork" text,
	"genre" text,
	"duration" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "accounts_provider_uid_idx" ON "accounts" ("provider","provider_user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "tracks_remote_idx" ON "tracks" ("source","remote_id");