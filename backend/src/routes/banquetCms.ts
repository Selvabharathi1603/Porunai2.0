import fs from "node:fs";
import path from "node:path";
import { Request, Response, Router } from "express";
import { pool, query } from "../db";

export const banquetCmsRouter = Router();

const DEFAULT_BANQUET_SECTIONS: Record<string, unknown> = {
  hero: {
    heading: "Every Occasion.",
    highlightedText: "An Extraordinary Memory.",
    description:
      "From intimate gatherings to grand celebrations, discover a setting designed for your most meaningful moments.",
    primaryCta: "Check Availability",
    secondaryCta: "Explore the Hall",
    desktopImage: "/banquet/01-hero/desktop.png",
    mobileImage: "/banquet/01-hero/mobile.png",
    curtainImage: "/banquet/01-hero/curtain.png",
    goatLogoUrl: "/banquet/01-hero/goat.svg",
    wordmarkUrl: "/banquet/01-hero/porunai.svg",
    lightDesktopUrl: "/banquet/01-hero/light-desktop.svg",
    lightMobileUrl: "/banquet/01-hero/light-mobile.svg",
    curtainEnabled: true,
    overlayOpacity: 1,
    isVisible: true,
  },
  occasions: {
    heading: "Find Your",
    highlightedText: "Occasion.",
    description:
      "Different celebrations. One extraordinary setting. Discover how Porunai transforms for every occasion.",
    items: [
      {
        id: "wedding",
        title: "Wedding",
        subtitle: "Sacred vows in royal forest & gold",
        description:
          "Traditional mandapam stage, warm floral arches, acoustic sound, and dedicated bridal suite.",
        capacity: "50 – 250+ Guests",
        artworkUrl: "/banquet/02-occasions/wedding-invite.png",
        hallPreviewUrl: "/banquet/02-occasions/wedding-hall.png",
        whatsappTemplate: "Hello Porunai, I would like to enquire about hosting a Wedding.",
        sortOrder: 1,
        isVisible: true,
      },
      {
        id: "reception",
        title: "Reception",
        subtitle: "Evening glamour under crystal chandeliers",
        description:
          "Grand reception stage, curated floral styling, ambient uplighting, and refined banquet dining.",
        capacity: "50 – 250+ Guests",
        artworkUrl: "/banquet/02-occasions/reception-invite.png",
        hallPreviewUrl: "/banquet/02-occasions/reception-hall.png",
        whatsappTemplate: "Hello Porunai, I would like to enquire about hosting a Reception.",
        sortOrder: 2,
        isVisible: true,
      },
      {
        id: "corporate",
        title: "Corporate Gala",
        subtitle: "Executive summits & award evenings",
        description:
          "Pillar-free theatre or round-table layout, presentation stage, and bespoke hospitality.",
        capacity: "40 – 220 Guests",
        artworkUrl: "/banquet/02-occasions/corporate-invite.png",
        hallPreviewUrl: "/banquet/02-occasions/corporate-hall.png",
        whatsappTemplate: "Hello Porunai, I would like to enquire about hosting a Corporate Gala.",
        sortOrder: 3,
        isVisible: true,
      },
      {
        id: "birthday",
        title: "Birthday & Milestone",
        subtitle: "Joyful family & milestone celebrations",
        description:
          "Custom themed decor, dance floor, dessert station, and warm lighting for unforgettable evenings.",
        capacity: "30 – 150 Guests",
        artworkUrl: "/banquet/02-occasions/birthday-invite.png",
        hallPreviewUrl: "/banquet/02-occasions/birthday-hall.png",
        whatsappTemplate: "Hello Porunai, I would like to enquire about hosting a Birthday & Milestone celebration.",
        sortOrder: 4,
        isVisible: true,
      },
    ],
  },
  venue_layout: {
    heading: "Discover",
    highlightedText: "Every Corner.",
    description:
      "Explore the spaces that bring your celebration together, from the grand stage to the smallest thoughtful detail.",
    videoUrl: "/banquet/03-venue/video_1.mp4",
    posterUrl: "/banquet/03-venue/01-stage.png",
    stops: [
      {
        id: "stage",
        zoneKey: "stage",
        title: "Stage",
        dimensions: "14 ft × 8 ft",
        description: "Elevated focal stage framed for wedding mandapams, reception seating, and keynotes.",
        timeSec: 2.0,
        holdDuration: 0.75,
        imageUrl: "/banquet/03-venue/01-stage.png",
        whatsappPrefill: "Hello Porunai, could you share details about the Stage for my event?",
        sortOrder: 1,
        isVisible: true,
      },
      {
        id: "vip-lounge",
        zoneKey: "vip-lounge",
        title: "VIP Lounge",
        dimensions: "6 ft × 8 ft",
        description: "Private cushioned seating enclave reserved for family elders, bridal party, or keynote guests.",
        timeSec: 5.208,
        holdDuration: 0.75,
        imageUrl: "/banquet/03-venue/02-vip-lounge.png",
        whatsappPrefill: "Hello Porunai, could you share details about the VIP Lounge for my event?",
        sortOrder: 2,
        isVisible: true,
      },
      {
        id: "dining-tables",
        zoneKey: "dining-tables",
        title: "Dining Tables",
        dimensions: "5 tables · 50 seats",
        description: "Crisp linen-dressed round banquet tables arranged for comfortable plated or buffet dining.",
        timeSec: 8.542,
        holdDuration: 0.75,
        imageUrl: "/banquet/03-venue/03-dining-tables.png",
        whatsappPrefill: "Hello Porunai, could you share details about the Dining Tables for my event?",
        sortOrder: 3,
        isVisible: true,
      },
      {
        id: "dance-floor",
        zoneKey: "dance-floor",
        title: "Dance Floor",
        dimensions: "12 ft × 12 ft",
        description: "Polished central floor space under warm chandelier lighting for sangeet and milestone evenings.",
        timeSec: 11.75,
        holdDuration: 0.75,
        imageUrl: "/banquet/03-venue/04-dance-floor.png",
        whatsappPrefill: "Hello Porunai, could you share details about the Dance Floor for my event?",
        sortOrder: 4,
        isVisible: true,
      },
      {
        id: "buffet-area",
        zoneKey: "buffet-area",
        title: "Buffet Area",
        dimensions: "10 ft × 4 ft",
        description: "Dedicated culinary service line keeping guest flow smooth and dining tables uncluttered.",
        timeSec: 15.167,
        holdDuration: 0.75,
        imageUrl: "/banquet/03-venue/05-buffet-area.png",
        whatsappPrefill: "Hello Porunai, could you share details about the Buffet Area for my event?",
        sortOrder: 5,
        isVisible: true,
      },
      {
        id: "lounge-area",
        zoneKey: "lounge-area",
        title: "Lounge Area",
        dimensions: "8 ft × 6 ft",
        description: "Relaxed conversational seating cluster for guests to mingle between ceremonies.",
        timeSec: 18.542,
        holdDuration: 0.75,
        imageUrl: "/banquet/03-venue/06-lounge-area.png",
        whatsappPrefill: "Hello Porunai, could you share details about the Lounge Area for my event?",
        sortOrder: 6,
        isVisible: true,
      },
      {
        id: "entrance-gateway",
        zoneKey: "entrance-gateway",
        title: "Entrance Gateway",
        dimensions: "6 ft × 8 ft",
        description: "Welcoming arched threshold designed for floral garlands and guest reception.",
        timeSec: 21.792,
        holdDuration: 0.75,
        imageUrl: "/banquet/03-venue/07-entrance-gateway.png",
        whatsappPrefill: "Hello Porunai, could you share details about the Entrance Gateway for my event?",
        sortOrder: 7,
        isVisible: true,
      },
      {
        id: "dessert-station",
        zoneKey: "dessert-station",
        title: "Dessert Station",
        dimensions: "8 ft × 4 ft",
        description: "Styled sweet and artisanal coffee counter positioned for post-dinner gathering.",
        timeSec: 25.208,
        holdDuration: 0.75,
        imageUrl: "/banquet/03-venue/08-dessert-station.png",
        whatsappPrefill: "Hello Porunai, could you share details about the Dessert Station for my event?",
        sortOrder: 8,
        isVisible: true,
      },
      {
        id: "photo-booth",
        zoneKey: "photo-booth",
        title: "Photo Booth",
        dimensions: "6 ft × 6 ft",
        description: "Curated portrait corner with warm architectural backdrop for family keepsake photographs.",
        timeSec: 28.417,
        holdDuration: 0.75,
        imageUrl: "/banquet/03-venue/09-photo-booth.png",
        whatsappPrefill: "Hello Porunai, could you share details about the Photo Booth for my event?",
        sortOrder: 9,
        isVisible: true,
      },
    ],
  },
  packages: {
    heading: "An Invitation",
    highlightedText: "To Celebrate.",
    description:
      "Choose a celebration package that reflects your occasion, your guests, and your style.",
    items: [
      {
        id: "intimate-50",
        name: "Intimate 50-Guest",
        subtitle: "For smaller and personal celebrations",
        description:
          "Designed for engagements, milestone birthdays, and close family gatherings in the Boutique Hall.",
        guestCapacity: "Up to 50 Guests",
        startingPrice: 18500,
        priceVisible: true,
        duration: "Half-Day (6 Hours)",
        inclusions: [
          "Boutique Hall exclusive access",
          "5 round dining tables (50 seats)",
          "Ambient chandelier & warm wall lighting",
          "Acoustic PA system & wireless mic",
          "Dedicated buffet & dessert counter",
        ],
        envelopePreset: "intimate",
        frontSvgUrl: "/banquet/04-packages/intimate-front.svg",
        whatsappTemplate: "Hello Porunai, I am interested in the Intimate 50-Guest celebration package.",
        isFeatured: false,
        sortOrder: 1,
        isVisible: true,
      },
      {
        id: "grand-celebration",
        name: "Grand Celebration",
        subtitle: "For weddings, receptions & larger celebrations",
        description:
          "Full celebration setup with grand stage, VIP lounge, dance floor, and complete hospitality coordination.",
        guestCapacity: "50 – 250+ Guests",
        startingPrice: 45000,
        priceVisible: true,
        duration: "Full Session / Full-Day Option",
        inclusions: [
          "Grand Hall & Entrance Gateway access",
          "14 ft × 8 ft focal stage & bridal VIP lounge",
          "Custom floral & chandelier lighting styling",
          "12 ft × 12 ft dance floor & buffet line",
          "Dedicated event host & valet coordination",
        ],
        envelopePreset: "grand",
        frontSvgUrl: "/banquet/04-packages/grand-front.svg",
        whatsappTemplate: "Hello Porunai, I am interested in the Grand Celebration package.",
        isFeatured: true,
        sortOrder: 2,
        isVisible: true,
      },
      {
        id: "corporate-gala",
        name: "Corporate Gala",
        subtitle: "For business events, summits & formal dinners",
        description:
          "Executive conference, award night, or product showcase with crisp audio-visual support and catering.",
        guestCapacity: "40 – 220 Guests",
        startingPrice: 28000,
        priceVisible: true,
        duration: "Half-Day / Full-Day",
        inclusions: [
          "Flexible theatre or banquet round-table layout",
          "Stage, podium & wireless presentation audio",
          "High-speed fiber Wi-Fi for live streaming",
          "Executive coffee & buffet service zone",
          "Dedicated VIP speaker lounge",
        ],
        envelopePreset: "corporate",
        frontSvgUrl: "/banquet/04-packages/corporate-front.svg",
        whatsappTemplate: "Hello Porunai, I am interested in the Corporate Gala package.",
        isFeatured: false,
        sortOrder: 3,
        isVisible: true,
      },
    ],
  },
  gallery: {
    heading: "Beautiful Moments.",
    highlightedText: "Timeless Memories.",
    description:
      "Explore the details, settings, and possibilities that make every celebration unique.",
    categories: ["All", "Weddings", "Corporate", "Private Parties", "Decor"],
    items: [
      {
        id: "gal-wedding",
        title: "Royal Mandapam & Floral Stage",
        category: "Weddings",
        imageUrl: "/banquet/05-gallery/wedding-hall.png",
        caption: "Traditional wedding stage framed with fresh jasmine, brass lamps, and warm chandelier glow.",
        altText: "Porunai Banquet Hall wedding arrangement",
        sortOrder: 1,
        isVisible: true,
      },
      {
        id: "gal-reception",
        title: "Evening Reception Banquet",
        category: "Weddings",
        imageUrl: "/banquet/05-gallery/reception-hall.png",
        caption: "Candlelit round-table dining beneath golden chandeliers for grand evening receptions.",
        altText: "Porunai Banquet Hall reception dining setup",
        sortOrder: 2,
        isVisible: true,
      },
      {
        id: "gal-corporate",
        title: "Executive Summit & Awards",
        category: "Corporate",
        imageUrl: "/banquet/05-gallery/corporate-hall.png",
        caption: "Clean architectural stage and acoustic seating tailored for leadership summits and galas.",
        altText: "Porunai Banquet Hall corporate setup",
        sortOrder: 3,
        isVisible: true,
      },
      {
        id: "gal-birthday",
        title: "Milestone Celebration Evening",
        category: "Private Parties",
        imageUrl: "/banquet/05-gallery/birthday-hall.png",
        caption: "Warm festive florals and custom stage styling for milestone birthdays and anniversaries.",
        altText: "Birthday milestone banquet setup",
        sortOrder: 4,
        isVisible: true,
      },
      {
        id: "gal-family",
        title: "Intimate Family Gathering",
        category: "Private Parties",
        imageUrl: "/banquet/05-gallery/family.png",
        caption: "Welcoming dining and lounge arrangement designed for multi-generational family celebrations.",
        altText: "Family gathering dining setup",
        sortOrder: 5,
        isVisible: true,
      },
      {
        id: "gal-jasmine",
        title: "Jasmine & Brass Detailing",
        category: "Decor",
        imageUrl: "/banquet/05-gallery/jasmine.png",
        caption: "Handcrafted South Indian floral garlands and golden accents along the entrance and stage.",
        altText: "Jasmine and floral banquet decor",
        sortOrder: 6,
        isVisible: true,
      },
      {
        id: "gal-dessert",
        title: "Artisanal Dessert & Coffee Bar",
        category: "Decor",
        imageUrl: "/banquet/05-gallery/dessert.png",
        caption: "Curated sweet counter and filter coffee bar styled for post-ceremony hospitality.",
        altText: "Banquet dessert station",
        sortOrder: 7,
        isVisible: true,
      },
    ],
  },
  enquiry: {
    heading: "Let's Plan",
    highlightedText: "Your Celebration.",
    description:
      "Share your preferences, choose your date, and let our team help you plan a memorable occasion.",
    whatsappNumber: "916381406998",
    ctaLabel: "Enquire on WhatsApp",
    advanceHorizonDays: 180,
    eventTypes: [
      "Wedding",
      "Reception",
      "Birthday & Milestone",
      "Corporate Gala",
      "Engagement",
      "Family Gathering",
      "Other",
    ],
    sessions: [
      { id: "Morning", label: "Morning", time: "07:00 AM – 02:00 PM" },
      { id: "Evening", label: "Evening", time: "04:00 PM – 11:00 PM" },
      { id: "Full Day", label: "Full Day", time: "07:00 AM – 11:00 PM" },
    ],
    isVisible: true,
  },
  section_order: {
    order: [
      { key: "hero", label: "Hero — The Grand Reveal", isVisible: true },
      { key: "occasions", label: "Occasions & Hall Transformation", isVisible: true },
      { key: "venue_layout", label: "Venue Layout & Amenities", isVisible: true },
      { key: "packages", label: "Celebration Packages", isVisible: true },
      { key: "gallery", label: "Interactive Event Gallery", isVisible: true },
      { key: "enquiry", label: "WhatsApp Enquiry & Availability", isVisible: true },
    ],
  },
};

async function ensureBanquetTableAndDefaults() {
  await query(`
    CREATE TABLE IF NOT EXISTS banquet_enquiries (
      id SERIAL PRIMARY KEY,
      customer_name VARCHAR(140) NOT NULL DEFAULT '',
      customer_phone VARCHAR(32) NOT NULL DEFAULT '',
      occasion VARCHAR(80) NOT NULL DEFAULT '',
      hall_name VARCHAR(120) NOT NULL DEFAULT '',
      event_date VARCHAR(32) NOT NULL DEFAULT '',
      session_label VARCHAR(64) NOT NULL DEFAULT '',
      guest_count INT NOT NULL DEFAULT 50,
      package_name VARCHAR(120) NOT NULL DEFAULT '',
      preferred_zone VARCHAR(120) NOT NULL DEFAULT '',
      preferred_setup VARCHAR(120) NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      status VARCHAR(32) NOT NULL DEFAULT 'New',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `).catch(() => {});

  const halls = [
    {
      name: "Boutique Hall",
      cap: 50,
      meta: {
        code: "boutique-hall",
        subtitle: "50-Guest Intimate Celebration Hall",
        base_rate: 18500,
        exclusive: true,
        image_url: "/banquet/03-venue/03-dining-tables.png",
      },
    },
    {
      name: "Grand Ballroom",
      cap: 250,
      meta: {
        code: "grand-ballroom",
        subtitle: "Large Celebration & Reception Hall",
        base_rate: 45000,
        exclusive: true,
        image_url: "/banquet/02-occasions/reception-hall.png",
      },
    },
  ];

  for (const h of halls) {
    await query(
      `INSERT INTO service_resources (service_slug, name, capacity, metadata_json, is_active)
       VALUES ('banquet', $1, $2, $3::jsonb, TRUE)
       ON CONFLICT (service_slug, name) DO NOTHING`,
      [h.name, h.cap, JSON.stringify(h.meta)]
    ).catch(() => {});
  }
}

void ensureBanquetTableAndDefaults();

async function loadSectionsForPageKey(pageKey: string) {
  const { rows } = await query(
    `SELECT section_key, content_json, is_visible, updated_at
     FROM cms_sections
     WHERE page_key = $1
     ORDER BY section_key ASC`,
    [pageKey]
  );
  const sections: Record<string, unknown> = {};
  for (const row of rows) {
    sections[row.section_key] = {
      is_visible: row.is_visible !== false,
      updated_at: row.updated_at,
      ...(row.content_json || {}),
    };
  }
  return sections;
}

// Public aggregate bundle for /banquet and /banquet-hall
banquetCmsRouter.get("/cms/banquet", async (_req: Request, res: Response) => {
  try {
    const [published, hallsRes, pricingRes] = await Promise.all([
      loadSectionsForPageKey("banquet"),
      query(
        `SELECT id, service_slug, name, capacity, metadata_json, is_active
         FROM service_resources
         WHERE service_slug = 'banquet' AND is_active = TRUE
         ORDER BY capacity ASC, name ASC`
      ),
      query(`SELECT * FROM pricing_configs WHERE service_slug = 'banquet' LIMIT 1`),
    ]);

    const mergedSections: Record<string, unknown> = { ...published };
    for (const [key, defVal] of Object.entries(DEFAULT_BANQUET_SECTIONS)) {
      if (!mergedSections[key]) {
        mergedSections[key] = { is_visible: true, ...(defVal as Record<string, unknown>) };
      }
    }

    res.setHeader("Cache-Control", "no-store, max-age=0");
    res.json({
      sections: mergedSections,
      halls: hallsRes.rows,
      pricing: pricingRes.rows[0] || null,
    });
  } catch (err) {
    console.error("GET /api/cms/banquet failed:", err);
    res.status(500).json({ error: "Failed to load banquet CMS bundle." });
  }
});

// Admin: Load Draft & Published Banquet CMS + Halls + Enquiries + Reservations
banquetCmsRouter.get("/admin/cms/banquet", async (_req: Request, res: Response) => {
  try {
    await ensureBanquetTableAndDefaults();
    const [published, draftRaw, hallsRes, pricingRes, bookingsRes, enquiriesRes] = await Promise.all([
      loadSectionsForPageKey("banquet"),
      loadSectionsForPageKey("banquet_draft"),
      query(
        `SELECT id, service_slug, name, capacity, metadata_json, is_active
         FROM service_resources
         WHERE service_slug = 'banquet'
         ORDER BY capacity ASC, name ASC`
      ),
      query(`SELECT * FROM pricing_configs WHERE service_slug = 'banquet' LIMIT 1`),
      query(
        `SELECT id, ref_code, facility, item_title, customer_name, phone, date_label, slot_label, amount, status, created_at
         FROM bookings
         WHERE LOWER(facility) LIKE '%banquet%'
         ORDER BY created_at DESC
         LIMIT 100`
      ).catch(() => ({ rows: [] })),
      query(`SELECT * FROM banquet_enquiries ORDER BY created_at DESC LIMIT 100`).catch(() => ({
        rows: [],
      })),
    ]);

    const publishedWithDefaults: Record<string, unknown> = { ...published };
    for (const [key, defVal] of Object.entries(DEFAULT_BANQUET_SECTIONS)) {
      if (!publishedWithDefaults[key]) {
        publishedWithDefaults[key] = { is_visible: true, ...(defVal as Record<string, unknown>) };
      }
    }
    const draft = { ...publishedWithDefaults, ...draftRaw };

    res.json({
      published: publishedWithDefaults,
      draft,
      hasDraftChanges: Object.keys(draftRaw).length > 0,
      halls: hallsRes.rows,
      pricing: pricingRes.rows[0] || null,
      bookings: bookingsRes.rows,
      enquiries: enquiriesRes.rows,
    });
  } catch (err) {
    console.error("GET /api/admin/cms/banquet failed:", err);
    res.status(500).json({ error: "Failed to load admin banquet studio." });
  }
});

// Admin: Save Draft Section
banquetCmsRouter.put("/admin/cms/banquet/draft/:sectionKey", async (req: Request, res: Response) => {
  try {
    const { sectionKey } = req.params;
    const { content_json, is_visible = true } = req.body ?? {};
    if (!content_json || typeof content_json !== "object") {
      res.status(400).json({ error: "content_json object is required." });
      return;
    }

    const { rows } = await query(
      `INSERT INTO cms_sections (page_key, section_key, content_json, is_visible, updated_at)
       VALUES ('banquet_draft', $1, $2::jsonb, $3, NOW())
       ON CONFLICT (page_key, section_key) DO UPDATE
       SET content_json = EXCLUDED.content_json,
           is_visible = EXCLUDED.is_visible,
           updated_at = NOW()
       RETURNING *`,
      [sectionKey, JSON.stringify(content_json), Boolean(is_visible)]
    );

    res.json({ ok: true, section: rows[0] });
  } catch (err) {
    console.error("PUT /api/admin/cms/banquet/draft/:sectionKey failed:", err);
    res.status(500).json({ error: "Failed to save banquet draft." });
  }
});

// Admin: Publish Draft -> Published
banquetCmsRouter.post("/admin/cms/banquet/publish", async (req: Request, res: Response) => {
  const client = await pool.connect();
  try {
    const { sectionKey } = req.body ?? {};
    await client.query("BEGIN");

    const draftRes = sectionKey
      ? await client.query(
          `SELECT section_key, content_json, is_visible FROM cms_sections WHERE page_key = 'banquet_draft' AND section_key = $1`,
          [sectionKey]
        )
      : await client.query(
          `SELECT section_key, content_json, is_visible FROM cms_sections WHERE page_key = 'banquet_draft'`
        );

    for (const row of draftRes.rows) {
      await client.query(
        `INSERT INTO cms_sections (page_key, section_key, content_json, is_visible, updated_at)
         VALUES ('banquet', $1, $2::jsonb, $3, NOW())
         ON CONFLICT (page_key, section_key) DO UPDATE
         SET content_json = EXCLUDED.content_json,
             is_visible = EXCLUDED.is_visible,
             updated_at = NOW()`,
        [row.section_key, JSON.stringify(row.content_json), row.is_visible !== false]
      );
    }

    if (sectionKey) {
      await client.query(`DELETE FROM cms_sections WHERE page_key = 'banquet_draft' AND section_key = $1`, [
        sectionKey,
      ]);
    } else {
      await client.query(`DELETE FROM cms_sections WHERE page_key = 'banquet_draft'`);
    }

    await client.query("COMMIT");
    res.json({ ok: true, publishedCount: draftRes.rows.length, publishedAt: new Date().toISOString() });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("POST /api/admin/cms/banquet/publish failed:", err);
    res.status(500).json({ error: "Failed to publish banquet draft." });
  } finally {
    client.release();
  }
});

// Admin: Reset Draft
banquetCmsRouter.post("/admin/cms/banquet/reset-draft", async (_req: Request, res: Response) => {
  try {
    await query(`DELETE FROM cms_sections WHERE page_key = 'banquet_draft'`);
    res.json({ ok: true });
  } catch (err) {
    console.error("POST /api/admin/cms/banquet/reset-draft failed:", err);
    res.status(500).json({ error: "Failed to reset banquet draft." });
  }
});

// Public: Real Monthly & Per-Session Availability (Asia/Kolkata)
banquetCmsRouter.get("/banquet/availability", async (req: Request, res: Response) => {
  try {
    const month = String(req.query.month || new Date().toISOString().slice(0, 7)); // YYYY-MM
    const hallName = String(req.query.hallName || "").trim();

    const [bookingsRes, slotsRes] = await Promise.all([
      query(
        `SELECT item_title, date_label, slot_label, status
         FROM bookings
         WHERE LOWER(facility) LIKE '%banquet%'
           AND date_label LIKE $1
           AND status NOT IN ('Cancelled', 'Refunded')`,
        [`%${month}%`]
      ).catch(() => ({ rows: [] })),
      query(
        `SELECT slot_date::text as slot_date, start_time, end_time, is_academy_or_blocked, block_label, status
         FROM service_slots
         WHERE service_slug = 'banquet'
           AND to_char(slot_date, 'YYYY-MM') = $1
           AND status IN ('LOCKED', 'BOOKED', 'BLOCKED')`,
        [month]
      ).catch(() => ({ rows: [] })),
    ]);

    const byDate: Record<string, { morning: boolean; evening: boolean; fullDay: boolean; maintenance: boolean }> = {};

    const markSession = (dateIso: string, label: string, isMaint = false) => {
      if (!byDate[dateIso]) {
        byDate[dateIso] = { morning: true, evening: true, fullDay: true, maintenance: false };
      }
      if (isMaint) {
        byDate[dateIso].morning = false;
        byDate[dateIso].evening = false;
        byDate[dateIso].fullDay = false;
        byDate[dateIso].maintenance = true;
        return;
      }
      const l = label.toLowerCase();
      if (l.includes("full")) {
        byDate[dateIso].morning = false;
        byDate[dateIso].evening = false;
        byDate[dateIso].fullDay = false;
      } else if (l.includes("morning") || l.includes("07:00")) {
        byDate[dateIso].morning = false;
        byDate[dateIso].fullDay = false;
      } else if (l.includes("evening") || l.includes("04:00") || l.includes("16:00")) {
        byDate[dateIso].evening = false;
        byDate[dateIso].fullDay = false;
      }
    };

    for (const b of bookingsRes.rows) {
      if (hallName && b.item_title && !b.item_title.toLowerCase().includes(hallName.toLowerCase())) {
        continue;
      }
      const dateMatch = String(b.date_label || "").match(/\d{4}-\d{2}-\d{2}/);
      if (dateMatch) markSession(dateMatch[0], String(b.slot_label || "Full Day"));
    }

    for (const s of slotsRes.rows) {
      markSession(
        String(s.slot_date).slice(0, 10),
        String(s.start_time || ""),
        Boolean(s.is_academy_or_blocked || s.status === "BLOCKED")
      );
    }

    res.setHeader("Cache-Control", "no-store, max-age=0");
    res.json({ month, byDate });
  } catch (err) {
    console.error("GET /api/banquet/availability failed:", err);
    res.status(500).json({ error: "Failed to check banquet availability." });
  }
});

// Public: Record Explicit Banquet Enquiry (NOT a confirmed reservation)
banquetCmsRouter.post("/banquet/enquiry", async (req: Request, res: Response) => {
  try {
    await ensureBanquetTableAndDefaults();
    const {
      customerName = "",
      customerPhone = "",
      occasion = "",
      hallName = "",
      eventDate = "",
      sessionLabel = "",
      guestCount = 50,
      packageName = "",
      preferredZone = "",
      preferredSetup = "",
      notes = "",
    } = req.body ?? {};

    if (!String(customerPhone).trim()) {
      res.status(400).json({ error: "Mobile number is required for an enquiry." });
      return;
    }

    const { rows } = await query(
      `INSERT INTO banquet_enquiries
       (customer_name, customer_phone, occasion, hall_name, event_date, session_label, guest_count, package_name, preferred_zone, preferred_setup, notes, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'New')
       RETURNING *`,
      [
        String(customerName).trim(),
        String(customerPhone).trim(),
        String(occasion).trim(),
        String(hallName).trim(),
        String(eventDate).trim(),
        String(sessionLabel).trim(),
        Math.max(1, Number(guestCount) || 50),
        String(packageName).trim(),
        String(preferredZone).trim(),
        String(preferredSetup).trim(),
        String(notes).trim(),
      ]
    );

    res.status(201).json({ ok: true, enquiry: rows[0] });
  } catch (err) {
    console.error("POST /api/banquet/enquiry failed:", err);
    res.status(500).json({ error: "Failed to record banquet enquiry." });
  }
});

// Admin: Update Enquiry Status
banquetCmsRouter.patch("/admin/banquet/enquiries/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status, notes } = req.body ?? {};
    const { rows } = await query(
      `UPDATE banquet_enquiries
       SET status = COALESCE($2, status),
           notes = COALESCE($3, notes),
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [id, status ? String(status) : null, notes != null ? String(notes) : null]
    );
    res.json({ ok: true, enquiry: rows[0] });
  } catch (err) {
    console.error("PATCH /api/admin/banquet/enquiries/:id failed:", err);
    res.status(500).json({ error: "Failed to update enquiry." });
  }
});

// Admin: Manage Halls
banquetCmsRouter.post("/admin/banquet/resources", async (req: Request, res: Response) => {
  try {
    const { name, capacity = 50, metadata_json = {}, is_active = true } = req.body ?? {};
    if (!name) {
      res.status(400).json({ error: "Hall name is required." });
      return;
    }
    const { rows } = await query(
      `INSERT INTO service_resources (service_slug, name, capacity, metadata_json, is_active)
       VALUES ('banquet', $1, $2, $3::jsonb, $4)
       ON CONFLICT (service_slug, name) DO UPDATE
       SET capacity = EXCLUDED.capacity,
           metadata_json = EXCLUDED.metadata_json,
           is_active = EXCLUDED.is_active
       RETURNING *`,
      [String(name).trim(), Math.max(1, Number(capacity) || 50), JSON.stringify(metadata_json), Boolean(is_active)]
    );
    res.status(201).json({ ok: true, hall: rows[0] });
  } catch (err) {
    console.error("POST /api/admin/banquet/resources failed:", err);
    res.status(500).json({ error: "Failed to save hall." });
  }
});

import { listUploadedMedia } from "../services/storage";

// Admin: Media Library for Banquet
banquetCmsRouter.get("/admin/banquet/media", async (_req: Request, res: Response) => {
  try {
    const baseDir = path.resolve(process.cwd(), "../porunai-club/public/banquet");
    const uploadedItems = await listUploadedMedia();
    const items: Array<{ name: string; url: string; type: string; source: string }> = uploadedItems.map(
      (item) => ({
        name: item.name,
        url: item.url,
        type: item.type,
        source: item.source,
      })
    );

    const walk = (dir: string, urlPrefix: string, source: string) => {
      if (!fs.existsSync(dir)) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full, `${urlPrefix}/${entry.name}`, source);
        } else if (/\.(png|jpe?g|webp|avif|svg|mp4|webm)$/i.test(entry.name)) {
          items.push({
            name: entry.name,
            url: `${urlPrefix}/${entry.name}`,
            type: /\.(mp4|webm)$/i.test(entry.name) ? "video" : "image",
            source,
          });
        }
      }
    };

    walk(baseDir, "/banquet", "built-in");
    res.json({ items });
  } catch (err) {
    console.error("GET /api/admin/banquet/media failed:", err);
    res.status(500).json({ error: "Failed to list banquet media." });
  }
});
