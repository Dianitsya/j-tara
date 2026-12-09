"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Briefcase,
  Building2,
  CheckCircle2,
  Coffee,
  Compass,
  Dumbbell,
  ExternalLink,
  Fuel,
  Globe,
  HeartPulse,
  Landmark,
  MapPin,
  MessageCircle,
  Navigation,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  Store,
  Tag,
  TrainFront,
  TreePalm,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import ReferralModal, { PropertySummary } from "@/components/ReferralModal";
import {
  buildGoogleMapsEmbedUrl,
  buildGoogleMapsOpenUrl,
  formatIDR,
  getPriceLabel,
  getPriceUnitLong,
  isFnbCategory,
  NearbyPlace,
} from "@/lib/utils";

const NEARBY_CATEGORY_ICONS: Record<string, LucideIcon> = {
  Wisata: Compass,
  Kuliner: UtensilsCrossed,
  "Kafe & Nongkrong": Coffee,
  Transportasi: TrainFront,
  Belanja: ShoppingBag,
  "Minimarket & ATM": Store,
  "Pantai / Alam": TreePalm,
  "Tempat Ibadah": Landmark,
  Laundry: Shirt,
  "Kesehatan / Apotek": HeartPulse,
  SPBU: Fuel,
  "Kampus / Bisnis": Briefcase,
  "Olahraga & Hiburan": Dumbbell,
  Lainnya: MapPin,
};

interface PropertyDetail extends PropertySummary {
  slug: string;
  category: string;
  status?: string;
  address: string;
  latitude?: number | null;
  longitude?: number | null;
  mapUrl?: string | null;
  nearbyPlaces?: NearbyPlace[];
  description: string;
  photos: string[];
  facilities: string[];
  owner?: {
    name: string;
    companyName?: string | null;
  };
  _count?: {
    referrals: number;
  };
}

export default function PropertyDetailPage() {
  const params = useParams<{ slug: string }>();
  const [property, setProperty] = useState<PropertyDetail | null>(null);
  const [activePhoto, setActivePhoto] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch(`/api/properties/${params.slug}`);
        if (res.ok) {
          const data = await res.json();
          setProperty(data.property);
        }
      } finally {
        setLoading(false);
      }
    };
    if (params.slug) load();
  }, [params.slug]);

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12 animate-pulse space-y-6">
        <div className="h-8 bg-slate-200 rounded w-1/3" />
        <div className="h-96 bg-slate-200 rounded-2xl" />
      </div>
    );
  }

  if (!property) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <Building2 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
        <h1 className="text-xl font-bold text-slate-800">Properti tidak ditemukan</h1>
        <Link
          href="/"
          className="inline-flex items-center gap-2 mt-4 px-4 py-2 rounded-xl bg-[#1D63B8] text-white text-sm font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Katalog
        </Link>
      </div>
    );
  }

  const isFnb = isFnbCategory(property.category);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-[#1D63B8] mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        Kembali ke Katalog J-Tara
      </Link>

      {property.status && property.status !== "APPROVED" && (
        <div className="mb-6 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm font-medium">
          {property.status === "TAKEDOWN"
            ? "Iklan properti ini sedang dinonaktifkan (Takedown) oleh pengelola dan tidak menerima pemesanan baru untuk sementara."
            : `Iklan properti ini sedang berstatus ${property.status} dan belum aktif di katalog publik.`}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left: Photos & Info */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="relative h-72 sm:h-[420px] bg-slate-100">
              <img
                src={
                  property.photos[activePhoto] ||
                  property.photos[0] ||
                  "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80"
                }
                alt={property.name}
                className="w-full h-full object-cover"
              />
              <span className="absolute top-4 left-4 px-3 py-1 rounded-full bg-slate-900/75 text-white text-xs font-bold">
                {property.category}
              </span>
            </div>
            {property.photos.length > 1 && (
              <div className="p-3 flex gap-2.5 overflow-x-auto bg-slate-50 border-t border-slate-200">
                {property.photos.map((photo, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActivePhoto(idx)}
                    className={`w-20 h-14 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                      activePhoto === idx ? "border-[#1D63B8]" : "border-transparent opacity-70 hover:opacity-100"
                    }`}
                  >
                    <img src={photo} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            <div>
              <div className="flex items-center gap-1.5 text-sm font-semibold text-[#1D63B8] mb-1">
                <MapPin className="w-4 h-4" />
                {property.city}
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                {property.name}
              </h1>
              <p className="text-sm text-slate-500 mt-1">{property.address}</p>
            </div>

            <div className="border-t border-slate-100 pt-5">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-2">
                {isFnb ? "Tentang Tempat & Konsep" : "Tentang Properti"}
              </h2>
              <p className="text-slate-700 text-sm leading-relaxed whitespace-pre-line">
                {property.description}
              </p>
            </div>

            <div className="border-t border-slate-100 pt-5">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-3">
                {isFnb ? "Fasilitas & Suasana" : "Fasilitas Properti"}
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {property.facilities.map((fac) => (
                  <div
                    key={fac}
                    className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs font-semibold text-slate-700"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#1D63B8] shrink-0" />
                    {fac}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Location Map & Nearby Places Card */}
          {(() => {
            const mapEmbedUrl = buildGoogleMapsEmbedUrl({
              latitude: property.latitude,
              longitude: property.longitude,
              mapUrl: property.mapUrl,
              name: property.name,
              address: property.address,
              city: property.city,
            });
            const mapOpenUrl = buildGoogleMapsOpenUrl({
              latitude: property.latitude,
              longitude: property.longitude,
              mapUrl: property.mapUrl,
              name: property.name,
              address: property.address,
              city: property.city,
            });
            const nearby = property.nearbyPlaces || [];

            return (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-[#1D63B8]" />
                      Lokasi &amp; Peta
                    </h2>
                    <p className="text-sm text-slate-600 mt-1">
                      {property.address}, {property.city}
                    </p>
                  </div>
                  <a
                    href={mapOpenUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EDF4FC] hover:bg-[#dceafb] text-[#1D63B8] text-xs font-bold transition-colors shrink-0"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    Buka di Google Maps
                  </a>
                </div>

                {mapEmbedUrl && (
                  <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                    <iframe
                      title={`Peta lokasi ${property.name}`}
                      src={mapEmbedUrl}
                      className="w-full h-64 sm:h-72 border-0"
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                    />
                  </div>
                )}

                {nearby.length > 0 && (
                  <div className="border-t border-slate-100 pt-5">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-3">
                      Dekat Dengan
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {nearby.map((place, idx) => {
                        const Icon = NEARBY_CATEGORY_ICONS[place.category] || MapPin;
                        return (
                          <div
                            key={`${place.name}-${idx}`}
                            className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/70"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-8 h-8 rounded-lg bg-[#EDF4FC] text-[#1D63B8] flex items-center justify-center shrink-0">
                                <Icon className="w-4 h-4" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-800 truncate">
                                  {place.name}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  {place.category}
                                </p>
                              </div>
                            </div>
                            {place.distance && (
                              <span className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-[11px] font-bold text-[#1D63B8] whitespace-nowrap shrink-0">
                                {place.distance}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </div>

        {/* Right: Sticky Referral CTA Card */}
        <div className="lg:col-span-1">
          <div className="sticky top-24 bg-white rounded-2xl border border-slate-200 shadow-lg p-6 space-y-5">
            <div>
              <span className="text-xs font-semibold text-slate-500">
                {getPriceLabel(property.category)}
              </span>
              <div className="text-3xl font-extrabold text-[#1D63B8] mt-0.5">
                {formatIDR(property.priceFrom)}
                <span className="text-sm font-normal text-slate-500">
                  {" "}
                  {getPriceUnitLong(property.category)}
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#EDF4FC] border border-blue-200/80 space-y-2 text-xs text-[#0F2A47]">
              <div className="flex items-center gap-2 font-bold">
                <Tag className="w-4 h-4 text-[#1D63B8]" />
                {isFnb ? "Kode Reservasi & Promo J-Tara" : "Sistem Kode Referral J-Tara"}
              </div>
              <p className="text-[#1D63B8]/90 leading-relaxed">
                {isFnb ? (
                  <>
                    Klik tombol di bawah untuk mendapatkan{" "}
                    <strong>Kode Referral J-Tara</strong> untuk reservasi meja
                    atau ditunjukkan saat tiba di lokasi.
                  </>
                ) : (
                  <>
                    Klik tombol di bawah untuk mendapatkan{" "}
                    <strong>Kode Referral J-Tara</strong> dan langsung terhubung ke
                    PMS / WhatsApp resmi properti ini.
                  </>
                )}
              </p>
            </div>

            <div className="space-y-2 text-xs text-slate-600">
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                <span>Pengelola:</span>
                <span className="font-semibold text-slate-900">
                  {property.owner?.companyName || property.owner?.name || "Partner J-Tara"}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                <span>Kanal Tersedia:</span>
                <div className="flex items-center gap-2 font-semibold text-slate-800">
                  {!isFnb && property.bookingUrl && (
                    <span className="inline-flex items-center gap-1 text-[#1D63B8]">
                      <Globe className="w-3.5 h-3.5" /> Website/PMS
                    </span>
                  )}
                  {property.whatsappNumber && (
                    <span className="inline-flex items-center gap-1 text-emerald-700">
                      <MessageCircle className="w-3.5 h-3.5" />{" "}
                      {isFnb ? "WhatsApp Reservasi" : "WA"}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span>Total Minat via J-Tara:</span>
                <span className="font-bold text-slate-900">
                  {property._count?.referrals || 0} tamu
                </span>
              </div>
            </div>

            <button
              onClick={() => setShowModal(true)}
              disabled={Boolean(property.status && property.status !== "APPROVED")}
              className={`w-full py-3.5 px-4 rounded-xl font-bold text-sm shadow-md flex items-center justify-center gap-2 transition-colors ${
                property.status && property.status !== "APPROVED"
                  ? "bg-slate-200 text-slate-500 cursor-not-allowed shadow-none"
                  : "bg-[#1D63B8] hover:bg-[#16509A] text-white cursor-pointer"
              }`}
            >
              {property.status && property.status !== "APPROVED"
                ? "Iklan Sedang Tidak Aktif"
                : isFnb
                  ? "Reservasi Meja / Hubungi"
                  : "Pesan / Hubungi Properti"}
              {(!property.status || property.status === "APPROVED") && (
                <ExternalLink className="w-4 h-4" />
              )}
            </button>

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
              <ShieldCheck className="w-3.5 h-3.5 text-[#1D63B8]" />
              Properti terverifikasi di jaringan OTA J-Tara
            </div>
          </div>
        </div>
      </div>

      {showModal && (
        <ReferralModal
          property={property}
          onClose={() => setShowModal(false)}
        />
      )}
    </div>
  );
}
