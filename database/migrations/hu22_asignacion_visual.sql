-- ==============================================================================
-- SIGETRAP - Migración SQL: HU22 - Panel Interactivo de Asignación Visual
-- (Skills Técnicas/Humanas y Cupo Máximo Estricto de 3 Practicantes por Empresa)
-- ==============================================================================

-- 1. Tabla de perfiles de competencias técnicas y humanas del estudiante
CREATE TABLE IF NOT EXISTS "student_skill_profiles" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL UNIQUE REFERENCES "users"("id") ON DELETE CASCADE,
    "technical_skills" TEXT[] NOT NULL DEFAULT '{}',
    "soft_skills" TEXT[] NOT NULL DEFAULT '{}',
    "languages" TEXT[] NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "idx_student_skill_profiles_user_id"
    ON "student_skill_profiles"("user_id");

DO $$ BEGIN
    CREATE TRIGGER update_student_skill_profiles_updated_at
    BEFORE UPDATE ON "student_skill_profiles"
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. Restricción de Base de Datos RN01: COUNT(practices) <= 3 por company_id activo
-- Bloquea a nivel de motor PostgreSQL cualquier inserción o actualización que exceda
-- el límite legal estricto de 3 practicantes activos simultáneos por empresa receptora.
CREATE OR REPLACE FUNCTION enforce_company_max_three_active_practices()
RETURNS TRIGGER AS $$
DECLARE
    active_count INTEGER;
BEGIN
    -- Solo aplica cuando la fila resultante representa una práctica activa y vigente
    IF NEW."is_active" = TRUE
       AND NEW."deleted_at" IS NULL
       AND NEW."current_status" NOT IN ('FINALIZADA', 'CERRADA') THEN

        -- Bloqueo transaccional por empresa para evitar condiciones de carrera concurrentes
        PERFORM pg_advisory_xact_lock(hashtext(NEW."company_id"::TEXT));

        SELECT COUNT(*)
        INTO active_count
        FROM "practices"
        WHERE "company_id" = NEW."company_id"
          AND "is_active" = TRUE
          AND "deleted_at" IS NULL
          AND "current_status" NOT IN ('FINALIZADA', 'CERRADA')
          AND "id" <> COALESCE(NEW."id", '00000000-0000-0000-0000-000000000000'::UUID);

        IF active_count >= 3 THEN
            RAISE EXCEPTION 'RN01: La empresa (%) ya alcanzó la capacidad máxima permitida de 3 practicantes activos simultáneos (COUNT(practices) <= 3).', NEW."company_id"
                USING ERRCODE = '23514', CONSTRAINT = 'chk_company_max_three_active_practices';
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_enforce_company_max_three_practices" ON "practices";
CREATE TRIGGER "trg_enforce_company_max_three_practices"
BEFORE INSERT OR UPDATE OF "company_id", "is_active", "deleted_at", "current_status"
ON "practices"
FOR EACH ROW
EXECUTE FUNCTION enforce_company_max_three_active_practices();

-- 3. Restricción de Base de Datos RN02: Estudiante elegible único
-- Garantiza que un estudiante solo pueda tener una única práctica activa en el periodo lectivo.
CREATE UNIQUE INDEX IF NOT EXISTS "uq_practices_active_student"
    ON "practices"("student_id")
    WHERE "is_active" = TRUE
      AND "deleted_at" IS NULL
      AND "current_status" NOT IN ('FINALIZADA', 'CERRADA');
