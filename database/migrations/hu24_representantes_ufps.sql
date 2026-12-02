-- HU24: Catálogo histórico de representantes institucionales UFPS.
CREATE TABLE IF NOT EXISTS "university_representatives" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "full_name" VARCHAR(200) NOT NULL,
    "document_type" VARCHAR(30) NOT NULL,
    "document_number" VARCHAR(50) NOT NULL,
    "position_title" VARCHAR(200) NOT NULL,
    "resolution_number" VARCHAR(100) NOT NULL,
    "support_document_url" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT TRUE,
    "is_primary" BOOLEAN NOT NULL DEFAULT FALSE,
    "start_date" DATE NOT NULL,
    "end_date" DATE,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT "chk_university_representatives_dates"
        CHECK ("end_date" IS NULL OR "end_date" >= "start_date")
);

CREATE INDEX IF NOT EXISTS "idx_university_representatives_active_dates"
    ON "university_representatives"("is_active", "start_date", "end_date");
CREATE INDEX IF NOT EXISTS "idx_university_representatives_full_name"
    ON "university_representatives"("full_name");
CREATE UNIQUE INDEX IF NOT EXISTS "uq_university_representatives_primary_active"
    ON "university_representatives"("is_primary")
    WHERE "is_primary" = TRUE AND "is_active" = TRUE;

ALTER TABLE "agreements"
    ADD COLUMN IF NOT EXISTS "university_representative_id" UUID,
    ADD COLUMN IF NOT EXISTS "university_representative_snapshot" JSONB;

DO $$ BEGIN
    ALTER TABLE "agreements"
        ADD CONSTRAINT "fk_agreements_university_representative"
        FOREIGN KEY ("university_representative_id")
        REFERENCES "university_representatives"("id")
        ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS "idx_agreements_university_representative_id"
    ON "agreements"("university_representative_id");
