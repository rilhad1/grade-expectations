-- Відмітка «н», поставлена системою після кінця пари (ADR-032)
ALTER TABLE "Attendance" ADD COLUMN "auto" BOOLEAN NOT NULL DEFAULT false;
