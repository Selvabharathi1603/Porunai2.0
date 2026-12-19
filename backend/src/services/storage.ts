import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const MEDIA_EXT_REGEX = /\.(png|jpe?g|webp|avif|svg|mp4|webm)$/i;
const VIDEO_EXT_REGEX = /\.(mp4|webm)$/i;

const MIME_BY_EXT: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
};

export interface UploadedMediaItem {
  name: string;
  url: string;
  size?: number;
  type: "video" | "image";
  source: string;
  updatedAt?: string;
}

function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || "uploads";
  return { url, serviceKey, bucket };
}

export function isSupabaseStorageConfigured(): boolean {
  const { url, serviceKey } = getSupabaseConfig();
  return Boolean(url && serviceKey);
}

function getPublicBaseUrl(): string {
  const { url, bucket } = getSupabaseConfig();
  return `${url}/storage/v1/object/public/${bucket}`;
}

function getLocalUploadsDir(): string {
  return path.resolve(process.cwd(), "../porunai-club/public/uploads");
}

function supabaseHeaders(serviceKey: string, extra?: Record<string, string>): Record<string, string> {
  return {
    Authorization: `Bearer ${serviceKey}`,
    apikey: serviceKey,
    ...extra,
  };
}

async function ensurePublicBucket(url: string, serviceKey: string, bucket: string): Promise<void> {
  const res = await fetch(`${url}/storage/v1/bucket`, {
    method: "POST",
    headers: supabaseHeaders(serviceKey, { "Content-Type": "application/json" }),
    body: JSON.stringify({ id: bucket, name: bucket, public: true }),
  });
  if (!res.ok && res.status !== 409) {
    const body = await res.text().catch(() => "");
    throw new Error(`Failed to create Supabase bucket '${bucket}': ${res.status} ${body}`);
  }
}

/**
 * Uploads a media buffer to Supabase Storage (when configured) or falls back to local disk.
 */
export async function uploadMediaFile(
  originalFilename: string,
  buffer: Buffer
): Promise<{ url: string; filename: string }> {
  const ext = path.extname(String(originalFilename)).toLowerCase() || ".bin";
  const safeBase = path
    .basename(String(originalFilename), ext)
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, "-")
    .slice(0, 40);

  const uniqueName = `${safeBase || "media"}-${crypto.randomBytes(4).toString("hex")}${ext}`;
  const contentType = MIME_BY_EXT[ext] || "application/octet-stream";

  if (isSupabaseStorageConfigured()) {
    const { url, serviceKey, bucket } = getSupabaseConfig();
    const objectEndpoint = `${url}/storage/v1/object/${bucket}/${encodeURIComponent(uniqueName)}`;

    let uploadRes = await fetch(objectEndpoint, {
      method: "POST",
      headers: supabaseHeaders(serviceKey, {
        "Content-Type": contentType,
        "x-upsert": "true",
      }),
      body: new Uint8Array(buffer),
    });

    if (uploadRes.status === 404 || uploadRes.status === 400) {
      const errText = await uploadRes.text().catch(() => "");
      if (errText.toLowerCase().includes("bucket") && errText.toLowerCase().includes("not found")) {
        await ensurePublicBucket(url, serviceKey, bucket);
        uploadRes = await fetch(objectEndpoint, {
          method: "POST",
          headers: supabaseHeaders(serviceKey, {
            "Content-Type": contentType,
            "x-upsert": "true",
          }),
          body: new Uint8Array(buffer),
        });
      } else {
        throw new Error(`Supabase Storage upload failed: ${uploadRes.status} ${errText}`);
      }
    }

    if (!uploadRes.ok) {
      const errText = await uploadRes.text().catch(() => "");
      throw new Error(`Supabase Storage upload failed: ${uploadRes.status} ${errText}`);
    }

    return {
      url: `${getPublicBaseUrl()}/${encodeURIComponent(uniqueName)}`,
      filename: uniqueName,
    };
  }

  const uploadsDir = getLocalUploadsDir();
  fs.mkdirSync(uploadsDir, { recursive: true });
  fs.writeFileSync(path.join(uploadsDir, uniqueName), buffer);
  return {
    url: `/uploads/${uniqueName}`,
    filename: uniqueName,
  };
}

/**
 * Lists uploaded media from Supabase Storage (when configured) and any local uploads directory.
 */
export async function listUploadedMedia(): Promise<UploadedMediaItem[]> {
  const byName = new Map<string, UploadedMediaItem>();

  if (isSupabaseStorageConfigured()) {
    const { url, serviceKey, bucket } = getSupabaseConfig();
    try {
      const res = await fetch(`${url}/storage/v1/object/list/${bucket}`, {
        method: "POST",
        headers: supabaseHeaders(serviceKey, { "Content-Type": "application/json" }),
        body: JSON.stringify({
          prefix: "",
          limit: 500,
          offset: 0,
          sortBy: { column: "updated_at", order: "desc" },
        }),
      });
      if (res.ok) {
        const objects = (await res.json()) as Array<{
          name?: string;
          updated_at?: string;
          metadata?: { size?: number };
        }>;
        for (const obj of objects) {
          if (!obj.name || !MEDIA_EXT_REGEX.test(obj.name)) continue;
          byName.set(obj.name, {
            name: obj.name,
            url: `${getPublicBaseUrl()}/${encodeURIComponent(obj.name)}`,
            size: obj.metadata?.size,
            type: VIDEO_EXT_REGEX.test(obj.name) ? "video" : "image",
            source: "uploaded",
            updatedAt: obj.updated_at,
          });
        }
      }
    } catch (err) {
      console.warn("Supabase Storage list failed, falling back to local dir:", err);
    }
  }

  const uploadsDir = getLocalUploadsDir();
  if (fs.existsSync(uploadsDir)) {
    for (const f of fs.readdirSync(uploadsDir)) {
      if (!MEDIA_EXT_REGEX.test(f) || byName.has(f)) continue;
      const stat = fs.statSync(path.join(uploadsDir, f));
      if (!stat.isFile()) continue;
      byName.set(f, {
        name: f,
        url: `/uploads/${f}`,
        size: stat.size,
        type: VIDEO_EXT_REGEX.test(f) ? "video" : "image",
        source: "uploaded",
        updatedAt: stat.mtime.toISOString(),
      });
    }
  }

  return Array.from(byName.values());
}

export function isDeletableUploadUrl(rawUrl: string): boolean {
  if (rawUrl.startsWith("/uploads/")) return true;
  if (isSupabaseStorageConfigured() && rawUrl.startsWith(`${getPublicBaseUrl()}/`)) {
    return true;
  }
  return false;
}

/**
 * Deletes an uploaded media object from Supabase Storage and/or local disk.
 */
export async function deleteUploadedMedia(rawUrl: string): Promise<void> {
  const cleanUrl = rawUrl.split("?")[0];
  const fileName = decodeURIComponent(path.basename(cleanUrl));
  if (!fileName) return;

  if (isSupabaseStorageConfigured() && cleanUrl.startsWith(`${getPublicBaseUrl()}/`)) {
    const { url, serviceKey, bucket } = getSupabaseConfig();
    const res = await fetch(`${url}/storage/v1/object/${bucket}/${encodeURIComponent(fileName)}`, {
      method: "DELETE",
      headers: supabaseHeaders(serviceKey),
    });
    if (!res.ok && res.status !== 404) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Supabase Storage delete failed: ${res.status} ${errText}`);
    }
  }

  const localPath = path.join(getLocalUploadsDir(), fileName);
  if (fs.existsSync(localPath)) {
    fs.unlinkSync(localPath);
  }
}
