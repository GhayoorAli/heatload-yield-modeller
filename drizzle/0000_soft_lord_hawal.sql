CREATE TABLE "assumption_sets" (
	"id" serial PRIMARY KEY NOT NULL,
	"building_id" integer,
	"values" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "buildings" (
	"id" integer PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"city_id" integer NOT NULL,
	"construction_band" text NOT NULL,
	"bgf_m2" double precision NOT NULL,
	"floors" integer NOT NULL,
	"aspect_ratio" double precision NOT NULL,
	"roof_area_m2" double precision NOT NULL,
	"window_ratio" double precision NOT NULL,
	"u_values" jsonb NOT NULL,
	"air_change" double precision NOT NULL,
	"heat_recovery" double precision NOT NULL,
	"boiler_efficiency" double precision NOT NULL,
	"design_supply_temp_c" double precision NOT NULL,
	"electricity_kwh_a" double precision NOT NULL,
	"dhw_kwh_a" double precision NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cities" (
	"id" integer PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"lat" double precision NOT NULL,
	"lon" double precision NOT NULL,
	"design_temp_c" double precision NOT NULL,
	"design_temp_source" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "profile_shapes" (
	"name" text NOT NULL,
	"hour_of_year" integer NOT NULL,
	"value" double precision NOT NULL,
	CONSTRAINT "profile_shapes_name_hour_of_year_pk" PRIMARY KEY("name","hour_of_year")
);
--> statement-breakpoint
CREATE TABLE "reference_cases" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"source_url" text NOT NULL,
	"source_citation" text NOT NULL,
	"inputs" jsonb NOT NULL,
	"reference_value" double precision NOT NULL,
	"unit" text NOT NULL,
	"tolerance" double precision NOT NULL
);
--> statement-breakpoint
CREATE TABLE "validation_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reference_case_id" text NOT NULL,
	"engine_value" double precision NOT NULL,
	"deviation" double precision NOT NULL,
	"ok" boolean NOT NULL,
	"model_version" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "weather_hourly" (
	"city_id" integer NOT NULL,
	"hour_of_year" integer NOT NULL,
	"temp_c" double precision NOT NULL,
	"ghi_w_m2" double precision NOT NULL,
	"poa_east_w_m2" double precision NOT NULL,
	"poa_west_w_m2" double precision NOT NULL,
	"east_beam_w_m2" double precision NOT NULL,
	"east_diffuse_w_m2" double precision NOT NULL,
	"west_beam_w_m2" double precision NOT NULL,
	"west_diffuse_w_m2" double precision NOT NULL,
	"wind_m_s" double precision NOT NULL,
	CONSTRAINT "weather_hourly_city_id_hour_of_year_pk" PRIMARY KEY("city_id","hour_of_year")
);
--> statement-breakpoint
ALTER TABLE "assumption_sets" ADD CONSTRAINT "assumption_sets_building_id_buildings_id_fk" FOREIGN KEY ("building_id") REFERENCES "public"."buildings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "buildings" ADD CONSTRAINT "buildings_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "public"."cities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "validation_runs" ADD CONSTRAINT "validation_runs_reference_case_id_reference_cases_id_fk" FOREIGN KEY ("reference_case_id") REFERENCES "public"."reference_cases"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weather_hourly" ADD CONSTRAINT "weather_hourly_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "public"."cities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "assumption_sets_building_idx" ON "assumption_sets" USING btree ("building_id");--> statement-breakpoint
CREATE INDEX "buildings_city_idx" ON "buildings" USING btree ("city_id");--> statement-breakpoint
CREATE INDEX "validation_runs_reference_created_idx" ON "validation_runs" USING btree ("reference_case_id","created_at");