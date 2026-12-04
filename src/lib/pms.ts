import bcrypt from "bcryptjs";
import { getPmsPrisma, prisma } from "./prisma";

export interface PmsAdminRecord {
  id: number;
  name: string;
  username: string;
  email: string;
  password: string;
  status: string;
  property_id: number | null;
  is_multi_property: boolean | null;
}

interface RawPmsAdminRow {
  id: bigint | number;
  name: string;
  username: string;
  email: string;
  password: string;
  status: string;
  property_id: bigint | number | null;
  is_multi_property: boolean | null;
}

function mapPmsAdminRow(row: RawPmsAdminRow | undefined): PmsAdminRecord | null {
  if (!row) return null;
  return {
    id: Number(row.id),
    name: row.name,
    username: row.username,
    email: row.email.trim().toLowerCase(),
    password: row.password,
    status: row.status,
    property_id: row.property_id != null ? Number(row.property_id) : null,
    is_multi_property: row.is_multi_property ?? false,
  };
}

export interface PmsPropertySummary {
  id: number;
  name: string;
  slug: string;
  category: string;
  city: string;
  address: string;
  description: string;
  whatsappNumber: string | null;
  photos: string[];
  bookingUrl: string | null;
  alreadyListedInJtara: boolean;
  jtaraPropertyId: string | null;
}

function getPmsApiConfig(): {
  baseUrl: string;
  secret: string;
  basicAuthHeader: string | null;
} | null {
  const baseUrl = (process.env.PMS_APP_URL || "").trim().replace(/\/+$/, "");
  const secret = (process.env.PMS_API_SECRET || "").trim();
  if (!baseUrl || !secret) return null;

  const basicAuth = (process.env.PMS_BASIC_AUTH || "").trim();
  const basicAuthHeader =
    basicAuth && basicAuth.includes(":")
      ? `Basic ${Buffer.from(basicAuth, "utf8").toString("base64")}`
      : null;

  return { baseUrl, secret, basicAuthHeader };
}

function buildPmsApiHeaders(
  api: { secret: string; basicAuthHeader: string | null },
  extra: Record<string, string> = {}
): Record<string, string> {
  return {
    Accept: "application/json",
    "X-Jtara-Secret": api.secret,
    ...(api.basicAuthHeader ? { Authorization: api.basicAuthHeader } : {}),
    ...extra,
  };
}

export interface PmsAuthResult {
  admin: PmsAdminRecord;
  syncedPasswordHash: string;
}

/**
 * Verifikasi password bcrypt Laravel ($2y$...) menggunakan bcryptjs di Node.js.
 * PHP/Laravel menghasilkan prefix $2y$, sedangkan bcryptjs mengharapkan $2a$/$2b$.
 */
export async function verifyLaravelBcryptPassword(
  plainPassword: string,
  laravelHash: string
): Promise<boolean> {
  if (!plainPassword || !laravelHash) return false;
  const normalizedHash = laravelHash.replace(/^\$2y\$/, "$2a$");
  try {
    return await bcrypt.compare(plainPassword, normalizedHash);
  } catch {
    return false;
  }
}

function normalizeApiAdmin(raw: Record<string, unknown> | null | undefined): PmsAdminRecord | null {
  if (!raw || raw.id == null || !raw.email) return null;
  return {
    id: Number(raw.id),
    name: String(raw.name || raw.email),
    username: String(raw.username || raw.email),
    email: String(raw.email).trim().toLowerCase(),
    password: "",
    status: String(raw.status || "active"),
    property_id: raw.property_id != null ? Number(raw.property_id) : null,
    is_multi_property: Boolean(raw.is_multi_property ?? false),
  };
}

async function authenticateViaPmsApi(
  identifier: string,
  plainPassword: string
): Promise<PmsAuthResult | null> {
  const api = getPmsApiConfig();
  if (!api) return null;

  try {
    const res = await fetch(`${api.baseUrl}/api/jtara/sso-login`, {
      method: "POST",
      headers: buildPmsApiHeaders(api, {
        "Content-Type": "application/json",
      }),
      body: JSON.stringify({
        identifier,
        login: identifier,
        password: plainPassword,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      if (res.status >= 500) {
        console.warn("PMS API auth failed with status:", res.status);
      }
      return null;
    }

    const data = (await res.json()) as { admin?: Record<string, unknown> } & Record<string, unknown>;
    const admin = normalizeApiAdmin(data.admin ?? data);
    if (!admin) return null;

    const syncedPasswordHash = await bcrypt.hash(plainPassword, 10);
    return { admin, syncedPasswordHash };
  } catch (error) {
    console.warn("PMS API auth request failed:", error);
    return null;
  }
}

/**
 * Autentikasi akun admin PMS:
 * 1) Jika PMS_APP_URL + PMS_API_SECRET diset -> verifikasi via HTTP API TerraPrime.
 * 2) Jika tidak -> fallback query langsung ke schema `public.admins` (PMS_DATABASE_URL atau 1 DB bersama).
 */
export async function authenticatePmsAdmin(
  identifier: string,
  plainPassword: string
): Promise<PmsAuthResult | null> {
  if (getPmsApiConfig()) {
    return authenticateViaPmsApi(identifier, plainPassword);
  }

  const pmsAdmin = await findPmsAdminByIdentifier(identifier);
  if (!pmsAdmin) return null;

  const valid = await verifyLaravelBcryptPassword(plainPassword, pmsAdmin.password);
  if (!valid) return null;

  return {
    admin: pmsAdmin,
    syncedPasswordHash: pmsAdmin.password.replace(/^\$2y\$/, "$2a$"),
  };
}

/**
 * Sinkronisasi ulang password untuk akun J-Tara yang sudah tertaut ke `pmsAdminId`.
 */
export async function verifyLinkedPmsAdminPassword(
  userEmail: string,
  pmsAdminId: number,
  plainPassword: string
): Promise<PmsAuthResult | null> {
  if (getPmsApiConfig()) {
    const auth = await authenticateViaPmsApi(userEmail, plainPassword);
    if (!auth || auth.admin.id !== pmsAdminId) return null;
    return auth;
  }

  const pmsAdmin = await findPmsAdminById(pmsAdminId);
  if (!pmsAdmin) return null;

  const valid = await verifyLaravelBcryptPassword(plainPassword, pmsAdmin.password);
  if (!valid) return null;

  return {
    admin: pmsAdmin,
    syncedPasswordHash: pmsAdmin.password.replace(/^\$2y\$/, "$2a$"),
  };
}

/**
 * Cari akun admin aktif di schema `public.admins` (Property Management Software)
 * berdasarkan email atau username.
 */
export async function findPmsAdminByIdentifier(
  identifier: string
): Promise<PmsAdminRecord | null> {
  const normalized = identifier.trim().toLowerCase();
  if (!normalized) return null;

  try {
    const pmsDb = getPmsPrisma();
    const rows = await pmsDb.$queryRaw<RawPmsAdminRow[]>`
      SELECT id, name, username, email, password, status, property_id, is_multi_property
      FROM public.admins
      WHERE (LOWER(email) = ${normalized} OR LOWER(username) = ${normalized})
        AND status = 'active'
      LIMIT 1
    `;

    return mapPmsAdminRow(rows[0]);
  } catch (error) {
    // Jika tabel public.admins tidak ada (misal DB terpisah), fallback gracefully
    console.warn("PMS admin lookup skipped/failed:", error);
    return null;
  }
}

/**
 * Cari akun admin aktif di `public.admins` berdasarkan ID.
 */
export async function findPmsAdminById(
  pmsAdminId: number
): Promise<PmsAdminRecord | null> {
  try {
    const pmsDb = getPmsPrisma();
    const rows = await pmsDb.$queryRaw<RawPmsAdminRow[]>`
      SELECT id, name, username, email, password, status, property_id, is_multi_property
      FROM public.admins
      WHERE id = ${pmsAdminId}
        AND status = 'active'
      LIMIT 1
    `;

    return mapPmsAdminRow(rows[0]);
  } catch (error) {
    console.warn("PMS admin lookup by ID skipped/failed:", error);
    return null;
  }
}

function stripHtml(value: string | null | undefined): string {
  if (!value) return "";
  return value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function buildPmsPhotoUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  const base = (process.env.PMS_APP_URL || "").replace(/\/+$/, "");
  const clean = path.replace(/^\/+/, "");
  const storagePath = clean.startsWith("storage/")
    ? clean
    : clean.startsWith("properties/")
    ? `storage/${clean}`
    : `storage/properties/${clean}`;
  return base ? `${base}/${storagePath}` : `/${storagePath}`;
}

async function getExistingJtaraPropertyMap(
  propertyIds: number[]
): Promise<Map<number, string>> {
  const existingMap = new Map<number, string>();
  if (propertyIds.length === 0) return existingMap;

  const existingJtara = await prisma.property.findMany({
    where: { pmsPropertyId: { in: propertyIds } },
    select: { id: true, pmsPropertyId: true },
  });

  for (const item of existingJtara) {
    if (item.pmsPropertyId != null) {
      existingMap.set(item.pmsPropertyId, item.id);
    }
  }
  return existingMap;
}

async function getPmsPropertiesViaApi(
  pmsAdminId: number
): Promise<PmsPropertySummary[]> {
  const api = getPmsApiConfig();
  if (!api) return [];

  try {
    const res = await fetch(
      `${api.baseUrl}/api/jtara/properties?admin_id=${encodeURIComponent(String(pmsAdminId))}`,
      {
        headers: buildPmsApiHeaders(api),
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
      }
    );

    if (!res.ok) {
      console.warn("PMS API properties failed with status:", res.status);
      return [];
    }

    const data = (await res.json()) as {
      properties?: Array<Record<string, unknown>>;
      data?: Array<Record<string, unknown>>;
    };
    const rawList = Array.isArray(data.properties)
      ? data.properties
      : Array.isArray(data.data)
      ? data.data
      : [];
    if (rawList.length === 0) return [];

    const propertyIds = rawList
      .map((item) => Number(item.id))
      .filter((id) => Number.isFinite(id));
    const existingMap = await getExistingJtaraPropertyMap(propertyIds);

    return rawList.map((row) => {
      const pid = Number(row.id);
      const rawPhotos = Array.isArray(row.photos) ? row.photos : [];
      const photos = rawPhotos
        .map((p) => buildPmsPhotoUrl(typeof p === "string" ? p : null))
        .filter((p): p is string => Boolean(p));
      const slug = String(row.slug || "");
      const jtaraId = existingMap.get(pid) ?? null;

      return {
        id: pid,
        name: String(row.name || ""),
        slug,
        category: String(row.category || "Hotel"),
        city: String(row.city || ""),
        address: stripHtml(row.address != null ? String(row.address) : ""),
        description: stripHtml(row.description != null ? String(row.description) : ""),
        whatsappNumber: row.whatsappNumber != null ? String(row.whatsappNumber) : null,
        photos,
        bookingUrl:
          row.bookingUrl != null
            ? String(row.bookingUrl)
            : slug
            ? `${api.baseUrl}/property/${slug}`
            : null,
        alreadyListedInJtara: jtaraId !== null,
        jtaraPropertyId: jtaraId,
      };
    });
  } catch (error) {
    console.warn("PMS API properties request failed:", error);
    return [];
  }
}

/**
 * Ambil daftar properti di PMS (via HTTP API jika PMS_API_SECRET diset,
 * atau query langsung ke `public.properties` via PMS_DATABASE_URL / 1 DB bersama).
 */
export async function getPmsPropertiesForAdmin(
  pmsAdminId: number
): Promise<PmsPropertySummary[]> {
  if (getPmsApiConfig()) {
    return getPmsPropertiesViaApi(pmsAdminId);
  }

  try {
    const pmsDb = getPmsPrisma();
    const rows = await pmsDb.$queryRaw<
      Array<{
        id: bigint | number;
        name: string;
        slug: string;
        address: string | null;
        description: string | null;
        image: string | null;
        contact_center_whatsapp: string | null;
        category_name: string | null;
        city_name: string | null;
      }>
    >`
      SELECT DISTINCT
        p.id,
        p.name,
        p.slug,
        p.address,
        p.description,
        p.image,
        p.contact_center_whatsapp,
        pc.name AS category_name,
        c.name AS city_name
      FROM public.properties p
      LEFT JOIN public.property_categories pc ON pc.id = p.property_category_id
      LEFT JOIN public.cities c ON c.id = p.city_id
      WHERE p.status = 'active'
        AND (
          p.id IN (SELECT property_id FROM public.admins WHERE id = ${pmsAdminId} AND property_id IS NOT NULL)
          OR p.id IN (SELECT property_id FROM public.admin_properties WHERE admin_id = ${pmsAdminId})
        )
      ORDER BY p.name ASC
    `;

    if (rows.length === 0) return [];

    const propertyIds = rows.map((r) => Number(r.id));

    // Ambil foto-foto properti dari public.property_photos
    const photoRows = await pmsDb.$queryRaw<
      Array<{ property_id: bigint | number; path: string; is_primary: boolean }>
    >`
      SELECT property_id, path, is_primary
      FROM public.property_photos
      WHERE property_id = ANY(${propertyIds}::bigint[])
      ORDER BY is_primary DESC, id ASC
    `;

    // Cek properti mana yang sudah pernah diiklankan di jtara.properties
    const existingMap = await getExistingJtaraPropertyMap(propertyIds);

    const photosByProp = new Map<number, string[]>();
    for (const ph of photoRows) {
      const pid = Number(ph.property_id);
      const url = buildPmsPhotoUrl(ph.path);
      if (!url) continue;
      const list = photosByProp.get(pid) ?? [];
      list.push(url);
      photosByProp.set(pid, list);
    }

    const pmsBaseUrl = (process.env.PMS_APP_URL || "").replace(/\/+$/, "");

    return rows.map((row) => {
      const pid = Number(row.id);
      const photos = photosByProp.get(pid) ?? [];
      if (photos.length === 0 && row.image) {
        const fallback = buildPmsPhotoUrl(row.image);
        if (fallback) photos.push(fallback);
      }

      const jtaraId = existingMap.get(pid) ?? null;

      return {
        id: pid,
        name: row.name,
        slug: row.slug,
        category: row.category_name || "Hotel",
        city: row.city_name || "",
        address: stripHtml(row.address),
        description: stripHtml(row.description),
        whatsappNumber: row.contact_center_whatsapp || null,
        photos,
        bookingUrl: pmsBaseUrl ? `${pmsBaseUrl}/property/${row.slug}` : null,
        alreadyListedInJtara: jtaraId !== null,
        jtaraPropertyId: jtaraId,
      };
    });
  } catch (error) {
    console.warn("Failed to load PMS properties for admin:", error);
    return [];
  }
}
