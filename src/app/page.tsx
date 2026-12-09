"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  BedDouble,
  BellRing,
  Building,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Coffee,
  ExternalLink,
  Home,
  LayoutGrid,
  MapPin,
  Search,
  SlidersHorizontal,
  Tag,
  Tent,
  TreePalm,
  UtensilsCrossed,
  X,
  type LucideIcon,
} from "lucide-react";
import ReferralModal, { PropertySummary } from "@/components/ReferralModal";
import {
  formatIDR,
  getFacilityOptionsForCategory,
  getPriceUnitShort,
  isFnbCategory,
  PROPERTY_CATEGORIES,
} from "@/lib/utils";

const PROPERTY_TAB_ICONS: Record<string, LucideIcon> = {
  Semua: LayoutGrid,
  Villa: Home,
  Hotel: Building2,
  Resort: TreePalm,
  Homestay: BedDouble,
  Glamping: Tent,
  Apartemen: Building,
  Restoran: UtensilsCrossed,
  Kafe: Coffee,
};

interface PropertyItem extends PropertySummary {
  slug: string;
  category: string;
  address: string;
  description: string;
  photos: string[];
  facilities: string[];
  featured: boolean;
  owner?: {
    name: string;
    companyName?: string | null;
  };
  _count?: {
    referrals: number;
  };
}

export default function HomePage() {
  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Semua");
  const [selectedFacilities, setSelectedFacilities] = useState<string[]>([]);
  const [facilityDropdownOpen, setFacilityDropdownOpen] = useState(false);
  const [selectedProperty, setSelectedProperty] =
    useState<PropertySummary | null>(null);

  const toggleFacility = (fac: string) => {
    setSelectedFacilities((prev) =>
      prev.includes(fac) ? prev.filter((f) => f !== fac) : [...prev, fac]
    );
  };

  const loadProperties = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (category !== "Semua") params.set("category", category);
      if (selectedFacilities.length > 0) {
        params.set("facilities", selectedFacilities.join(","));
      }

      const res = await fetch(`/api/properties?${params.toString()}`);
      const data = await res.json();
      setProperties(data.properties || []);
    } catch {
      setProperties([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadProperties();
    }, 200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, category, selectedFacilities]);

  const scrollToCatalog = (e: React.FormEvent) => {
    e.preventDefault();
    const el = document.getElementById("katalog-properti");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="bg-[#F7F9FC]">
      {/* Hero Section matching J-TARA TRAVEL visual reference */}
      <section className="relative bg-[#0F2A47] text-white">
        {/* Coastal Ocean Cliff Backdrop */}
        <div className="absolute inset-0 overflow-hidden">
          <div
            className="absolute inset-0 bg-cover bg-center scale-105"
            style={{
              backgroundImage:
                "url('https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1800&q=85')",
            }}
          />
          {/* Deep Atmospheric Ocean Gradient Overlay */}
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(16, 42, 71, 0.82) 0%, rgba(18, 56, 94, 0.58) 45%, rgba(12, 34, 58, 0.88) 100%)",
            }}
          />
        </div>

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-16 pb-20 sm:pb-24">
          <div className="max-w-2xl">
            <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.2em] text-blue-100/95 mb-4">
              J-TARA &middot; BERANGKAT DARI RASA INGIN TAHU
            </p>
            <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-extrabold tracking-tight leading-[1.08] text-white drop-shadow-sm">
              Ke mana perjalananmu berikutnya?
            </h1>
            <p className="mt-5 text-base sm:text-lg text-blue-50/90 leading-relaxed max-w-xl font-normal">
              Temukan tempat untuk singgah, menjelajah, dan kembali membawa
              cerita. Mulai dari destinasi yang dekat dengan ekosistem TERRA.
            </p>
          </div>

          {/* Floating White Rounded Search Card matching reference */}
          <div
            id="cari-tempat"
            className="mt-9 sm:mt-11 bg-white text-slate-900 rounded-[28px] shadow-2xl border border-white/60 p-4 sm:p-6 max-w-4xl"
          >
            {/* Property Type Nav Tabs */}
            <div
              role="tablist"
              aria-label="Pilih Tipe Properti"
              className="flex items-center gap-1 sm:gap-2 overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden border-b border-slate-200/80 -mx-4 px-4 sm:-mx-6 sm:px-6"
            >
              {["Semua", ...PROPERTY_CATEGORIES].map((tab) => {
                const Icon = PROPERTY_TAB_ICONS[tab] || Home;
                const isActive = category === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setCategory(tab)}
                    className={`relative inline-flex items-center gap-2 px-3 sm:px-3.5 pt-1 pb-3.5 text-sm whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                      isActive
                        ? "text-[#1D63B8] font-bold"
                        : "text-slate-500 font-semibold hover:text-slate-800"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{tab}</span>
                    {isActive && (
                      <span className="absolute bottom-0 inset-x-0 h-[2.5px] rounded-full bg-[#1D63B8]" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Search Inputs */}
            <form
              onSubmit={scrollToCatalog}
              className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
            >
              <div className="md:col-span-6">
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                  Destinasi
                </label>
                <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 focus-within:border-[#1D63B8] focus-within:bg-white transition-colors">
                  <Search className="w-4 h-4 text-[#1D63B8] shrink-0" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={
                      category === "Semua"
                        ? "Ubud, Lembang, Bandung, nama penginapan, resto atau kafe..."
                        : `Cari area atau nama ${category.toLowerCase()}...`
                    }
                    className="w-full text-sm text-slate-900 bg-transparent placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
              </div>

              <div className="md:col-span-4 relative">
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                  Fasilitas
                </label>
                <button
                  type="button"
                  onClick={() => setFacilityDropdownOpen((o) => !o)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 hover:border-[#1D63B8] text-sm font-medium text-slate-800 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-1.5 truncate">
                    <SlidersHorizontal className="w-4 h-4 text-[#1D63B8] shrink-0" />
                    {selectedFacilities.length === 0
                      ? "Semua Fasilitas"
                      : `${selectedFacilities.length} dipilih`}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                      facilityDropdownOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {facilityDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-72 sm:w-80 bg-white rounded-2xl shadow-2xl border border-slate-200 p-4 z-30">
                    <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-100">
                      <span className="text-xs font-extrabold text-slate-800">
                        Pilih Fasilitas (Bisa Banyak)
                      </span>
                      {selectedFacilities.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedFacilities([])}
                          className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 gap-1 max-h-56 overflow-y-auto pr-1">
                      {getFacilityOptionsForCategory(category).map((fac) => {
                        const checked = selectedFacilities.includes(fac);
                        return (
                          <button
                            key={fac}
                            type="button"
                            onClick={() => toggleFacility(fac)}
                            className={`w-full px-2.5 py-2 rounded-xl text-left text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                              checked
                                ? "bg-[#EDF4FC] text-[#1D63B8]"
                                : "hover:bg-slate-50 text-slate-700"
                            }`}
                          >
                            <span>{fac}</span>
                            <span
                              className={`w-4 h-4 rounded flex items-center justify-center border ${
                                checked
                                  ? "bg-[#1D63B8] border-[#1D63B8] text-white"
                                  : "border-slate-300 bg-white"
                              }`}
                            >
                              {checked && <Check className="w-3 h-3" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      onClick={() => setFacilityDropdownOpen(false)}
                      className="w-full mt-3 py-2 rounded-xl bg-[#1D63B8] hover:bg-[#16509A] text-white text-xs font-bold cursor-pointer"
                    >
                      Terapkan ({selectedFacilities.length})
                    </button>
                  </div>
                )}
              </div>

              <div className="md:col-span-2">
                <button
                  type="submit"
                  onClick={() => setFacilityDropdownOpen(false)}
                  className="w-full py-2.5 px-4 rounded-2xl bg-[#1D63B8] hover:bg-[#16509A] text-white text-sm font-bold shadow-md transition-colors cursor-pointer"
                >
                  Cari
                </button>
              </div>
            </form>

            {/* Selected Facilities Chips */}
            {selectedFacilities.length > 0 && (
              <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-400 mr-1">
                  Fasilitas dipilih:
                </span>
                {selectedFacilities.map((fac) => (
                  <span
                    key={fac}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EDF4FC] text-[#1D63B8] text-[11px] font-bold"
                  >
                    {fac}
                    <button
                      type="button"
                      onClick={() => toggleFacility(fac)}
                      className="hover:text-rose-600 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
                <button
                  type="button"
                  onClick={() => setSelectedFacilities([])}
                  className="text-[11px] font-bold text-slate-400 hover:text-rose-600 ml-1 cursor-pointer"
                >
                  Hapus semua
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Catalog Section */}
      <section
        id="katalog-properti"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#1D63B8]">
              Destinasi Pilihan J-Tara
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
              Properti Terverifikasi
            </h2>
          </div>

          {/* Quick Category Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {["Semua", ...PROPERTY_CATEGORIES].map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  category === cat
                    ? "bg-[#1D63B8] text-white shadow-sm"
                    : "bg-white text-slate-600 border border-slate-200 hover:border-[#1D63B8] hover:text-[#1D63B8]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Listing Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="bg-white rounded-3xl border border-slate-200 overflow-hidden animate-pulse"
              >
                <div className="h-56 bg-slate-200" />
                <div className="p-5 space-y-3">
                  <div className="h-5 bg-slate-200 rounded w-3/4" />
                  <div className="h-4 bg-slate-200 rounded w-1/2" />
                  <div className="h-10 bg-slate-200 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : properties.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center">
            <Building2 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-slate-800">
              Belum ada properti yang cocok
            </h3>
            <p className="text-sm text-slate-500 mt-1">
              Coba ubah kata kunci destinasi atau filter fasilitas Anda.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {properties.map((prop) => (
              <div
                key={prop.id}
                className="group bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col"
              >
                <Link
                  href={`/properties/${prop.slug}`}
                  className="relative h-56 overflow-hidden block bg-slate-100"
                >
                  <img
                    src={
                      prop.photos[0] ||
                      "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1000&q=80"
                    }
                    alt={prop.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute top-3.5 left-3.5 flex gap-1.5">
                    <span className="px-3 py-1 rounded-full bg-[#0F2A47]/80 backdrop-blur-sm text-white text-[11px] font-bold">
                      {prop.category}
                    </span>
                    {prop.featured && (
                      <span className="px-3 py-1 rounded-full bg-[#1D63B8] text-white text-[11px] font-bold shadow-sm">
                        Pilihan TERRA
                      </span>
                    )}
                  </div>
                  <div className="absolute bottom-3.5 right-3.5 px-3 py-1.5 rounded-xl bg-white/95 backdrop-blur-sm shadow text-xs font-extrabold text-[#1D63B8]">
                    Mulai {formatIDR(prop.priceFrom)}
                    <span className="font-normal text-slate-500">
                      {getPriceUnitShort(prop.category)}
                    </span>
                  </div>
                </Link>

                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1D63B8] mb-1">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{prop.city}</span>
                  </div>

                  <Link href={`/properties/${prop.slug}`}>
                    <h3 className="text-lg font-bold text-slate-900 group-hover:text-[#1D63B8] transition-colors line-clamp-1">
                      {prop.name}
                    </h3>
                  </Link>

                  <p className="text-xs text-slate-500 mt-1.5 line-clamp-2 leading-relaxed">
                    {prop.description}
                  </p>

                  {/* Facilities */}
                  <div className="mt-3.5 flex flex-wrap gap-1.5">
                    {prop.facilities.slice(0, 4).map((fac) => (
                      <span
                        key={fac}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F4F7FB] text-slate-600 text-[11px] font-medium"
                      >
                        <CheckCircle2 className="w-3 h-3 text-[#1D63B8]" />
                        {fac}
                      </span>
                    ))}
                    {prop.facilities.length > 4 && (
                      <span className="px-2.5 py-1 rounded-lg bg-[#EDF4FC] text-[#1D63B8] text-[11px] font-semibold">
                        +{prop.facilities.length - 4} lainnya
                      </span>
                    )}
                  </div>

                  <div className="mt-auto pt-5 flex items-center gap-2">
                    <button
                      onClick={() => setSelectedProperty(prop)}
                      className="flex-1 py-2.5 px-4 rounded-2xl bg-[#1D63B8] hover:bg-[#16509A] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                    >
                      {isFnbCategory(prop.category) ? "Reservasi Meja" : "Pesan Sekarang"}
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                    <Link
                      href={`/properties/${prop.slug}`}
                      className="p-2.5 rounded-2xl border border-slate-200 hover:bg-[#EDF4FC] hover:text-[#1D63B8] text-slate-600 transition-colors"
                      title="Lihat Detail"
                    >
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Partner & OTA Referral Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8">
        <div className="rounded-[28px] bg-gradient-to-br from-[#0F2A47] to-[#1D63B8] text-white p-7 sm:p-10 shadow-xl">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-xl">
              <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-blue-200">
                UNTUK PEMILIK PROPERTI &amp; PARTNER
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold mt-2">
                Iklankan Properti Anda di J-Tara Tanpa Ribet PMS
              </h2>
              <p className="text-sm text-blue-100/90 mt-2 leading-relaxed">
                Cukup input nama properti, lokasi, foto, dan fasilitas. Setiap
                tamu yang mengklik otomatis membawa kode referral{" "}
                <code className="bg-white/15 px-1.5 py-0.5 rounded text-white">
                  JTARA-XXXXXX
                </code>{" "}
                dan notifikasi komisi OTA langsung terkirim ke dashboard Anda.
              </p>
            </div>
            <Link
              href="/partner"
              className="px-6 py-3.5 rounded-full bg-white hover:bg-blue-50 text-[#1D63B8] font-extrabold text-sm shadow-md inline-flex items-center justify-center gap-2 shrink-0 transition-colors"
            >
              <Building2 className="w-4 h-4" />
              Pasang Iklan Sekarang
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-white/10 border border-white/15 flex gap-3">
              <Building2 className="w-5 h-5 text-blue-200 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold">1. Pasang Iklan Cepat</h3>
                <p className="text-xs text-blue-100/85 mt-0.5">
                  Nama properti, lokasi, foto, fasilitas &amp; link PMS /
                  WhatsApp.
                </p>
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-white/10 border border-white/15 flex gap-3">
              <Tag className="w-5 h-5 text-blue-200 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold">2. Kode Referral Otomatis</h3>
                <p className="text-xs text-blue-100/85 mt-0.5">
                  Setiap klik tamu terdeteksi otomatis sebagai tamu dari J-Tara.
                </p>
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-white/10 border border-white/15 flex gap-3">
              <BellRing className="w-5 h-5 text-blue-200 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold">
                  3. Notifikasi &amp; Komisi OTA
                </h3>
                <p className="text-xs text-blue-100/85 mt-0.5">
                  Notifikasi dashboard &amp; webhook PMS otomatis mencatat
                  kewajiban OTA.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <ReferralModal
        property={selectedProperty}
        onClose={() => setSelectedProperty(null)}
      />
    </div>
  );
}
