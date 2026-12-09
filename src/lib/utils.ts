import crypto from "crypto";

export function formatIDR(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function generateReferralCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(6);
  let suffix = "";
  for (let i = 0; i < 6; i++) {
    suffix += chars[bytes[i] % chars.length];
  }
  return `JTARA-${suffix}`;
}

export function generateInvoiceNumber(): string {
  const now = new Date();
  const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `INV-JTARA-${ym}-${rand}`;
}

export function slugify(text: string): string {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
  const rand = crypto.randomBytes(2).toString("hex");
  return `${base || "property"}-${rand}`;
}

export function parseJsonArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function calculateCommission(
  bookingAmount: number,
  commissionType: string,
  commissionRate: number
): number {
  if (commissionType === "FLAT") {
    return Math.round(commissionRate);
  }
  return Math.round((bookingAmount * commissionRate) / 100);
}

export const FNB_CATEGORIES = ["Restoran", "Kafe"] as const;

export function isFnbCategory(category?: string | null): boolean {
  if (!category) return false;
  const normalized = category.trim().toLowerCase();
  return normalized === "restoran" || normalized === "kafe";
}

export function getPriceUnitShort(category?: string | null): string {
  return isFnbCategory(category) ? "/org" : "/mlm";
}

export function getPriceUnitLong(category?: string | null): string {
  return isFnbCategory(category) ? "/ orang" : "/ malam";
}

export function getPriceLabel(category?: string | null): string {
  return isFnbCategory(category)
    ? "Estimasi Rata-rata / Orang"
    : "Estimasi Harga Mulai Dari";
}

export function buildReferralTargetUrl(params: {
  channel: "WEBSITE_PMS" | "WHATSAPP";
  bookingUrl?: string | null;
  whatsappNumber?: string | null;
  propertyName: string;
  category?: string | null;
  referralCode: string;
  guestName?: string | null;
  checkInDate?: string | null;
  visitTime?: string | null;
  nights?: number;
  notes?: string | null;
}): string {
  const isFnb = isFnbCategory(params.category);

  if (params.channel === "WEBSITE_PMS" && params.bookingUrl) {
    try {
      const url = new URL(
        params.bookingUrl.startsWith("http")
          ? params.bookingUrl
          : `https://${params.bookingUrl}`
      );
      url.searchParams.set("ref", params.referralCode);
      url.searchParams.set("utm_source", "j-tara");
      url.searchParams.set("utm_medium", "ota_referral");
      if (params.checkInDate) {
        url.searchParams.set(isFnb ? "date" : "checkin", params.checkInDate);
      }
      if (isFnb && params.visitTime) {
        url.searchParams.set("time", params.visitTime);
      }
      if (isFnb && params.nights) {
        url.searchParams.set("pax", String(params.nights));
      }
      return url.toString();
    } catch {
      return `${params.bookingUrl}${params.bookingUrl.includes("?") ? "&" : "?"}ref=${params.referralCode}&utm_source=j-tara`;
    }
  }

  // Default / WhatsApp flow
  const cleanPhone = (params.whatsappNumber || "6281234567890")
    .replace(/[^0-9]/g, "")
    .replace(/^0/, "62");

  if (isFnb) {
    const lines = [
      `Halo ${params.propertyName}, saya ingin reservasi meja / berkunjung setelah melihat di *J-Tara*!`,
      ``,
      `Kode Referral J-Tara: *${params.referralCode}*`,
    ];
    if (params.guestName) lines.push(`Nama Tamu: ${params.guestName}`);
    if (params.checkInDate || params.visitTime) {
      const waktu = [params.checkInDate, params.visitTime ? `Pukul ${params.visitTime}` : ""]
        .filter(Boolean)
        .join(" ");
      lines.push(`Rencana Kunjungan: ${waktu}`);
    }
    lines.push(`Jumlah Tamu: ${params.nights || 2} orang`);
    if (params.notes) lines.push(`Catatan: ${params.notes}`);
    lines.push(``, `Mohon konfirmasi ketersediaan meja/tempatnya. Terima kasih!`);

    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(lines.join("\n"))}`;
  }

  const lines = [
    `Halo ${params.propertyName}, saya tertarik memesan properti Anda yang saya temukan di *J-Tara*!`,
    ``,
    `Kode Referral J-Tara: *${params.referralCode}*`,
  ];
  if (params.guestName) lines.push(`Nama Tamu: ${params.guestName}`);
  if (params.checkInDate) lines.push(`Rencana Check-in: ${params.checkInDate} (${params.nights || 1} malam)`);
  lines.push(``, `Mohon informasi ketersediaan dan harga terbaiknya. Terima kasih!`);

  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(lines.join("\n"))}`;
}

export const FACILITY_OPTIONS = [
  "WiFi Gratis",
  "Kolam Renang",
  "AC",
  "Parkir Luas",
  "Sarapan Gratis",
  "Dapur Lengkap",
  "View Alam / Gunung",
  "View Pantai",
  "Smart TV / Netflix",
  "Resepsionis 24 Jam",
  "Ruang Meeting",
  "Gym / Fitness",
  "Spa & Sauna",
  "Pet Friendly",
  "Antar-Jemput Bandara",
  "BBQ Area",
];

export const FNB_FACILITY_OPTIONS = [
  "WiFi Kencang / WFC",
  "Colokan Listrik",
  "Area Indoor AC",
  "Area Outdoor / Garden",
  "VIP / Private Room",
  "Live Music",
  "Musholla",
  "Halal",
  "Parkir Luas",
  "Cocok untuk Acara / Meeting",
  "Vegetarian Friendly",
  "Area Merokok",
  "Takeaway / Delivery",
  "Reservasi Meja",
];

export function getFacilityOptionsForCategory(category?: string | null): string[] {
  if (!category || category === "Semua") {
    return Array.from(new Set([...FACILITY_OPTIONS, ...FNB_FACILITY_OPTIONS]));
  }
  return isFnbCategory(category) ? FNB_FACILITY_OPTIONS : FACILITY_OPTIONS;
}

export const PROPERTY_CATEGORIES = [
  "Villa",
  "Hotel",
  "Resort",
  "Homestay",
  "Glamping",
  "Apartemen",
  "Restoran",
  "Kafe",
];

export interface NearbyPlace {
  name: string;
  category: string;
  distance: string;
}

export const NEARBY_CATEGORIES = [
  "Wisata",
  "Kuliner",
  "Kafe & Nongkrong",
  "Transportasi",
  "Belanja",
  "Minimarket & ATM",
  "Pantai / Alam",
  "Tempat Ibadah",
  "Laundry",
  "Kesehatan / Apotek",
  "SPBU",
  "Kampus / Bisnis",
  "Olahraga & Hiburan",
  "Lainnya",
];

export function parseNearbyPlaces(raw: string | null | undefined): NearbyPlace[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item) =>
          item &&
          typeof item === "object" &&
          typeof item.name === "string" &&
          item.name.trim().length > 0
      )
      .map((item) => ({
        name: String(item.name).trim(),
        category: typeof item.category === "string" && item.category.trim() ? item.category.trim() : "Wisata",
        distance: typeof item.distance === "string" ? item.distance.trim() : "",
      }));
  } catch {
    return [];
  }
}

export function extractCoordsFromMapUrl(input: string): { lat: number; lng: number } | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const patterns = [
    /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|query|ll)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/,
  ];

  for (const regex of patterns) {
    const match = trimmed.match(regex);
    if (match) {
      const lat = Number(match[1]);
      const lng = Number(match[2]);
      if (
        Number.isFinite(lat) &&
        Number.isFinite(lng) &&
        lat >= -90 &&
        lat <= 90 &&
        lng >= -180 &&
        lng <= 180
      ) {
        return { lat, lng };
      }
    }
  }
  return null;
}

export function buildGoogleMapsEmbedUrl(params: {
  latitude?: number | null;
  longitude?: number | null;
  mapUrl?: string | null;
  name?: string;
  address?: string;
  city?: string;
}): string | null {
  if (
    typeof params.latitude === "number" &&
    typeof params.longitude === "number" &&
    Number.isFinite(params.latitude) &&
    Number.isFinite(params.longitude)
  ) {
    return `https://maps.google.com/maps?q=${params.latitude},${params.longitude}&z=15&output=embed`;
  }

  if (params.mapUrl) {
    const coords = extractCoordsFromMapUrl(params.mapUrl);
    if (coords) {
      return `https://maps.google.com/maps?q=${coords.lat},${coords.lng}&z=15&output=embed`;
    }
  }

  const query = [params.name, params.address, params.city]
    .map((s) => s?.trim())
    .filter(Boolean)
    .join(", ");

  if (query) {
    return `https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=15&output=embed`;
  }

  return null;
}

export function buildGoogleMapsOpenUrl(params: {
  latitude?: number | null;
  longitude?: number | null;
  mapUrl?: string | null;
  name?: string;
  address?: string;
  city?: string;
}): string {
  if (params.mapUrl && /^https?:\/\//i.test(params.mapUrl.trim())) {
    return params.mapUrl.trim();
  }

  if (
    typeof params.latitude === "number" &&
    typeof params.longitude === "number" &&
    Number.isFinite(params.latitude) &&
    Number.isFinite(params.longitude)
  ) {
    return `https://www.google.com/maps/search/?api=1&query=${params.latitude},${params.longitude}`;
  }

  const query = [params.name, params.address, params.city]
    .map((s) => s?.trim())
    .filter(Boolean)
    .join(", ");

  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query || "Indonesia")}`;
}
