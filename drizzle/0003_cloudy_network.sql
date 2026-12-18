CREATE TABLE "traffic" (
	"day" date NOT NULL,
	"route" text NOT NULL,
	"views" integer DEFAULT 0 NOT NULL,
	"visits" integer DEFAULT 0 NOT NULL,
	"signed_in" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "traffic_day_route_pk" PRIMARY KEY("day","route")
);
--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "is_admin" boolean DEFAULT false NOT NULL;