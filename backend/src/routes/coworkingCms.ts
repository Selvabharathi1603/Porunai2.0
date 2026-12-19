import fs from "node:fs";
import path from "node:path";
import { Request, Response, Router } from "express";
import { pool, query } from "../db";

export const coworkingCmsRouter = Router();

const DEFAULT_NEW_SECTIONS: Record<string, unknown> = {
  gallery: {
    heading: "A Space Worth",
    headingHighlight: "Showing Up For.",
    subheading: "Discover thoughtfully designed spaces that bring focus, comfort, and collaboration together.",
    items: [
      {
        id: "gal-exterior",
        title: "Travertine Arch Exterior",
        caption: "Porunai Sports & Recreation Club — Riverside Architectural Facade",
        alt: "Porunai Co-Working building exterior with travertine arches",
        mediaType: "image",
        imageUrl: "/coworking/1-exterior.png",
        focalPosition: "50% 50%",
        featured: true,
        isVisible: true,
        sortOrder: 1,
      },
      {
        id: "gal-reception",
        title: "Concierge Reception",
        caption: "Fluted forest-green reception desk with dedicated member concierge",
        alt: "Porunai Co-Working reception lobby",
        mediaType: "image",
        imageUrl: "/coworking/4-reception.png",
        focalPosition: "50% 50%",
        featured: false,
        isVisible: true,
        sortOrder: 2,
      },
      {
        id: "gal-commons",
        title: "The Commons",
        caption: "Sunlit shared co-working desks with ergonomic seating and gigabit fiber",
        alt: "Shared co-working floor at Porunai",
        mediaType: "image",
        imageUrl: "/coworking/5-workspace.png",
        focalPosition: "50% 50%",
        featured: false,
        isVisible: true,
        sortOrder: 3,
      },
      {
        id: "gal-suite",
        title: "The Suite",
        caption: "Private acoustic timber-and-glass executive office suites",
        alt: "Private executive office suite",
        mediaType: "image",
        imageUrl: "/coworking/6-office.png",
        focalPosition: "50% 50%",
        featured: false,
        isVisible: true,
        sortOrder: 4,
      },
      {
        id: "gal-boardroom",
        title: "The Boardroom",
        caption: "Glass-walled 10-seater meeting room with 4K presentation display",
        alt: "Glass meeting room boardroom",
        mediaType: "image",
        imageUrl: "/coworking/7-meeting.png",
        focalPosition: "50% 50%",
        featured: false,
        isVisible: true,
        sortOrder: 5,
      },
      {
        id: "gal-lounge",
        title: "Member Lounge",
        caption: "Acoustic break-out lounge for informal calls and quiet reading",
        alt: "Co-working lounge area",
        mediaType: "image",
        imageUrl: "/coworking/8-lounge.png",
        focalPosition: "50% 50%",
        featured: false,
        isVisible: true,
        sortOrder: 6,
      },
      {
        id: "gal-cafe",
        title: "Porunai Refuel Cafe",
        caption: "Artisan filter coffee, matcha, and chef-crafted bowls steps from your desk",
        alt: "Porunai Cafe interior",
        mediaType: "image",
        imageUrl: "/coworking/9-cafe.png",
        focalPosition: "50% 50%",
        featured: false,
        isVisible: true,
        sortOrder: 7,
      },
      {
        id: "gal-entrance",
        title: "Riverside Arrival",
        caption: "Landscaped courtyard leading directly to the workspace lobby",
        alt: "Porunai Co-Working entrance courtyard",
        mediaType: "image",
        imageUrl: "/coworking/3-entrance.png",
        focalPosition: "50% 50%",
        featured: false,
        isVisible: true,
        sortOrder: 8,
      },
    ],
  },
  booking_section: {
    heading: "Reserve Your",
    headingHighlight: "Workspace.",
    subheading: "Choose your space, select your preferred time, and get ready for a productive day.",
    operatingHoursLabel: "08:00 AM – 10:00 PM · Monday to Sunday",
    advanceHorizonDays: 30,
    allowDateRange: true,
    enableSeatSelection: true,
    cancellationPolicy: "Free rescheduling or cancellation up to 4 hours before your reserved slot.",
  },
  testimonials_section: {
    heading: "Good Work.",
    headingHighlight: "Great Company.",
    subheading: "Hear from founders, remote leads, and teams who work out of Porunai every day.",
    autoplay: true,
  },
  final_cta: {
    heading: "Come See It",
    headingHighlight: "For Yourself.",
    subheading: "Walk through our sunlit desks, private suites, and riverside lounge in person.",
    backgroundImageUrl: "/coworking/1-exterior.png",
    videoUrl: "/coworking/about-space-video.mp4",
    posterUrl: "/coworking/1-exterior.png",
    primaryCta: "Schedule a Visit",
    secondaryCta: "Get Directions",
    whatsappNumber: "+91 98765 43210",
    phoneNumber: "+91 98765 43210",
    address: "Porunai Sports & Recreation Club, Tirunelveli, Tamil Nadu",
    mapsUrl: "https://maps.google.com/?q=Tirunelveli+Tamil+Nadu",
    operatingHours: "Mon – Sun · 8:00 AM – 10:00 PM",
  },
  section_order: {
    order: [
      { key: "hero", label: "Cinematic Hero", isVisible: true },
      { key: "find_your_space", label: "Find Your Space", isVisible: true },
      { key: "workspace_specs", label: "Workspace Specifications", isVisible: true },
      { key: "gallery", label: "About & Architectural Gallery", isVisible: true },
      { key: "memberships", label: "Memberships & Plans", isVisible: true },
      { key: "booking_section", label: "Workspace Booking", isVisible: true },
      { key: "testimonials_section", label: "Customer Testimonials", isVisible: true },
      { key: "final_cta", label: "Visit Workspace / Final CTA", isVisible: true },
    ],
  },
};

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

// Public aggregate bundle for /coworking (Published only)
coworkingCmsRouter.get("/cms/coworking", async (_req: Request, res: Response) => {
  try {
    const [publishedSections, resourcesRes, pricingRes, testimonialsRes] = await Promise.all([
      loadSectionsForPageKey("coworking"),
      query(
        `SELECT id, service_slug, name, capacity, metadata_json, is_active
         FROM service_resources
         WHERE service_slug = 'coworking' AND is_active = TRUE
         ORDER BY name ASC`
      ),
      query(
        `SELECT * FROM pricing_configs WHERE service_slug IN ('coworking', 'cowork') ORDER BY service_slug DESC LIMIT 1`
      ),
      query(
        `SELECT id, author_name, role_label, quote_text, rating, avatar_url, source, is_visible
         FROM testimonials
         WHERE is_visible = TRUE
         ORDER BY sort_order ASC, id DESC
         LIMIT 12`
      ).catch(() => ({ rows: [] })),
    ]);

    const mergedSections: Record<string, unknown> = { ...publishedSections };
    if (mergedSections.hero && typeof mergedSections.hero === "object") {
      const heroCopy = { ...(mergedSections.hero as Record<string, unknown>) };
      delete heroCopy.videoUrl;
      delete heroCopy.mobileVideoUrl;
      mergedSections.hero = heroCopy;
    }
    for (const [key, defVal] of Object.entries(DEFAULT_NEW_SECTIONS)) {
      if (!mergedSections[key]) {
        mergedSections[key] = { is_visible: true, ...(defVal as Record<string, unknown>) };
      }
    }

    res.setHeader("Cache-Control", "no-store, max-age=0");
    res.json({
      sections: mergedSections,
      resources: resourcesRes.rows,
      pricing: pricingRes.rows[0] || null,
      testimonials: testimonialsRes.rows,
    });
  } catch (err) {
    console.error("GET /api/cms/coworking failed:", err);
    res.status(500).json({ error: "Failed to load coworking CMS bundle." });
  }
});

// Admin: Load both Draft and Published CMS + resources + bookings + enquiries + media
coworkingCmsRouter.get("/admin/cms/coworking", async (_req: Request, res: Response) => {
  try {
    const [published, draftRaw, resourcesRes, pricingRes, bookingsRes, enquiriesRes, testimonialsRes] =
      await Promise.all([
        loadSectionsForPageKey("coworking"),
        loadSectionsForPageKey("coworking_draft"),
        query(
          `SELECT id, service_slug, name, capacity, metadata_json, is_active
           FROM service_resources
           WHERE service_slug = 'coworking'
           ORDER BY name ASC`
        ),
        query(
          `SELECT * FROM pricing_configs WHERE service_slug IN ('coworking', 'cowork') ORDER BY service_slug DESC LIMIT 1`
        ),
        query(
          `SELECT id, ref_code, facility, item_title, customer_name, phone, date_label, slot_label, amount, status, created_at
           FROM bookings
           WHERE LOWER(facility) IN ('co-work', 'cowork', 'coworking')
           ORDER BY created_at DESC
           LIMIT 100`
        ).catch(() => ({ rows: [] })),
        query(
          `SELECT id, contact, contact_type, created_at
           FROM club_subscribers
           ORDER BY created_at DESC
           LIMIT 100`
        ).catch(() => ({ rows: [] })),
        query(
          `SELECT id, author_name, role_label, quote_text, rating, avatar_url, source, is_visible, sort_order
           FROM testimonials
           ORDER BY sort_order ASC, id DESC`
        ).catch(() => ({ rows: [] })),
      ]);

    const publishedWithDefaults: Record<string, unknown> = { ...published };
    for (const [key, defVal] of Object.entries(DEFAULT_NEW_SECTIONS)) {
      if (!publishedWithDefaults[key]) {
        publishedWithDefaults[key] = { is_visible: true, ...(defVal as Record<string, unknown>) };
      }
    }

    const draft: Record<string, unknown> = { ...publishedWithDefaults, ...draftRaw };

    res.json({
      published: publishedWithDefaults,
      draft,
      hasDraftChanges: Object.keys(draftRaw).length > 0,
      resources: resourcesRes.rows,
      pricing: pricingRes.rows[0] || null,
      bookings: bookingsRes.rows,
      enquiries: enquiriesRes.rows,
      testimonials: testimonialsRes.rows,
    });
  } catch (err) {
    console.error("GET /api/admin/cms/coworking failed:", err);
    res.status(500).json({ error: "Failed to load admin coworking studio data." });
  }
});

// Admin: Save Draft section (does NOT affect live /coworking until Publish)
coworkingCmsRouter.put("/admin/cms/coworking/draft/:sectionKey", async (req: Request, res: Response) => {
  try {
    const { sectionKey } = req.params;
    const { content_json, is_visible = true } = req.body ?? {};
    if (!content_json || typeof content_json !== "object") {
      res.status(400).json({ error: "content_json object is required." });
      return;
    }

    const { rows } = await query(
      `INSERT INTO cms_sections (page_key, section_key, content_json, is_visible, updated_at)
       VALUES ('coworking_draft', $1, $2::jsonb, $3, NOW())
       ON CONFLICT (page_key, section_key) DO UPDATE
       SET content_json = EXCLUDED.content_json,
           is_visible = EXCLUDED.is_visible,
           updated_at = NOW()
       RETURNING *`,
      [sectionKey, JSON.stringify(content_json), Boolean(is_visible)]
    );

    res.json({ ok: true, section: rows[0] });
  } catch (err) {
    console.error("PUT /api/admin/cms/coworking/draft/:sectionKey failed:", err);
    res.status(500).json({ error: "Failed to save draft section." });
  }
});

// Admin: Publish Draft -> Published (all or single sectionKey)
coworkingCmsRouter.post("/admin/cms/coworking/publish", async (req: Request, res: Response) => {
  const client = await pool.connect();
  try {
    const { sectionKey } = req.body ?? {};
    await client.query("BEGIN");

    const draftQuery = sectionKey
      ? await client.query(
          `SELECT section_key, content_json, is_visible FROM cms_sections WHERE page_key = 'coworking_draft' AND section_key = $1`,
          [sectionKey]
        )
      : await client.query(
          `SELECT section_key, content_json, is_visible FROM cms_sections WHERE page_key = 'coworking_draft'`
        );

    for (const row of draftQuery.rows) {
      await client.query(
        `INSERT INTO cms_sections (page_key, section_key, content_json, is_visible, updated_at)
         VALUES ('coworking', $1, $2::jsonb, $3, NOW())
         ON CONFLICT (page_key, section_key) DO UPDATE
         SET content_json = EXCLUDED.content_json,
             is_visible = EXCLUDED.is_visible,
             updated_at = NOW()`,
        [row.section_key, JSON.stringify(row.content_json), row.is_visible !== false]
      );
    }

    if (sectionKey) {
      await client.query(`DELETE FROM cms_sections WHERE page_key = 'coworking_draft' AND section_key = $1`, [
        sectionKey,
      ]);
    } else {
      await client.query(`DELETE FROM cms_sections WHERE page_key = 'coworking_draft'`);
    }

    await client.query("COMMIT");
    res.json({ ok: true, publishedCount: draftQuery.rows.length, publishedAt: new Date().toISOString() });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("POST /api/admin/cms/coworking/publish failed:", err);
    res.status(500).json({ error: "Failed to publish coworking draft." });
  } finally {
    client.release();
  }
});

// Admin: Reset Draft back to Published
coworkingCmsRouter.post("/admin/cms/coworking/reset-draft", async (req: Request, res: Response) => {
  try {
    const { sectionKey } = req.body ?? {};
    if (sectionKey) {
      await query(`DELETE FROM cms_sections WHERE page_key = 'coworking_draft' AND section_key = $1`, [sectionKey]);
    } else {
      await query(`DELETE FROM cms_sections WHERE page_key = 'coworking_draft'`);
    }
    res.json({ ok: true });
  } catch (err) {
    console.error("POST /api/admin/cms/coworking/reset-draft failed:", err);
    res.status(500).json({ error: "Failed to reset draft." });
  }
});

// Admin: Direct Upsert (kept for backward compatibility; updates both published & clears draft)
coworkingCmsRouter.put("/cms/coworking/:sectionKey", async (req: Request, res: Response) => {
  try {
    const { sectionKey } = req.params;
    const { content_json, is_visible = true } = req.body ?? {};
    if (!content_json || typeof content_json !== "object") {
      res.status(400).json({ error: "content_json object is required." });
      return;
    }

    const { rows } = await query(
      `INSERT INTO cms_sections (page_key, section_key, content_json, is_visible, updated_at)
       VALUES ('coworking', $1, $2::jsonb, $3, NOW())
       ON CONFLICT (page_key, section_key) DO UPDATE
       SET content_json = EXCLUDED.content_json,
           is_visible = EXCLUDED.is_visible,
           updated_at = NOW()
       RETURNING *`,
      [sectionKey, JSON.stringify(content_json), Boolean(is_visible)]
    );

    await query(`DELETE FROM cms_sections WHERE page_key = 'coworking_draft' AND section_key = $1`, [sectionKey]);
    res.json({ ok: true, section: rows[0] });
  } catch (err) {
    console.error("PUT /api/cms/coworking/:sectionKey failed:", err);
    res.status(500).json({ error: "Failed to save coworking CMS section." });
  }
});

// Public: Real-time Coworking Availability for a Date
coworkingCmsRouter.get("/coworking/availability", async (req: Request, res: Response) => {
  try {
    const dateStr = String(req.query.date || new Date().toISOString().slice(0, 10));
    const [resourcesRes, bookingsRes, slotsRes, pricingRes] = await Promise.all([
      query(
        `SELECT id, service_slug, name, capacity, metadata_json, is_active
         FROM service_resources
         WHERE service_slug = 'coworking' AND is_active = TRUE
         ORDER BY name ASC`
      ),
      query(
        `SELECT item_title, slot_label, status, COUNT(*)::int as cnt
         FROM bookings
         WHERE LOWER(facility) IN ('co-work', 'cowork', 'coworking')
           AND date_label LIKE $1
           AND status NOT IN ('Cancelled', 'Refunded')
         GROUP BY item_title, slot_label, status`,
        [`%${dateStr}%`]
      ).catch(() => ({ rows: [] })),
      query(
        `SELECT resource_id, start_time, end_time, capacity, booked_count, is_academy_or_blocked, block_label, status
         FROM service_slots
         WHERE service_slug IN ('coworking', 'cowork') AND slot_date = $1::date`,
        [dateStr]
      ).catch(() => ({ rows: [] })),
      query(
        `SELECT * FROM pricing_configs WHERE service_slug IN ('coworking', 'cowork') ORDER BY service_slug DESC LIMIT 1`
      ),
    ]);

    res.json({
      date: dateStr,
      resources: resourcesRes.rows,
      bookedCounts: bookingsRes.rows,
      slotOverrides: slotsRes.rows,
      pricing: pricingRes.rows[0] || null,
    });
  } catch (err) {
    console.error("GET /api/coworking/availability failed:", err);
    res.status(500).json({ error: "Failed to check coworking availability." });
  }
});

// Admin: Manage Coworking Resources (Desks, Cabins, Boardrooms)
coworkingCmsRouter.post("/admin/coworking/resources", async (req: Request, res: Response) => {
  try {
    const { name, capacity = 1, metadata_json = {}, is_active = true } = req.body ?? {};
    if (!name || typeof name !== "string") {
      res.status(400).json({ error: "Resource name is required." });
      return;
    }
    const { rows } = await query(
      `INSERT INTO service_resources (service_slug, name, capacity, metadata_json, is_active)
       VALUES ('coworking', $1, $2, $3::jsonb, $4)
       ON CONFLICT (service_slug, name) DO UPDATE
       SET capacity = EXCLUDED.capacity,
           metadata_json = EXCLUDED.metadata_json,
           is_active = EXCLUDED.is_active
       RETURNING *`,
      [name.trim(), Math.max(1, Number(capacity) || 1), JSON.stringify(metadata_json), Boolean(is_active)]
    );
    res.status(201).json({ ok: true, resource: rows[0] });
  } catch (err) {
    console.error("POST /api/admin/coworking/resources failed:", err);
    res.status(500).json({ error: "Failed to save coworking resource." });
  }
});

coworkingCmsRouter.put("/admin/coworking/resources/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, capacity, metadata_json, is_active } = req.body ?? {};
    const { rows } = await query(
      `UPDATE service_resources
       SET name = COALESCE($2, name),
           capacity = COALESCE($3, capacity),
           metadata_json = COALESCE($4::jsonb, metadata_json),
           is_active = COALESCE($5, is_active)
       WHERE id = $1 AND service_slug = 'coworking'
       RETURNING *`,
      [
        id,
        name ? String(name).trim() : null,
        capacity != null ? Math.max(1, Number(capacity)) : null,
        metadata_json ? JSON.stringify(metadata_json) : null,
        typeof is_active === "boolean" ? is_active : null,
      ]
    );
    if (!rows.length) {
      res.status(404).json({ error: "Resource not found." });
      return;
    }
    res.json({ ok: true, resource: rows[0] });
  } catch (err) {
    console.error("PUT /api/admin/coworking/resources/:id failed:", err);
    res.status(500).json({ error: "Failed to update coworking resource." });
  }
});

import {
  deleteUploadedMedia,
  isDeletableUploadUrl,
  listUploadedMedia,
} from "../services/storage";

// Admin: Media Library (list & reference-safe delete)
coworkingCmsRouter.get("/admin/coworking/media", async (_req: Request, res: Response) => {
  try {
    const coworkingDir = path.resolve(process.cwd(), "../porunai-club/public/coworking");
    const specsDir = path.resolve(process.cwd(), "../porunai-club/public/coworking/specs");

    const listDir = (dir: string, prefix: string) => {
      if (!fs.existsSync(dir)) return [];
      return fs
        .readdirSync(dir)
        .filter((f) => /\.(png|jpe?g|webp|avif|mp4|webm)$/i.test(f))
        .map((f) => {
          const stat = fs.statSync(path.join(dir, f));
          return {
            name: f,
            url: `${prefix}/${f}`,
            size: stat.size,
            type: /\.(mp4|webm)$/i.test(f) ? "video" : "image",
            source: "built-in",
            updatedAt: stat.mtime.toISOString(),
          };
        });
    };

    const uploadedItems = await listUploadedMedia();
    const items = [
      ...uploadedItems,
      ...listDir(specsDir, "/coworking/specs"),
      ...listDir(coworkingDir, "/coworking"),
    ];
    res.json({ items });
  } catch (err) {
    console.error("GET /api/admin/coworking/media failed:", err);
    res.status(500).json({ error: "Failed to list coworking media." });
  }
});

coworkingCmsRouter.delete("/admin/coworking/media", async (req: Request, res: Response) => {
  try {
    const url = String(req.query.url || req.body?.url || "").trim();
    if (!isDeletableUploadUrl(url)) {
      res.status(400).json({ error: "Only uploaded files can be deleted. Built-in assets are protected." });
      return;
    }

    const { rows } = await query(
      `SELECT page_key, section_key FROM cms_sections
       WHERE page_key IN ('coworking', 'coworking_draft')
         AND content_json::text LIKE $1`,
      [`%${url}%`]
    );
    if (rows.length > 0) {
      res.status(409).json({
        error: `Cannot delete media: still referenced in ${rows.map((r) => `${r.page_key}:${r.section_key}`).join(", ")}. Remove it from those sections first.`,
      });
      return;
    }

    await deleteUploadedMedia(url);
    res.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/admin/coworking/media failed:", err);
    res.status(500).json({ error: "Failed to delete media file." });
  }
});

// Public: Membership / Suite / Virtual Office enquiry & club_subscribers capture
coworkingCmsRouter.post("/coworking/enquiry", async (req: Request, res: Response) => {
  try {
    const { contact, contact_type = "whatsapp", full_name = "", plan_slug = "", notes = "" } = req.body ?? {};
    const trimmed = String(contact || "").trim();
    if (!trimmed) {
      res.status(400).json({ error: "Contact phone or email is required." });
      return;
    }

    const { rows } = await query(
      `INSERT INTO club_subscribers (contact, contact_type)
       VALUES ($1, $2)
       ON CONFLICT (contact) DO UPDATE SET contact_type = EXCLUDED.contact_type
       RETURNING *`,
      [trimmed, String(contact_type)]
    );

    res.status(201).json({
      ok: true,
      subscriber: rows[0],
      meta: { full_name, plan_slug, notes },
    });
  } catch (err) {
    console.error("POST /api/coworking/enquiry failed:", err);
    res.status(500).json({ error: "Failed to submit coworking enquiry." });
  }
});
