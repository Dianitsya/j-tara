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

export function buildReferralTargetUrl(params: {
  channel: "WEBSITE_PMS" | "WHATSAPP";
  bookingUrl?: string | null;
  whatsappNumber?: string | null;
  propertyName: string;
  referralCode: string;
  guestName?: string | null;
  checkInDate?: string | null;
  nights?: number;
}): string {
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
        url.searchParams.set("checkin", params.checkInDate);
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

export const PROPERTY_CATEGORIES = [
  "Villa",
  "Hotel",
  "Resort",
  "Homestay",
  "Glamping",
  "Apartemen",
];
