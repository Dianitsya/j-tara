import bcrypt from "bcryptjs";
import { prisma } from "./prisma";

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
    const rows = await prisma.$queryRaw<
      Array<{
        id: bigint | number;
        name: string;
        username: string;
        email: string;
        password: string;
        status: string;
        property_id: bigint | number | null;
        is_multi_property: boolean | null;
      }>
    >`
      SELECT id, name, username, email, password, status, property_id, is_multi_property
      FROM public.admins
      WHERE (LOWER(email) = ${normalized} OR LOWER(username) = ${normalized})
        AND status = 'active'
      LIMIT 1
    `;

    const row = rows[0];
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
    const rows = await prisma.$queryRaw<
      Array<{
        id: bigint | number;
        name: string;
        username: string;
        email: string;
        password: string;
        status: string;
        property_id: bigint | number | null;
        is_multi_property: boolean | null;
      }>
    >`
      SELECT id, name, username, email, password, status, property_id, is_multi_property
      FROM public.admins
      WHERE id = ${pmsAdminId}
        AND status = 'active'
      LIMIT 1
    `;

    const row = rows[0];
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

/**
 * Ambil daftar properti di `public.properties` (PMS) yang dimiliki/dikelola oleh admin PMS tertentu.
 */
export async function getPmsPropertiesForAdmin(
  pmsAdminId: number
): Promise<PmsPropertySummary[]> {
  try {
    const rows = await prisma.$queryRaw<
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
    const photoRows = await prisma.$queryRaw<
      Array<{ property_id: bigint | number; path: string; is_primary: boolean }>
    >`
      SELECT property_id, path, is_primary
      FROM public.property_photos
      WHERE property_id = ANY(${propertyIds}::bigint[])
      ORDER BY is_primary DESC, id ASC
    `;

    // Cek properti mana yang sudah pernah diiklankan di jtara.properties
    const existingJtara = await prisma.property.findMany({
      where: { pmsPropertyId: { in: propertyIds } },
      select: { id: true, pmsPropertyId: true },
    });
    const existingMap = new Map<number, string>();
    for (const item of existingJtara) {
      if (item.pmsPropertyId != null) {
        existingMap.set(item.pmsPropertyId, item.id);
      }
    }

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
