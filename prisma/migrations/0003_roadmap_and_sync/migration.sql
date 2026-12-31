-- AlterTable
ALTER TABLE "user_settings" ADD COLUMN IF NOT EXISTS "custom_accent_hex" TEXT;

-- AlterTable
ALTER TABLE "activity_logs" ADD COLUMN IF NOT EXISTS "roadmap_step_id" UUID;

-- CreateTable
CREATE TABLE IF NOT EXISTS "resolution_phases" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "resolution_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "target_label" TEXT,
    "start_date" TEXT,
    "due_date" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "resolution_phases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "resolution_steps" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "resolution_id" UUID NOT NULL,
    "phase_id" UUID,
    "title" TEXT NOT NULL,
    "target_label" TEXT,
    "mode" TEXT NOT NULL DEFAULT 'numeric',
    "target_value" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "target_unit" TEXT NOT NULL DEFAULT 'hrs',
    "start_date" TEXT,
    "due_date" TEXT,
    "notes" TEXT,
    "resource_url" TEXT,
    "is_completed" BOOLEAN NOT NULL DEFAULT false,
    "completed_at" TIMESTAMP(3),
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "resolution_steps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "scheduled_rest_days" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "rest_date" TEXT NOT NULL,
    "day_type" TEXT NOT NULL,
    "note" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "scheduled_rest_days_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "resolution_phases_user_id_resolution_id_sort_order_idx" ON "resolution_phases"("user_id", "resolution_id", "sort_order");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "resolution_steps_user_id_resolution_id_sort_order_idx" ON "resolution_steps"("user_id", "resolution_id", "sort_order");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "resolution_steps_user_id_phase_id_idx" ON "resolution_steps"("user_id", "phase_id");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "scheduled_rest_days_user_id_rest_date_key" ON "scheduled_rest_days"("user_id", "rest_date");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "scheduled_rest_days_user_id_updated_at_idx" ON "scheduled_rest_days"("user_id", "updated_at");

-- AddForeignKey
ALTER TABLE "resolution_phases" DROP CONSTRAINT IF EXISTS "resolution_phases_user_id_fkey";
ALTER TABLE "resolution_phases" ADD CONSTRAINT "resolution_phases_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resolution_phases" DROP CONSTRAINT IF EXISTS "resolution_phases_resolution_id_fkey";
ALTER TABLE "resolution_phases" ADD CONSTRAINT "resolution_phases_resolution_id_fkey" FOREIGN KEY ("resolution_id") REFERENCES "resolutions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resolution_steps" DROP CONSTRAINT IF EXISTS "resolution_steps_user_id_fkey";
ALTER TABLE "resolution_steps" ADD CONSTRAINT "resolution_steps_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resolution_steps" DROP CONSTRAINT IF EXISTS "resolution_steps_resolution_id_fkey";
ALTER TABLE "resolution_steps" ADD CONSTRAINT "resolution_steps_resolution_id_fkey" FOREIGN KEY ("resolution_id") REFERENCES "resolutions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resolution_steps" DROP CONSTRAINT IF EXISTS "resolution_steps_phase_id_fkey";
ALTER TABLE "resolution_steps" ADD CONSTRAINT "resolution_steps_phase_id_fkey" FOREIGN KEY ("phase_id") REFERENCES "resolution_phases"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scheduled_rest_days" DROP CONSTRAINT IF EXISTS "scheduled_rest_days_user_id_fkey";
ALTER TABLE "scheduled_rest_days" ADD CONSTRAINT "scheduled_rest_days_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
