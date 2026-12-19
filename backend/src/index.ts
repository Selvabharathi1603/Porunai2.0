import path from "node:path";
import crypto from "node:crypto";
import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import { query } from "./db";
import { initDatabase } from "./db/init";
import { authRouter } from "./routes/auth";
import { bookingEngineRouter } from "./routes/bookingEngine";
import { homeCmsRouter } from "./routes/homeCms";
import { turfAdminRouter } from "./routes/turfAdmin";
import { coworkingCmsRouter } from "./routes/coworkingCms";
import { banquetCmsRouter } from "./routes/banquetCms";

const envFile = process.env.APP_ENV === "test" ? ".env.test" : ".env";
dotenv.config({ path: path.resolve(process.cwd(), envFile) });

const app = express();
const port = Number(process.env.PORT || 4000);

app.use(
  cors({
    origin: process.env.CORS_ORIGIN || "http://localhost:3000",
    credentials: true,
  })
);
app.use(
  express.json({
    limit: "80mb",
    verify: (req, _res, buf) => {
      (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
    },
  })
);
app.use(
  "/uploads",
  express.static(path.resolve(process.cwd(), "../porunai-club/public/uploads"))
);
app.use("/api/auth", authRouter);
app.use("/api", homeCmsRouter);
app.use("/api", bookingEngineRouter);
app.use("/api", turfAdminRouter);
app.use("/api", coworkingCmsRouter);
app.use("/api", banquetCmsRouter);
void initDatabase().catch((err) => console.error("initDatabase error:", err));

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, key] = stored.split(":");
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return crypto.timingSafeEqual(Buffer.from(key, "hex"), Buffer.from(derived, "hex"));
}

app.get("/api/health", async (_req, res) => {
  try {
    const dbCheck = await query<{ db_name: string }>("SELECT current_database() AS db_name");
    res.json({ ok: true, database: dbCheck.rows[0]?.db_name });
  } catch (err) {
    console.error("Health check failed:", err);
    res.status(500).json({ ok: false, error: "Database connection failed" });
  }
});

// CMS: List all sections
app.get("/api/cms", async (_req, res) => {
  try {
    const { rows } = await query(
      `SELECT id, page_key, section_key, content_json, is_visible, updated_at
       FROM cms_sections
       ORDER BY page_key ASC, section_key ASC`
    );
    res.json({ sections: rows });
  } catch (err) {
    console.error("GET /api/cms failed:", err);
    res.status(500).json({ error: "Failed to list CMS sections" });
  }
});

// CMS: Get single section
app.get("/api/cms/:pageKey/:sectionKey", async (req, res) => {
  try {
    const { pageKey, sectionKey } = req.params;
    const { rows } = await query(
      `SELECT id, page_key, section_key, content_json, is_visible, updated_at
       FROM cms_sections
       WHERE page_key = $1 AND section_key = $2
       LIMIT 1`,
      [pageKey, sectionKey]
    );

    if (rows.length === 0) {
      res.status(404).json({ error: "CMS section not found" });
      return;
    }

    res.json({ section: rows[0], data: rows[0].content_json, is_visible: rows[0].is_visible });
  } catch (err) {
    console.error("GET /api/cms failed:", err);
    res.status(500).json({ error: "Failed to load CMS section" });
  }
});

// CMS: Upsert section + visibility
app.put("/api/cms/:pageKey/:sectionKey", async (req, res) => {
  try {
    const { pageKey, sectionKey } = req.params;
    const { content_json, is_visible = true } = req.body ?? {};

    if (!content_json || typeof content_json !== "object" || Array.isArray(content_json)) {
      res.status(400).json({ error: "content_json must be a JSON object" });
      return;
    }

    const { rows } = await query(
      `INSERT INTO cms_sections (page_key, section_key, content_json, is_visible, updated_at)
       VALUES ($1, $2, $3::jsonb, $4, NOW())
       ON CONFLICT (page_key, section_key)
       DO UPDATE SET
         content_json = EXCLUDED.content_json,
         is_visible = EXCLUDED.is_visible,
         updated_at = NOW()
       RETURNING id, page_key, section_key, content_json, is_visible, updated_at`,
      [pageKey, sectionKey, JSON.stringify(content_json), Boolean(is_visible)]
    );

    res.json({ section: rows[0] });
  } catch (err) {
    console.error("PUT /api/cms failed:", err);
    res.status(500).json({ error: "Failed to save CMS section" });
  }
});

// CMS: Toggle visibility
app.patch("/api/cms/:pageKey/:sectionKey/visibility", async (req, res) => {
  try {
    const { pageKey, sectionKey } = req.params;
    const { is_visible } = req.body ?? {};
    const { rows } = await query(
      `INSERT INTO cms_sections (page_key, section_key, content_json, is_visible, updated_at)
       VALUES ($1, $2, '{}'::jsonb, $3, NOW())
       ON CONFLICT (page_key, section_key)
       DO UPDATE SET is_visible = EXCLUDED.is_visible, updated_at = NOW()
       RETURNING id, page_key, section_key, content_json, is_visible, updated_at`,
      [pageKey, sectionKey, Boolean(is_visible)]
    );
    res.json({ section: rows[0] });
  } catch (err) {
    console.error("PATCH /api/cms visibility failed:", err);
    res.status(500).json({ error: "Failed to update visibility" });
  }
});

// Facilities CRUD
app.get("/api/facilities", async (req, res) => {
  try {
    const facilityKey = req.query.facility_key as string | undefined;
    const { rows } = facilityKey
      ? await query(`SELECT * FROM facility_items WHERE facility_key = $1 ORDER BY id ASC`, [facilityKey])
      : await query(`SELECT * FROM facility_items ORDER BY facility_key ASC, id ASC`);
    res.json({ items: rows });
  } catch (err) {
    console.error("GET /api/facilities failed:", err);
    res.status(500).json({ error: "Failed to fetch facilities" });
  }
});

app.put("/api/facilities/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { title, subtitle, price, price_unit, is_visible, meta_json } = req.body ?? {};
    const { rows } = await query(
      `UPDATE facility_items
       SET title = COALESCE($1, title),
           subtitle = COALESCE($2, subtitle),
           price = COALESCE($3, price),
           price_unit = COALESCE($4, price_unit),
           is_visible = COALESCE($5, is_visible),
           meta_json = COALESCE($6::jsonb, meta_json),
           updated_at = NOW()
       WHERE id = $7
       RETURNING *`,
      [title, subtitle, price, price_unit, is_visible, meta_json ? JSON.stringify(meta_json) : null, id]
    );
    res.json({ item: rows[0] });
  } catch (err) {
    console.error("PUT /api/facilities failed:", err);
    res.status(500).json({ error: "Failed to update facility item" });
  }
});

// Staff RBAC
app.get("/api/staff", async (_req, res) => {
  try {
    const { rows } = await query(
      `SELECT id, staff_code, full_name, username, role, status, permissions_json, created_at
       FROM staff_users
       ORDER BY id DESC`
    );
    res.json({ staff: rows });
  } catch (err) {
    console.error("GET /api/staff failed:", err);
    res.status(500).json({ error: "Failed to fetch staff" });
  }
});

app.post("/api/staff", async (req, res) => {
  try {
    const { staff_code, full_name, username, password, role, status = "Active", permissions_json = {} } = req.body ?? {};
    if (!staff_code || !full_name || !username || !password || !role) {
      res.status(400).json({ error: "Missing required staff fields" });
      return;
    }
    const password_hash = hashPassword(password);
    const { rows } = await query(
      `INSERT INTO staff_users (staff_code, full_name, username, password_hash, role, status, permissions_json)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)
       RETURNING id, staff_code, full_name, username, role, status, permissions_json, created_at`,
      [staff_code, full_name, username, password_hash, role, status, JSON.stringify(permissions_json)]
    );
    res.status(201).json({ staff: rows[0] });
  } catch (err) {
    console.error("POST /api/staff failed:", err);
    res.status(500).json({ error: "Failed to create staff user" });
  }
});

app.post("/api/staff/login", async (req, res) => {
  try {
    const { identifier, password } = req.body ?? {};
    if (!identifier || !password) {
      res.status(400).json({ error: "Username/Staff ID and password required" });
      return;
    }
    const { rows } = await query(
      `SELECT * FROM staff_users WHERE username = $1 OR staff_code = $1 LIMIT 1`,
      [identifier]
    );
    const user = rows[0];
    if (!user || !verifyPassword(password, user.password_hash)) {
      res.status(401).json({ error: "Invalid credentials" });
      return;
    }
    res.json({
      user: {
        id: user.id,
        staff_code: user.staff_code,
        full_name: user.full_name,
        username: user.username,
        role: user.role,
        status: user.status,
        permissions_json: user.permissions_json,
      },
    });
  } catch (err) {
    console.error("POST /api/staff/login failed:", err);
    res.status(500).json({ error: "Login failed" });
  }
});

// Finance & GST Ledger
app.get("/api/finance", async (_req, res) => {
  try {
    const { rows } = await query(`SELECT * FROM finance_ledger ORDER BY created_at DESC LIMIT 100`);
    res.json({ ledger: rows });
  } catch (err) {
    console.error("GET /api/finance failed:", err);
    res.status(500).json({ error: "Failed to fetch finance ledger" });
  }
});

// Bookings & Live Activity
app.get("/api/bookings", async (_req, res) => {
  try {
    const { rows } = await query(`SELECT * FROM bookings ORDER BY created_at DESC LIMIT 100`);
    res.json({ bookings: rows });
  } catch (err) {
    console.error("GET /api/bookings failed:", err);
    res.status(500).json({ error: "Failed to fetch bookings" });
  }
});

app.post("/api/bookings", async (req, res) => {
  try {
    const { ref_code, facility, item_title, customer_name, phone, date_label, slot_label, amount = 0, status = "Confirmed" } = req.body ?? {};
    const { rows } = await query(
      `INSERT INTO bookings (ref_code, facility, item_title, customer_name, phone, date_label, slot_label, amount, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [ref_code, facility, item_title, customer_name, phone, date_label, slot_label, amount, status]
    );
    res.status(201).json({ booking: rows[0] });
  } catch (err) {
    console.error("POST /api/bookings failed:", err);
    res.status(500).json({ error: "Failed to create booking" });
  }
});

// Idempotent Split-Bill Creation
app.post("/api/splits", async (req, res) => {
  try {
    const {
      idempotency_key,
      sport = "football",
      total_fee,
      player_count,
      paid_count = 0,
    } = req.body ?? {};

    if (!idempotency_key || typeof total_fee !== "number" || typeof player_count !== "number" || player_count < 1) {
      res.status(400).json({ error: "Invalid split payload" });
      return;
    }

    const exact_share = Number((total_fee / player_count).toFixed(2));
    const rounded_share = Math.ceil(total_fee / player_count);

    const { rows } = await query(
      `INSERT INTO turf_splits (idempotency_key, sport, total_fee, player_count, exact_share, rounded_share, paid_count)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (idempotency_key) DO UPDATE SET paid_count = EXCLUDED.paid_count
       RETURNING *`,
      [idempotency_key, sport, total_fee, player_count, exact_share, rounded_share, paid_count]
    );

    res.status(201).json({ split: rows[0] });
  } catch (err) {
    console.error("POST /api/splits failed:", err);
    res.status(500).json({ error: "Failed to save split" });
  }
});

// Open Spots List + Idempotent Create + Atomic Conditional Join
app.get("/api/open-spots", async (_req, res) => {
  try {
    const { rows } = await query(
      `SELECT * FROM turf_open_spots ORDER BY created_at DESC LIMIT 50`
    );
    res.json({ spots: rows });
  } catch (err) {
    console.error("GET /api/open-spots failed:", err);
    res.status(500).json({ error: "Failed to fetch open spots" });
  }
});

app.post("/api/open-spots", async (req, res) => {
  try {
    const {
      idempotency_key,
      match_title,
      sport,
      host_name,
      time_slot,
      per_head_fee,
      needed_role,
      skill_level = "Intermediate",
      spots_open = 1,
      note = "",
    } = req.body ?? {};

    if (!match_title || !sport || !host_name || !needed_role) {
      res.status(400).json({ error: "Missing required open-spot fields" });
      return;
    }

    const key = idempotency_key || `spot-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const { rows } = await query(
      `INSERT INTO turf_open_spots (idempotency_key, match_title, sport, host_name, time_slot, per_head_fee, needed_role, skill_level, spots_open, note)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (idempotency_key) DO NOTHING
       RETURNING *`,
      [key, match_title, sport, host_name, time_slot, per_head_fee, needed_role, skill_level, spots_open, note]
    );

    if (rows.length === 0) {
      const existing = await query(`SELECT * FROM turf_open_spots WHERE idempotency_key = $1 LIMIT 1`, [key]);
      res.status(200).json({ spot: existing.rows[0] });
      return;
    }

    res.status(201).json({ spot: rows[0] });
  } catch (err) {
    console.error("POST /api/open-spots failed:", err);
    res.status(500).json({ error: "Failed to create open spot" });
  }
});

app.post("/api/open-spots/:id/join", async (req, res) => {
  try {
    const { id } = req.params;
    const { rows } = await query(
      `UPDATE turf_open_spots
       SET spots_open = spots_open - 1
       WHERE id = $1 AND spots_open > 0
       RETURNING *`,
      [id]
    );

    if (rows.length === 0) {
      const exists = await query(`SELECT id, spots_open FROM turf_open_spots WHERE id = $1 LIMIT 1`, [id]);
      if (exists.rows.length === 0) {
        res.status(404).json({ error: "Open spot not found" });
        return;
      }
      res.status(409).json({ error: "That last spot was just claimed by another player." });
      return;
    }

    res.json({ spot: rows[0] });
  } catch (err) {
    console.error("POST /api/open-spots/:id/join failed:", err);
    res.status(500).json({ error: "Failed to reserve spot" });
  }
});

// ======================== SWIMMING POOL APIs ========================
app.get("/api/pool/cms", async (_req, res) => {
  try {
    const { rows } = await query(`SELECT * FROM pool_cms_sections ORDER BY section_key ASC`);
    res.json({ sections: rows });
  } catch (err) {
    console.error("GET /api/pool/cms failed:", err);
    res.status(500).json({ error: "Failed to fetch pool CMS" });
  }
});

app.put("/api/pool/cms/:sectionKey", async (req, res) => {
  try {
    const { sectionKey } = req.params;
    const { is_visible = true, content_json = {} } = req.body ?? {};
    const { rows } = await query(
      `INSERT INTO pool_cms_sections (section_key, is_visible, content_json, updated_at)
       VALUES ($1, $2, $3::jsonb, NOW())
       ON CONFLICT (section_key)
       DO UPDATE SET is_visible = EXCLUDED.is_visible, content_json = EXCLUDED.content_json, updated_at = NOW()
       RETURNING *`,
      [sectionKey, Boolean(is_visible), JSON.stringify(content_json)]
    );
    res.json({ section: rows[0] });
  } catch (err) {
    console.error("PUT /api/pool/cms failed:", err);
    res.status(500).json({ error: "Failed to save pool CMS" });
  }
});

app.get("/api/pool/slots", async (_req, res) => {
  try {
    const [slotsRes, blocksRes] = await Promise.all([
      query(`SELECT * FROM pool_slots ORDER BY id ASC`),
      query(`SELECT * FROM pool_academy_blocks ORDER BY id DESC`),
    ]);
    res.json({ slots: slotsRes.rows, academy_blocks: blocksRes.rows });
  } catch (err) {
    console.error("GET /api/pool/slots failed:", err);
    res.status(500).json({ error: "Failed to fetch pool slots" });
  }
});

app.post("/api/pool/academy-blocks", async (req, res) => {
  try {
    const { batch_name, days_pattern, start_time, end_time, lanes } = req.body ?? {};
    const { rows } = await query(
      `INSERT INTO pool_academy_blocks (batch_name, days_pattern, start_time, end_time, lanes, is_active)
       VALUES ($1, $2, $3, $4, $5, TRUE)
       RETURNING *`,
      [batch_name, days_pattern, start_time, end_time, lanes]
    );
    res.status(201).json({ block: rows[0] });
  } catch (err) {
    console.error("POST /api/pool/academy-blocks failed:", err);
    res.status(500).json({ error: "Failed to create academy block" });
  }
});

app.get("/api/pool/pricing", async (_req, res) => {
  try {
    const { rows } = await query(`SELECT * FROM pool_pricing_config ORDER BY id DESC LIMIT 1`);
    res.json({ pricing: rows[0] || { base_rate: 300, peak_rate: 350, pass_rate: 2400, gst_mode: "INCLUSIVE", gst_percent: 18 } });
  } catch (err) {
    console.error("GET /api/pool/pricing failed:", err);
    res.status(500).json({ error: "Failed to fetch pool pricing" });
  }
});

app.put("/api/pool/pricing", async (req, res) => {
  try {
    const { base_rate = 300, peak_rate = 350, pass_rate = 2400, gst_mode = "INCLUSIVE", gst_percent = 18 } = req.body ?? {};
    const { rows } = await query(
      `INSERT INTO pool_pricing_config (base_rate, peak_rate, pass_rate, gst_mode, gst_percent, updated_at)
       VALUES ($1, $2, $3, $4, $5, NOW())
       RETURNING *`,
      [base_rate, peak_rate, pass_rate, gst_mode, gst_percent]
    );
    res.json({ pricing: rows[0] });
  } catch (err) {
    console.error("PUT /api/pool/pricing failed:", err);
    res.status(500).json({ error: "Failed to update pool pricing" });
  }
});

app.get("/api/pool/bookings", async (_req, res) => {
  try {
    const { rows } = await query(`SELECT * FROM pool_bookings ORDER BY created_at DESC LIMIT 100`);
    res.json({ bookings: rows });
  } catch (err) {
    console.error("GET /api/pool/bookings failed:", err);
    res.status(500).json({ error: "Failed to fetch pool bookings" });
  }
});

app.post("/api/pool/bookings", async (req, res) => {
  try {
    const { swimmer_name, phone, swimmers_count = 1, total_amount = 300, gst_amount = 0, whatsapp_delivery_mode = "AUTO" } = req.body ?? {};
    const booking_ref = `POR-POO-${Math.floor(100000 + Math.random() * 900000)}`;
    const qr_code_token = `QR-POOL-${Date.now().toString(36).toUpperCase()}`;
    const whatsapp_status = whatsapp_delivery_mode === "AUTO" ? "SENT" : "MANUAL_PENDING";
    const { rows } = await query(
      `INSERT INTO pool_bookings (booking_ref, swimmer_name, phone, swimmers_count, total_amount, gst_amount, qr_code_token, whatsapp_delivery_mode, whatsapp_status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [booking_ref, swimmer_name, phone, swimmers_count, total_amount, gst_amount, qr_code_token, whatsapp_delivery_mode, whatsapp_status]
    );
    res.status(201).json({ booking: rows[0] });
  } catch (err) {
    console.error("POST /api/pool/bookings failed:", err);
    res.status(500).json({ error: "Failed to create pool booking" });
  }
});

app.post("/api/pool/bookings/:token/verify-qr", async (req, res) => {
  try {
    const { token } = req.params;
    const { rows } = await query(
      `UPDATE pool_bookings SET qr_checked_in = TRUE WHERE qr_code_token = $1 AND qr_checked_in = FALSE RETURNING *`,
      [token]
    );
    if (rows.length === 0) {
      res.status(409).json({ error: "QR token invalid or already checked in" });
      return;
    }
    res.json({ booking: rows[0] });
  } catch (err) {
    console.error("POST /api/pool/bookings/:token/verify-qr failed:", err);
    res.status(500).json({ error: "QR verification failed" });
  }
});

app.get("/api/pool/members", async (_req, res) => {
  try {
    const { rows } = await query(`SELECT * FROM pool_members ORDER BY created_at DESC LIMIT 100`);
    res.json({ members: rows });
  } catch (err) {
    console.error("GET /api/pool/members failed:", err);
    res.status(500).json({ error: "Failed to fetch pool members" });
  }
});

app.get("/api/pool/ledger", async (_req, res) => {
  try {
    const { rows } = await query(`SELECT * FROM pool_ledger ORDER BY recorded_at DESC LIMIT 100`);
    res.json({ ledger: rows });
  } catch (err) {
    console.error("GET /api/pool/ledger failed:", err);
    res.status(500).json({ error: "Failed to fetch pool ledger" });
  }
});

app.post("/api/pool/ledger", async (req, res) => {
  try {
    const { entry_type, category, amount, notes = "" } = req.body ?? {};
    const { rows } = await query(
      `INSERT INTO pool_ledger (entry_type, category, amount, notes) VALUES ($1, $2, $3, $4) RETURNING *`,
      [entry_type, category, amount, notes]
    );
    res.status(201).json({ entry: rows[0] });
  } catch (err) {
    console.error("POST /api/pool/ledger failed:", err);
    res.status(500).json({ error: "Failed to record pool ledger entry" });
  }
});

if (!process.env.VERCEL) {
  app.listen(port, () => {
    console.log(`Porunai backend running on http://localhost:${port} (${envFile})`);
  });
}

export { app };
export default app;
