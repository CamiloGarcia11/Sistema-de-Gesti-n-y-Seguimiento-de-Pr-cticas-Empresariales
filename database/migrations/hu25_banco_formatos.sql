-- HU25: Repositorio versionado de formatos oficiales con acceso por rol.
CREATE TABLE IF NOT EXISTS "document_templates" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "code" VARCHAR(60) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "category" VARCHAR(100) NOT NULL,
    "stage" VARCHAR(30) NOT NULL DEFAULT 'GENERAL',
    "version" VARCHAR(30) NOT NULL,
    "file_url" TEXT NOT NULL,
    "storage_path" VARCHAR(255) NOT NULL,
    "storage_provider" VARCHAR(20) NOT NULL,
    "original_name" VARCHAR(255) NOT NULL,
    "file_size" INTEGER NOT NULL,
    "mime_type" VARCHAR(150) NOT NULL,
    "allowed_roles" "Role"[] NOT NULL DEFAULT '{}'::"Role"[],
    "is_public" BOOLEAN NOT NULL DEFAULT FALSE,
    "is_active" BOOLEAN NOT NULL DEFAULT TRUE,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT "uq_document_templates_code_version" UNIQUE ("code", "version"),
    CONSTRAINT "chk_document_templates_file_size" CHECK ("file_size" > 0 AND "file_size" <= 15728640)
);

CREATE INDEX IF NOT EXISTS "idx_document_templates_category_stage_active"
    ON "document_templates"("category", "stage", "is_active");
CREATE UNIQUE INDEX IF NOT EXISTS "uq_document_templates_active_code"
    ON "document_templates"("code")
    WHERE "is_active" = TRUE;
