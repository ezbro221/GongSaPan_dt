-- AlterTable
ALTER TABLE "payroll_periods" ADD COLUMN     "confirmed_count" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "reopen_reason" TEXT,
ADD COLUMN     "reopened_at" TIMESTAMP(3),
ADD COLUMN     "reopened_by" TEXT;

-- CreateTable
CREATE TABLE "payroll_confirmation_logs" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "payroll_period_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "performed_by" TEXT NOT NULL,
    "reason" TEXT,
    "snapshot_supply" DECIMAL(14,2),
    "snapshot_tax" DECIMAL(14,2),
    "snapshot_net" DECIMAL(14,2),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payroll_confirmation_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "payroll_confirmation_logs_tenant_id_payroll_period_id_idx" ON "payroll_confirmation_logs"("tenant_id", "payroll_period_id");

-- AddForeignKey
ALTER TABLE "payroll_confirmation_logs" ADD CONSTRAINT "payroll_confirmation_logs_payroll_period_id_fkey" FOREIGN KEY ("payroll_period_id") REFERENCES "payroll_periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_confirmation_logs" ADD CONSTRAINT "payroll_confirmation_logs_performed_by_fkey" FOREIGN KEY ("performed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
