-- ============================================================================
-- BASUNDI TEA CAFE — Auth Upgrades (Approval Status & Login Activity Logs)
-- ============================================================================

CREATE TYPE approval_status AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS approval_status approval_status NOT NULL DEFAULT 'PENDING';

CREATE TABLE IF NOT EXISTS login_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  event_type TEXT NOT NULL, -- 'LOGIN_SUCCESS', 'LOGIN_FAILED', 'OTP_VERIFIED', 'PASSWORD_RESET'
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE login_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin read login logs" ON login_logs FOR SELECT TO authenticated
  USING (current_user_role() = 'ADMIN');
