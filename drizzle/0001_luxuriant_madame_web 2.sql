CREATE TABLE "player_data" (
	"user_id" uuid NOT NULL,
	"player" text NOT NULL,
	"kind" text NOT NULL,
	"data" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "player_data_user_id_player_kind_pk" PRIMARY KEY("user_id","player","kind")
);
--> statement-breakpoint
ALTER TABLE "player_data" ADD CONSTRAINT "player_data_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "neon_auth"."user"("id") ON DELETE cascade ON UPDATE no action;