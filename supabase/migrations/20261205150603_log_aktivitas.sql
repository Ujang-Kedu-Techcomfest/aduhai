CREATE TABLE "log_aktivitas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pelaku_id" uuid,
	"peran" text NOT NULL,
	"tindakan" text NOT NULL,
	"objek_jenis" text NOT NULL,
	"objek_id" uuid,
	"objek_label" text,
	"rincian" jsonb,
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "log_aktivitas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "log_aktivitas_dibuat_pada_idx" ON "log_aktivitas" USING btree ("dibuat_pada" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "log_aktivitas_pelaku_idx" ON "log_aktivitas" USING btree ("pelaku_id","dibuat_pada" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "log_aktivitas_objek_idx" ON "log_aktivitas" USING btree ("objek_jenis","objek_id");--> statement-breakpoint
create or replace function public.log_aktivitas_tolak_ubah() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'log_aktivitas hanya bisa ditambah, tidak bisa diubah atau dihapus';
end;
$$;
--> statement-breakpoint
create trigger log_aktivitas_append_only
before update or delete on public.log_aktivitas
for each row execute function public.log_aktivitas_tolak_ubah();
--> statement-breakpoint
create trigger log_aktivitas_no_truncate
before truncate on public.log_aktivitas
for each statement execute function public.log_aktivitas_tolak_ubah();
