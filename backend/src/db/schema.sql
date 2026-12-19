-- Porunai Sports & Recreation Club — Full-Stack PostgreSQL Schema
-- Safe, idempotent migration script

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name VARCHAR(140) NOT NULL DEFAULT 'Porunai Member',
  phone VARCHAR(32) UNIQUE,
  whatsapp_phone VARCHAR(32) UNIQUE NOT NULL,
  email VARCHAR(160) NULL,
  club_handle VARCHAR(64) UNIQUE NULL,
  is_profile_complete BOOLEAN NOT NULL DEFAULT FALSE,
  guardian_name VARCHAR(140) NULL,
  safety_notes TEXT NULL,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(32);
ALTER TABLE users ADD COLUMN IF NOT EXISTS email VARCHAR(160);
ALTER TABLE users ADD COLUMN IF NOT EXISTS club_handle VARCHAR(64);
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_profile_complete BOOLEAN NOT NULL DEFAULT FALSE;
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_phone_unique ON users (phone) WHERE phone IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_club_handle_unique ON users (LOWER(club_handle)) WHERE club_handle IS NOT NULL;

CREATE TABLE IF NOT EXISTS otp_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone VARCHAR(32) NULL,
  whatsapp_phone VARCHAR(32) NOT NULL,
  full_name VARCHAR(140) NOT NULL DEFAULT '',
  otp_hash VARCHAR(128) NOT NULL,
  channels_sent JSONB NOT NULL DEFAULT '["sms","whatsapp"]'::jsonb,
  expires_at TIMESTAMPTZ NOT NULL,
  attempts INT NOT NULL DEFAULT 0,
  verified_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE otp_verifications ADD COLUMN IF NOT EXISTS phone VARCHAR(32);
ALTER TABLE otp_verifications ADD COLUMN IF NOT EXISTS channels_sent JSONB NOT NULL DEFAULT '["sms","whatsapp"]'::jsonb;

CREATE TABLE IF NOT EXISTS service_resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_slug VARCHAR(32) NOT NULL,
  name VARCHAR(140) NOT NULL,
  capacity INT NOT NULL DEFAULT 1,
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (service_slug, name)
);

CREATE TABLE IF NOT EXISTS service_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_slug VARCHAR(32) NOT NULL,
  resource_id UUID NOT NULL REFERENCES service_resources(id) ON DELETE CASCADE,
  slot_date DATE NOT NULL,
  start_time VARCHAR(32) NOT NULL,
  end_time VARCHAR(32) NOT NULL,
  capacity INT NOT NULL DEFAULT 1,
  booked_count INT NOT NULL DEFAULT 0,
  is_academy_or_blocked BOOLEAN NOT NULL DEFAULT FALSE,
  block_label VARCHAR(80) NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'AVAILABLE',
  locked_by_user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
  lock_expires_at TIMESTAMPTZ NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_exclusive_slot_lock
  ON service_slots (resource_id, slot_date, start_time)
  WHERE status IN ('LOCKED', 'BOOKED') AND capacity = 1;

CREATE TABLE IF NOT EXISTS pricing_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_slug VARCHAR(32) UNIQUE NOT NULL,
  base_rate NUMERIC(12,2) NOT NULL DEFAULT 300,
  peak_rate NUMERIC(12,2) NOT NULL DEFAULT 400,
  pass_rate NUMERIC(12,2) NOT NULL DEFAULT 2500,
  gst_mode VARCHAR(16) NOT NULL DEFAULT 'INCLUSIVE',
  gst_percentage NUMERIC(5,2) NOT NULL DEFAULT 18,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS turf_sports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(32) UNIQUE NOT NULL,
  name_en VARCHAR(80) NOT NULL,
  name_ta VARCHAR(80) NOT NULL,
  description_en TEXT NOT NULL DEFAULT '',
  description_ta TEXT NOT NULL DEFAULT '',
  format_label VARCHAR(80) NOT NULL DEFAULT '',
  surface_spec TEXT NOT NULL DEFAULT '',
  dimensions TEXT NOT NULL DEFAULT '',
  equipment_note TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  ball_image_url TEXT NOT NULL DEFAULT '',
  accent_hex VARCHAR(20) NOT NULL DEFAULT '#FED93C',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS turf_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  config_scope VARCHAR(16) UNIQUE NOT NULL DEFAULT 'PUBLISHED',
  online_booking_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  manual_booking_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  booking_mode VARCHAR(16) NOT NULL DEFAULT 'FIXED',
  mode_effective_from DATE NULL,
  previous_mode VARCHAR(16) NULL,
  operating_days JSONB NOT NULL DEFAULT '[0,1,2,3,4,5,6]'::jsonb,
  open_time_mins INT NOT NULL DEFAULT 360,
  close_time_mins INT NOT NULL DEFAULT 1560,
  closes_next_day BOOLEAN NOT NULL DEFAULT TRUE,
  night_start_mins INT NOT NULL DEFAULT 1080,
  night_end_mins INT NOT NULL DEFAULT 1560,
  pricing_boundary_rule VARCHAR(24) NOT NULL DEFAULT 'START_TIME',
  fixed_duration_mins INT NOT NULL DEFAULT 75,
  fixed_gap_mins INT NOT NULL DEFAULT 0,
  fixed_multi_select BOOLEAN NOT NULL DEFAULT FALSE,
  fixed_day_price_paise INT NOT NULL DEFAULT 80000,
  fixed_night_price_paise INT NOT NULL DEFAULT 99900,
  flex_min_duration_mins INT NOT NULL DEFAULT 75,
  flex_max_duration_mins INT NOT NULL DEFAULT 300,
  flex_start_interval_mins INT NOT NULL DEFAULT 15,
  flex_extension_interval_mins INT NOT NULL DEFAULT 15,
  flex_day_base_paise INT NOT NULL DEFAULT 80000,
  flex_night_base_paise INT NOT NULL DEFAULT 99900,
  flex_day_ext_paise INT NOT NULL DEFAULT 16000,
  flex_night_ext_paise INT NOT NULL DEFAULT 20000,
  flex_timeline_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  flex_bottom_sheet_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  flex_price_breakdown_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  smart_gap_mode VARCHAR(24) NOT NULL DEFAULT 'RECOMMEND_BEST',
  weekend_pricing_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  weekend_day_price_paise INT NOT NULL DEFAULT 80000,
  weekend_night_price_paise INT NOT NULL DEFAULT 99900,
  weekend_day_ext_paise INT NOT NULL DEFAULT 16000,
  weekend_night_ext_paise INT NOT NULL DEFAULT 20000,
  weekly_mode_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  weekly_modes_json JSONB NOT NULL DEFAULT '{"0":"FIXED","1":"FIXED","2":"FIXED","3":"FIXED","4":"FIXED","5":"FIXED","6":"FIXED"}'::jsonb,
  advance_booking_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  advance_window_days INT NOT NULL DEFAULT 30,
  allow_same_day BOOLEAN NOT NULL DEFAULT TRUE,
  min_advance_notice_mins INT NOT NULL DEFAULT 15,
  daily_release_time VARCHAR(8) NOT NULL DEFAULT '00:00',
  show_fully_booked_dates BOOLEAN NOT NULL DEFAULT TRUE,
  show_remaining_availability BOOLEAN NOT NULL DEFAULT TRUE,
  show_holiday_info BOOLEAN NOT NULL DEFAULT TRUE,
  show_promo_dates BOOLEAN NOT NULL DEFAULT TRUE,
  hold_duration_mins INT NOT NULL DEFAULT 10,
  cancellation_window_hours INT NOT NULL DEFAULT 4,
  reschedule_window_hours INT NOT NULL DEFAULT 4,
  online_payment_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  pay_at_venue_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  advance_payment_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  deposit_type VARCHAR(16) NOT NULL DEFAULT 'PERCENT',
  deposit_value INT NOT NULL DEFAULT 100,
  coupons_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  whatsapp_confirmation_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  qr_confirmation_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  mascot_visible BOOLEAN NOT NULL DEFAULT TRUE,
  mascot_animation_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  mascot_image_url TEXT NOT NULL DEFAULT '/images/turf%20mascot.png',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS turf_calendar_overrides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_name VARCHAR(120) NOT NULL,
  rule_type VARCHAR(24) NOT NULL DEFAULT 'DATE_OVERRIDE',
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  weekdays_json JSONB NOT NULL DEFAULT '[0,1,2,3,4,5,6]'::jsonb,
  is_closed BOOLEAN NOT NULL DEFAULT FALSE,
  open_time_mins INT NULL,
  close_time_mins INT NULL,
  booking_mode VARCHAR(16) NULL,
  day_price_paise INT NULL,
  night_price_paise INT NULL,
  day_ext_paise INT NULL,
  night_ext_paise INT NULL,
  offer_badge VARCHAR(64) NULL,
  offer_description TEXT NULL,
  public_message TEXT NULL,
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  priority INT NOT NULL DEFAULT 10,
  created_by VARCHAR(120) NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_turf_calendar_overrides_dates
  ON turf_calendar_overrides (start_date, end_date, is_visible);

CREATE TABLE IF NOT EXISTS turf_maintenance_blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_id UUID NOT NULL REFERENCES service_resources(id) ON DELETE CASCADE,
  block_scope VARCHAR(24) NOT NULL DEFAULT 'TIME_RANGE',
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  start_time_mins INT NOT NULL DEFAULT 360,
  end_time_mins INT NOT NULL DEFAULT 1560,
  weekdays_json JSONB NOT NULL DEFAULT '[0,1,2,3,4,5,6]'::jsonb,
  reason VARCHAR(140) NOT NULL DEFAULT 'Turf Maintenance',
  internal_notes TEXT NULL,
  public_message TEXT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by VARCHAR(120) NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_turf_maintenance_blocks_dates
  ON turf_maintenance_blocks (resource_id, start_date, end_date, is_active);

CREATE TABLE IF NOT EXISTS turf_recurring_bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  series_ref VARCHAR(48) UNIQUE NOT NULL,
  resource_id UUID NOT NULL REFERENCES service_resources(id) ON DELETE RESTRICT,
  sport_slug VARCHAR(32) NOT NULL DEFAULT 'football',
  customer_name VARCHAR(140) NOT NULL,
  customer_phone VARCHAR(32) NOT NULL,
  team_name VARCHAR(140) NULL,
  recurrence_type VARCHAR(24) NOT NULL DEFAULT 'WEEKLY',
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  weekdays_json JSONB NOT NULL DEFAULT '[1,3,5]'::jsonb,
  start_time_mins INT NOT NULL,
  end_time_mins INT NOT NULL,
  session_price_paise INT NOT NULL DEFAULT 0,
  discount_paise INT NOT NULL DEFAULT 0,
  total_amount_paise INT NOT NULL DEFAULT 0,
  advance_received_paise INT NOT NULL DEFAULT 0,
  balance_paise INT NOT NULL DEFAULT 0,
  payment_status VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  status VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
  notes TEXT NULL,
  created_by VARCHAR(120) NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS service_bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_reference VARCHAR(48) UNIQUE NOT NULL,
  user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
  service_slug VARCHAR(32) NOT NULL,
  resource_id UUID NOT NULL REFERENCES service_resources(id) ON DELETE RESTRICT,
  slot_id UUID NULL REFERENCES service_slots(id) ON DELETE SET NULL,
  source VARCHAR(24) NOT NULL DEFAULT 'WEBSITE',
  external_booking_id VARCHAR(128) NULL,
  customer_name VARCHAR(140) NOT NULL DEFAULT 'Porunai Guest',
  customer_phone VARCHAR(32) NOT NULL DEFAULT '',
  customer_email VARCHAR(160) NULL,
  sport_slug VARCHAR(32) NULL,
  team_name VARCHAR(140) NULL,
  booking_notes TEXT NULL,
  internal_notes TEXT NULL,
  booking_mode VARCHAR(16) NULL,
  booking_date DATE NOT NULL,
  start_time VARCHAR(32) NOT NULL,
  end_time VARCHAR(32) NOT NULL,
  start_minute_offset INT NULL,
  end_minute_offset INT NULL,
  start_at TIMESTAMPTZ NULL,
  end_at TIMESTAMPTZ NULL,
  duration_mins INT NULL,
  guest_count INT NOT NULL DEFAULT 1,
  base_amount NUMERIC(12,2) NOT NULL,
  discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  coupon_code VARCHAR(48) NULL,
  gst_amount NUMERIC(12,2) NOT NULL,
  total_amount NUMERIC(12,2) NOT NULL,
  total_amount_paise INT NULL,
  amount_paid_paise INT NULL,
  balance_amount_paise INT NULL,
  pricing_breakdown_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  recurring_id UUID NULL REFERENCES turf_recurring_bookings(id) ON DELETE SET NULL,
  legacy_resource_name VARCHAR(140) NULL,
  booking_status VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  payment_status VARCHAR(24) NOT NULL DEFAULT 'UNPAID',
  payment_method VARCHAR(24) NOT NULL DEFAULT 'RAZORPAY',
  razorpay_order_id VARCHAR(120) UNIQUE NULL,
  razorpay_payment_id VARCHAR(120) UNIQUE NULL,
  razorpay_signature VARCHAR(256) NULL,
  expires_at TIMESTAMPTZ NULL,
  checked_in_at TIMESTAMPTZ NULL,
  checked_in_by VARCHAR(120) NULL,
  cancelled_at TIMESTAMPTZ NULL,
  cancellation_reason TEXT NULL,
  refund_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  refund_status VARCHAR(24) NOT NULL DEFAULT 'NONE',
  razorpay_refund_id VARCHAR(120) NULL,
  whatsapp_dispatch_mode VARCHAR(16) NOT NULL DEFAULT 'AUTO',
  whatsapp_sent_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Unified Booking Engine migrations on service_bookings
ALTER TABLE service_bookings ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE service_bookings ALTER COLUMN slot_id DROP NOT NULL;
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS source VARCHAR(24) NOT NULL DEFAULT 'WEBSITE';
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS external_booking_id VARCHAR(128) NULL;
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS customer_name VARCHAR(140) NOT NULL DEFAULT 'Porunai Guest';
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS customer_phone VARCHAR(32) NOT NULL DEFAULT '';
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS customer_email VARCHAR(160) NULL;
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS sport_slug VARCHAR(32) NULL;
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS team_name VARCHAR(140) NULL;
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS booking_notes TEXT NULL;
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS internal_notes TEXT NULL;
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS booking_mode VARCHAR(16) NULL;
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS start_minute_offset INT NULL;
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS end_minute_offset INT NULL;
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS start_at TIMESTAMPTZ NULL;
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS end_at TIMESTAMPTZ NULL;
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS duration_mins INT NULL;
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS total_amount_paise INT NULL;
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS amount_paid_paise INT NULL;
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS balance_amount_paise INT NULL;
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS pricing_breakdown_json JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS recurring_id UUID NULL;
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS legacy_resource_name VARCHAR(140) NULL;
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0;
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS coupon_code VARCHAR(48) NULL;
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS payment_method VARCHAR(24) NOT NULL DEFAULT 'RAZORPAY';
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ NULL;
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS checked_in_at TIMESTAMPTZ NULL;
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS checked_in_by VARCHAR(120) NULL;
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ NULL;
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS cancellation_reason TEXT NULL;
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS refund_amount NUMERIC(12,2) NOT NULL DEFAULT 0;
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS refund_status VARCHAR(24) NOT NULL DEFAULT 'NONE';
ALTER TABLE service_bookings ADD COLUMN IF NOT EXISTS razorpay_refund_id VARCHAR(120) NULL;

CREATE INDEX IF NOT EXISTS idx_service_bookings_phone_status
  ON service_bookings (customer_phone, booking_status, payment_status, expires_at);
CREATE INDEX IF NOT EXISTS idx_service_bookings_date
  ON service_bookings (booking_date, service_slug);
CREATE INDEX IF NOT EXISTS idx_service_bookings_timerange
  ON service_bookings (resource_id, start_at, end_at)
  WHERE start_at IS NOT NULL AND end_at IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_service_bookings_playspots_ext_id
  ON service_bookings (source, external_booking_id)
  WHERE external_booking_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS booking_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NULL REFERENCES service_bookings(id) ON DELETE CASCADE,
  service_slug VARCHAR(32) NOT NULL,
  resource_id UUID NOT NULL REFERENCES service_resources(id) ON DELETE CASCADE,
  sport_slug VARCHAR(32) NULL,
  booking_date DATE NOT NULL,
  start_time VARCHAR(16) NOT NULL,
  end_time VARCHAR(16) NOT NULL,
  start_minute_offset INT NULL,
  end_minute_offset INT NULL,
  start_at TIMESTAMPTZ NULL,
  end_at TIMESTAMPTZ NULL,
  slot_status VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  is_exclusive BOOLEAN NOT NULL DEFAULT TRUE,
  guest_count INT NOT NULL DEFAULT 1,
  unit_price NUMERIC(12,2) NOT NULL DEFAULT 0,
  block_reason VARCHAR(180) NULL,
  legacy_resource_name VARCHAR(140) NULL,
  created_by VARCHAR(120) NULL,
  expires_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE booking_slots ADD COLUMN IF NOT EXISTS sport_slug VARCHAR(32) NULL;
ALTER TABLE booking_slots ADD COLUMN IF NOT EXISTS start_minute_offset INT NULL;
ALTER TABLE booking_slots ADD COLUMN IF NOT EXISTS end_minute_offset INT NULL;
ALTER TABLE booking_slots ADD COLUMN IF NOT EXISTS start_at TIMESTAMPTZ NULL;
ALTER TABLE booking_slots ADD COLUMN IF NOT EXISTS end_at TIMESTAMPTZ NULL;
ALTER TABLE booking_slots ADD COLUMN IF NOT EXISTS legacy_resource_name VARCHAR(140) NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_booking_slots_exclusive_active
  ON booking_slots (resource_id, booking_date, start_time)
  WHERE is_exclusive = TRUE
    AND slot_status IN ('PENDING', 'CONFIRMED', 'CHECKED_IN', 'BLOCKED_ADMIN');

CREATE UNIQUE INDEX IF NOT EXISTS idx_booking_slots_admin_block
  ON booking_slots (resource_id, booking_date, start_time)
  WHERE slot_status = 'BLOCKED_ADMIN';

CREATE INDEX IF NOT EXISTS idx_booking_slots_lookup
  ON booking_slots (service_slug, resource_id, booking_date, slot_status);

CREATE INDEX IF NOT EXISTS idx_booking_slots_timerange
  ON booking_slots (resource_id, start_at, end_at)
  WHERE start_at IS NOT NULL AND end_at IS NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'excl_turf_booking_slots_no_overlap'
  ) THEN
    ALTER TABLE booking_slots
      ADD CONSTRAINT excl_turf_booking_slots_no_overlap
      EXCLUDE USING gist (
        resource_id WITH =,
        tstzrange(start_at, end_at, '[)') WITH &&
      )
      WHERE (
        service_slug = 'turf'
        AND is_exclusive = TRUE
        AND slot_status IN ('PENDING', 'CONFIRMED', 'CHECKED_IN', 'BLOCKED_ADMIN')
        AND start_at IS NOT NULL
        AND end_at IS NOT NULL
      );
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS facility_schedules (
  service_slug VARCHAR(32) PRIMARY KEY,
  mode VARCHAR(16) NOT NULL DEFAULT 'EXCLUSIVE',
  open_hour INT NOT NULL DEFAULT 6,
  close_hour INT NOT NULL DEFAULT 22,
  slot_duration_mins INT NOT NULL DEFAULT 60,
  peak_start_hour INT NOT NULL DEFAULT 18,
  peak_end_hour INT NOT NULL DEFAULT 22,
  weekend_is_peak BOOLEAN NOT NULL DEFAULT TRUE,
  refund_full_hours INT NOT NULL DEFAULT 24,
  refund_partial_hours INT NOT NULL DEFAULT 6,
  refund_partial_percent INT NOT NULL DEFAULT 50,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(48) UNIQUE NOT NULL,
  discount_type VARCHAR(16) NOT NULL DEFAULT 'FLAT',
  discount_value NUMERIC(10,2) NOT NULL DEFAULT 0,
  min_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  max_discount NUMERIC(10,2) NULL,
  service_slug VARCHAR(32) NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  expires_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS playspots_sync_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  direction VARCHAR(16) NOT NULL,
  action VARCHAR(32) NOT NULL,
  booking_id UUID NULL REFERENCES service_bookings(id) ON DELETE SET NULL,
  external_booking_id VARCHAR(128) NULL,
  service_slug VARCHAR(32) NULL,
  resource_name VARCHAR(140) NULL,
  booking_date DATE NULL,
  slot_summary TEXT NULL,
  sync_status VARCHAR(32) NOT NULL DEFAULT 'MANUAL_PENDING',
  payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  response_text TEXT NULL,
  resolved_by VARCHAR(120) NULL,
  resolved_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS booking_qr_passes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID UNIQUE NOT NULL REFERENCES service_bookings(id) ON DELETE CASCADE,
  qr_token VARCHAR(128) UNIQUE NOT NULL,
  qr_payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  qr_status VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
  scanned_at TIMESTAMPTZ NULL,
  scanned_by_admin VARCHAR(120) NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS whatsapp_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_slug VARCHAR(32) NOT NULL,
  template_key VARCHAR(64) NOT NULL,
  body_text TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (service_slug, template_key)
);

ALTER TABLE whatsapp_templates ADD COLUMN IF NOT EXISTS service_slug VARCHAR(32) NOT NULL DEFAULT 'global';
ALTER TABLE whatsapp_templates ADD COLUMN IF NOT EXISTS template_key VARCHAR(64) NOT NULL DEFAULT 'DEFAULT';
ALTER TABLE whatsapp_templates ADD COLUMN IF NOT EXISTS body_text TEXT NOT NULL DEFAULT '';
CREATE UNIQUE INDEX IF NOT EXISTS idx_whatsapp_templates_slug_key ON whatsapp_templates (service_slug, template_key);

CREATE TABLE IF NOT EXISTS integration_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  whatsapp_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  sms_otp_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  whatsapp_otp_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  sms_otp_template TEXT NOT NULL DEFAULT 'Your Porunai Sports Club OTP is {{otp}}. Valid for 5 minutes.',
  whatsapp_otp_template TEXT NOT NULL DEFAULT 'Your Porunai Sports Club verification code is {{otp}}. Valid for 5 minutes.',
  whatsapp_provider VARCHAR(48) NOT NULL DEFAULT 'meta-cloud-api',
  whatsapp_dispatch_mode VARCHAR(16) NOT NULL DEFAULT 'AUTO',
  razorpay_test_mode BOOLEAN NOT NULL DEFAULT TRUE,
  slot_lock_minutes INT NOT NULL DEFAULT 10,
  max_pending_per_phone INT NOT NULL DEFAULT 2,
  playspots_sync_mode VARCHAR(24) NOT NULL DEFAULT 'MANUAL_BACKUP',
  playspots_api_url TEXT NULL,
  playspots_venue_id VARCHAR(120) NULL,
  playspots_api_key TEXT NULL,
  playspots_webhook_secret TEXT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE integration_settings ALTER COLUMN slot_lock_minutes SET DEFAULT 10;
ALTER TABLE integration_settings ADD COLUMN IF NOT EXISTS max_pending_per_phone INT NOT NULL DEFAULT 2;
ALTER TABLE integration_settings ADD COLUMN IF NOT EXISTS playspots_sync_mode VARCHAR(24) NOT NULL DEFAULT 'MANUAL_BACKUP';
ALTER TABLE integration_settings ADD COLUMN IF NOT EXISTS playspots_api_url TEXT NULL;
ALTER TABLE integration_settings ADD COLUMN IF NOT EXISTS playspots_venue_id VARCHAR(120) NULL;
ALTER TABLE integration_settings ADD COLUMN IF NOT EXISTS playspots_api_key TEXT NULL;
ALTER TABLE integration_settings ADD COLUMN IF NOT EXISTS playspots_webhook_secret TEXT NULL;

ALTER TABLE integration_settings ADD COLUMN IF NOT EXISTS sms_otp_enabled BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE integration_settings ADD COLUMN IF NOT EXISTS whatsapp_otp_enabled BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE integration_settings ADD COLUMN IF NOT EXISTS sms_otp_template TEXT NOT NULL DEFAULT 'Your Porunai Sports Club OTP is {{otp}}. Valid for 5 minutes.';
ALTER TABLE integration_settings ADD COLUMN IF NOT EXISTS whatsapp_otp_template TEXT NOT NULL DEFAULT 'Your Porunai Sports Club verification code is {{otp}}. Valid for 5 minutes.';

CREATE TABLE IF NOT EXISTS webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id VARCHAR(140) UNIQUE NOT NULL,
  event_type VARCHAR(80) NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cms_sections (
  id SERIAL PRIMARY KEY,
  page_key VARCHAR(64) NOT NULL,
  section_key VARCHAR(64) NOT NULL,
  content_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (page_key, section_key)
);

ALTER TABLE integration_settings ADD COLUMN IF NOT EXISTS testimonials_source_mode VARCHAR(24) NOT NULL DEFAULT 'BOTH_HYBRID';
ALTER TABLE integration_settings ADD COLUMN IF NOT EXISTS gbp_account_id VARCHAR(120) NULL;
ALTER TABLE integration_settings ADD COLUMN IF NOT EXISTS gbp_location_id VARCHAR(120) NULL;
ALTER TABLE integration_settings ADD COLUMN IF NOT EXISTS gbp_place_review_url TEXT NULL;
ALTER TABLE integration_settings ADD COLUMN IF NOT EXISTS gbp_cached_rating NUMERIC(3,2) NOT NULL DEFAULT 4.9;
ALTER TABLE integration_settings ADD COLUMN IF NOT EXISTS gbp_cached_total_reviews INT NOT NULL DEFAULT 142;
ALTER TABLE integration_settings ADD COLUMN IF NOT EXISTS gbp_min_star_filter INT NOT NULL DEFAULT 4;
ALTER TABLE integration_settings ADD COLUMN IF NOT EXISTS gbp_last_synced_at TIMESTAMPTZ NULL;

CREATE TABLE IF NOT EXISTS testimonials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source VARCHAR(24) NOT NULL DEFAULT 'MANUAL',
  external_review_id VARCHAR(160) UNIQUE NULL,
  author_name VARCHAR(140) NOT NULL,
  author_avatar_url TEXT NULL,
  author_subtitle VARCHAR(140) NULL,
  rating INT NOT NULL DEFAULT 5 CHECK (rating >= 1 AND rating <= 5),
  amenity_tag VARCHAR(32) NOT NULL DEFAULT 'All',
  quote TEXT NOT NULL,
  reviewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS club_subscribers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contact VARCHAR(160) UNIQUE NOT NULL,
  contact_type VARCHAR(24) NOT NULL DEFAULT 'whatsapp',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS turf_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor VARCHAR(120) NOT NULL DEFAULT 'Super Admin',
  action VARCHAR(64) NOT NULL,
  entity_type VARCHAR(64) NOT NULL,
  entity_id VARCHAR(120) NULL,
  details_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS media_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  url TEXT UNIQUE NOT NULL,
  filename VARCHAR(255) NOT NULL,
  section_tag VARCHAR(64) NOT NULL DEFAULT 'turf',
  alt_text VARCHAR(255) NOT NULL DEFAULT '',
  is_protected BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Legacy / route-specific operational tables consolidated from ensureSchema()
CREATE TABLE IF NOT EXISTS staff_users (
  id SERIAL PRIMARY KEY,
  staff_code VARCHAR(32) UNIQUE NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  username VARCHAR(64) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(64) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'Active',
  permissions_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS facility_items (
  id SERIAL PRIMARY KEY,
  facility_key VARCHAR(48) NOT NULL,
  item_key VARCHAR(64) NOT NULL,
  title VARCHAR(140) NOT NULL,
  subtitle TEXT DEFAULT '',
  price NUMERIC(12,2) NOT NULL DEFAULT 0,
  price_unit VARCHAR(48) DEFAULT 'per session',
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  meta_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (facility_key, item_key)
);

CREATE TABLE IF NOT EXISTS finance_ledger (
  id SERIAL PRIMARY KEY,
  invoice_no VARCHAR(48) UNIQUE NOT NULL,
  facility VARCHAR(64) NOT NULL,
  customer_name VARCHAR(120) NOT NULL,
  hsn_sac VARCHAR(24) NOT NULL,
  gross_amount NUMERIC(12,2) NOT NULL,
  gst_rate NUMERIC(5,2) NOT NULL DEFAULT 18,
  net_taxable NUMERIC(12,2) NOT NULL,
  cgst_amount NUMERIC(12,2) NOT NULL,
  sgst_amount NUMERIC(12,2) NOT NULL,
  payment_mode VARCHAR(32) NOT NULL DEFAULT 'Razorpay',
  status VARCHAR(24) NOT NULL DEFAULT 'Settled',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bookings (
  id SERIAL PRIMARY KEY,
  ref_code VARCHAR(48) UNIQUE NOT NULL,
  facility VARCHAR(64) NOT NULL,
  item_title VARCHAR(140) NOT NULL,
  customer_name VARCHAR(120) NOT NULL,
  phone VARCHAR(32) DEFAULT '',
  date_label VARCHAR(80) NOT NULL,
  slot_label VARCHAR(80) DEFAULT '',
  amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  status VARCHAR(32) NOT NULL DEFAULT 'Confirmed',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS turf_splits (
  id SERIAL PRIMARY KEY,
  idempotency_key VARCHAR(64) UNIQUE NOT NULL,
  sport VARCHAR(32) NOT NULL DEFAULT 'football',
  total_fee NUMERIC(12,2) NOT NULL,
  player_count INT NOT NULL,
  exact_share NUMERIC(12,2) NOT NULL,
  rounded_share INT NOT NULL,
  paid_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS turf_open_spots (
  id SERIAL PRIMARY KEY,
  idempotency_key VARCHAR(64) UNIQUE,
  match_title VARCHAR(140) NOT NULL,
  sport VARCHAR(32) NOT NULL,
  host_name VARCHAR(100) NOT NULL,
  time_slot VARCHAR(80) NOT NULL,
  per_head_fee INT NOT NULL,
  needed_role VARCHAR(100) NOT NULL,
  skill_level VARCHAR(48) NOT NULL DEFAULT 'Intermediate',
  spots_open INT NOT NULL DEFAULT 1,
  note TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pool_cms_sections (
  id SERIAL PRIMARY KEY,
  section_key VARCHAR(64) UNIQUE NOT NULL,
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  content_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pool_slots (
  id SERIAL PRIMARY KEY,
  slot_date DATE NOT NULL DEFAULT CURRENT_DATE,
  start_time VARCHAR(24) NOT NULL,
  end_time VARCHAR(24) NOT NULL,
  lane_or_pool VARCHAR(64) NOT NULL,
  capacity INT NOT NULL DEFAULT 6,
  booked_count INT NOT NULL DEFAULT 0,
  is_academy_block BOOLEAN NOT NULL DEFAULT FALSE,
  academy_batch_name VARCHAR(120),
  status VARCHAR(32) NOT NULL DEFAULT 'AVAILABLE'
);

CREATE TABLE IF NOT EXISTS pool_academy_blocks (
  id SERIAL PRIMARY KEY,
  batch_name VARCHAR(120) NOT NULL,
  days_pattern VARCHAR(64) NOT NULL,
  start_time VARCHAR(24) NOT NULL,
  end_time VARCHAR(24) NOT NULL,
  lanes VARCHAR(64) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS pool_pricing_config (
  id SERIAL PRIMARY KEY,
  base_rate NUMERIC(10,2) NOT NULL DEFAULT 300,
  peak_rate NUMERIC(10,2) NOT NULL DEFAULT 350,
  pass_rate NUMERIC(10,2) NOT NULL DEFAULT 2400,
  gst_mode VARCHAR(16) NOT NULL DEFAULT 'INCLUSIVE',
  gst_percent NUMERIC(5,2) NOT NULL DEFAULT 18,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pool_bookings (
  id SERIAL PRIMARY KEY,
  booking_ref VARCHAR(48) UNIQUE NOT NULL,
  swimmer_name VARCHAR(120) NOT NULL,
  phone VARCHAR(32) NOT NULL,
  slot_id INT REFERENCES pool_slots(id),
  swimmers_count INT NOT NULL DEFAULT 1,
  total_amount NUMERIC(10,2) NOT NULL,
  gst_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  payment_status VARCHAR(24) NOT NULL DEFAULT 'PAID',
  qr_code_token VARCHAR(64) UNIQUE NOT NULL,
  qr_checked_in BOOLEAN NOT NULL DEFAULT FALSE,
  whatsapp_delivery_mode VARCHAR(16) NOT NULL DEFAULT 'AUTO',
  whatsapp_status VARCHAR(24) NOT NULL DEFAULT 'SENT',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pool_members (
  id SERIAL PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  guardian_name VARCHAR(120),
  phone VARCHAR(32) NOT NULL,
  batch_level VARCHAR(80) NOT NULL,
  preferred_slot VARCHAR(64) NOT NULL,
  safety_notes TEXT DEFAULT '',
  total_paid NUMERIC(10,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pool_ledger (
  id SERIAL PRIMARY KEY,
  entry_type VARCHAR(16) NOT NULL,
  category VARCHAR(80) NOT NULL,
  amount NUMERIC(10,2) NOT NULL,
  notes TEXT DEFAULT '',
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
