-- ============================================================
-- SPeanut: Full DB Setup V2 (Clean Normalized Schema)
-- Chạy 1 lần trong Supabase SQL Editor khi cài mới từ đầu.
-- Nếu đã có dữ liệu V1 trên Supabase, chạy file: supabase_migrate_to_v2.sql
-- ============================================================

-- 0. Extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- ============================================================
-- DỌN BẢNG / TRIGGER CŨ (NẾU CÀI MỚI HOÀN TOÀN)
-- ============================================================
DROP TRIGGER IF EXISTS trigger_log_extra_incomes_table_changes ON public.extra_incomes CASCADE;
DROP TRIGGER IF EXISTS trigger_log_admin_extra_incomes_changes ON public.users CASCADE;
DROP FUNCTION IF EXISTS log_extra_incomes_table_changes() CASCADE;
DROP FUNCTION IF EXISTS log_admin_extra_incomes_changes() CASCADE;
DROP TRIGGER IF EXISTS trigger_log_classes_changes ON public.classes CASCADE;
DROP FUNCTION IF EXISTS log_classes_changes() CASCADE;
DROP TRIGGER IF EXISTS trigger_log_users_changes ON public.users CASCADE;
DROP FUNCTION IF EXISTS log_users_changes() CASCADE;
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users CASCADE;
DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;
DROP FUNCTION IF EXISTS public.get_admin_dashboard_data() CASCADE;

DROP TABLE IF EXISTS public.admin_audit_logs CASCADE;
DROP TABLE IF EXISTS public.extra_incomes CASCADE;
DROP TABLE IF EXISTS public.session_overrides CASCADE;
DROP TABLE IF EXISTS public.class_schedules CASCADE;
DROP TABLE IF EXISTS public.class_rates CASCADE;
DROP TABLE IF EXISTS public.teaching_logs CASCADE;
DROP TABLE IF EXISTS public.classes CASCADE;
DROP TABLE IF EXISTS public.users CASCADE;

-- ============================================================
-- 1. BẢNG USERS (Chỉ lưu hồ sơ & ngân hàng, không chứa JSONB)
-- ============================================================
CREATE TABLE public.users (
    id             uuid REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
    email          varchar(255) UNIQUE NOT NULL,
    full_name      varchar(108) NOT NULL,
    avatar         TEXT,
    bank_brand     VARCHAR DEFAULT '',
    bank_number    VARCHAR DEFAULT '',
    bank_owner     VARCHAR DEFAULT '',
    qr_code        TEXT,
    created_at     TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    last_active_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================================
-- 2. BẢNG CLASSES (1 lớp học = 1 ID duy nhất suốt đời)
-- ============================================================
CREATE TABLE public.classes (
    id         SERIAL PRIMARY KEY,
    user_id    uuid REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
    name       TEXT NOT NULL,
    short_name TEXT NOT NULL,
    type       VARCHAR(20) NOT NULL CHECK (type IN ('FIXED', 'EXTRA')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_classes_unique_fixed_name
  ON public.classes (user_id, LOWER(TRIM(name)), UPPER(TRIM(short_name)))
  WHERE type = 'FIXED';

-- ============================================================
-- 3. BẢNG CLASS_RATES (Lịch sử đơn giá theo khoảng thời gian)
-- ============================================================
CREATE TABLE public.class_rates (
    id               SERIAL PRIMARY KEY,
    class_id         INT REFERENCES public.classes(id) ON DELETE CASCADE NOT NULL,
    rate_per_session NUMERIC NOT NULL CHECK (rate_per_session >= 0),
    valid_from       DATE NOT NULL DEFAULT CURRENT_DATE,
    valid_to         DATE NULL,
    created_at       TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT check_rate_date_order CHECK (valid_to IS NULL OR valid_from <= valid_to),
    CONSTRAINT exclude_overlapping_class_rates EXCLUDE USING gist (
        class_id WITH =,
        daterange(valid_from, COALESCE(valid_to + 1, 'infinity'::date), '[)') WITH &&
    )
);

-- ============================================================
-- 4. BẢNG CLASS_SCHEDULES (Lịch dạy cố định/Extra theo khoảng thời gian)
-- ============================================================
CREATE TABLE public.class_schedules (
    id          SERIAL PRIMARY KEY,
    class_id    INT REFERENCES public.classes(id) ON DELETE CASCADE NOT NULL,
    day_of_week INT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
    start_time  TIME NOT NULL,
    end_time    TIME NOT NULL,
    valid_from  DATE NOT NULL DEFAULT CURRENT_DATE,
    valid_to    DATE NULL,
    CONSTRAINT check_time_order CHECK (start_time < end_time),
    CONSTRAINT check_schedule_date_order CHECK (valid_to IS NULL OR valid_from <= valid_to),
    CONSTRAINT exclude_overlapping_class_day_schedules EXCLUDE USING gist (
        class_id WITH =,
        day_of_week WITH =,
        daterange(valid_from, COALESCE(valid_to + 1, 'infinity'::date), '[)') WITH &&
    )
);

-- ============================================================
-- 5. BẢNG SESSION_OVERRIDES (Báo nghỉ OFF & Dạy bù/lẻ EXTRA)
-- ============================================================
CREATE TABLE public.session_overrides (
    id            SERIAL PRIMARY KEY,
    user_id       uuid REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
    class_id      INT REFERENCES public.classes(id) ON DELETE CASCADE NOT NULL,
    session_date  DATE NOT NULL,
    action        VARCHAR(20) NOT NULL CHECK (action IN ('OFF', 'EXTRA')),
    start_time    TIME NULL,
    end_time      TIME NULL,
    rate_override NUMERIC NULL CHECK (rate_override IS NULL OR rate_override >= 0),
    note          TEXT,
    created_at    TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT check_override_time_order CHECK (
        start_time IS NULL OR end_time IS NULL OR start_time < end_time
    )
);

CREATE UNIQUE INDEX idx_session_overrides_unique_off
  ON public.session_overrides (class_id, session_date)
  WHERE action = 'OFF';

-- ============================================================
-- 6. BẢNG EXTRA_INCOMES (Thưởng & Khoản thu thêm theo tháng)
-- ============================================================
CREATE TABLE public.extra_incomes (
    id            TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    user_id       uuid REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
    year          INT NOT NULL CHECK (year BETWEEN 2000 AND 2100),
    month         INT NOT NULL CHECK (month BETWEEN 1 AND 12),
    name          TEXT NOT NULL,
    amount        NUMERIC NOT NULL CHECK (amount > 0),
    status        VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'REJECTED')),
    reject_reason TEXT,
    created_at    TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================================
-- 7. BẢNG ADMIN_AUDIT_LOGS
-- ============================================================
CREATE TABLE public.admin_audit_logs (
    id                SERIAL PRIMARY KEY,
    admin_id          UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    admin_email       VARCHAR(255) NOT NULL,
    action            VARCHAR(50) NOT NULL,
    target_user_id    UUID REFERENCES public.users(id) ON DELETE CASCADE,
    target_user_email VARCHAR(255) NOT NULL,
    old_value         JSONB,
    new_value         JSONB,
    created_at        TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================================
-- INDEXES
-- ============================================================
CREATE INDEX idx_users_email                ON public.users(email);
CREATE INDEX idx_classes_user               ON public.classes(user_id);
CREATE INDEX idx_rates_class                ON public.class_rates(class_id);
CREATE INDEX idx_schedules_class            ON public.class_schedules(class_id);
CREATE INDEX idx_overrides_user_date        ON public.session_overrides(user_id, session_date);
CREATE INDEX idx_overrides_class_date       ON public.session_overrides(class_id, session_date);
CREATE INDEX idx_extra_incomes_user_ym      ON public.extra_incomes(user_id, year, month);

-- ============================================================
-- RLS + POLICIES
-- ============================================================
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.extra_incomes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- Users
CREATE POLICY "Users can read own profile" ON public.users FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.users FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "Allow insert for registration" ON public.users FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "Admin can read all profiles" ON public.users FOR SELECT USING (auth.email() IN ('admin@speanut.com', '111111@speanut.com'));
CREATE POLICY "Admin can update any profile" ON public.users FOR UPDATE USING (auth.email() IN ('admin@speanut.com', '111111@speanut.com')) WITH CHECK (auth.email() IN ('admin@speanut.com', '111111@speanut.com'));

-- Classes
CREATE POLICY "Users manage own classes" ON public.classes FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Admin read all classes" ON public.classes FOR SELECT USING (auth.email() IN ('admin@speanut.com', '111111@speanut.com'));

-- Class Rates
CREATE POLICY "Users manage own class rates" ON public.class_rates FOR ALL
  USING (EXISTS (SELECT 1 FROM public.classes c WHERE c.id = class_rates.class_id AND c.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.classes c WHERE c.id = class_rates.class_id AND c.user_id = auth.uid()));
CREATE POLICY "Admin read all class rates" ON public.class_rates FOR SELECT USING (auth.email() IN ('admin@speanut.com', '111111@speanut.com'));

-- Class Schedules
CREATE POLICY "Users manage own class schedules" ON public.class_schedules FOR ALL
  USING (EXISTS (SELECT 1 FROM public.classes c WHERE c.id = class_schedules.class_id AND c.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.classes c WHERE c.id = class_schedules.class_id AND c.user_id = auth.uid()));
CREATE POLICY "Admin read all class schedules" ON public.class_schedules FOR SELECT USING (auth.email() IN ('admin@speanut.com', '111111@speanut.com'));

-- Session Overrides
CREATE POLICY "Users manage own session overrides" ON public.session_overrides FOR ALL
  USING (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.classes c WHERE c.id = session_overrides.class_id AND c.user_id = auth.uid()))
  WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.classes c WHERE c.id = session_overrides.class_id AND c.user_id = auth.uid()));
CREATE POLICY "Admin read all session overrides" ON public.session_overrides FOR SELECT USING (auth.email() IN ('admin@speanut.com', '111111@speanut.com'));

-- Extra Incomes
CREATE POLICY "Users manage own extra incomes" ON public.extra_incomes FOR ALL
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Admin manage all extra incomes" ON public.extra_incomes FOR ALL
  USING (auth.email() IN ('admin@speanut.com', '111111@speanut.com'))
  WITH CHECK (auth.email() IN ('admin@speanut.com', '111111@speanut.com'));

-- Audit Logs
CREATE POLICY "Admin can read audit logs" ON public.admin_audit_logs FOR SELECT USING (auth.email() IN ('admin@speanut.com', '111111@speanut.com'));
CREATE POLICY "Users can read own audit logs" ON public.admin_audit_logs FOR SELECT USING (target_user_id = auth.uid());
CREATE POLICY "Users can insert own audit logs" ON public.admin_audit_logs FOR INSERT WITH CHECK (admin_id = auth.uid());

-- ============================================================
-- TRIGGERS
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.users (id, email, full_name, avatar)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(
      NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''),
      NULLIF(TRIM(NEW.raw_user_meta_data->>'name'), ''),
      split_part(NEW.email, '@', 1)
    ),
    COALESCE(
      NULLIF(TRIM(NEW.raw_user_meta_data->>'avatar_url'), ''),
      NULLIF(TRIM(NEW.raw_user_meta_data->>'picture'), '')
    )
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION log_classes_changes()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_email VARCHAR(255);
BEGIN
  IF (TG_OP = 'INSERT') THEN
    SELECT email INTO v_email FROM public.users WHERE id = NEW.user_id;
    INSERT INTO public.admin_audit_logs (admin_id, admin_email, action, target_user_id, target_user_email, new_value)
    VALUES (COALESCE(auth.uid(), NEW.user_id), COALESCE(auth.email(), 'system@speanut.com'), 'CREATE_CLASS', NEW.user_id, COALESCE(v_email, 'unknown@speanut.com'),
      jsonb_build_object('class_id', NEW.id, 'name', NEW.name, 'short_name', NEW.short_name));
  ELSIF (TG_OP = 'DELETE') THEN
    SELECT email INTO v_email FROM public.users WHERE id = OLD.user_id;
    INSERT INTO public.admin_audit_logs (admin_id, admin_email, action, target_user_id, target_user_email, old_value)
    VALUES (COALESCE(auth.uid(), OLD.user_id), COALESCE(auth.email(), 'system@speanut.com'), 'DELETE_CLASS', OLD.user_id, COALESCE(v_email, 'unknown@speanut.com'),
      jsonb_build_object('class_id', OLD.id, 'name', OLD.name, 'short_name', OLD.short_name));
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER trigger_log_classes_changes
  AFTER INSERT OR DELETE ON public.classes
  FOR EACH ROW EXECUTE FUNCTION log_classes_changes();

CREATE OR REPLACE FUNCTION log_users_changes()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF (TG_OP = 'INSERT') THEN
    INSERT INTO public.admin_audit_logs (admin_id, admin_email, action, target_user_id, target_user_email, new_value)
    VALUES (COALESCE(auth.uid(), NEW.id), COALESCE(auth.email(), NEW.email), 'REGISTER_TEACHER', NEW.id, NEW.email, jsonb_build_object('full_name', NEW.full_name));
  ELSIF (TG_OP = 'DELETE') THEN
    INSERT INTO public.admin_audit_logs (admin_id, admin_email, action, target_user_id, target_user_email, old_value)
    VALUES (COALESCE(auth.uid(), OLD.id), COALESCE(auth.email(), OLD.email), 'DELETE_TEACHER', OLD.id, OLD.email, jsonb_build_object('full_name', OLD.full_name));
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER trigger_log_users_changes
  AFTER INSERT OR DELETE ON public.users
  FOR EACH ROW EXECUTE FUNCTION log_users_changes();

CREATE OR REPLACE FUNCTION log_extra_incomes_table_changes()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_email VARCHAR(255);
  v_key TEXT;
  v_item JSONB;
  v_old_item JSONB;
BEGIN
  IF auth.email() NOT IN ('admin@speanut.com', '111111@speanut.com') THEN
    RETURN NULL;
  END IF;
  IF (TG_OP = 'INSERT') THEN
    SELECT email INTO v_email FROM public.users WHERE id = NEW.user_id;
    v_key := NEW.year::text || '_' || NEW.month::text;
    v_item := jsonb_build_object('id', NEW.id, 'name', NEW.name, 'amount', NEW.amount);
    INSERT INTO public.admin_audit_logs (admin_id, admin_email, action, target_user_id, target_user_email, old_value, new_value)
    VALUES (auth.uid(), auth.email(), 'UPDATE_EXTRA_INCOME', NEW.user_id, COALESCE(v_email, 'unknown'), jsonb_build_object(v_key, '[]'::jsonb), jsonb_build_object(v_key, jsonb_build_array(v_item)));
  ELSIF (TG_OP = 'UPDATE') THEN
    SELECT email INTO v_email FROM public.users WHERE id = NEW.user_id;
    v_key := NEW.year::text || '_' || NEW.month::text;
    v_old_item := jsonb_build_object('id', OLD.id, 'name', OLD.name, 'amount', OLD.amount, 'status', LOWER(OLD.status), 'rejectReason', OLD.reject_reason);
    v_item := jsonb_build_object('id', NEW.id, 'name', NEW.name, 'amount', NEW.amount, 'status', LOWER(NEW.status), 'rejectReason', NEW.reject_reason);
    INSERT INTO public.admin_audit_logs (admin_id, admin_email, action, target_user_id, target_user_email, old_value, new_value)
    VALUES (auth.uid(), auth.email(), 'UPDATE_EXTRA_INCOME', NEW.user_id, COALESCE(v_email, 'unknown'),
      jsonb_build_object(v_key, jsonb_build_array(v_old_item)),
      jsonb_build_object(v_key, CASE WHEN NEW.status = 'REJECTED' THEN '[]'::jsonb ELSE jsonb_build_array(v_item) END));
  ELSIF (TG_OP = 'DELETE') THEN
    SELECT email INTO v_email FROM public.users WHERE id = OLD.user_id;
    v_key := OLD.year::text || '_' || OLD.month::text;
    v_old_item := jsonb_build_object('id', OLD.id, 'name', OLD.name, 'amount', OLD.amount);
    INSERT INTO public.admin_audit_logs (admin_id, admin_email, action, target_user_id, target_user_email, old_value, new_value)
    VALUES (auth.uid(), auth.email(), 'UPDATE_EXTRA_INCOME', OLD.user_id, COALESCE(v_email, 'unknown'), jsonb_build_object(v_key, jsonb_build_array(v_old_item)), jsonb_build_object(v_key, '[]'::jsonb));
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER trigger_log_extra_incomes_table_changes
  AFTER INSERT OR UPDATE OR DELETE ON public.extra_incomes
  FOR EACH ROW EXECUTE FUNCTION log_extra_incomes_table_changes();

-- ============================================================
-- TÀI KHOẢN MẪU & DỮ LIỆU MẪU
-- ============================================================
DO $$
DECLARE
  v_admin_id   UUID := 'a66ddf15-f7bb-4db1-a016-9bea0f6587a4';
  v_email      TEXT := 'admin@speanut.com';
  v_hash       TEXT := crypt('111111', gen_salt('bf', 10));
BEGIN
  DELETE FROM auth.users WHERE email = v_email AND email_confirmed_at IS NULL;
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = v_email) THEN
    INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
    VALUES ('00000000-0000-0000-0000-000000000000', v_admin_id, 'authenticated', 'authenticated', v_email, v_hash, now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Admin SPeanut"}', now(), now(), '', '', '', '');
    INSERT INTO auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
    VALUES (v_admin_id, v_admin_id, jsonb_build_object('sub', v_admin_id::text, 'email', v_email, 'email_verified', true), 'email', v_admin_id::text, now(), now(), now());
  END IF;
  UPDATE auth.users SET email_confirmed_at = COALESCE(email_confirmed_at, now()), encrypted_password = v_hash WHERE email = v_email;
  INSERT INTO public.users (id, email, full_name) SELECT id, email, 'Admin SPeanut' FROM auth.users WHERE email = v_email ON CONFLICT (id) DO NOTHING;
END $$;

INSERT INTO public.users (id, email, full_name)
VALUES ('b66ddf15-f7bb-4db1-a016-9bea0f6587a4', 'lanhuong04011643@gmail.com', 'Peanut')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.classes (id, user_id, name, short_name, type, created_at)
VALUES
  (2, 'b66ddf15-f7bb-4db1-a016-9bea0f6587a4', 'Toán 10 nâng cao', 'T10NC', 'FIXED', '2026-05-26 15:13:13+00'),
  (3, 'b66ddf15-f7bb-4db1-a016-9bea0f6587a4', 'Toán 9 cơ bản 1',  'T9CB1', 'FIXED', '2026-05-26 15:18:04+00'),
  (4, 'b66ddf15-f7bb-4db1-a016-9bea0f6587a4', 'Toán 9 cơ bản 2',  'T9CB2', 'FIXED', '2026-05-26 15:19:41+00')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.class_rates (class_id, rate_per_session, valid_from, valid_to)
VALUES
  (2, 180000, '2026-05-26', NULL),
  (3, 180000, '2026-05-26', NULL),
  (4, 180000, '2026-05-26', NULL);

INSERT INTO public.class_schedules (class_id, day_of_week, start_time, end_time, valid_from, valid_to)
VALUES
  (2, 1, '19:30:00', '21:15:00', '2026-05-26', NULL),
  (2, 3, '19:30:00', '21:15:00', '2026-05-26', NULL),
  (3, 1, '17:30:00', '19:30:00', '2026-05-26', NULL),
  (3, 3, '17:30:00', '19:30:00', '2026-05-26', NULL),
  (4, 2, '17:30:00', '19:30:00', '2026-05-26', NULL),
  (4, 5, '17:30:00', '19:30:00', '2026-05-26', NULL);

SELECT setval(pg_get_serial_sequence('public.classes', 'id'), COALESCE(MAX(id), 1)) FROM public.classes;

-- ============================================================
-- RPC FUNCTION: Admin Dashboard V2
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_admin_dashboard_data()
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE result JSON;
BEGIN
  IF auth.email() IN ('admin@speanut.com', '111111@speanut.com') THEN
    SELECT json_build_object(
      'users', (
        SELECT COALESCE(json_agg(u), '[]'::json) FROM (
          SELECT id, email, full_name, avatar, bank_brand, bank_number, bank_owner, qr_code
          FROM public.users ORDER BY email ASC
        ) u
      ),
      'classes',           (SELECT COALESCE(json_agg(c), '[]'::json) FROM public.classes c),
      'class_rates',       (SELECT COALESCE(json_agg(r), '[]'::json) FROM public.class_rates r),
      'class_schedules',   (SELECT COALESCE(json_agg(s), '[]'::json) FROM public.class_schedules s),
      'session_overrides', (SELECT COALESCE(json_agg(o), '[]'::json) FROM public.session_overrides o),
      'extra_incomes',     (SELECT COALESCE(json_agg(e), '[]'::json) FROM public.extra_incomes e)
    ) INTO result;
    RETURN result;
  ELSE
    RAISE EXCEPTION 'Unauthorized';
  END IF;
END;
$$;

NOTIFY pgrst, 'reload schema';
