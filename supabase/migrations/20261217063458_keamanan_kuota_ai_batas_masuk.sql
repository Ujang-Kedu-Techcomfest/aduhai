CREATE TABLE "pemakaian_ai" (
	"profil_id" uuid NOT NULL,
	"tanggal" date NOT NULL,
	"jumlah" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "pemakaian_ai_profil_id_tanggal_pk" PRIMARY KEY("profil_id","tanggal")
);
--> statement-breakpoint
ALTER TABLE "pemakaian_ai" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "percobaan_masuk" (
	"kunci" text PRIMARY KEY NOT NULL,
	"gagal" integer DEFAULT 0 NOT NULL,
	"jendela_mulai" timestamp with time zone DEFAULT now() NOT NULL,
	"terkunci_sampai" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "percobaan_masuk" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "pemakaian_ai" ADD CONSTRAINT "pemakaian_ai_profil_id_profil_id_fk" FOREIGN KEY ("profil_id") REFERENCES "public"."profil"("id") ON DELETE cascade ON UPDATE no action;