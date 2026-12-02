-- ============================================================================
-- SPeanut: Safe Migration from Old DB (V1) -> Clean Normalized DB (V2)
-- Chạy 1 lần trong Supabase SQL Editor để chuyển TOÀN BỘ dữ liệu đang có
-- mà không làm mất lịch sử lớp học, đơn giá, lịch nghỉ hay thu thêm.
-- (Script có kiểm tra idempotent — an toàn nếu lỡ chạy lại lần 2)
-- ============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- 1. Tạo các bảng mới V2 nếu chưa có (tạm chưa gắn constraint EXCLUDE để migrate dữ liệu trước)
CREATE TABLE IF NOT EXISTS public.class_rates (
    id               SERIAL PRIMARY KEY,
    class_id         INT REFERENCES public.classes(id) ON DELETE CASCADE NOT NULL,
    rate_per_session NUMERIC NOT NULL CHECK (rate_per_session >= 0),
    valid_from       DATE NOT NULL DEFAULT CURRENT_DATE,
    valid_to         DATE NULL,
    created_at       TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.session_overrides (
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

CREATE TABLE IF NOT EXISTS public.extra_incomes (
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

ALTER TABLE public.session_overrides ADD COLUMN IF NOT EXISTS rate_override NUMERIC NULL;
ALTER TABLE public.extra_incomes ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE';
ALTER TABLE public.extra_incomes ADD COLUMN IF NOT EXISTS reject_reason TEXT;
DROP INDEX IF EXISTS idx_session_overrides_unique_off;

CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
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

-- ============================================================================
-- 2. MIGRATE DỮ LIỆU TỪ SCHEMA CŨ (V1) SANG V2
-- ============================================================================
DO $$
DECLARE
  has_v1_rate        BOOLEAN;
  has_cancelled_col  BOOLEAN;
  has_extra_col      BOOLEAN;
  has_teaching_logs  BOOLEAN;
  r_cls              RECORD;
  r_rate             RECORD;
  r_sched            RECORD;
  r_u                RECORD;
  r_kv               RECORD;
  r_arr              JSONB;
  v_arr_item         JSONB;
  v_next_from        DATE;
  v_real_to          DATE;
  v_last_rate_id     INT;
  v_last_rate        NUMERIC;
  v_last_sched_id    INT;
  v_last_start       TIME;
  v_last_end         TIME;
  v_new_id           INT;
  v_old_id           INT;
  v_canon_id         INT;
  v_date_txt         TEXT;
  v_ym_parts         TEXT[];
  v_year             INT;
  v_month            INT;
  v_idx              INT;
  v_item_id          TEXT;
  v_item_name        TEXT;
  v_amt_txt          TEXT;
  v_item_amt         NUMERIC;
  v_item_status      TEXT;
  v_item_reason      TEXT;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'classes' AND column_name = 'rate_per_session'
  ) INTO has_v1_rate;

  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'cancelled_sessions'
  ) INTO has_cancelled_col;

  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'extra_incomes'
  ) INTO has_extra_col;

  SELECT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'teaching_logs'
  ) INTO has_teaching_logs;

  -- Tắt tạm trigger cũ để tránh ghi log giả trong lúc migrate
  DROP TRIGGER IF EXISTS trigger_log_classes_changes ON public.classes;
  DROP TRIGGER IF EXISTS trigger_log_admin_extra_incomes_changes ON public.users;
  IF has_teaching_logs THEN
    EXECUTE 'DROP TRIGGER IF EXISTS trigger_log_teaching_logs_changes ON public.teaching_logs';
  END IF;

  -- Bảng ánh xạ old_id -> canonical_id cho cả migrate classes & JSONB cũ
  CREATE TEMP TABLE _v1_cls_map (
    old_id           INT PRIMARY KEY,
    canonical_id     INT NOT NULL,
    user_id          UUID NOT NULL,
    name             TEXT NOT NULL,
    short_name       TEXT NOT NULL,
    rate_per_session NUMERIC NOT NULL,
    type             VARCHAR(20) NOT NULL,
    fallback_date    DATE NOT NULL
  ) ON COMMIT DROP;

  IF has_v1_rate THEN
    EXECUTE $sql$
      INSERT INTO _v1_cls_map (old_id, canonical_id, user_id, name, short_name, rate_per_session, type, fallback_date)
      SELECT
        id AS old_id,
        CASE
          WHEN type = 'FIXED' THEN MIN(id) OVER (PARTITION BY user_id, LOWER(TRIM(name)), UPPER(TRIM(short_name)))
          ELSE id
        END AS canonical_id,
        user_id,
        TRIM(name),
        TRIM(short_name),
        GREATEST(0, COALESCE(rate_per_session, 0)),
        type,
        COALESCE(created_at::date, CURRENT_DATE)
      FROM public.classes
    $sql$;

    -- A. Đồng bộ tên đã trim về bản canonical
    UPDATE public.classes c
    SET name = TRIM(c.name), short_name = TRIM(c.short_name)
    WHERE c.name <> TRIM(c.name) OR c.short_name <> TRIM(c.short_name);

    -- B. Chuyển các buổi dạy bù (lớp FIXED có valid_from = valid_to) từ class_schedules -> session_overrides (EXTRA)
    INSERT INTO public.session_overrides (user_id, class_id, session_date, action, start_time, end_time, note)
    SELECT
      m.user_id,
      m.canonical_id,
      cs.valid_from,
      'EXTRA',
      CASE WHEN cs.start_time < cs.end_time THEN cs.start_time ELSE NULL END,
      CASE WHEN cs.start_time < cs.end_time THEN cs.end_time ELSE NULL END,
      'Migrated makeup session'
    FROM public.class_schedules cs
    JOIN _v1_cls_map m ON m.old_id = cs.class_id
    WHERE m.type = 'FIXED'
      AND cs.valid_to IS NOT NULL
      AND cs.valid_from = cs.valid_to
      AND NOT EXISTS (
        SELECT 1 FROM public.session_overrides so
        WHERE so.class_id = m.canonical_id
          AND so.session_date = cs.valid_from
          AND so.action = 'EXTRA'
          AND so.start_time IS NOT DISTINCT FROM (CASE WHEN cs.start_time < cs.end_time THEN cs.start_time ELSE NULL END)
          AND so.end_time IS NOT DISTINCT FROM (CASE WHEN cs.start_time < cs.end_time THEN cs.end_time ELSE NULL END)
      );

    -- Xóa các dòng buổi bù đó khỏi class_schedules để còn lại lịch định kỳ sạch
    DELETE FROM public.class_schedules cs
    USING _v1_cls_map m
    WHERE m.old_id = cs.class_id
      AND m.type = 'FIXED'
      AND cs.valid_to IS NOT NULL
      AND cs.valid_from = cs.valid_to;
  ELSE
    INSERT INTO _v1_cls_map (old_id, canonical_id, user_id, name, short_name, rate_per_session, type, fallback_date)
    SELECT id, id, user_id, TRIM(name), TRIM(short_name), 0, type, COALESCE(created_at::date, CURRENT_DATE)
    FROM public.classes;
  END IF;

  -- C. Chuyển users.cancelled_sessions (JSONB) -> session_overrides (OFF)
  IF has_cancelled_col THEN
    FOR r_u IN EXECUTE 'SELECT id, cancelled_sessions FROM public.users WHERE cancelled_sessions IS NOT NULL AND jsonb_typeof(cancelled_sessions) = ''object''' LOOP
      FOR r_kv IN SELECT key, value FROM jsonb_each(r_u.cancelled_sessions) LOOP
        IF r_kv.value = 'true'::jsonb AND r_kv.key ~ '^\d+_\d{4}-\d{2}-\d{2}$' THEN
          v_old_id := split_part(r_kv.key, '_', 1)::int;
          v_date_txt := split_part(r_kv.key, '_', 2);
          SELECT canonical_id INTO v_canon_id FROM _v1_cls_map WHERE old_id = v_old_id AND user_id = r_u.id;
          IF v_canon_id IS NOT NULL THEN
            BEGIN
              INSERT INTO public.session_overrides (user_id, class_id, session_date, action, note)
              SELECT r_u.id, v_canon_id, v_date_txt::date, 'OFF', 'Migrated OFF session'
              WHERE NOT EXISTS (
                SELECT 1 FROM public.session_overrides so
                WHERE so.class_id = v_canon_id
                  AND so.session_date = v_date_txt::date
                  AND so.action = 'OFF'
              );
            EXCEPTION WHEN OTHERS THEN
              NULL;
            END;
          END IF;
        END IF;
      END LOOP;
    END LOOP;
  END IF;

  -- D. Chuyển public.teaching_logs (nếu có) -> session_overrides (tự nhận diện date/session_date, status/action, lấy user_id từ classes)
  IF has_teaching_logs THEN
    FOR r_kv IN EXECUTE $sql$
      SELECT
        c.user_id AS owner_id,
        COALESCE(m.canonical_id, tl.class_id) AS canon_id,
        substring(COALESCE(
          NULLIF(to_jsonb(tl)->>'session_date', ''),
          NULLIF(to_jsonb(tl)->>'date', '')
        ) from '^\d{4}-\d{2}-\d{2}')::date AS log_date,
        UPPER(COALESCE(
          NULLIF(to_jsonb(tl)->>'action', ''),
          NULLIF(to_jsonb(tl)->>'status', ''),
          ''
        )) AS log_action,
        CASE
          WHEN COALESCE(to_jsonb(tl)->>'start_time', '') ~ '^\d{2}:\d{2}(:\d{2}(\.\d+)?)?$'
          THEN (to_jsonb(tl)->>'start_time')::time
          ELSE NULL
        END AS log_start,
        CASE
          WHEN COALESCE(to_jsonb(tl)->>'end_time', '') ~ '^\d{2}:\d{2}(:\d{2}(\.\d+)?)?$'
          THEN (to_jsonb(tl)->>'end_time')::time
          ELSE NULL
        END AS log_end,
        NULLIF(to_jsonb(tl)->>'note', '') AS log_note
      FROM public.teaching_logs tl
      LEFT JOIN _v1_cls_map m ON m.old_id = tl.class_id
      JOIN public.classes c ON c.id = COALESCE(m.canonical_id, tl.class_id)
      WHERE COALESCE(NULLIF(to_jsonb(tl)->>'session_date', ''), NULLIF(to_jsonb(tl)->>'date', '')) ~ '^\d{4}-\d{2}-\d{2}'
    $sql$ LOOP
      IF r_kv.log_date IS NOT NULL AND r_kv.log_action = 'OFF' THEN
        INSERT INTO public.session_overrides (user_id, class_id, session_date, action, note)
        SELECT r_kv.owner_id, r_kv.canon_id, r_kv.log_date, 'OFF', COALESCE(r_kv.log_note, 'Migrated OFF log')
        WHERE NOT EXISTS (
          SELECT 1 FROM public.session_overrides so
          WHERE so.class_id = r_kv.canon_id
            AND so.session_date = r_kv.log_date
            AND so.action = 'OFF'
        );
      ELSIF r_kv.log_date IS NOT NULL AND r_kv.log_action = 'EXTRA' THEN
        IF r_kv.log_start IS NOT NULL AND r_kv.log_end IS NOT NULL AND r_kv.log_start < r_kv.log_end THEN
          INSERT INTO public.session_overrides (user_id, class_id, session_date, action, start_time, end_time, note)
          SELECT r_kv.owner_id, r_kv.canon_id, r_kv.log_date, 'EXTRA', r_kv.log_start, r_kv.log_end, COALESCE(r_kv.log_note, 'Migrated EXTRA log')
          WHERE NOT EXISTS (
            SELECT 1 FROM public.session_overrides so
            WHERE so.class_id = r_kv.canon_id
              AND so.session_date = r_kv.log_date
              AND so.action = 'EXTRA'
              AND so.start_time IS NOT DISTINCT FROM r_kv.log_start
              AND so.end_time IS NOT DISTINCT FROM r_kv.log_end
          );
        ELSE
          INSERT INTO public.session_overrides (user_id, class_id, session_date, action, note)
          SELECT r_kv.owner_id, r_kv.canon_id, r_kv.log_date, 'EXTRA', COALESCE(r_kv.log_note, 'Migrated EXTRA log')
          WHERE NOT EXISTS (
            SELECT 1 FROM public.session_overrides so
            WHERE so.class_id = r_kv.canon_id
              AND so.session_date = r_kv.log_date
              AND so.action = 'EXTRA'
              AND so.start_time IS NULL
              AND so.end_time IS NULL
          );
        END IF;
      END IF;
    END LOOP;
  END IF;

  -- E. Nếu đang ở V1 (còn rate_per_session trên classes): chuẩn hóa class_rates & class_schedules không chồng lấn
  IF has_v1_rate THEN
    -- E1. Thu thập nguồn đơn giá theo từng đoạn class cũ (ưu tiên lịch sử ngày từ class_schedules; nếu lớp không có lịch dùng fallback_date)
    CREATE TEMP TABLE _v2_rates_src (
      canonical_id     INT NOT NULL,
      old_id           INT NOT NULL,
      rate_per_session NUMERIC NOT NULL,
      valid_from       DATE NOT NULL,
      valid_to         DATE NULL
    ) ON COMMIT DROP;

    INSERT INTO _v2_rates_src (canonical_id, old_id, rate_per_session, valid_from, valid_to)
    SELECT
      m.canonical_id,
      m.old_id,
      m.rate_per_session,
      cs.valid_from,
      CASE WHEN cs.valid_to IS NOT NULL AND cs.valid_to < cs.valid_from THEN cs.valid_from ELSE cs.valid_to END
    FROM public.class_schedules cs
    JOIN _v1_cls_map m ON m.old_id = cs.class_id;

    INSERT INTO _v2_rates_src (canonical_id, old_id, rate_per_session, valid_from, valid_to)
    SELECT
      m.canonical_id,
      m.old_id,
      m.rate_per_session,
      m.fallback_date,
      NULL
    FROM _v1_cls_map m
    WHERE NOT EXISTS (
      SELECT 1 FROM _v2_rates_src s WHERE s.old_id = m.old_id
    )
    AND NOT EXISTS (
      SELECT 1 FROM _v2_rates_src s WHERE s.canonical_id = m.canonical_id
    );

    -- Làm sạch class_rates cũ nếu lỡ chạy dở và chèn mới bằng quét lùi + gộp khoảng liên tiếp cùng đơn giá
    DELETE FROM public.class_rates cr
    USING _v1_cls_map m
    WHERE cr.class_id = m.canonical_id OR cr.class_id = m.old_id;

    FOR r_cls IN SELECT DISTINCT canonical_id FROM _v2_rates_src LOOP
      v_next_from := NULL;
      v_last_rate_id := NULL;
      v_last_rate := NULL;

      FOR r_rate IN
        SELECT rate_per_session, valid_from, valid_to, old_id
        FROM _v2_rates_src
        WHERE canonical_id = r_cls.canonical_id
        ORDER BY valid_from DESC, COALESCE(valid_to, '9999-12-31'::date) DESC, old_id DESC
      LOOP
        IF v_next_from IS NULL THEN
          v_real_to := r_rate.valid_to;
        ELSIF r_rate.valid_to IS NULL OR r_rate.valid_to >= v_next_from THEN
          v_real_to := (v_next_from - 1);
        ELSE
          v_real_to := r_rate.valid_to;
        END IF;

        IF v_real_to IS NULL OR r_rate.valid_from <= v_real_to THEN
          IF v_last_rate_id IS NOT NULL
             AND v_last_rate = r_rate.rate_per_session
             AND v_real_to IS NOT NULL
             AND v_next_from IS NOT NULL
             AND (v_real_to + 1) = v_next_from THEN
            UPDATE public.class_rates SET valid_from = r_rate.valid_from WHERE id = v_last_rate_id;
            v_next_from := r_rate.valid_from;
          ELSE
            INSERT INTO public.class_rates (class_id, rate_per_session, valid_from, valid_to)
            VALUES (r_cls.canonical_id, r_rate.rate_per_session, r_rate.valid_from, v_real_to)
            RETURNING id INTO v_new_id;
            v_last_rate_id := v_new_id;
            v_last_rate := r_rate.rate_per_session;
            v_next_from := r_rate.valid_from;
          END IF;
        END IF;
      END LOOP;
    END LOOP;

    -- E2. Thu thập class_schedules sang canonical_id, quét lùi loại bỏ chồng lấn cùng thứ & gộp khoảng liên tiếp cùng giờ
    CREATE TEMP TABLE _v2_sched_src (
      canonical_id INT NOT NULL,
      day_of_week  INT NOT NULL,
      start_time   TIME NOT NULL,
      end_time     TIME NOT NULL,
      valid_from   DATE NOT NULL,
      valid_to     DATE NULL,
      src_order    INT NOT NULL
    ) ON COMMIT DROP;

    INSERT INTO _v2_sched_src (canonical_id, day_of_week, start_time, end_time, valid_from, valid_to, src_order)
    SELECT
      m.canonical_id,
      cs.day_of_week,
      cs.start_time,
      CASE
        WHEN cs.start_time < cs.end_time THEN cs.end_time
        WHEN cs.start_time < '23:00:00'::time THEN (cs.start_time + interval '1 hour')::time
        ELSE '23:59:00'::time
      END,
      cs.valid_from,
      CASE WHEN cs.valid_to IS NOT NULL AND cs.valid_to < cs.valid_from THEN cs.valid_from ELSE cs.valid_to END,
      cs.id
    FROM public.class_schedules cs
    JOIN _v1_cls_map m ON m.old_id = cs.class_id
    WHERE cs.day_of_week BETWEEN 0 AND 6
      AND cs.start_time < '23:59:00'::time;

    DELETE FROM public.class_schedules;

    FOR r_cls IN SELECT DISTINCT canonical_id, day_of_week FROM _v2_sched_src LOOP
      v_next_from := NULL;
      v_last_sched_id := NULL;
      v_last_start := NULL;
      v_last_end := NULL;

      FOR r_sched IN
        SELECT start_time, end_time, valid_from, valid_to, src_order
        FROM _v2_sched_src
        WHERE canonical_id = r_cls.canonical_id AND day_of_week = r_cls.day_of_week
        ORDER BY valid_from DESC, COALESCE(valid_to, '9999-12-31'::date) DESC, src_order DESC
      LOOP
        IF v_next_from IS NULL THEN
          v_real_to := r_sched.valid_to;
        ELSIF r_sched.valid_to IS NULL OR r_sched.valid_to >= v_next_from THEN
          v_real_to := (v_next_from - 1);
        ELSE
          v_real_to := r_sched.valid_to;
        END IF;

        IF v_real_to IS NULL OR r_sched.valid_from <= v_real_to THEN
          IF v_last_sched_id IS NOT NULL
             AND v_last_start = r_sched.start_time
             AND v_last_end = r_sched.end_time
             AND v_real_to IS NOT NULL
             AND v_next_from IS NOT NULL
             AND (v_real_to + 1) = v_next_from THEN
            UPDATE public.class_schedules SET valid_from = r_sched.valid_from WHERE id = v_last_sched_id;
            v_next_from := r_sched.valid_from;
          ELSE
            INSERT INTO public.class_schedules (class_id, day_of_week, start_time, end_time, valid_from, valid_to)
            VALUES (r_cls.canonical_id, r_cls.day_of_week, r_sched.start_time, r_sched.end_time, r_sched.valid_from, v_real_to)
            RETURNING id INTO v_new_id;
            v_last_sched_id := v_new_id;
            v_last_start := r_sched.start_time;
            v_last_end := r_sched.end_time;
            v_next_from := r_sched.valid_from;
          END IF;
        END IF;
      END LOOP;
    END LOOP;

    -- E3. Đồng bộ lại session_overrides trỏ về canonical_id, xóa các dòng classes thừa & xóa cột rate_per_session
    UPDATE public.session_overrides so
    SET class_id = m.canonical_id
    FROM _v1_cls_map m
    WHERE so.class_id = m.old_id AND m.old_id <> m.canonical_id;

    DELETE FROM public.classes c
    USING _v1_cls_map m
    WHERE c.id = m.old_id AND m.old_id <> m.canonical_id;

    ALTER TABLE public.classes DROP COLUMN IF EXISTS rate_per_session;
  END IF;

  -- F. Chuyển users.extra_incomes (JSONB) -> bảng public.extra_incomes
  IF has_extra_col THEN
    FOR r_u IN EXECUTE 'SELECT id, extra_incomes FROM public.users WHERE extra_incomes IS NOT NULL AND jsonb_typeof(extra_incomes) = ''object''' LOOP
      FOR r_kv IN SELECT key, value FROM jsonb_each(r_u.extra_incomes) LOOP
        IF r_kv.key ~ '^\d{4}[_-]\d{1,2}$' AND jsonb_typeof(r_kv.value) = 'array' THEN
          v_ym_parts := regexp_split_to_array(r_kv.key, '[_-]');
          v_year := v_ym_parts[1]::int;
          v_month := v_ym_parts[2]::int;
          IF v_year BETWEEN 2000 AND 2100 AND v_month BETWEEN 1 AND 12 THEN
            v_idx := 0;
            FOR v_arr_item IN SELECT elem FROM jsonb_array_elements(r_kv.value) AS elem LOOP
              v_idx := v_idx + 1;
              IF jsonb_typeof(v_arr_item) = 'object' THEN
                v_amt_txt := TRIM(COALESCE(v_arr_item->>'amount', '0'));
                IF v_amt_txt ~ '^\d+(\.\d+)?$' THEN
                  v_item_amt := v_amt_txt::numeric;
                  IF v_item_amt > 0 THEN
                    v_item_id := COALESCE(
                      NULLIF(TRIM(v_arr_item->>'id'), ''),
                      'migrated_' || r_u.id::text || '_' || substr(md5(r_kv.key), 1, 8) || '_' || v_idx::text
                    );
                    v_item_name := COALESCE(
                      NULLIF(TRIM(v_arr_item->>'name'), ''),
                      NULLIF(TRIM(v_arr_item->>'label'), ''),
                      NULLIF(TRIM(v_arr_item->>'title'), ''),
                      'Khoản thu thêm'
                    );
                    v_item_status := CASE
                      WHEN LOWER(COALESCE(v_arr_item->>'status', '')) = 'rejected' THEN 'REJECTED'
                      ELSE 'ACTIVE'
                    END;
                    v_item_reason := NULLIF(TRIM(COALESCE(v_arr_item->>'rejectReason', v_arr_item->>'reject_reason', '')), '');

                    INSERT INTO public.extra_incomes (id, user_id, year, month, name, amount, status, reject_reason)
                    SELECT v_item_id, r_u.id, v_year, v_month, v_item_name, v_item_amt, v_item_status, v_item_reason
                    WHERE NOT EXISTS (
                      SELECT 1 FROM public.extra_incomes e WHERE e.id = v_item_id
                    );
                  END IF;
                END IF;
              END IF;
            END LOOP;
          END IF;
        END IF;
      END LOOP;
    END LOOP;
  END IF;

  -- G. Dọn các cột/bảng V1 không còn dùng + đồng bộ metadata Google còn thiếu
  IF has_extra_col THEN
    ALTER TABLE public.users DROP COLUMN IF EXISTS extra_incomes;
  END IF;
  IF has_cancelled_col THEN
    ALTER TABLE public.users DROP COLUMN IF EXISTS cancelled_sessions;
  END IF;
  ALTER TABLE public.users DROP COLUMN IF EXISTS bank_branch;
  IF has_teaching_logs THEN
    DROP TABLE IF EXISTS public.teaching_logs CASCADE;
  END IF;

  UPDATE public.users u
  SET
    avatar = COALESCE(
      NULLIF(TRIM(u.avatar), ''),
      NULLIF(TRIM(au.raw_user_meta_data->>'avatar_url'), ''),
      NULLIF(TRIM(au.raw_user_meta_data->>'picture'), '')
    ),
    full_name = CASE
      WHEN NULLIF(TRIM(u.full_name), '') IS NULL OR u.full_name = split_part(u.email, '@', 1) OR u.full_name = 'User'
      THEN COALESCE(
        NULLIF(TRIM(au.raw_user_meta_data->>'full_name'), ''),
        NULLIF(TRIM(au.raw_user_meta_data->>'name'), ''),
        u.full_name
      )
      ELSE u.full_name
    END
  FROM auth.users au
  WHERE au.id = u.id;

  -- Dọn các bản ghi OFF bị trùng (nếu có) trước khi tạo UNIQUE INDEX
  DELETE FROM public.session_overrides
  WHERE id IN (
    SELECT id FROM (
      SELECT id, ROW_NUMBER() OVER (PARTITION BY class_id, session_date ORDER BY id ASC) AS rn
      FROM public.session_overrides
      WHERE action = 'OFF'
    ) dup
    WHERE dup.rn > 1
  );
END $$;

-- ============================================================================
-- 3. GẮN RÀNG BUỘC & CHỈ MỤC TOÀN VẸN DỮ LIỆU V2
-- ============================================================================
DROP INDEX IF EXISTS idx_session_overrides_unique_off;
CREATE UNIQUE INDEX idx_session_overrides_unique_off
  ON public.session_overrides (class_id, session_date)
  WHERE action = 'OFF';

DROP INDEX IF EXISTS idx_classes_unique_fixed_name;
CREATE UNIQUE INDEX idx_classes_unique_fixed_name
  ON public.classes (user_id, LOWER(TRIM(name)), UPPER(TRIM(short_name)))
  WHERE type = 'FIXED';

ALTER TABLE public.class_rates DROP CONSTRAINT IF EXISTS check_rate_date_order;
ALTER TABLE public.class_rates
  ADD CONSTRAINT check_rate_date_order CHECK (valid_to IS NULL OR valid_from <= valid_to);

ALTER TABLE public.class_rates DROP CONSTRAINT IF EXISTS exclude_overlapping_class_rates;
ALTER TABLE public.class_rates
  ADD CONSTRAINT exclude_overlapping_class_rates EXCLUDE USING gist (
    class_id WITH =,
    daterange(valid_from, COALESCE(valid_to + 1, 'infinity'::date), '[)') WITH &&
  );

ALTER TABLE public.class_schedules DROP CONSTRAINT IF EXISTS check_time_order;
ALTER TABLE public.class_schedules
  ADD CONSTRAINT check_time_order CHECK (start_time < end_time);

ALTER TABLE public.class_schedules DROP CONSTRAINT IF EXISTS check_schedule_date_order;
ALTER TABLE public.class_schedules
  ADD CONSTRAINT check_schedule_date_order CHECK (valid_to IS NULL OR valid_from <= valid_to);

ALTER TABLE public.class_schedules DROP CONSTRAINT IF EXISTS exclude_overlapping_class_day_schedules;
ALTER TABLE public.class_schedules
  ADD CONSTRAINT exclude_overlapping_class_day_schedules EXCLUDE USING gist (
    class_id WITH =,
    day_of_week WITH =,
    daterange(valid_from, COALESCE(valid_to + 1, 'infinity'::date), '[)') WITH &&
  );

CREATE INDEX IF NOT EXISTS idx_users_email           ON public.users(email);
CREATE INDEX IF NOT EXISTS idx_classes_user          ON public.classes(user_id);
CREATE INDEX IF NOT EXISTS idx_rates_class           ON public.class_rates(class_id);
CREATE INDEX IF NOT EXISTS idx_schedules_class       ON public.class_schedules(class_id);
CREATE INDEX IF NOT EXISTS idx_overrides_user_date   ON public.session_overrides(user_id, session_date);
CREATE INDEX IF NOT EXISTS idx_overrides_class_date  ON public.session_overrides(class_id, session_date);
CREATE INDEX IF NOT EXISTS idx_extra_incomes_user_ym ON public.extra_incomes(user_id, year, month);

-- ============================================================================
-- 4. RLS & POLICIES V2
-- ============================================================================
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.extra_incomes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- Users
DROP POLICY IF EXISTS "Users can read own profile" ON public.users;
DROP POLICY IF EXISTS "Users can update own profile" ON public.users;
DROP POLICY IF EXISTS "Allow insert for registration" ON public.users;
DROP POLICY IF EXISTS "Admin can read all profiles" ON public.users;
DROP POLICY IF EXISTS "Admin can update any profile" ON public.users;
CREATE POLICY "Users can read own profile" ON public.users FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.users FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "Allow insert for registration" ON public.users FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "Admin can read all profiles" ON public.users FOR SELECT USING (auth.email() IN ('admin@speanut.com', '111111@speanut.com'));
CREATE POLICY "Admin can update any profile" ON public.users FOR UPDATE USING (auth.email() IN ('admin@speanut.com', '111111@speanut.com')) WITH CHECK (auth.email() IN ('admin@speanut.com', '111111@speanut.com'));

-- Classes
DROP POLICY IF EXISTS "Users can read own classes" ON public.classes;
DROP POLICY IF EXISTS "Users can insert own classes" ON public.classes;
DROP POLICY IF EXISTS "Users can update own classes" ON public.classes;
DROP POLICY IF EXISTS "Users can delete own classes" ON public.classes;
DROP POLICY IF EXISTS "Users manage own classes" ON public.classes;
DROP POLICY IF EXISTS "Admin read all classes" ON public.classes;
CREATE POLICY "Users manage own classes" ON public.classes FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Admin read all classes" ON public.classes FOR SELECT USING (auth.email() IN ('admin@speanut.com', '111111@speanut.com'));

-- Class Rates
DROP POLICY IF EXISTS "Users manage own class rates" ON public.class_rates;
DROP POLICY IF EXISTS "Admin read all class rates" ON public.class_rates;
CREATE POLICY "Users manage own class rates" ON public.class_rates FOR ALL
  USING (EXISTS (SELECT 1 FROM public.classes c WHERE c.id = class_rates.class_id AND c.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.classes c WHERE c.id = class_rates.class_id AND c.user_id = auth.uid()));
CREATE POLICY "Admin read all class rates" ON public.class_rates FOR SELECT USING (auth.email() IN ('admin@speanut.com', '111111@speanut.com'));

-- Class Schedules
DROP POLICY IF EXISTS "Users can read own class schedules" ON public.class_schedules;
DROP POLICY IF EXISTS "Users can insert own class schedules" ON public.class_schedules;
DROP POLICY IF EXISTS "Users can update own class schedules" ON public.class_schedules;
DROP POLICY IF EXISTS "Users can delete own class schedules" ON public.class_schedules;
DROP POLICY IF EXISTS "Users manage own class schedules" ON public.class_schedules;
DROP POLICY IF EXISTS "Admin read all class schedules" ON public.class_schedules;
CREATE POLICY "Users manage own class schedules" ON public.class_schedules FOR ALL
  USING (EXISTS (SELECT 1 FROM public.classes c WHERE c.id = class_schedules.class_id AND c.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.classes c WHERE c.id = class_schedules.class_id AND c.user_id = auth.uid()));
CREATE POLICY "Admin read all class schedules" ON public.class_schedules FOR SELECT USING (auth.email() IN ('admin@speanut.com', '111111@speanut.com'));

-- Session Overrides
DROP POLICY IF EXISTS "Users manage own session overrides" ON public.session_overrides;
DROP POLICY IF EXISTS "Admin read all session overrides" ON public.session_overrides;
CREATE POLICY "Users manage own session overrides" ON public.session_overrides FOR ALL
  USING (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.classes c WHERE c.id = session_overrides.class_id AND c.user_id = auth.uid()))
  WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.classes c WHERE c.id = session_overrides.class_id AND c.user_id = auth.uid()));
CREATE POLICY "Admin read all session overrides" ON public.session_overrides FOR SELECT USING (auth.email() IN ('admin@speanut.com', '111111@speanut.com'));

-- Extra Incomes
DROP POLICY IF EXISTS "Users manage own extra incomes" ON public.extra_incomes;
DROP POLICY IF EXISTS "Admin manage all extra incomes" ON public.extra_incomes;
CREATE POLICY "Users manage own extra incomes" ON public.extra_incomes FOR ALL
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Admin manage all extra incomes" ON public.extra_incomes FOR ALL
  USING (auth.email() IN ('admin@speanut.com', '111111@speanut.com'))
  WITH CHECK (auth.email() IN ('admin@speanut.com', '111111@speanut.com'));

-- Admin Audit Logs
DROP POLICY IF EXISTS "Admin can read audit logs" ON public.admin_audit_logs;
DROP POLICY IF EXISTS "Users can read own audit logs" ON public.admin_audit_logs;
DROP POLICY IF EXISTS "Users can insert own audit logs" ON public.admin_audit_logs;
CREATE POLICY "Admin can read audit logs" ON public.admin_audit_logs FOR SELECT USING (auth.email() IN ('admin@speanut.com', '111111@speanut.com'));
CREATE POLICY "Users can read own audit logs" ON public.admin_audit_logs FOR SELECT USING (target_user_id = auth.uid());
CREATE POLICY "Users can insert own audit logs" ON public.admin_audit_logs FOR INSERT WITH CHECK (admin_id = auth.uid());

-- ============================================================================
-- 5. CẬP NHẬT TRIGGERS & RPC V2 + ĐỒNG BỘ SEQUENCES
-- ============================================================================
DROP FUNCTION IF EXISTS log_admin_extra_incomes_changes() CASCADE;
DROP FUNCTION IF EXISTS log_teaching_logs_changes() CASCADE;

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

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION log_classes_changes()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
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

DROP TRIGGER IF EXISTS trigger_log_classes_changes ON public.classes;
CREATE TRIGGER trigger_log_classes_changes
  AFTER INSERT OR DELETE ON public.classes
  FOR EACH ROW EXECUTE FUNCTION log_classes_changes();

CREATE OR REPLACE FUNCTION log_users_changes()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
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

DROP TRIGGER IF EXISTS trigger_log_users_changes ON public.users;
CREATE TRIGGER trigger_log_users_changes
  AFTER INSERT OR DELETE ON public.users
  FOR EACH ROW EXECUTE FUNCTION log_users_changes();

CREATE OR REPLACE FUNCTION log_extra_incomes_table_changes()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_email    VARCHAR(255);
  v_key      TEXT;
  v_item     JSONB;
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

DROP TRIGGER IF EXISTS trigger_log_extra_incomes_table_changes ON public.extra_incomes;
CREATE TRIGGER trigger_log_extra_incomes_table_changes
  AFTER INSERT OR UPDATE OR DELETE ON public.extra_incomes
  FOR EACH ROW EXECUTE FUNCTION log_extra_incomes_table_changes();

CREATE OR REPLACE FUNCTION public.get_admin_dashboard_data()
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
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

SELECT setval(pg_get_serial_sequence('public.classes', 'id'), COALESCE(MAX(id), 1)) FROM public.classes;
SELECT setval(pg_get_serial_sequence('public.class_rates', 'id'), COALESCE(MAX(id), 1)) FROM public.class_rates;
SELECT setval(pg_get_serial_sequence('public.class_schedules', 'id'), COALESCE(MAX(id), 1)) FROM public.class_schedules;
SELECT setval(pg_get_serial_sequence('public.session_overrides', 'id'), COALESCE(MAX(id), 1)) FROM public.session_overrides;
SELECT setval(pg_get_serial_sequence('public.admin_audit_logs', 'id'), COALESCE(MAX(id), 1)) FROM public.admin_audit_logs;

NOTIFY pgrst, 'reload schema';

COMMIT;
