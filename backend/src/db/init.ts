import fs from "node:fs";
import path from "node:path";
import { query } from "../db";

export async function initDatabase() {
  const schemaPath = path.resolve(process.cwd(), "src/db/schema.sql");
  if (!fs.existsSync(schemaPath)) {
    console.warn("[db/init] schema.sql not found at", schemaPath);
    return;
  }

  const sql = fs.readFileSync(schemaPath, "utf8");
  await query(sql);

  // Idempotent default pricing configs per service
  const services = [
    { slug: "pool", base: 300, peak: 350, pass: 2500 },
    { slug: "turf", base: 800, peak: 999, pass: 4500 },
    { slug: "coworking", base: 499, peak: 699, pass: 5999 },
    { slug: "banquet", base: 25000, peak: 35000, pass: 0 },
    { slug: "cafe", base: 350, peak: 500, pass: 0 },
  ];

  for (const svc of services) {
    await query(
      `INSERT INTO pricing_configs (service_slug, base_rate, peak_rate, pass_rate, gst_mode, gst_percentage)
       VALUES ($1, $2, $3, $4, 'INCLUSIVE', 18)
       ON CONFLICT (service_slug) DO NOTHING`,
      [svc.slug, svc.base, svc.peak, svc.pass]
    );
  }
  // Sync turf pricing_configs away from legacy 1200/1500 defaults if still unchanged
  await query(
    `UPDATE pricing_configs
     SET base_rate = 800, peak_rate = 999, updated_at = NOW()
     WHERE service_slug = 'turf' AND base_rate = 1200 AND peak_rate = 1500`
  );

  // Idempotent integration settings row
  const { rows: intRows } = await query(`SELECT id, slot_lock_minutes FROM integration_settings LIMIT 1`);
  if (intRows.length === 0) {
    await query(
      `INSERT INTO integration_settings (whatsapp_enabled, whatsapp_provider, whatsapp_dispatch_mode, razorpay_test_mode, slot_lock_minutes, max_pending_per_phone, playspots_sync_mode)
       VALUES (TRUE, 'meta-cloud-api', 'AUTO', TRUE, 10, 2, 'MANUAL_BACKUP')`
    );
  } else if (Number(intRows[0]?.slot_lock_minutes) === 5) {
    await query(`UPDATE integration_settings SET slot_lock_minutes = 10 WHERE id = $1`, [intRows[0].id]);
  }

  // Idempotent initial pool pricing & WhatsApp templates
  await query(`
    INSERT INTO pool_pricing_config (id, base_rate, peak_rate, pass_rate, gst_mode, gst_percent)
    VALUES (1, 300, 350, 2400, 'INCLUSIVE', 18)
    ON CONFLICT (id) DO NOTHING
  `);
  await query(`
    INSERT INTO whatsapp_templates (service_slug, template_key, body_text)
    VALUES
      ('global', 'pool_booking_qr', 'Hi {{swimmer_name}}, your Pool session ({{lane}}) at {{slot_time}} is confirmed! QR Pass: {{qr_code_token}}'),
      ('global', 'pool_academy_enquiry', 'Hi Porunai Swim Academy! Enquiring for {{batch}} ({{slot_time}}).')
    ON CONFLICT (service_slug, template_key) DO NOTHING
  `);

  // Idempotent facility schedules (opening hours, slot length, mode, peak & refund policy)
  const schedules = [
    { slug: "turf", mode: "EXCLUSIVE", open: 6, close: 26, dur: 75, pStart: 18, pEnd: 26, wknd: false, rFull: 24, rPart: 6, rPct: 50 },
    { slug: "pool", mode: "CAPACITY", open: 6, close: 21, dur: 60, pStart: 17, pEnd: 21, wknd: true, rFull: 24, rPart: 6, rPct: 50 },
    { slug: "coworking", mode: "CAPACITY", open: 8, close: 22, dur: 60, pStart: 10, pEnd: 18, wknd: false, rFull: 24, rPart: 6, rPct: 50 },
    { slug: "banquet", mode: "EXCLUSIVE", open: 7, close: 23, dur: 360, pStart: 17, pEnd: 23, wknd: true, rFull: 48, rPart: 24, rPct: 50 },
    { slug: "cafe", mode: "CAPACITY", open: 7, close: 22, dur: 60, pStart: 18, pEnd: 22, wknd: true, rFull: 24, rPart: 6, rPct: 50 },
  ];

  for (const s of schedules) {
    await query(
      `INSERT INTO facility_schedules (service_slug, mode, open_hour, close_hour, slot_duration_mins, peak_start_hour, peak_end_hour, weekend_is_peak, refund_full_hours, refund_partial_hours, refund_partial_percent)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       ON CONFLICT (service_slug) DO NOTHING`,
      [s.slug, s.mode, s.open, s.close, s.dur, s.pStart, s.pEnd, s.wknd, s.rFull, s.rPart, s.rPct]
    );
  }
  // Upgrade legacy turf schedule (5-23, 60m) to Porunai Turf rules (6 AM - 2 AM next day, 75m)
  await query(
    `UPDATE facility_schedules
     SET open_hour = 6, close_hour = 26, slot_duration_mins = 75, peak_start_hour = 18, peak_end_hour = 26, weekend_is_peak = FALSE, updated_at = NOW()
     WHERE service_slug = 'turf' AND open_hour = 5 AND close_hour = 23 AND slot_duration_mins = 60`
  );

  // Consolidate Turf to ONE canonical physical turf resource safely
  const { rows: existingTurfResources } = await query(
    `SELECT id, name, metadata_json, is_active FROM service_resources WHERE service_slug = 'turf' ORDER BY id ASC`
  );
  let canonicalTurfId: string | null = null;
  const canonicalExisting = existingTurfResources.find(
    (r) => String(r.name) === "Porunai Turf" || String((r.metadata_json as Record<string, unknown>)?.code || "") === "porunai-turf-1"
  );
  if (canonicalExisting) {
    canonicalTurfId = String(canonicalExisting.id);
    await query(
      `UPDATE service_resources
       SET name = 'Porunai Turf', capacity = 1, is_active = TRUE,
           metadata_json = '{"code":"porunai-turf-1","exclusive":true,"single_physical_turf":true,"sports":["football","cricket","volleyball"]}'::jsonb
       WHERE id = $1`,
      [canonicalTurfId]
    );
  } else if (existingTurfResources.length > 0) {
    // Prefer Pitch A if present as the canonical ID so existing bookings stay linked cleanly
    const pitchA =
      existingTurfResources.find((r) => String((r.metadata_json as Record<string, unknown>)?.code || "") === "fb-a") ||
      existingTurfResources[0];
    canonicalTurfId = String(pitchA.id);

    // Detect overlapping active future bookings across legacy courts before consolidating
    const { rows: futureTurfBookings } = await query(
      `SELECT id, booking_reference, resource_id, booking_date, start_time, end_time, booking_status
       FROM service_bookings
       WHERE service_slug = 'turf'
         AND booking_status IN ('PENDING', 'CONFIRMED', 'CHECKED_IN')
         AND booking_date >= CURRENT_DATE`
    );
    if (futureTurfBookings.length > 1) {
      console.warn(
        `[turf/migration] Detected ${futureTurfBookings.length} active future turf bookings during consolidation; preserving all without auto-cancellation.`
      );
    }

    // Preserve legacy court name snapshot on historical bookings & slots before re-pointing
    await query(
      `UPDATE service_bookings sb
       SET legacy_resource_name = COALESCE(sb.legacy_resource_name, sr.name),
           sport_slug = COALESCE(sb.sport_slug, NULLIF(sr.metadata_json->>'sport', ''), 'football'),
           resource_id = $1
       FROM service_resources sr
       WHERE sb.resource_id = sr.id
         AND sb.service_slug = 'turf'
         AND sb.resource_id != $1`,
      [canonicalTurfId]
    );
    await query(
      `UPDATE booking_slots bs
       SET legacy_resource_name = COALESCE(bs.legacy_resource_name, sr.name),
           sport_slug = COALESCE(bs.sport_slug, NULLIF(sr.metadata_json->>'sport', ''), 'football'),
           resource_id = $1
       FROM service_resources sr
       WHERE bs.resource_id = sr.id
         AND bs.service_slug = 'turf'
         AND bs.resource_id != $1`,
      [canonicalTurfId]
    );

    // Deactivate duplicate legacy turf court resources (never delete history)
    await query(
      `UPDATE service_resources SET is_active = FALSE WHERE service_slug = 'turf' AND id != $1`,
      [canonicalTurfId]
    );
    await query(
      `UPDATE service_resources
       SET name = 'Porunai Turf', capacity = 1, is_active = TRUE,
           metadata_json = '{"code":"porunai-turf-1","exclusive":true,"single_physical_turf":true,"sports":["football","cricket","volleyball"]}'::jsonb
       WHERE id = $1`,
      [canonicalTurfId]
    );
  } else {
    const { rows: insTurf } = await query(
      `INSERT INTO service_resources (service_slug, name, capacity, metadata_json, is_active)
       VALUES ('turf', 'Porunai Turf', 1, '{"code":"porunai-turf-1","exclusive":true,"single_physical_turf":true,"sports":["football","cricket","volleyball"]}'::jsonb, TRUE)
       RETURNING id`
    );
    canonicalTurfId = String(insTurf[0].id);
  }

  // Backfill start_at / end_at / duration_mins on any existing turf bookings/slots
  await query(
    `UPDATE service_bookings
     SET sport_slug = COALESCE(sport_slug, 'football'),
         booking_mode = COALESCE(booking_mode, 'FIXED'),
         total_amount_paise = COALESCE(total_amount_paise, ROUND(total_amount * 100)::int),
         amount_paid_paise = COALESCE(amount_paid_paise, CASE WHEN payment_status = 'PAID' THEN ROUND(total_amount * 100)::int ELSE 0 END),
         balance_amount_paise = COALESCE(balance_amount_paise, CASE WHEN payment_status = 'PAID' THEN 0 ELSE ROUND(total_amount * 100)::int END),
         start_at = COALESCE(start_at, ((booking_date::text || ' ' || start_time || ':00+05:30')::timestamptz)),
         end_at = COALESCE(end_at, ((booking_date::text || ' ' || end_time || ':00+05:30')::timestamptz))
     WHERE service_slug = 'turf'
       AND (start_at IS NULL OR end_at IS NULL OR total_amount_paise IS NULL OR sport_slug IS NULL)`
  );
  await query(
    `UPDATE booking_slots
     SET sport_slug = COALESCE(sport_slug, 'football'),
         start_at = COALESCE(start_at, ((booking_date::text || ' ' || start_time || ':00+05:30')::timestamptz)),
         end_at = COALESCE(end_at, ((booking_date::text || ' ' || end_time || ':00+05:30')::timestamptz))
     WHERE service_slug = 'turf'
       AND (start_at IS NULL OR end_at IS NULL OR sport_slug IS NULL)`
  );

  // Idempotent Turf Config (PUBLISHED + DRAFT)
  for (const scope of ["PUBLISHED", "DRAFT"]) {
    await query(
      `INSERT INTO turf_config (config_scope) VALUES ($1) ON CONFLICT (config_scope) DO NOTHING`,
      [scope]
    );
  }

  // Idempotent Turf Sports (all share the single physical turf)
  const turfSportsDefaults = [
    {
      slug: "football",
      name_en: "Football",
      name_ta: "ஃபுட்பால்",
      description_en: "FIFA-grade monofilament turf with crisp ball roll and high-lux floodlights.",
      description_ta: "தரமான FIFA தர புல்வெளி மற்றும் இரவு நேர LED மின்விளக்குகள்.",
      format_label: "5v5 / 7v7",
      surface_spec: "60mm monofilament turf with 12mm shock pad & silica infill",
      dimensions: "38m × 22m enclosed floodlit turf",
      equipment_note: "Bring turf/AG boots or flat trainers; match balls provided.",
      image_url: "/images/football%20turf%20%203d.webp",
      ball_image_url: "/images/football.webp",
      accent_hex: "#FED93C",
      sort_order: 1,
    },
    {
      slug: "cricket",
      name_en: "Cricket",
      name_ta: "கிரிக்கெட்",
      description_en: "22-yard enclosed box cricket turf with true bounce and full cage netting.",
      description_ta: "22-யார்டு பாக்ஸ் கிரிக்கெட் மற்றும் முழு பாதுகாப்பு வலை அமைப்பு.",
      format_label: "6v6 / 8v8 Box Cricket",
      surface_spec: "High-density batting strip over firm engineered base",
      dimensions: "22-yard crease corridor with 11m full-height cage",
      equipment_note: "Turf shoes or trainers (no metal spikes); bats & balls ready.",
      image_url: "/images/cricket%20turf%203d.webp",
      ball_image_url: "/images/cricket%20ball.webp",
      accent_hex: "#FED93C",
      sort_order: 2,
    },
    {
      slug: "volleyball",
      name_en: "Volleyball",
      name_ta: "வாலிபால்",
      description_en: "Cushioned shock-pad court setup with regulation net and clear airspace.",
      description_ta: "குஷன் தரை மற்றும் சர்வதேச அளவு வாலிபால் வலை அமைப்பு.",
      format_label: "6v6 / 4v4",
      surface_spec: "Shock-absorbing cushioned turf zone with clear court lines",
      dimensions: "18m × 9m regulation court with 10m catch netting",
      equipment_note: "Non-marking court shoes recommended; match volleyballs ready.",
      image_url: "/images/voley%20%20ball%20tuf%203d.webp",
      ball_image_url: "/images/volley%20ball.webp",
      accent_hex: "#FED93C",
      sort_order: 3,
    },
  ];
  for (const sp of turfSportsDefaults) {
    await query(
      `INSERT INTO turf_sports (slug, name_en, name_ta, description_en, description_ta, format_label, surface_spec, dimensions, equipment_note, image_url, ball_image_url, accent_hex, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       ON CONFLICT (slug) DO NOTHING`,
      [
        sp.slug,
        sp.name_en,
        sp.name_ta,
        sp.description_en,
        sp.description_ta,
        sp.format_label,
        sp.surface_spec,
        sp.dimensions,
        sp.equipment_note,
        sp.image_url,
        sp.ball_image_url,
        sp.accent_hex,
        sp.sort_order,
      ]
    );
  }

  // Idempotent non-turf service resources (Pool, Co-working, Banquet, Cafe preserved untouched)
  const defaultResources = [
    { slug: "pool", name: "Lanes 1–2 (Gentle & Warm-Up)", cap: 4, meta: { code: "lane-1-2", base_rate: 250, peak_rate: 300, exclusive: false } },
    { slug: "pool", name: "Lanes 3–4 (Intermediate Lap)", cap: 6, meta: { code: "lane-3-4", base_rate: 300, peak_rate: 350, exclusive: false } },
    { slug: "pool", name: "Lanes 5–6 (Pro Sprint & Pace)", cap: 4, meta: { code: "lane-5-6", base_rate: 350, peak_rate: 420, exclusive: false } },
    { slug: "coworking", name: "Executive Day Pass", cap: 20, meta: { code: "day-pass", base_rate: 450, peak_rate: 450, exclusive: false } },
    { slug: "coworking", name: "4K Meeting Pod (6-Seater)", cap: 1, meta: { code: "meeting-pod", base_rate: 900, peak_rate: 1100, exclusive: true } },
    { slug: "banquet", name: "Grand Banquet Hall", cap: 1, meta: { code: "banquet-main", base_rate: 25000, peak_rate: 35000, exclusive: true } },
    { slug: "cafe", name: "Club Cafe Lounge", cap: 25, meta: { code: "cafe-lounge", base_rate: 350, peak_rate: 450, exclusive: false } },
  ];

  for (const r of defaultResources) {
    await query(
      `INSERT INTO service_resources (service_slug, name, capacity, metadata_json, is_active)
       VALUES ($1, $2, $3, $4::jsonb, TRUE)
       ON CONFLICT (service_slug, name) DO NOTHING`,
      [r.slug, r.name, r.cap, JSON.stringify(r.meta)]
    );
  }

  // Idempotent sample coupons
  const defaultCoupons = [
    { code: "PORUNAI10", type: "PERCENT", val: 10, min: 500, max: 300 },
    { code: "NELLAI100", type: "FLAT", val: 100, min: 600, max: 100 },
  ];
  for (const c of defaultCoupons) {
    await query(
      `INSERT INTO coupons (code, discount_type, discount_value, min_amount, max_discount, is_active)
       VALUES ($1, $2, $3, $4, $5, TRUE)
       ON CONFLICT (code) DO NOTHING`,
      [c.code, c.type, c.val, c.min, c.max]
    );
  }

  // Idempotent WhatsApp templates
  const templates = [
    {
      slug: "global",
      key: "OTP_LOGIN",
      body: "Your Porunai Sports Club verification code is {{otp}}. Valid for 5 minutes.",
    },
    {
      slug: "pool",
      key: "BOOKING_QR_CONFIRMATION",
      body: "Hi {{full_name}}, your swim slot on {{booking_date}} ({{start_time}}) is confirmed! Ref: {{booking_reference}} | One-Time QR: {{qr_token}}",
    },
    {
      slug: "coworking",
      key: "BOOKING_QR_CONFIRMATION",
      body: "Hi {{full_name}}, your coworking pass on {{booking_date}} is confirmed! Ref: {{booking_reference}} | One-Time QR: {{qr_token}}",
    },
    {
      slug: "turf",
      key: "BOOKING_QR_CONFIRMATION",
      body: "Hi {{full_name}}, your Porunai Turf ({{sport}}) session on {{booking_date}} ({{start_time}} – {{end_time}}) is confirmed! Amount: ₹{{total_amount}} | Ref: {{booking_reference}} | Entry QR: {{qr_token}}",
    },
  ];

  for (const tpl of templates) {
    await query(
      `INSERT INTO whatsapp_templates (service_slug, template_key, body_text)
       VALUES ($1, $2, $3)
       ON CONFLICT DO NOTHING`,
      [tpl.slug, tpl.key, tpl.body]
    );
  }

  // Idempotent Turf Bilingual CMS defaults (EN + TA)
  const turfBookingCmsDefault = {
    headingEn: "Book Porunai Turf",
    headingTa: "பொருநை டர்ஃப் முன்பதிவு",
    subheadingEn: "One unified arena for Football, Cricket & Volleyball. Live availability & instant QR pass.",
    subheadingTa: "ஃபுட்பால், கிரிக்கெட் மற்றும் வாலிபால் விளையாட்டுகளுக்கு ஒரே மைதானம். உடனடி QR அனுமதி.",
    sportStageTitleEn: "Select Sport",
    sportStageTitleTa: "விளையாட்டைத் தேர்ந்தெடுக்கவும்",
    dateTimeStageTitleEn: "Date & Time",
    dateTimeStageTitleTa: "தேதி & நேரம்",
    reviewStageTitleEn: "Review & Payment",
    reviewStageTitleTa: "சரிபார்ப்பு & கட்டணம்",
    calendarLabelEn: "Choose Date",
    calendarLabelTa: "தேதியைத் தேர்ந்தெடுக்கவும்",
    durationDescEn: "Standard session is 75 minutes",
    durationDescTa: "நிலையான விளையாட்டு நேரம் 75 நிமிடங்கள்",
    availabilityAvailableEn: "Available",
    availabilityAvailableTa: "கிடைக்கிறது",
    availabilityBookedEn: "Booked",
    availabilityBookedTa: "முன்பதிவு செய்யப்பட்டது",
    availabilityHeldEn: "Temporarily Held",
    availabilityHeldTa: "தற்காலிகமாக நிறுத்தி வைக்கப்பட்டுள்ளது",
    instructionsEn: "Arrive 10 minutes before kick-off. Non-marking turf shoes or studs recommended.",
    instructionsTa: "ஆட்டத்திற்கு 10 நிமிடங்கள் முன்பாக வரவும். டர்ஃப் காலணிகள் அணியவும்.",
    termsEn: "Cancellations up to 4 hours prior qualify for refund per club policy.",
    termsTa: "4 மணி நேரத்திற்கு முன் ரத்து செய்தால் விதிமுறைகளின்படி பணம் திரும்பப் பெறலாம்.",
    summaryHeadingEn: "Your Reservation",
    summaryHeadingTa: "உங்கள் முன்பதிவு சுருக்கம்",
    paymentNoteEn: "10-minute slot hold while completing secure Razorpay payment.",
    paymentNoteTa: "பாதுகாப்பான கட்டணத்திற்கு 10 நிமிட இடம் ஒதுக்கீடு.",
    confirmationMsgEn: "Booking confirmed! Present your QR pass at the Turf gate.",
    confirmationMsgTa: "முன்பதிவு உறுதிசெய்யப்பட்டது! நுழைவு வாயிலில் QR குறியீட்டைக் காட்டவும்.",
    emptyStateEn: "No open slots remaining for this date. Try another date on the calendar.",
    emptyStateTa: "இந்தத் தேதியில் நேரங்கள் இல்லை. வேறு தேதியைத் தேர்ந்தெடுக்கவும்.",
    errorConflictEn: "This timing has just been booked. Please choose another available time.",
    errorConflictTa: "இந்த நேரம் இப்போதுதான் முன்பதிவு செய்யப்பட்டது. வேறு நேரத்தைத் தேர்ந்தெடுக்கவும்.",
    continueBtnEn: "Continue",
    continueBtnTa: "தொடரவும்",
    backBtnEn: "Back",
    backBtnTa: "பின்செல்",
    confirmBtnEn: "Confirm & Pay",
    confirmBtnTa: "உறுதி செய்து பணம் செலுத்தவும்",
  };
  await query(
    `INSERT INTO cms_sections (page_key, section_key, content_json, is_visible)
     VALUES ('turf', 'booking_ui', $1::jsonb, TRUE)
     ON CONFLICT (page_key, section_key) DO NOTHING`,
    [JSON.stringify(turfBookingCmsDefault)]
  );

  // Idempotent Global Home Page CMS sections
  const globalCmsDefaults: Record<string, unknown> = {
    hero: {
      videoUrl: "/uploads/porunai-hersection-video-d785bfdc.mp4",
      posterUrl: "/uploads/turf-new-e6631c80.png",
      goatImageUrl: "/images/goat.png",
      headlineLine1: "நம்ம நெல்லை, நம்ம கெத்து —",
      headlineLine2: "Next-Gen Sports &",
      headlineLine3: "Lifestyle Arena",
      orbitDurationSec: 18,
      bookNowLabel: "Book Now",
      bookNowHref: "#services",
      aboutLabel: "About Us",
      aboutHref: "/about",
      cards: [
        { id: "hc-1", title: "FIFA Eco Turf", imageUrl: "/uploads/turf-new-e6631c80.png", href: "/turf#book-slots" },
        { id: "hc-2", title: "Saltwater Pool", imageUrl: "/uploads/swim-new-7a069d31.png", href: "/pool#pool-booking" },
        { id: "hc-3", title: "Tech Co-Work", imageUrl: "/uploads/co-work-new-050ae561.png", href: "/cowork#booking-panel" },
        { id: "hc-4", title: "Grand Banquet", imageUrl: "/uploads/banquet-new-147565eb.png", href: "/banquet#booking-panel" },
        { id: "hc-5", title: "Club Cafe", imageUrl: "/uploads/cafe--new-0673d017.png", href: "/cafe#booking-panel" },
      ],
    },
    services: {
      heading: "Curated Spaces, Crafted For You",
      subheading: "",
      staggerMs: 85,
      items: [
        {
          id: "fifa-turf",
          title: "FIFA Turf",
          topBadge: "5s & 7s",
          bannerText: "5 AM – 11 PM · 0% Fee",
          bannerIcon: "Sun",
          actionLabel: "Book",
          imageUrl: "/uploads/turf-new-bb3dd2aa.png",
          href: "/turf#book-slots",
          spotlightRgb: "245, 199, 36",
          staggerDirection: "down",
          isVisible: true,
          features: [
            { label: "FIFA", icon: "Trophy" },
            { label: "Floodlit", icon: "Sun" },
            { label: "Split", icon: "Users" },
            { label: "0% Fee", icon: "ShieldCheck" },
          ],
        },
        {
          id: "saltwater-pool",
          title: "Saltwater Pool",
          topBadge: "36m",
          bannerText: "Salt Lanes · 6 AM – 9 PM",
          bannerIcon: "Waves",
          actionLabel: "Book",
          imageUrl: "/uploads/swim-new-53043e38.png",
          href: "/pool#pool-booking",
          spotlightRgb: "74, 222, 128",
          staggerDirection: "up",
          isVisible: true,
          features: [
            { label: "Salt", icon: "Droplets" },
            { label: "36m", icon: "Waves" },
            { label: "Coach", icon: "Award" },
            { label: "Clean", icon: "Sparkles" },
          ],
        },
        {
          id: "refuel-cafe",
          title: "Refuel Cafe",
          topBadge: "Fresh",
          bannerText: "6:30 AM – 10:30 PM",
          bannerIcon: "Coffee",
          actionLabel: "Visit",
          imageUrl: "/uploads/cafe--new-07308a64.png",
          href: "/cafe#booking-panel",
          spotlightRgb: "245, 199, 36",
          staggerDirection: "down",
          isVisible: true,
          features: [
            { label: "Coffee", icon: "Coffee" },
            { label: "Protein", icon: "Flame" },
            { label: "Organic", icon: "Leaf" },
            { label: "Refuel", icon: "HeartPulse" },
          ],
        },
        {
          id: "co-working",
          title: "Co-Working",
          topBadge: "1Gbps",
          bannerText: "Pods · 8 AM – 10 PM",
          bannerIcon: "Wifi",
          actionLabel: "Book",
          imageUrl: "/uploads/co-work-new-5f668ecc.png",
          href: "/cowork#booking-panel",
          spotlightRgb: "74, 222, 128",
          staggerDirection: "up",
          isVisible: true,
          features: [
            { label: "1Gbps", icon: "Wifi" },
            { label: "UPS", icon: "Zap" },
            { label: "Pods", icon: "Headphones" },
            { label: "Ergo", icon: "Armchair" },
          ],
        },
        {
          id: "mini-banquet",
          title: "Mini Banquet",
          topBadge: "180 Cap",
          bannerText: "Events & Team Offsites",
          bannerIcon: "CalendarCheck",
          actionLabel: "Enquire",
          imageUrl: "/uploads/banquet-new-edac736b.png",
          href: "/banquet#booking-panel",
          spotlightRgb: "245, 199, 36",
          staggerDirection: "down",
          isVisible: true,
          features: [
            { label: "180 Cap", icon: "Users" },
            { label: "Audio", icon: "Music" },
            { label: "Dining", icon: "Utensils" },
            { label: "Custom", icon: "CalendarCheck" },
          ],
        },
      ],
    },
    reels_grid: {
      heading: "Life in Motion at Porunai",
      subheading:
        "Scroll or drag through vertical stories from across our arenas, or open full-screen.",
      items: [
        {
          id: "reel-1",
          title: "Floodlit 7s Kickoff",
          serviceTag: "FIFA Turf",
          videoUrl: "/videos/turf-board-bg.mp4",
          posterUrl: "/uploads/turf-new-e6631c80.png",
          ctaHref: "/turf#book-slots",
          isVisible: true,
          sortOrder: 1,
        },
        {
          id: "reel-2",
          title: "Crystal Saltwater Laps",
          serviceTag: "Saltwater Pool",
          videoUrl: "/videos/pool/hero-blue-water.webm",
          posterUrl: "/uploads/swim-new-7a069d31.png",
          ctaHref: "/pool#pool-booking",
          isVisible: true,
          sortOrder: 2,
        },
        {
          id: "reel-3",
          title: "1 Gbps Deep-Work Pods",
          serviceTag: "Co-Working",
          videoUrl: "/coworking/hero-walkthrough.mp4",
          posterUrl: "/uploads/co-work-new-050ae561.png",
          ctaHref: "/cowork#booking-panel",
          isVisible: true,
          sortOrder: 3,
        },
        {
          id: "reel-4",
          title: "Grand Milestone Evenings",
          serviceTag: "Banquet",
          videoUrl: "/banquet/03-venue/video_1.mp4",
          posterUrl: "/uploads/banquet-new-147565eb.png",
          ctaHref: "/banquet#booking-panel",
          isVisible: true,
          sortOrder: 4,
        },
        {
          id: "reel-5",
          title: "Post-Match Espresso & Bowls",
          serviceTag: "Cafe",
          videoUrl: "/uploads/porunai-hero-31050e0b.mp4",
          posterUrl: "/uploads/cafe--new-0673d017.png",
          ctaHref: "/cafe#booking-panel",
          isVisible: true,
          sortOrder: 5,
        },
      ],
    },
    founder_section: {
      headingPrimary: "Built for Tirunelveli's",
      headingAccent: "Next Generation of Champions",
      bio: "Porunai Sports & Recreation Club was founded with a singular vision: to bring Olympic-grade athletic infrastructure, tranquil saltwater swimming, executive work lounges, and warm community dining together on one riverfront campus.",
      founderQuote:
        "Great spaces don't just host athletes—they shape the discipline, camaraderie, and pride of an entire city.",
      aboutHeroTitle: "PORUNAI",
      pillars: ["FIFA Eco Turf", "Saltwater Pool", "Co-Working", "Community Wellness"],
      locationText: "Tirunelveli, Tamil Nadu · Porunai Riverfront",
      aboutCtaLabel: "About Us",
      aboutCtaHref: "/about",
      secondaryCtaLabel: "Explore Memberships",
      secondaryCtaHref: "/membership",
      founderName: "Selva Kumar",
      founderRole: "Founder & Managing Director",
      badgeTitle: "FOUNDER · PORUNAI CLUB",
      badgeCode: "PSC-FND-001",
      portraitUrl: "/uploads/porunai-club-founder-1399bbdb.png",
      safetyTitle: "Club Etiquette & Safety",
      safetyDesc:
        "Certified lifeguards on deck during all pool hours, non-marking turf footwear, and live digital water quality monitoring.",
      refundTitle: "Cancellation & Refund",
      refundDesc:
        "Reschedule or cancel eligible turf and pool slots up to 4 hours prior to kickoff from your My Bookings passbook.",
      privacyTitle: "Privacy Policy",
      privacyDesc:
        "Mobile OTP authentication and One-Time QR passes are encrypted and used strictly for club check-ins and booking notifications.",
      socialLinks: [
        { id: "ig", label: "Instagram", href: "https://instagram.com", platform: "instagram" },
        { id: "yt", label: "YouTube", href: "https://youtube.com", platform: "youtube" },
        { id: "li", label: "LinkedIn", href: "https://linkedin.com", platform: "linkedin" },
        { id: "wa", label: "WhatsApp Direct", href: "https://wa.me/916381406998", platform: "whatsapp" },
        { id: "x", label: "X", href: "https://x.com", platform: "x" },
        { id: "portal", label: "Club Portal", href: "/my-bookings", platform: "portal" },
      ],
      milestones: [
        { id: "m1", title: "FIFA Eco Turf & Box Cricket", detail: "Glare-free LED floodlights", href: "/turf" },
        { id: "m2", title: "25m Saltwater 6-Lane Pool", detail: "UV + Ozone zero-chlorine sting", href: "/pool" },
        { id: "m3", title: "Executive Co-Work & 4K Pods", detail: "1 Gbps dual-fiber workspace", href: "/cowork" },
        { id: "m4", title: "Grand Banquet & Club Cafe", detail: "250-guest hall & artisan dining", href: "/banquet" },
      ],
    },
    membership_section: {
      heading: "Choose Your Porunai Pass",
      subheading:
        "Unlock all-access training, recovery, coworking, and club perks under one membership.",
      backgroundImageUrl: "",
      tiers: [
        {
          id: "silver",
          tierLabel: "TIER SILVER",
          title: "SILVER PASS",
          subtitle: "Essential Sports & Wellness Access",
          price: "₹2,499",
          period: "/month",
          ctaLabel: "JOIN SILVER",
          ctaHref: "/membership",
          featured: false,
          tone: "silver",
          perks: [
            "Unlimited Turf Off-Peak Hours (6 AM – 4 PM)",
            "Standard Locker & Shower Access",
            "5% Discount on all Porunai Cafe orders",
            "Member WhatsApp match lobby access",
            "1 Guest Day Pass every quarter",
            "Zero cancellation fee (up to 4 hrs prior)",
          ],
        },
        {
          id: "gold",
          tierLabel: "MOST POPULAR",
          title: "GOLD PASS",
          subtitle: "The Balanced Athlete & Pro Choice",
          price: "₹4,999",
          period: "/month",
          ctaLabel: "JOIN GOLD",
          ctaHref: "/membership",
          featured: true,
          tone: "gold",
          perks: [
            "Unlimited Saltwater Pool Access (all open hours)",
            "8 Prime Peak Turf Match Hours / month",
            "10 Co-Working Flexi-Desk Day Passes / month",
            "10% Discount on Refuel Cafe & Smoothies",
            "2 Free Guest Pool Passes / month",
            "Free Academy Clinic Evaluation by Head Coach",
            "Dedicated RFID smart locker",
          ],
        },
        {
          id: "platinum",
          tierLabel: "TIER PLATINUM",
          title: "PLATINUM ELITE",
          subtitle: "Uncompromised 24/7 All-Access Sanctuary",
          price: "₹8,999",
          period: "/month",
          ctaLabel: "JOIN PLATINUM",
          ctaHref: "/membership",
          featured: false,
          tone: "emerald",
          perks: [
            "24/7 All-Access to FIFA Turf, Pool & Co-Working",
            "Fixed Dedicated Desk in Tech Co-Working Suite",
            "Unlimited Lap Swimming + priority lane booking",
            "16 Peak Floodlight Turf Hours / month",
            "Priority Banquet booking with 15% hall discount",
            "15% Flat Discount across Porunai Refuel Cafe",
            "2 Monthly Coaching Clinics + 4 Guest Passes",
          ],
        },
        {
          id: "corporate",
          tierLabel: "4 MEMBERS QUAD",
          title: "CORPORATE PASS",
          subtitle: "Shared Health & Focus for 4 Members",
          price: "₹14,999",
          period: "/month",
          ctaLabel: "JOIN QUAD",
          ctaHref: "/membership",
          featured: false,
          tone: "amber",
          perks: [
            "4 Individual Member NFC Keycards",
            "24 Pooled Peak Turf Match Hours / month",
            "Unlimited Saltwater Pool for all 4 members",
            "15 Hrs 4K Conference Room & Scrum Pod usage",
            "1 Free Mini-Banquet session every 6 months",
            "12% Flat Cafe Discount + VIP Account Liaison",
          ],
        },
      ],
    },
    footer: {
      tagline: "நம்ம நெல்லை, நம்ம கெத்து — Play. Work. Celebrate. Unwind.",
      hoursLocationText: "Open Daily 5:30 AM – 11:00 PM · Porunai Riverfront, Tirunelveli",
      wordmark: "Porunai",
      ctaLabel: "Book Your Visit",
      ctaHref: "/turf#book-slots",
      inputPlaceholder: "WhatsApp number or email",
      noSpamCaption: "Instant match alerts & club updates. Zero spam, ever.",
      columns: [
        {
          title: "Arenas",
          links: [
            { label: "FIFA Turf & Cricket", href: "/turf" },
            { label: "Saltwater Pool", href: "/pool" },
            { label: "Tech Co-Work", href: "/cowork" },
            { label: "Grand Banquet", href: "/banquet" },
            { label: "Club Cafe", href: "/cafe" },
          ],
        },
        {
          title: "Club",
          links: [
            { label: "Memberships", href: "/membership" },
            { label: "All-Access Passes", href: "/passes" },
            { label: "My Bookings", href: "/my-bookings" },
            { label: "About Us", href: "/about" },
          ],
        },
        {
          title: "Policies & Legal",
          links: [
            { label: "Club Etiquette & Safety", href: "/about#safety" },
            { label: "Cancellation & Refund", href: "/about#refunds" },
            { label: "Privacy Policy", href: "/about#privacy" },
          ],
        },
      ],
      socialLinks: [
        { label: "Instagram", href: "https://instagram.com", platform: "instagram" },
        { label: "YouTube", href: "https://youtube.com", platform: "youtube" },
        { label: "WhatsApp", href: "https://wa.me/916381406998", platform: "whatsapp" },
        { label: "Google Maps", href: "https://maps.google.com", platform: "maps" },
      ],
    },
  };

  for (const [sectionKey, content] of Object.entries(globalCmsDefaults)) {
    await query(
      `INSERT INTO cms_sections (page_key, section_key, content_json, is_visible)
       VALUES ('global', $1, $2::jsonb, TRUE)
       ON CONFLICT (page_key, section_key) DO NOTHING`,
      [sectionKey, JSON.stringify(content)]
    );
  }

  // Migrate hero shape to 3-line headline + circular orbit speed if missing
  await query(
    `UPDATE cms_sections
     SET content_json = $1::jsonb, updated_at = NOW()
     WHERE page_key = 'global' AND section_key = 'hero' AND NOT (content_json ? 'headlineLine1')`,
    [JSON.stringify(globalCmsDefaults.hero)]
  );

  // Backfill empty media fields in existing global Home Page CMS rows without overwriting custom URLs
  const fillEmptyFromDefaults = (current: unknown, fallback: unknown): unknown => {
    if (typeof current === "string" && current === "" && typeof fallback === "string" && fallback !== "") {
      return fallback;
    }
    if (Array.isArray(current) && Array.isArray(fallback)) {
      return current.map((item, idx) => fillEmptyFromDefaults(item, fallback[idx]));
    }
    if (current && typeof current === "object" && fallback && typeof fallback === "object") {
      const out: Record<string, unknown> = { ...(current as Record<string, unknown>) };
      const fbObj = fallback as Record<string, unknown>;
      for (const [k, v] of Object.entries(fbObj)) {
        if (k in out) {
          out[k] = fillEmptyFromDefaults(out[k], v);
        }
      }
      return out;
    }
    return current;
  };
  const { rows: existingGlobal } = await query(
    `SELECT section_key, content_json FROM cms_sections WHERE page_key = 'global'`
  );
  for (const row of existingGlobal) {
    const defaultSection = globalCmsDefaults[row.section_key];
    const cleaned = (
      defaultSection ? fillEmptyFromDefaults(row.content_json, defaultSection) : row.content_json
    ) as Record<string, unknown>;
    if (row.section_key === "services") {
      cleaned.subheading = "";
      if (cleaned.heading === "Our Signature Spaces") {
        cleaned.heading = "Curated Spaces, Crafted For You";
      }
    }
    if (
      row.section_key === "reels_grid" &&
      (cleaned.heading === "Inside the Porunai Arena" || cleaned.heading === "Moments Across Porunai")
    ) {
      cleaned.heading = "Life in Motion at Porunai";
    }
    if (row.section_key === "founder_section") {
      if (!cleaned.founderQuote) {
        cleaned.founderQuote = (globalCmsDefaults.founder_section as Record<string, unknown>).founderQuote;
      }
      if (!cleaned.aboutHeroTitle) {
        cleaned.aboutHeroTitle = "PORUNAI";
      }
      if (!cleaned.safetyTitle) {
        cleaned.safetyTitle = (globalCmsDefaults.founder_section as Record<string, unknown>).safetyTitle;
        cleaned.safetyDesc = (globalCmsDefaults.founder_section as Record<string, unknown>).safetyDesc;
        cleaned.refundTitle = (globalCmsDefaults.founder_section as Record<string, unknown>).refundTitle;
        cleaned.refundDesc = (globalCmsDefaults.founder_section as Record<string, unknown>).refundDesc;
        cleaned.privacyTitle = (globalCmsDefaults.founder_section as Record<string, unknown>).privacyTitle;
        cleaned.privacyDesc = (globalCmsDefaults.founder_section as Record<string, unknown>).privacyDesc;
      }
    }
    await query(
      `UPDATE cms_sections SET content_json = $1::jsonb, updated_at = NOW()
       WHERE page_key = 'global' AND section_key = $2`,
      [JSON.stringify(cleaned), row.section_key]
    );
  }

  // Idempotent seed testimonials
  const { rows: tCountRows } = await query(`SELECT COUNT(*)::int AS cnt FROM testimonials`);
  if (Number(tCountRows[0]?.cnt ?? 0) === 0) {
    const seedReviews = [
      {
        source: "GOOGLE_GBP",
        extId: "gbp-seed-1",
        name: "Arjun Krishnan",
        subtitle: "7s Football Captain · Tirunelveli Strikers",
        rating: 5,
        tag: "Turf",
        quote:
          "Best floodlit turf in Tirunelveli. The shock-pad grass feels effortless on the knees and splitting the court bill with our squad takes seconds.",
        featured: true,
        order: 1,
      },
      {
        source: "GOOGLE_GBP",
        extId: "gbp-seed-2",
        name: "Meenakshi Sundaram",
        subtitle: "Morning Lap Swimmer",
        rating: 5,
        tag: "Pool",
        quote:
          "Zero chlorine smell and crystal clear saltwater. Having digital pH & ORP readings visible right on the booking page gives complete peace of mind.",
        featured: true,
        order: 2,
      },
      {
        source: "MANUAL",
        extId: null,
        name: "Karthikeyan R.",
        subtitle: "Product Lead · Zoho Alumni",
        rating: 5,
        tag: "Co-Working",
        quote:
          "1 Gbps fiber that never drops during client calls, acoustic 4K pods, and an artisan filter coffee just steps away. My go-to remote office.",
        featured: true,
        order: 3,
      },
      {
        source: "MANUAL",
        extId: null,
        name: "Divya Bharathi",
        subtitle: "Family Milestone Host",
        rating: 5,
        tag: "Banquet",
        quote:
          "Hosted our engagement reception for 220 guests. The lighting, acoustics, and hospitality team made the entire evening seamless.",
        featured: false,
        order: 4,
      },
      {
        source: "GOOGLE_GBP",
        extId: "gbp-seed-5",
        name: "Praveen Raj",
        subtitle: "Weekend Box Cricket & Cafe Regular",
        rating: 5,
        tag: "Cafe",
        quote:
          "Post-match protein bowls and cold brew on the open deck are unmatched. Porunai truly elevated the weekend club culture in Nellai.",
        featured: false,
        order: 5,
      },
    ];

    for (const r of seedReviews) {
      await query(
        `INSERT INTO testimonials (source, external_review_id, author_name, author_subtitle, rating, amenity_tag, quote, is_featured, is_visible, sort_order)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE, $9)`,
        [r.source, r.extId, r.name, r.subtitle, r.rating, r.tag, r.quote, r.featured, r.order]
      );
    }
  }

  // Idempotent Coworking (/coworking) service resources, pricing & PostgreSQL CMS
  const coworkingResources = [
    { slug: "coworking", name: "Executive Day Pass", cap: 24, meta: { code: "flexi-day-pass", base_rate: 450, peak_rate: 450, exclusive: false } },
    { slug: "coworking", name: "Dedicated Monthly Desk", cap: 16, meta: { code: "dedicated-desk", base_rate: 6500, peak_rate: 6500, exclusive: false } },
    { slug: "coworking", name: "4K Boardroom (10-Seater)", cap: 1, meta: { code: "boardroom", base_rate: 900, peak_rate: 1100, exclusive: true } },
    { slug: "coworking", name: "Private Executive Suite", cap: 4, meta: { code: "executive-suite", base_rate: 18500, peak_rate: 18500, exclusive: true } },
    { slug: "coworking", name: "Virtual Office Plan", cap: 50, meta: { code: "virtual-office", base_rate: 1999, peak_rate: 1999, exclusive: false } },
  ];
  for (const r of coworkingResources) {
    await query(
      `INSERT INTO service_resources (service_slug, name, capacity, metadata_json, is_active)
       VALUES ($1, $2, $3, $4::jsonb, TRUE)
       ON CONFLICT (service_slug, name) DO NOTHING`,
      [r.slug, r.name, r.cap, JSON.stringify(r.meta)]
    );
  }

  await query(
    `INSERT INTO pricing_configs (service_slug, base_rate, peak_rate, pass_rate, gst_mode, gst_percentage)
     VALUES ('coworking', 450, 900, 6500, 'INCLUSIVE', 18)
     ON CONFLICT (service_slug) DO NOTHING`
  );

  const coworkingCmsSeed: Record<string, unknown> = {
    hero: {
      headlinePrefix: "நம்ம நெல்லை, நம்ம கெத்து —",
      headlineGold: "Next-Gen Riverside Coworking",
      subtitle:
        "A sunlit, productivity-first sanctuary with gigabit fiber, ergonomic executive suites, and direct riverfront views.",
      primaryCta: "Book a Desk / Cabin",
      secondaryCta: "Explore Meeting Rooms",
      scenes: [
        {
          id: "entrance",
          step: "01",
          label: "Entrance",
          title: "Travertine Arch Exterior",
          imageUrl: "/coworking/1-exterior.png",
        },
        {
          id: "reception",
          step: "02",
          label: "Reception",
          title: "Fluted Green Concierge Lobby",
          imageUrl: "/coworking/4-reception.png",
        },
        {
          id: "hot-desks",
          step: "03",
          label: "Hot Desks",
          title: "Sunlit Open Workspace",
          imageUrl: "/coworking/5-workspace.png",
        },
        {
          id: "boardroom",
          step: "04",
          label: "Boardroom",
          title: "Glass-Walled Riverfront Boardroom",
          imageUrl: "/coworking/7-meeting.png",
        },
        {
          id: "executive-suites",
          step: "05",
          label: "Executive Suites",
          title: "Private Timber & Green Cabins",
          imageUrl: "/coworking/6-office.png",
        },
      ],
    },
    find_your_space: {
      heading: "FIND YOUR SPACE",
      subheading: "Five ways to work. One community.",
      laptopImageUrl: "/coworking/laptop-frame.png",
      symbolImageUrl: "/coworking/porunai-symbol.png",
      orbitEnabled: true,
      orbitSpeedSec: 28,
      items: [
        {
          id: "the-suite",
          title: "The Suite",
          subtitle: "Enclosed timber-and-green executive cabins with biometric privacy.",
          imageUrl: "/coworking/6-office.png",
          priceLabel: "₹18,500 / month",
          bookLabel: "Book",
          bookHref: "/coworking#coworking-booking?space=executive-suite",
          spaceKey: "executive-suite",
          sortOrder: 1,
          isVisible: true,
        },
        {
          id: "the-commons",
          title: "The Commons",
          subtitle: "Sunlit shared oak desks with ergonomic seating and dual-ISP fiber.",
          imageUrl: "/coworking/5-workspace.png",
          priceLabel: "₹6,500 / month",
          bookLabel: "Book",
          bookHref: "/coworking#coworking-booking?space=dedicated-desk",
          spaceKey: "dedicated-desk",
          sortOrder: 2,
          isVisible: true,
        },
        {
          id: "the-boardroom",
          title: "The Boardroom",
          subtitle: "Glass-walled 10-seater oval meeting room with 4K conferencing.",
          imageUrl: "/coworking/7-meeting.png",
          priceLabel: "₹900 / hour",
          bookLabel: "Book",
          bookHref: "/coworking#coworking-booking?space=boardroom",
          spaceKey: "boardroom",
          sortOrder: 3,
          isVisible: true,
        },
        {
          id: "the-flexi-pass",
          title: "The Flexi Pass",
          subtitle: "Walk in for a productive workday with laptop, artisan coffee & lounge access.",
          imageUrl: "/coworking/10-flexi-pass.jpg",
          priceLabel: "₹450 / day",
          bookLabel: "Book",
          bookHref: "/coworking#coworking-booking?space=flexi-day-pass",
          spaceKey: "flexi-day-pass",
          sortOrder: 4,
          isVisible: true,
        },
        {
          id: "the-address",
          title: "The Address",
          subtitle: "Prestigious Porunai business address, mail handling & concierge.",
          imageUrl: "/coworking/11-virtual-office.jpg",
          priceLabel: "₹1,999 / month",
          bookLabel: "Book",
          bookHref: "/coworking#coworking-booking?space=virtual-office",
          spaceKey: "virtual-office",
          sortOrder: 5,
          isVisible: true,
        },
      ],
    },
    workspace_specs: {
      heading: "Built for Deep Focus & Everyday Comfort",
      subheading:
        "Every surface, socket, acoustic baffle, and sightline is engineered for full workdays.",
      videoUrl: "/coworking/about-space-video.mp4",
      specs: [
        {
          id: "dual-fiber",
          icon: "Wifi",
          title: "Dual-ISP Gigabit Fiber & Wi-Fi",
          description:
            "Failover fiber, low latency for calls and deployments, plus wired Ethernet at dedicated & team desks.",
        },
        {
          id: "power-backup",
          icon: "Zap",
          title: "Silent Power Backup",
          description:
            "Uninterrupted inverter and silent DG backup so video calls and coding sessions never drop.",
        },
        {
          id: "leg-space",
          icon: "Maximize2",
          title: "Generous Leg Space & Desk Clearance",
          description:
            "Wide knee clearance under desks, open aisles, and spacious matte oak worktops for laptop, monitor, and coffee.",
        },
        {
          id: "ergonomic-seating",
          icon: "Armchair",
          title: "Ergonomic Seating",
          description:
            "Breathable task chairs with lumbar support, height adjustment, and smooth casters, plus lounge seating in break zones.",
        },
        {
          id: "desk-power",
          icon: "PlugZap",
          title: "Desk-Level Power & Charging",
          description:
            "Universal power sockets and fast USB/USB-C ports recessed cleanly at desk level.",
        },
        {
          id: "daylight",
          icon: "Sun",
          title: "Natural Daylight & Glare-Free Lighting",
          description:
            "Sunlit perimeter glazing paired with balanced warm ceiling and task lighting to eliminate screen glare.",
        },
        {
          id: "acoustic-zoning",
          icon: "VolumeX",
          title: "Acoustic Zoning",
          description:
            "Quiet focus bays, insulated glass meeting rooms, and separated collaborative lounge areas.",
        },
        {
          id: "club-perks",
          icon: "Coffee",
          title: "Porunai Club Perks",
          description:
            "Direct access to the Artisanal Club Cafe and optional after-hours Turf or Saltwater Pool sessions.",
          accentImage: "/coworking/9-cafe.png",
        },
      ],
    },
    memberships: {
      heading: "Memberships & Flexible Plans",
      subheading:
        "Switch billing cadence anytime. Book day passes and meeting rooms live or reserve a private suite.",
      cycles: ["Monthly", "Quarterly", "Annual", "Day Pass"],
      tiers: [
        {
          id: "flexi-day-pass",
          name: "Flexi Day Pass",
          subtitle: "Walk-in hot desk & lounge access",
          highlighted: false,
          ctaLabel: "Book Day Pass",
          actionType: "BOOK_SLOT",
          prices: {
            "Day Pass": 450,
            Monthly: 4500,
            Quarterly: 12500,
            Annual: 46000,
          },
          perks: [
            "Open sunlit hot-desk seating",
            "1 Gbps dual-ISP Wi-Fi 6E",
            "1 artisanal coffee included",
            "Desk-level universal + USB-C power",
          ],
        },
        {
          id: "dedicated-desk",
          name: "Dedicated Desk",
          subtitle: "Your personal oak workstation",
          highlighted: true,
          ctaLabel: "Reserve Dedicated Desk",
          actionType: "BOOK_SLOT",
          prices: {
            "Day Pass": 650,
            Monthly: 6500,
            Quarterly: 18000,
            Annual: 66000,
          },
          perks: [
            "Reserved ergonomic workstation & locker",
            "Wired Gigabit Ethernet + Wi-Fi 6E",
            "4 hrs/month Boardroom credits",
            "Priority Club Cafe & Turf perks",
          ],
        },
        {
          id: "executive-suite",
          name: "Private Executive Suite",
          subtitle: "Enclosed timber & glass team cabin",
          highlighted: false,
          ctaLabel: "Book Private Suite",
          actionType: "ENQUIRY",
          prices: {
            "Day Pass": 2200,
            Monthly: 18500,
            Quarterly: 52000,
            Annual: 192000,
          },
          perks: [
            "Soundproof private cabin (2–6 seats)",
            "Biometric access & custom branding",
            "12 hrs/month 4K Boardroom credits",
            "Dedicated concierge & mail handling",
          ],
        },
        {
          id: "virtual-office",
          name: "Virtual Office",
          subtitle: "Business address & mail concierge",
          highlighted: false,
          ctaLabel: "Claim Business Address",
          actionType: "ENQUIRY",
          prices: {
            "Day Pass": 1999,
            Monthly: 1999,
            Quarterly: 5499,
            Annual: 19999,
          },
          perks: [
            "Registered Porunai Riverside address",
            "Mail & courier reception logging",
            "Discounted Boardroom & Day Pass rates",
          ],
        },
      ],
    },
  };

  for (const [sectionKey, payload] of Object.entries(coworkingCmsSeed)) {
    await query(
      `INSERT INTO cms_sections (page_key, section_key, content_json, is_visible, updated_at)
       VALUES ('coworking', $1, $2::jsonb, TRUE, NOW())
       ON CONFLICT (page_key, section_key) DO NOTHING`,
      [sectionKey, JSON.stringify(payload)]
    );
  }

  console.log("[db/init] PostgreSQL schema and seed defaults verified.");
}
