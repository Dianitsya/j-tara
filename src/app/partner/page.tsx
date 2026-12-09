"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Bell,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Download,
  EyeOff,
  ImagePlus,
  Landmark,
  Link2,
  MapPin,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  RotateCcw,
  Tag,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  extractCoordsFromMapUrl,
  formatIDR,
  getFacilityOptionsForCategory,
  getPriceUnitShort,
  isFnbCategory,
  NEARBY_CATEGORIES,
  NearbyPlace,
  PROPERTY_CATEGORIES,
} from "@/lib/utils";

const MapPinPicker = dynamic(() => import("@/components/MapPinPicker"), {
  ssr: false,
  loading: () => (
    <div className="h-64 sm:h-72 rounded-xl border border-slate-200 bg-slate-100 animate-pulse flex items-center justify-center text-xs text-slate-400">
      Memuat peta interaktif...
    </div>
  ),
});

interface AuthUser {
  id: string;
  pmsAdminId?: number | null;
  name: string;
  email: string;
  role: string;
  companyName?: string | null;
}

interface PmsPropertyOption {
  id: number;
  name: string;
  slug: string;
  category: string;
  city: string;
  address: string;
  latitude?: number | null;
  longitude?: number | null;
  mapUrl?: string | null;
  nearbyPlaces?: NearbyPlace[];
  description: string;
  whatsappNumber: string | null;
  photos: string[];
  bookingUrl: string | null;
  alreadyListedInJtara: boolean;
  jtaraPropertyId: string | null;
}

interface PartnerProperty {
  id: string;
  pmsPropertyId?: number | null;
  slug: string;
  name: string;
  category: string;
  city: string;
  address: string;
  latitude?: number | null;
  longitude?: number | null;
  mapUrl?: string | null;
  nearbyPlaces?: NearbyPlace[];
  description: string;
  priceFrom: number;
  photos: string[];
  facilities: string[];
  bookingUrl?: string | null;
  whatsappNumber?: string | null;
  webhookUrl?: string | null;
  otaCommissionType: string;
  otaCommissionRate: number;
  status: string;
  _count: { referrals: number; otaInvoices: number };
}

interface ReferralRow {
  id: string;
  code: string;
  guestName?: string | null;
  guestPhone?: string | null;
  checkInDate?: string | null;
  nights: number;
  channel: string;
  status: string;
  bookingAmount?: number | null;
  estimatedCommission: number;
  finalCommission?: number | null;
  webhookStatus?: string | null;
  createdAt: string;
  property: {
    id: string;
    name: string;
    category?: string;
    city: string;
    priceFrom: number;
    otaCommissionType: string;
    otaCommissionRate: number;
  };
}

interface InvoiceRow {
  id: string;
  invoiceNumber: string;
  amount: number;
  status: string;
  paymentMethod?: string | null;
  paymentNote?: string | null;
  paymentProofUrl?: string | null;
  dueDate: string;
  createdAt: string;
  property: { name: string; city: string };
  referral: {
    code: string;
    guestName?: string | null;
    bookingAmount?: number | null;
  };
  referrals?: {
    id: string;
    code: string;
    guestName?: string | null;
    bookingAmount?: number | null;
    finalCommission?: number | null;
  }[];
}

interface BankSetting {
  bankName: string;
  bankAccountNumber: string;
  bankAccountName: string;
  paymentInstruction?: string;
}

interface NotificationRow {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

export default function PartnerPortalPage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [tab, setTab] = useState<
    "properties" | "referrals" | "invoices" | "notifications"
  >("properties");

  const [properties, setProperties] = useState<PartnerProperty[]>([]);
  const [pmsProperties, setPmsProperties] = useState<PmsPropertyOption[]>([]);
  const [referrals, setReferrals] = useState<ReferralRow[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  // Add / Edit Property Form State
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pmsPropertyId, setPmsPropertyId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Villa");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [mapUrl, setMapUrl] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [nearbyPlaces, setNearbyPlaces] = useState<NearbyPlace[]>([]);
  const [nearbyName, setNearbyName] = useState("");
  const [nearbyCategory, setNearbyCategory] = useState("Wisata");
  const [nearbyDistance, setNearbyDistance] = useState("");
  const [description, setDescription] = useState("");
  const [priceFrom, setPriceFrom] = useState("1000000");
  const [bookingUrl, setBookingUrl] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [webhookUrl, setWebhookUrl] = useState("");
  const [facilities, setFacilities] = useState<string[]>([
    "WiFi Gratis",
    "AC",
    "Parkir Luas",
  ]);
  const [customFacility, setCustomFacility] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [photoUrlInput, setPhotoUrlInput] = useState("");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formMsg, setFormMsg] = useState("");

  // Confirm Booking Modal State
  const [confirmingRef, setConfirmingRef] = useState<ReferralRow | null>(null);
  const [bookingAmountInput, setBookingAmountInput] = useState("");

  // Pay Invoice Modal State
  const [payingInvoice, setPayingInvoice] = useState<InvoiceRow | null>(null);
  const [paymentNote, setPaymentNote] = useState("");
  const [paymentProofUrl, setPaymentProofUrl] = useState("");
  const [uploadingProof, setUploadingProof] = useState(false);
  const [copiedRek, setCopiedRek] = useState(false);
  const [bankSetting, setBankSetting] = useState<BankSetting>({
    bankName: "BCA",
    bankAccountNumber: "8810-2233-44",
    bankAccountName: "PT J-Tara Digital Hospitality",
    paymentInstruction: "",
  });

  const loadAllData = async () => {
    setRefreshing(true);
    try {
      const [pRes, pmsRes, rRes, iRes, nRes, sRes] = await Promise.all([
        fetch("/api/properties?scope=mine", { cache: "no-store" }),
        fetch("/api/pms/properties", { cache: "no-store" }),
        fetch("/api/referrals", { cache: "no-store" }),
        fetch("/api/invoices", { cache: "no-store" }),
        fetch("/api/notifications", { cache: "no-store" }),
        fetch("/api/settings", { cache: "no-store" }),
      ]);
      if (pRes.ok) setProperties((await pRes.json()).properties || []);
      if (pmsRes.ok) setPmsProperties((await pmsRes.json()).properties || []);
      if (rRes.ok) setReferrals((await rRes.json()).referrals || []);
      if (iRes.ok) setInvoices((await iRes.json()).invoices || []);
      if (nRes.ok) setNotifications((await nRes.json()).notifications || []);
      if (sRes.ok) {
        const sData = await sRes.json();
        if (sData.settings) setBankSetting(sData.settings);
      }
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    const init = async () => {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        const data = await res.json();
        setUser(data.user || null);
        if (data.user) {
          await loadAllData();
        }
      } finally {
        setLoadingAuth(false);
      }
    };
    init();
  }, []);

  const toggleFacility = (fac: string) => {
    setFacilities((prev) =>
      prev.includes(fac) ? prev.filter((f) => f !== fac) : [...prev, fac],
    );
  };

  const addCustomFacility = () => {
    const trimmed = customFacility.trim();
    if (trimmed && !facilities.includes(trimmed)) {
      setFacilities((prev) => [...prev, trimmed]);
      setCustomFacility("");
    }
  };

  const handleMapUrlChange = (value: string) => {
    setMapUrl(value);
    const coords = extractCoordsFromMapUrl(value);
    if (coords) {
      setLatitude(String(coords.lat));
      setLongitude(String(coords.lng));
    }
  };

  const addNearbyPlace = () => {
    const trimmedName = nearbyName.trim();
    if (!trimmedName) return;
    setNearbyPlaces((prev) => [
      ...prev,
      {
        name: trimmedName,
        category: nearbyCategory || "Wisata",
        distance: nearbyDistance.trim() || "Dekat lokasi",
      },
    ]);
    setNearbyName("");
    setNearbyDistance("");
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (res.ok && data.url) {
        setPhotos((prev) => [...prev, data.url]);
      } else {
        setFormMsg(data.error || "Gagal upload foto");
      }
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const addPhotoUrl = () => {
    const trimmed = photoUrlInput.trim();
    if (trimmed) {
      setPhotos((prev) => [...prev, trimmed]);
      setPhotoUrlInput("");
    }
  };

  const resetPropertyForm = () => {
    setEditingId(null);
    setPmsPropertyId(null);
    setName("");
    setCategory("Villa");
    setCity("");
    setAddress("");
    setMapUrl("");
    setLatitude("");
    setLongitude("");
    setNearbyPlaces([]);
    setNearbyName("");
    setNearbyCategory("Wisata");
    setNearbyDistance("");
    setDescription("");
    setPriceFrom("1000000");
    setBookingUrl("");
    setWhatsappNumber("");
    setWebhookUrl("");
    setFacilities(["WiFi Gratis", "AC", "Parkir Luas"]);
    setPhotos([]);
    setFormMsg("");
  };

  const handleImportFromPms = (pmsProp: PmsPropertyOption) => {
    setEditingId(null);
    setPmsPropertyId(pmsProp.id);
    setName(pmsProp.name);
    const matchedCategory =
      PROPERTY_CATEGORIES.find(
        (c) => c.toLowerCase() === pmsProp.category.toLowerCase(),
      ) || "Hotel";
    setCategory(matchedCategory);
    setCity(pmsProp.city || "");
    setAddress(pmsProp.address || "");
    setMapUrl("");
    setLatitude("");
    setLongitude("");
    setNearbyPlaces([]);
    setDescription(pmsProp.description || "");
    setPriceFrom("500000");
    setBookingUrl(pmsProp.bookingUrl || "");
    setWhatsappNumber(pmsProp.whatsappNumber || "");
    setWebhookUrl("");
    setFacilities(["WiFi Gratis", "AC", "Parkir Luas"]);
    setPhotos(pmsProp.photos || []);
    setFormMsg("");
    setTab("properties");
    setShowAddForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openEditProperty = (prop: PartnerProperty) => {
    setEditingId(prop.id);
    setPmsPropertyId(prop.pmsPropertyId ?? null);
    setName(prop.name);
    setCategory(prop.category);
    setCity(prop.city);
    setAddress(prop.address);
    setMapUrl(prop.mapUrl || "");
    setLatitude(prop.latitude != null ? String(prop.latitude) : "");
    setLongitude(prop.longitude != null ? String(prop.longitude) : "");
    setNearbyPlaces(prop.nearbyPlaces || []);
    setDescription(prop.description || "");
    setPriceFrom(String(prop.priceFrom));
    setBookingUrl(prop.bookingUrl || "");
    setWhatsappNumber(prop.whatsappNumber || "");
    setWebhookUrl(prop.webhookUrl || "");
    setFacilities(prop.facilities || []);
    setPhotos(prop.photos || []);
    setFormMsg("");
    setShowAddForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSaveProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormMsg("");
    try {
      const url = editingId
        ? `/api/properties/${editingId}`
        : "/api/properties";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingId ? {} : { pmsPropertyId }),
          name,
          category,
          city,
          address,
          mapUrl,
          latitude: latitude.trim() ? Number(latitude) : null,
          longitude: longitude.trim() ? Number(longitude) : null,
          nearbyPlaces,
          description,
          priceFrom: Number(priceFrom) || 500000,
          photos,
          facilities,
          bookingUrl: isFnbCategory(category) ? null : bookingUrl,
          whatsappNumber,
          webhookUrl: isFnbCategory(category) ? null : webhookUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormMsg(data.error || "Gagal menyimpan iklan");
        return;
      }
      resetPropertyForm();
      setShowAddForm(false);
      await loadAllData();
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteProperty = async (id: string) => {
    if (!confirm("Hapus permanen iklan properti ini?")) return;
    const res = await fetch(`/api/properties/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      alert(data.error || "Gagal menghapus iklan properti");
      return;
    }
    await loadAllData();
  };

  const handleToggleTakedown = async (prop: PartnerProperty) => {
    const isTakedown = prop.status === "APPROVED";
    const confirmMsg = isTakedown
      ? `Turunkan (Takedown) iklan "${prop.name}" dari katalog publik? Riwayat referral & tagihan OTA tetap aman dan Anda bisa menayangkannya kembali kapan saja.`
      : `Tayangkan kembali iklan "${prop.name}" ke katalog publik J-Tara?`;

    if (!confirm(confirmMsg)) return;

    const res = await fetch(`/api/properties/${prop.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: isTakedown ? "TAKEDOWN" : "APPROVED",
      }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      alert(data.error || "Gagal memperbarui status iklan");
      return;
    }

    await loadAllData();
  };

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmingRef) return;
    await fetch(`/api/referrals/${confirmingRef.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: "BOOKING_CONFIRMED",
        bookingAmount:
          Number(bookingAmountInput) ||
          confirmingRef.property.priceFrom * confirmingRef.nights,
      }),
    });
    setConfirmingRef(null);
    setBookingAmountInput("");
    await loadAllData();
  };

  const handleCancelReferral = async (id: string) => {
    await fetch(`/api/referrals/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "CANCELLED" }),
    });
    await loadAllData();
  };

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingProof(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (res.ok && data.url) {
        setPaymentProofUrl(data.url);
      } else {
        alert(data.error || "Gagal mengunggah bukti transfer");
      }
    } finally {
      setUploadingProof(false);
      e.target.value = "";
    }
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingInvoice) return;
    await fetch(`/api/invoices/${payingInvoice.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "SUBMIT_PAYMENT",
        paymentMethod: `Transfer Bank ${bankSetting.bankName}`,
        paymentNote,
        paymentProofUrl: paymentProofUrl || undefined,
      }),
    });
    setPayingInvoice(null);
    setPaymentNote("");
    setPaymentProofUrl("");
    await loadAllData();
  };

  const markAllRead = async () => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAllRead: true }),
    });
    await loadAllData();
  };

  if (loadingAuth) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center text-slate-500">
        Memuat Portal Partner J-Tara...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm">
          <Building2 className="w-12 h-12 text-[#1D63B8] mx-auto mb-3" />
          <h1 className="text-2xl font-extrabold text-slate-900">
            Portal Partner Properti J-Tara
          </h1>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            Masuk atau daftar sebagai Partner untuk memasang iklan properti,
            menerima notifikasi kode referral tamu dari J-Tara, dan memantau
            kewajiban komisi OTA.
          </p>
          <Link
            href="/login"
            className="inline-flex items-center gap-2 mt-6 px-6 py-3 rounded-xl bg-[#1D63B8] hover:bg-[#16509A] text-white font-bold text-sm shadow-sm"
          >
            Masuk / Daftar Partner
          </Link>
        </div>
      </div>
    );
  }

  if (user.role === "ADMIN") {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm">
          <Building2 className="w-12 h-12 text-[#1D63B8] mx-auto mb-3" />
          <h1 className="text-2xl font-extrabold text-slate-900">
            Halaman Khusus Partner Properti
          </h1>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            Anda sedang masuk sebagai <strong>Admin J-Tara</strong>. Portal
            Partner khusus untuk pemilik properti yang memasang iklan. Gunakan
            Dashboard Admin untuk verifikasi iklan dan memantau tagihan OTA.
          </p>
          <Link
            href="/admin"
            className="inline-flex items-center gap-2 mt-6 px-6 py-3 rounded-xl bg-[#1D63B8] hover:bg-[#16509A] text-white font-bold text-sm shadow-sm"
          >
            Buka Dashboard Admin J-Tara
          </Link>
        </div>
      </div>
    );
  }

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const unpaidInvoicesCount = invoices.filter((i) => i.status === "UNPAID").length;
  const unpaidTotal = invoices
    .filter((i) => i.status !== "PAID")
    .reduce((sum, i) => sum + i.amount, 0);
  const unlistedPmsProperties = pmsProperties.filter(
    (p) => !p.alreadyListedInJtara,
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold uppercase tracking-wider text-[#1D63B8]">
              Portal Partner Properti
            </span>
            {user.pmsAdminId && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <Link2 className="w-3 h-3" />
                Terhubung ke PMS
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Halo, {user.companyName || user.name}
          </h1>
          <p className="text-sm text-slate-500">
            Kelola iklan properti Anda, pantau kode referral J-Tara, dan
            selesaikan komisi OTA.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={loadAllData}
            className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
            title="Segarkan Data"
          >
            <RefreshCw
              className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`}
            />
          </button>
          <button
            onClick={() => {
              resetPropertyForm();
              setTab("properties");
              setShowAddForm(true);
            }}
            className="px-4 py-2.5 rounded-xl bg-[#1D63B8] hover:bg-[#16509A] text-white text-sm font-bold flex items-center gap-2 shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Pasang Iklan Properti
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs font-semibold text-slate-500">
            Properti Diiklankan
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">
            {properties.length}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs font-semibold text-slate-500">
            Total Klik Referral
          </div>
          <div className="text-2xl font-extrabold text-[#1D63B8] mt-1">
            {referrals.length}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs font-semibold text-slate-500">
            Kewajiban OTA Belum Lunas
          </div>
          <div className="text-2xl font-extrabold text-amber-600 mt-1">
            {formatIDR(unpaidTotal)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs font-semibold text-slate-500">
            Notifikasi Baru
          </div>
          <div className="text-2xl font-extrabold text-rose-600 mt-1">
            {unreadCount}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto">
        {[
          {
            id: "properties",
            label: "Properti Saya",
            icon: Building2,
            count: 0,
          },
          {
            id: "referrals",
            label: "Pesanan & Tamu",
            icon: Tag,
            count: 0,
          },
          {
            id: "invoices",
            label: "Tagihan OTA",
            icon: Receipt,
            count: unpaidInvoicesCount,
          },
          {
            id: "notifications",
            label: "Notifikasi",
            icon: Bell,
            count: unreadCount,
          },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                setTab(item.id as typeof tab);
                if (item.id === "notifications" && unreadCount > 0) {
                  markAllRead();
                }
              }}
              className={`px-4 py-3 text-sm font-bold flex items-center gap-2 border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? "border-[#1D63B8] text-[#1D63B8]"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
              {item.count > 0 && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] ${
                    item.id === "notifications" && unreadCount > 0
                      ? "bg-rose-600 text-white"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: PROPERTIES & ADD FORM */}
      {tab === "properties" && (
        <div className="space-y-6">
          {unlistedPmsProperties.length > 0 && (
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-2xl border border-blue-200 p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-extrabold text-[#0F2A47] flex items-center gap-2">
                    <Download className="w-4 h-4 text-[#1D63B8]" />
                    Import dari Property Management (PMS)
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Anda memiliki {unlistedPmsProperties.length} properti aktif di
                    PMS yang belum diiklankan di J-Tara. Klik untuk mengisi form
                    iklan secara otomatis.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {unlistedPmsProperties.map((pmsProp) => (
                  <div
                    key={pmsProp.id}
                    className="bg-white rounded-xl border border-blue-100 p-3.5 flex items-center justify-between gap-3 shadow-sm"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 truncate">
                        {pmsProp.name}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {pmsProp.category}
                        {pmsProp.city ? ` • ${pmsProp.city}` : ""}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleImportFromPms(pmsProp)}
                      className="shrink-0 px-3 py-1.5 rounded-lg bg-[#1D63B8] hover:bg-[#16509A] text-white text-xs font-bold cursor-pointer transition-colors"
                    >
                      Iklankan
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {showAddForm && (
            <form
              onSubmit={handleSaveProperty}
              className="bg-white rounded-2xl border border-blue-200 shadow-md p-6 space-y-5"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    {editingId
                      ? `Edit Iklan Properti: ${name}`
                      : "Pasang Iklan Properti Baru di J-Tara"}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {editingId
                      ? "Perbarui nama, lokasi, foto, fasilitas, harga, atau link PMS / WA properti Anda."
                      : "Cukup input info utama properti Anda — tidak perlu setup kamar/kalender seperti PMS."}
                  </p>
                  {pmsPropertyId && (
                    <div className="mt-2 inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800">
                      <Link2 className="w-3.5 h-3.5" />
                      Terhubung ke Properti PMS #{pmsPropertyId}
                      {!editingId && (
                        <button
                          type="button"
                          onClick={() => setPmsPropertyId(null)}
                          className="ml-1 text-emerald-600 hover:text-emerald-900 underline cursor-pointer"
                        >
                          Lepas
                        </button>
                      )}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    resetPropertyForm();
                    setShowAddForm(false);
                  }}
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Nama Properti *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="cth: Villa Kirana Ubud"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D63B8]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Kategori
                    </label>
                    <select
                      value={category}
                      onChange={(e) => {
                        const nextCat = e.target.value;
                        const wasFnb = isFnbCategory(category);
                        const willBeFnb = isFnbCategory(nextCat);
                        setCategory(nextCat);
                        if (!editingId && wasFnb !== willBeFnb) {
                          setPriceFrom(willBeFnb ? "50000" : "1000000");
                          setFacilities(
                            willBeFnb
                              ? ["WiFi Kencang / WFC", "Area Indoor AC", "Parkir Luas"]
                              : ["WiFi Gratis", "AC", "Parkir Luas"]
                          );
                        }
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D63B8]"
                    >
                      {PROPERTY_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {isFnbCategory(category)
                        ? "Rata-rata Harga / Orang (Rp)"
                        : "Harga Mulai / Malam (Rp)"}
                    </label>
                    <input
                      type="number"
                      min={isFnbCategory(category) ? 10000 : 50000}
                      value={priceFrom}
                      onChange={(e) => setPriceFrom(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D63B8]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Kota / Area Lokasi *
                  </label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="cth: Canggu, Bali"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D63B8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Alamat Lengkap *
                  </label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Jl. Pantai Batu Bolong No. 12..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D63B8]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Deskripsi Singkat Properti
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={
                    isFnbCategory(category)
                      ? "Ceritakan konsep tempat, menu andalan, suasana, dan jam operasional..."
                      : "Ceritakan keunggulan lokasi, suasana, dan pengalaman menginap..."
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D63B8]"
                />
              </div>

              {/* Photos */}
              <div className="space-y-2.5">
                <label className="block text-xs font-bold text-slate-700">
                  Foto Properti (Upload File atau Tempel URL)
                </label>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-dashed border-[#1D63B8]/50 bg-[#EDF4FC]/60 hover:bg-[#EDF4FC] text-[#1D63B8] text-xs font-bold cursor-pointer">
                    <Upload className="w-4 h-4" />
                    {uploading ? "Mengunggah..." : "Upload Foto"}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                  <div className="flex-1 flex gap-2">
                    <input
                      type="url"
                      value={photoUrlInput}
                      onChange={(e) => setPhotoUrlInput(e.target.value)}
                      placeholder="Atau tempel URL foto https://..."
                      className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-[#1D63B8]"
                    />
                    <button
                      type="button"
                      onClick={addPhotoUrl}
                      className="px-3.5 py-2 rounded-xl bg-slate-800 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <ImagePlus className="w-3.5 h-3.5" /> Tambah
                    </button>
                  </div>
                </div>
                {photos.length > 0 && (
                  <div className="flex flex-wrap gap-2.5 pt-1">
                    {photos.map((url, idx) => (
                      <div
                        key={idx}
                        className="relative w-24 h-16 rounded-lg overflow-hidden border border-slate-200 group"
                      >
                        <img
                          src={url}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setPhotos((prev) =>
                              prev.filter((_, i) => i !== idx),
                            )
                          }
                          className="absolute top-1 right-1 p-0.5 rounded bg-rose-600 text-white opacity-90 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Facilities */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700">
                  Fasilitas Properti
                </label>
                <div className="flex flex-wrap gap-2">
                  {getFacilityOptionsForCategory(category).map((fac) => {
                    const active = facilities.includes(fac);
                    return (
                      <button
                        type="button"
                        key={fac}
                        onClick={() => toggleFacility(fac)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                          active
                            ? "bg-[#1D63B8] text-white border-[#1D63B8]"
                            : "bg-slate-50 text-slate-600 border-slate-200 hover:border-[#1D63B8]/50"
                        }`}
                      >
                        {fac}
                      </button>
                    );
                  })}
                </div>
                <div className="flex gap-2 max-w-sm pt-1">
                  <input
                    type="text"
                    value={customFacility}
                    onChange={(e) => setCustomFacility(e.target.value)}
                    placeholder="Tambah fasilitas lain..."
                    className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                  />
                  <button
                    type="button"
                    onClick={addCustomFacility}
                    className="px-3 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold cursor-pointer"
                  >
                    + Tambah
                  </button>
                </div>
              </div>

              {/* Lokasi Maps & Tempat Terdekat */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#1D63B8] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" />
                    Titik Lokasi Maps &amp; Tempat Terdekat
                  </h3>
                  <span className="text-[11px] text-slate-500">
                    Opsional, membuat halaman properti lebih menarik
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                  <div className="md:col-span-6">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Link Google Maps / Koordinat
                    </label>
                    <input
                      type="text"
                      value={mapUrl}
                      onChange={(e) => handleMapUrlChange(e.target.value)}
                      placeholder="Tempel link Google Maps atau -7.8194, 110.3717"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#1D63B8]"
                    />
                    <p className="text-[11px] text-slate-400 mt-1">
                      Jika link memuat koordinat (@lat,lng), Latitude &amp; Longitude terisi otomatis.
                    </p>
                  </div>
                  <div className="md:col-span-3">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Latitude
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={latitude}
                      onChange={(e) => setLatitude(e.target.value)}
                      placeholder="-7.8194"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#1D63B8]"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Longitude
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={longitude}
                      onChange={(e) => setLongitude(e.target.value)}
                      placeholder="110.3717"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#1D63B8]"
                    />
                  </div>
                </div>

                {/* Interactive Map Pin Picker */}
                <MapPinPicker
                  latitude={
                    latitude.trim() && Number.isFinite(Number(latitude))
                      ? Number(latitude)
                      : null
                  }
                  longitude={
                    longitude.trim() && Number.isFinite(Number(longitude))
                      ? Number(longitude)
                      : null
                  }
                  defaultQuery={[address, city].filter(Boolean).join(", ")}
                  onChange={(lat, lng) => {
                    setLatitude(String(lat));
                    setLongitude(String(lng));
                  }}
                />

                {/* Nearby Places Builder */}
                <div className="pt-2 border-t border-slate-200/80 space-y-2.5">
                  <label className="block text-xs font-bold text-slate-700">
                    Dekat Dengan (Wisata, Kuliner, Transportasi, dll.)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <select
                      value={nearbyCategory}
                      onChange={(e) => setNearbyCategory(e.target.value)}
                      className="sm:col-span-3 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#1D63B8]"
                    >
                      {NEARBY_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={nearbyName}
                      onChange={(e) => setNearbyName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addNearbyPlace();
                        }
                      }}
                      placeholder="Nama tempat (cth: Malioboro, Stasiun Tugu)"
                      className="sm:col-span-5 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#1D63B8]"
                    />
                    <input
                      type="text"
                      value={nearbyDistance}
                      onChange={(e) => setNearbyDistance(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addNearbyPlace();
                        }
                      }}
                      placeholder="Jarak / waktu (cth: 10 menit / 1,5 km)"
                      className="sm:col-span-3 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#1D63B8]"
                    />
                    <button
                      type="button"
                      onClick={addNearbyPlace}
                      className="sm:col-span-1 px-3 py-2 rounded-xl bg-[#1D63B8] hover:bg-[#16509A] text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {nearbyPlaces.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {nearbyPlaces.map((place, idx) => (
                        <div
                          key={`${place.name}-${idx}`}
                          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs shadow-xs"
                        >
                          <span className="px-1.5 py-0.5 rounded-md bg-[#EDF4FC] text-[#1D63B8] text-[10px] font-bold">
                            {place.category}
                          </span>
                          <span className="font-semibold text-slate-800">
                            {place.name}
                          </span>
                          {place.distance && (
                            <span className="text-slate-500">
                              &middot; {place.distance}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setNearbyPlaces((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Redirect & PMS Integration */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#1D63B8]">
                  {isFnbCategory(category)
                    ? "Kontak Reservasi Resto & Kafe (Khusus WhatsApp)"
                    : "Tujuan Redirect Referral & Integrasi PMS"}
                </h3>
                {isFnbCategory(category) ? (
                  <div className="space-y-2">
                    <div className="max-w-md">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Nomor WhatsApp Resmi Resto / Kafe *
                      </label>
                      <input
                        type="text"
                        required
                        value={whatsappNumber}
                        onChange={(e) => setWhatsappNumber(e.target.value)}
                        placeholder="6281234567890"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                      />
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Khusus kategori Restoran &amp; Kafe, tamu J-Tara langsung diarahkan ke WhatsApp resmi ini dengan kode referral &amp; detail reservasi meja tanpa perlu website PMS.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        URL Website / PMS Booking
                      </label>
                      <input
                        type="url"
                        value={bookingUrl}
                        onChange={(e) => setBookingUrl(e.target.value)}
                        placeholder="https://pms-anda.com/book/villa-x"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Nomor WhatsApp Properti
                      </label>
                      <input
                        type="text"
                        value={whatsappNumber}
                        onChange={(e) => setWhatsappNumber(e.target.value)}
                        placeholder="6281234567890"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Webhook URL PMS (Opsional)
                      </label>
                      <input
                        type="url"
                        value={webhookUrl}
                        onChange={(e) => setWebhookUrl(e.target.value)}
                        placeholder="https://pms-anda.com/api/jtara-hook"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                      />
                    </div>
                  </div>
                )}
              </div>

              {formMsg && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                  {formMsg}
                </div>
              )}

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 rounded-xl bg-[#1D63B8] hover:bg-[#16509A] text-white text-sm font-bold shadow-sm cursor-pointer"
                >
                  {submitting
                    ? "Menyimpan..."
                    : editingId
                      ? "Simpan Perubahan"
                      : "Ajukan Iklan Properti"}
                </button>
              </div>
            </form>
          )}

          {/* Property List */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {properties.map((prop) => (
              <div
                key={prop.id}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col sm:flex-row"
              >
                <div className="sm:w-44 h-44 sm:h-auto bg-slate-100 shrink-0 relative">
                  <img
                    src={
                      prop.photos[0] ||
                      "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=600&q=80"
                    }
                    alt={prop.name}
                    className={`w-full h-full object-cover ${
                      prop.status === "TAKEDOWN" ? "opacity-55 grayscale" : ""
                    }`}
                  />
                  <span
                    className={`absolute top-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                      prop.status === "APPROVED"
                        ? "bg-emerald-600 text-white"
                        : prop.status === "PENDING"
                          ? "bg-amber-500 text-white"
                          : prop.status === "TAKEDOWN"
                            ? "bg-slate-700 text-white"
                            : "bg-rose-600 text-white"
                    }`}
                  >
                    {prop.status === "TAKEDOWN" ? "TAKEDOWN" : prop.status}
                  </span>
                  {prop.pmsPropertyId && (
                    <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-[#0F2A47]/90 text-white inline-flex items-center gap-1">
                      <Link2 className="w-2.5 h-2.5" />
                      PMS #{prop.pmsPropertyId}
                    </span>
                  )}
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-bold text-[#1D63B8] flex items-center gap-1">
                          <MapPin className="w-3 h-3" /> {prop.city}
                        </span>
                        <h3 className="font-bold text-slate-900">
                          {prop.name}
                        </h3>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => openEditProperty(prop)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-[#EDF4FC] hover:text-[#1D63B8] cursor-pointer"
                          title="Edit Properti"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteProperty(prop.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          title="Hapus Properti"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                        Mulai {formatIDR(prop.priceFrom)}{getPriceUnitShort(prop.category)}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 font-semibold">
                        Komisi OTA:{" "}
                        {prop.otaCommissionType === "PERCENTAGE"
                          ? `${prop.otaCommissionRate}%`
                          : formatIDR(prop.otaCommissionRate)}
                      </span>
                    </div>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-slate-500 font-medium">
                      {prop._count.referrals} klik referral
                    </span>
                    <div className="flex items-center gap-2">
                      {prop.status === "APPROVED" && (
                        <button
                          type="button"
                          onClick={() => handleToggleTakedown(prop)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px] transition-colors cursor-pointer"
                          title="Turunkan iklan sementara dari katalog publik"
                        >
                          <EyeOff className="w-3.5 h-3.5" />
                          Takedown
                        </button>
                      )}
                      {prop.status === "TAKEDOWN" && (
                        <button
                          type="button"
                          onClick={() => handleToggleTakedown(prop)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] transition-colors cursor-pointer"
                          title="Tayangkan kembali iklan ke katalog publik"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Tayangkan Kembali
                        </button>
                      )}
                      <Link
                        href={`/properties/${prop.slug}`}
                        className="text-[#1D63B8] font-bold hover:underline"
                      >
                        Lihat Iklan &rarr;
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: REFERRALS */}
      {tab === "referrals" && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3 font-bold">Kode Referral</th>
                  <th className="px-4 py-3 font-bold">Properti &amp; Tamu</th>
                  <th className="px-4 py-3 font-bold">Channel</th>
                  <th className="px-4 py-3 font-bold">Komisi OTA</th>
                  <th className="px-4 py-3 font-bold">Status</th>
                  <th className="px-4 py-3 font-bold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {referrals.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-10 text-center text-slate-400"
                    >
                      Belum ada klik referral dari J-Tara.
                    </td>
                  </tr>
                ) : (
                  referrals.map((ref) => (
                    <tr key={ref.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5">
                        <span className="font-mono font-extrabold text-[#1D63B8] bg-[#EDF4FC] px-2 py-1 rounded-md">
                          {ref.code}
                        </span>
                        <div className="text-[10px] text-slate-400 mt-1">
                          {new Date(ref.createdAt).toLocaleString("id-ID")}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-slate-900">
                          {ref.property.name}
                        </div>
                        <div className="text-slate-500">
                          Tamu: {ref.guestName || "Tamu J-Tara"}{" "}
                          {ref.checkInDate
                            ? isFnbCategory(ref.property.category)
                              ? `• Kunjungan ${ref.checkInDate} (${ref.nights} org)`
                              : `• Check-in ${ref.checkInDate} (${ref.nights} mlm)`
                            : ""}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="font-semibold text-slate-700">
                          {ref.channel === "WEBSITE_PMS"
                            ? "Website Properti"
                            : "WhatsApp"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-slate-900">
                          {formatIDR(
                            ref.finalCommission ?? ref.estimatedCommission,
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {ref.bookingAmount
                            ? `Dari booking ${formatIDR(ref.bookingAmount)}`
                            : "Estimasi"}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold ${
                            ref.status === "PAID"
                              ? "bg-emerald-100 text-emerald-800"
                              : ref.status === "BOOKING_CONFIRMED"
                                ? "bg-amber-100 text-amber-800"
                                : ref.status === "CANCELLED"
                                  ? "bg-slate-100 text-slate-500"
                                  : "bg-sky-100 text-sky-800"
                          }`}
                        >
                          {ref.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {ref.status === "CLICKED" && (
                          <div className="inline-flex gap-1.5">
                            <button
                              onClick={() => {
                                setConfirmingRef(ref);
                                setBookingAmountInput(
                                  String(ref.property.priceFrom * ref.nights),
                                );
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-[#1D63B8] hover:bg-[#16509A] text-white font-bold text-[11px] cursor-pointer"
                            >
                              Konfirmasi Booking
                            </button>
                            <button
                              onClick={() => handleCancelReferral(ref.id)}
                              className="px-2 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-500 font-semibold text-[11px] cursor-pointer"
                            >
                              Batal
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: OTA INVOICES */}
      {tab === "invoices" && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3 font-bold">No. Invoice</th>
                  <th className="px-4 py-3 font-bold">
                    Properti &amp; Kode Ref
                  </th>
                  <th className="px-4 py-3 font-bold">Kewajiban OTA</th>
                  <th className="px-4 py-3 font-bold">Jatuh Tempo</th>
                  <th className="px-4 py-3 font-bold">Status</th>
                  <th className="px-4 py-3 font-bold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-10 text-center text-slate-400"
                    >
                      Belum ada tagihan komisi OTA.
                    </td>
                  </tr>
                ) : (
                  invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 font-mono font-bold text-slate-900">
                        {inv.invoiceNumber}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-slate-900">
                          {inv.property.name}
                        </div>
                        <div className="text-slate-500 text-[11px] mt-0.5">
                          <span className="font-semibold text-[#1D63B8]">
                            {inv.referrals && inv.referrals.length > 1
                              ? `${inv.referrals.length} Booking Digabung`
                              : "1 Booking"}
                          </span>{" "}
                          &middot;{" "}
                          <span className="font-mono">
                            {inv.referrals && inv.referrals.length > 0
                              ? inv.referrals.map((r) => r.code).join(", ")
                              : inv.referral.code}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-extrabold text-amber-700 text-sm">
                        {formatIDR(inv.amount)}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">
                        {new Date(inv.dueDate).toLocaleDateString("id-ID")}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold ${
                            inv.status === "PAID"
                              ? "bg-emerald-100 text-emerald-800"
                              : inv.status === "VERIFYING"
                                ? "bg-sky-100 text-sky-800"
                                : "bg-rose-100 text-rose-800"
                          }`}
                        >
                          {inv.status === "PAID" ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <Clock className="w-3 h-3" />
                          )}
                          {inv.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {inv.status === "UNPAID" && (
                          <button
                            onClick={() => setPayingInvoice(inv)}
                            className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            Bayar Komisi OTA
                          </button>
                        )}
                        {inv.status === "VERIFYING" && (
                          <span className="text-[11px] text-sky-700 font-semibold">
                            Menunggu Verifikasi Admin
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: NOTIFICATIONS */}
      {tab === "notifications" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900">
              Kotak Masuk Notifikasi Referral &amp; OTA
            </h2>
            {unreadCount > 0 && (
              <button
                onClick={markAllRead}
                className="text-xs font-bold text-[#1D63B8] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" /> Tandai Semua Dibaca
              </button>
            )}
          </div>
          {notifications.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">
              Belum ada notifikasi.
            </p>
          ) : (
            <div className="space-y-2.5">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-4 rounded-xl border ${
                    n.isRead
                      ? "bg-white border-slate-200"
                      : "bg-[#EDF4FC]/60 border-blue-200"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-slate-900">
                      {n.title}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {new Date(n.createdAt).toLocaleString("id-ID")}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {n.message}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modal: Confirm Booking */}
      {confirmingRef && (
        <div className="fixed inset-0 !mt-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmBooking}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <h3 className="text-lg font-extrabold text-slate-900">
              Konfirmasi Booking Referral {confirmingRef.code}
            </h3>
            <p className="text-xs text-slate-600">
              Masukkan total nilai transaksi booking tamu di properti Anda.
              J-Tara akan otomatis menghitung &amp; menerbitkan invoice komisi
              OTA.
            </p>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Total Nilai Booking (Rp)
              </label>
              <input
                type="number"
                required
                min={50000}
                value={bookingAmountInput}
                onChange={(e) => setBookingAmountInput(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmingRef(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#1D63B8] hover:bg-[#16509A] text-white text-xs font-bold cursor-pointer"
              >
                Konfirmasi &amp; Terbitkan Invoice OTA
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Pay OTA Invoice */}
      {payingInvoice && (
        <div className="fixed inset-0 !mt-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitPayment}
            className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col"
          >
            {/* Modal Header */}
            <div className="px-6 py-4 bg-gradient-to-r from-[#0F2A47] to-[#1D63B8] text-white flex items-center justify-between shrink-0">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-200">
                  Pembayaran Transfer Bank
                </p>
                <h3 className="text-base font-extrabold">
                  Konfirmasi Pembayaran OTA
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPayingInvoice(null);
                  setPaymentProofUrl("");
                }}
                className="p-1.5 rounded-lg hover:bg-white/15 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto">
              {/* Clean Structured Transfer Card */}
              <div className="rounded-2xl border border-blue-200/80 bg-[#F7FAFE] overflow-hidden">
                {/* Invoice & Amount Row */}
                <div className="px-4 py-3.5 flex items-center justify-between gap-3 border-b border-blue-100 bg-white">
                  <div>
                    <div className="text-[11px] font-semibold text-slate-400">
                      No. Invoice
                    </div>
                    <div className="text-xs font-mono font-bold text-slate-800 mt-0.5">
                      {payingInvoice.invoiceNumber}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] font-semibold text-slate-400">
                      Total Transfer
                    </div>
                    <div className="text-lg font-extrabold text-[#1D63B8] leading-tight mt-0.5">
                      {formatIDR(payingInvoice.amount)}
                    </div>
                  </div>
                </div>

                {/* Bank Destination Details */}
                <div className="p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-[#EDF4FC] text-[#1D63B8] flex items-center justify-center shrink-0">
                        <Landmark className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-[11px] font-semibold text-slate-500">
                          Bank Tujuan (1 Pintu Transfer)
                        </div>
                        <div className="text-sm font-extrabold text-slate-900">
                          Bank {bankSetting.bankName}
                        </div>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-[#EDF4FC] text-[#1D63B8] text-[10px] font-extrabold uppercase tracking-wider">
                      Transfer Bank
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Nomor Rekening
                      </div>
                      <div className="text-base font-mono font-extrabold tracking-wider text-slate-900 mt-0.5">
                        {bankSetting.bankAccountNumber}
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5">
                        a.n.{" "}
                        <strong className="text-slate-900">
                          {bankSetting.bankAccountName}
                        </strong>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(
                          bankSetting.bankAccountNumber,
                        );
                        setCopiedRek(true);
                        setTimeout(() => setCopiedRek(false), 2000);
                      }}
                      className="px-3 py-2 rounded-xl bg-[#EDF4FC] hover:bg-blue-100 text-[#1D63B8] text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                    >
                      {copiedRek ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedRek ? "Tersalin" : "Salin"}
                    </button>
                  </div>

                  {bankSetting.paymentInstruction && (
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      {bankSetting.paymentInstruction}
                    </p>
                  )}
                </div>
              </div>

              {/* Upload Transfer Proof */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Upload Bukti Transfer
                </label>
                <label className="flex items-center justify-center gap-2 w-full px-4 py-3 rounded-xl border border-dashed border-[#1D63B8]/50 bg-[#EDF4FC]/60 hover:bg-[#EDF4FC] text-[#1D63B8] text-xs font-bold transition-colors cursor-pointer">
                  <Upload className="w-4 h-4" />
                  {uploadingProof
                    ? "Mengunggah Bukti Transfer..."
                    : paymentProofUrl
                      ? "Ganti Foto Bukti Transfer"
                      : "Pilih Foto Bukti Transfer"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleProofUpload}
                    className="hidden"
                  />
                </label>
                {paymentProofUrl && (
                  <div className="mt-2.5 relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                    <img
                      src={paymentProofUrl}
                      alt="Bukti Transfer"
                      className="w-full max-h-44 object-contain"
                    />
                    <button
                      type="button"
                      onClick={() => setPaymentProofUrl("")}
                      className="absolute top-2 right-2 p-1 rounded-lg bg-rose-600 text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Transfer Note */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Nama Pengirim / Catatan Transfer *
                </label>
                <input
                  type="text"
                  required
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  placeholder="cth: Transfer a.n. PT Nusa Villas"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D63B8]"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setPayingInvoice(null);
                    setPaymentProofUrl("");
                  }}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={uploadingProof || !paymentProofUrl}
                  className="px-5 py-2.5 rounded-xl bg-[#1D63B8] hover:bg-[#16509A] disabled:opacity-50 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
                >
                  Kirim Konfirmasi Bayar
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
