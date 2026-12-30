CREATE TABLE "replays" (
	"game_id" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"map_name" text NOT NULL,
	"team_mode" integer NOT NULL,
	"duration" integer NOT NULL,
	"winning_team_id" integer DEFAULT 0 NOT NULL,
	"players" json NOT NULL,
	"size" integer NOT NULL,
	"data" "bytea"
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "password_hash" text;--> statement-breakpoint
CREATE INDEX "idx_replays_created_at" ON "replays" USING btree ("created_at");