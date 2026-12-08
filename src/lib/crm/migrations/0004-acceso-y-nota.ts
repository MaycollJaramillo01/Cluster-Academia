export const statements = [
  `ALTER TABLE lms_enrollments ADD COLUMN IF NOT EXISTS access_until TIMESTAMPTZ`,
  `ALTER TABLE lms_courses ADD COLUMN IF NOT EXISTS pass_percent INTEGER NOT NULL DEFAULT 80`,
];
