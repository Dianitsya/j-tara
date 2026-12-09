"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Image as ImageIcon,
  Landmark,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Star,
  Tag,
  UserPlus,
  Users,
  XCircle,
} from "lucide-react";
import { formatIDR, getPriceUnitShort } from "@/lib/utils";

interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface AdminProperty {
  id: string;
  slug: string;
  name: string;
  category: string;
  city: string;
  priceFrom: number;
  otaCommissionType: string;
  otaCommissionRate: number;
  status: string;
  featured: boolean;
  owner: { name: string; companyName?: string | null; email: string };
  _count: { referrals: number; otaInvoices: number };
}

interface AdminReferral {
  id: string;
  code: string;
  guestName?: string | null;
  channel: string;
  status: string;
  bookingAmount?: number | null;
  estimatedCommission: number;
  finalCommission?: number | null;
  webhookStatus?: string | null;
  createdAt: string;
  property: { name: string; city: string };
}

interface AdminInvoice {
  id: string;
  invoiceNumber: string;
  amount: number;
  status: string;
  paymentMethod?: string | null;
  paymentNote?: string | null;
  paymentProofUrl?: string | null;
  dueDate: string;
  property: {
    name: string;
    city: string;
    owner: { name: string; companyName?: string | null };
  };
  referral: { code: string; guestName?: string | null; bookingAmount?: number | null };
  referrals?: {
    id: string;
    code: string;
    guestName?: string | null;
    bookingAmount?: number | null;
    finalCommission?: number | null;
  }[];
}

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: string;
  phone?: string | null;
  companyName?: string | null;
  createdAt: string;
  _count: { properties: number };
}

export default function AdminDashboardPage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [tab, setTab] = useState<"properties" | "referrals" | "invoices" | "users">("properties");

  const [properties, setProperties] = useState<AdminProperty[]>([]);
  const [referrals, setReferrals] = useState<AdminReferral[]>([]);
  const [invoices, setInvoices] = useState<AdminInvoice[]>([]);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  // Create User Form state
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<"ADMIN" | "PARTNER">("ADMIN");
  const [newCompany, setNewCompany] = useState("");
  const [userFormMsg, setUserFormMsg] = useState("");
  const [creatingUser, setCreatingUser] = useState(false);

  // Bank Settings & Proof Preview state
  const [bankName, setBankName] = useState("BCA");
  const [bankAccountNumber, setBankAccountNumber] = useState("8810-2233-44");
  const [bankAccountName, setBankAccountName] = useState("PT J-Tara Digital Hospitality");
  const [paymentInstruction, setPaymentInstruction] = useState("");
  const [savingBank, setSavingBank] = useState(false);
  const [bankMsg, setBankMsg] = useState("");
  const [previewProofUrl, setPreviewProofUrl] = useState<string | null>(null);

  const loadAll = async () => {
    setRefreshing(true);
    try {
      const [pRes, rRes, iRes, uRes, sRes] = await Promise.all([
        fetch("/api/properties?scope=all", { cache: "no-store" }),
        fetch("/api/referrals", { cache: "no-store" }),
        fetch("/api/invoices", { cache: "no-store" }),
        fetch("/api/users", { cache: "no-store" }),
        fetch("/api/settings", { cache: "no-store" }),
      ]);
      if (pRes.ok) setProperties((await pRes.json()).properties || []);
      if (rRes.ok) setReferrals((await rRes.json()).referrals || []);
      if (iRes.ok) setInvoices((await iRes.json()).invoices || []);
      if (uRes.ok) setUsers((await uRes.json()).users || []);
      if (sRes.ok) {
        const s = (await sRes.json()).settings;
        if (s) {
          setBankName(s.bankName || "BCA");
          setBankAccountNumber(s.bankAccountNumber || "");
          setBankAccountName(s.bankAccountName || "");
          setPaymentInstruction(s.paymentInstruction || "");
        }
      }
    } finally {
      setRefreshing(false);
    }
  };

  const handleToggleRole = async (target: AdminUserRow) => {
    const nextRole = target.role === "ADMIN" ? "PARTNER" : "ADMIN";
    const res = await fetch(`/api/users/${target.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: nextRole }),
    });
    if (res.ok) {
      await loadAll();
    } else {
      const data = await res.json();
      alert(data.error || "Gagal mengubah role");
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingUser(true);
    setUserFormMsg("");
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName,
          email: newEmail,
          password: newPassword,
          role: newRole,
          companyName: newCompany,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setUserFormMsg(data.error || "Gagal membuat akun");
        return;
      }
      setNewName("");
      setNewEmail("");
      setNewPassword("");
      setNewCompany("");
      setUserFormMsg(`Akun ${data.user.email} (${data.user.role}) berhasil dibuat!`);
      await loadAll();
    } finally {
      setCreatingUser(false);
    }
  };

  useEffect(() => {
    const init = async () => {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        const data = await res.json();
        setUser(data.user || null);
        if (data.user?.role === "ADMIN") {
          await loadAll();
        }
      } finally {
        setLoadingAuth(false);
      }
    };
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateProperty = async (id: string, payload: Record<string, unknown>) => {
    await fetch(`/api/properties/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    await loadAll();
  };

  const handleSaveBankSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBank(true);
    setBankMsg("");
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bankName,
          bankAccountNumber,
          bankAccountName,
          paymentInstruction,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBankMsg(data.error || "Gagal menyimpan rekening");
        return;
      }
      setBankMsg("Rekening pembayaran J-Tara berhasil diperbarui!");
      setTimeout(() => setBankMsg(""), 3000);
    } finally {
      setSavingBank(false);
    }
  };

  const markInvoicePaid = async (id: string) => {
    await fetch(`/api/invoices/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "MARK_PAID" }),
    });
    await loadAll();
  };

  if (loadingAuth) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center text-slate-500">
        Memuat Dashboard Admin J-Tara...
      </div>
    );
  }

  if (!user || user.role !== "ADMIN") {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm">
          <ShieldCheck className="w-12 h-12 text-amber-600 mx-auto mb-3" />
          <h1 className="text-2xl font-extrabold text-slate-900">
            Khusus Admin J-Tara
          </h1>
          <p className="text-sm text-slate-600 mt-2">
            Silakan masuk menggunakan akun yang memiliki akses{" "}
            <strong>ADMIN</strong> J-Tara di halaman login.
          </p>
          <Link
            href="/login"
            className="inline-flex items-center gap-2 mt-6 px-6 py-3 rounded-xl bg-[#1D63B8] hover:bg-[#16509A] text-white font-bold text-sm"
          >
            Ke Halaman Login
          </Link>
        </div>
      </div>
    );
  }

  const pendingProps = properties.filter((p) => p.status === "PENDING").length;
  const pendingInvoices = invoices.filter((i) => i.status !== "PAID").length;
  const paidRevenue = invoices
    .filter((i) => i.status === "PAID")
    .reduce((sum, i) => sum + i.amount, 0);
  const outstandingRevenue = invoices
    .filter((i) => i.status !== "PAID")
    .reduce((sum, i) => sum + i.amount, 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-amber-700">
            Panel Manajemen Platform
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Dashboard Admin J-Tara
          </h1>
          <p className="text-sm text-slate-500">
            Verifikasi iklan properti, pantau semua kode referral, dan kelola komisi OTA.
          </p>
        </div>
        <button
          onClick={loadAll}
          className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-2 self-start cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
          Segarkan Data
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs font-semibold text-slate-500">
            Total Properti ({pendingProps} Pending)
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">
            {properties.length}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs font-semibold text-slate-500">Total Klik Referral</div>
          <div className="text-2xl font-extrabold text-[#1D63B8] mt-1">
            {referrals.length}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs font-semibold text-slate-500">
            Komisi OTA Lunas (PAID)
          </div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-1">
            {formatIDR(paidRevenue)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs font-semibold text-slate-500">
            Piutang OTA Berjalan
          </div>
          <div className="text-2xl font-extrabold text-amber-600 mt-1">
            {formatIDR(outstandingRevenue)}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto">
        {[
          { id: "properties", label: "Verifikasi Properti", icon: Building2, count: pendingProps },
          { id: "referrals", label: "Semua Referral", icon: Tag, count: 0 },
          { id: "invoices", label: "Tagihan OTA", icon: Receipt, count: pendingInvoices },
          { id: "users", label: "Kelola User & Role", icon: Users, count: 0 },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id as typeof tab)}
              className={`px-4 py-3 text-sm font-bold flex items-center gap-2 border-b-2 whitespace-nowrap cursor-pointer ${
                active
                  ? "border-[#1D63B8] text-[#1D63B8]"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
              {item.count > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[11px] bg-amber-100 text-amber-800">
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: PROPERTIES */}
      {tab === "properties" && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3 font-bold">Properti</th>
                  <th className="px-4 py-3 font-bold">Partner</th>
                  <th className="px-4 py-3 font-bold">Tarif OTA</th>
                  <th className="px-4 py-3 font-bold">Status</th>
                  <th className="px-4 py-3 font-bold text-right">Aksi Admin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {properties.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      <div className="font-bold text-slate-900">{p.name}</div>
                      <div className="text-slate-500">
                        {p.category} • {p.city} • Mulai {formatIDR(p.priceFrom)}{getPriceUnitShort(p.category)}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-800">
                        {p.owner.companyName || p.owner.name}
                      </div>
                      <div className="text-slate-400">{p.owner.email}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="font-bold text-amber-700">
                        {p.otaCommissionType === "PERCENTAGE"
                          ? `${p.otaCommissionRate}%`
                          : formatIDR(p.otaCommissionRate)}
                      </span>
                      <div className="text-[10px] text-slate-400">
                        {p._count.referrals} klik referral
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold ${
                          p.status === "APPROVED"
                            ? "bg-emerald-100 text-emerald-800"
                            : p.status === "PENDING"
                            ? "bg-amber-100 text-amber-800"
                            : p.status === "TAKEDOWN"
                            ? "bg-slate-200 text-slate-700"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right space-x-1.5">
                      {p.status === "PENDING" && (
                        <>
                          <button
                            onClick={() => updateProperty(p.id, { status: "APPROVED" })}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Setujui
                          </button>
                          <button
                            onClick={() => updateProperty(p.id, { status: "REJECTED" })}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Tolak
                          </button>
                        </>
                      )}
                      {p.status === "APPROVED" && (
                        <>
                          <button
                            onClick={() => updateProperty(p.id, { featured: !p.featured })}
                            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                              p.featured
                                ? "bg-amber-50 border-amber-300 text-amber-700"
                                : "border-slate-200 text-slate-500"
                            }`}
                            title="Jadikan Pilihan J-Tara"
                          >
                            <Star className="w-3.5 h-3.5" />
                            {p.featured ? "Featured" : "Biasa"}
                          </button>
                          <button
                            onClick={() => updateProperty(p.id, { status: "TAKEDOWN" })}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                            title="Turunkan iklan sementara"
                          >
                            Takedown
                          </button>
                        </>
                      )}
                      {(p.status === "REJECTED" || p.status === "TAKEDOWN") && (
                        <button
                          onClick={() => updateProperty(p.id, { status: "APPROVED" })}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />{" "}
                          {p.status === "TAKEDOWN" ? "Tayangkan" : "Setujui Ulang"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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
                  <th className="px-4 py-3 font-bold">Properti</th>
                  <th className="px-4 py-3 font-bold">Tamu &amp; Channel</th>
                  <th className="px-4 py-3 font-bold">Komisi OTA</th>
                  <th className="px-4 py-3 font-bold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {referrals.map((ref) => (
                  <tr key={ref.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      <span className="font-mono font-extrabold text-[#1D63B8] bg-[#EDF4FC] px-2 py-1 rounded">
                        {ref.code}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-bold text-slate-900">{ref.property.name}</div>
                      <div className="text-slate-500">{ref.property.city}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-800">
                        {ref.guestName || "Tamu J-Tara"} ({ref.channel})
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {ref.webhookStatus}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-bold text-slate-900">
                      {formatIDR(ref.finalCommission ?? ref.estimatedCommission)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold ${
                          ref.status === "PAID"
                            ? "bg-emerald-100 text-emerald-800"
                            : ref.status === "BOOKING_CONFIRMED"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-sky-100 text-sky-800"
                        }`}
                      >
                        {ref.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: INVOICES + BANK SETTINGS */}
      {tab === "invoices" && (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveBankSettings}
            className="bg-white rounded-2xl border border-blue-200 p-5 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Landmark className="w-5 h-5 text-[#1D63B8]" />
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900">
                    Pengaturan Rekening Pembayaran J-Tara
                  </h2>
                  <p className="text-xs text-slate-500">
                    Rekening ini akan otomatis ditampilkan ke semua Partner saat mereka
                    membayar tagihan komisi OTA.
                  </p>
                </div>
              </div>
              <button
                type="submit"
                disabled={savingBank}
                className="px-4 py-2 rounded-xl bg-[#1D63B8] hover:bg-[#16509A] text-white text-xs font-bold self-start sm:self-auto cursor-pointer"
              >
                {savingBank ? "Menyimpan..." : "Simpan Rekening"}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nama Bank
                </label>
                <input
                  type="text"
                  required
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="cth: BCA / Mandiri / BRI"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nomor Rekening
                </label>
                <input
                  type="text"
                  required
                  value={bankAccountNumber}
                  onChange={(e) => setBankAccountNumber(e.target.value)}
                  placeholder="8810-2233-44"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Atas Nama
                </label>
                <input
                  type="text"
                  required
                  value={bankAccountName}
                  onChange={(e) => setBankAccountName(e.target.value)}
                  placeholder="PT J-Tara Digital Hospitality"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Instruksi Tambahan (Opsional)
                </label>
                <input
                  type="text"
                  value={paymentInstruction}
                  onChange={(e) => setPaymentInstruction(e.target.value)}
                  placeholder="cth: Tulis nomor invoice di berita TF"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>
            </div>

            {bankMsg && (
              <div className="p-2.5 rounded-xl bg-[#EDF4FC] text-[#1D63B8] text-xs font-semibold">
                {bankMsg}
              </div>
            )}
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3 font-bold">Invoice</th>
                    <th className="px-4 py-3 font-bold">Properti &amp; Partner</th>
                    <th className="px-4 py-3 font-bold">Total OTA</th>
                    <th className="px-4 py-3 font-bold">Pembayaran &amp; Bukti TF</th>
                    <th className="px-4 py-3 font-bold">Status</th>
                    <th className="px-4 py-3 font-bold text-right">Aksi Admin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5">
                        <div className="font-mono font-bold text-slate-900">
                          {inv.invoiceNumber}
                        </div>
                        <div className="text-[10px] font-semibold text-[#1D63B8] mt-0.5">
                          {inv.referrals && inv.referrals.length > 1
                            ? `${inv.referrals.length} Booking Digabung:`
                            : "1 Booking:"}
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono max-w-[200px] truncate">
                          {inv.referrals && inv.referrals.length > 0
                            ? inv.referrals.map((r) => r.code).join(", ")
                            : inv.referral.code}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-slate-900">{inv.property.name}</div>
                        <div className="text-slate-500">
                          {inv.property.owner.companyName || inv.property.owner.name}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-extrabold text-amber-700 text-sm">
                        {formatIDR(inv.amount)}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600 space-y-1">
                        <div>{inv.paymentMethod || "-"}</div>
                        <div className="text-[10px] text-slate-400">
                          {inv.paymentNote || ""}
                        </div>
                        {inv.paymentProofUrl && (
                          <button
                            type="button"
                            onClick={() => setPreviewProofUrl(inv.paymentProofUrl!)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#EDF4FC] hover:bg-blue-100 text-[#1D63B8] text-[11px] font-bold cursor-pointer"
                          >
                            <ImageIcon className="w-3.5 h-3.5" />
                            Lihat Bukti TF
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold ${
                            inv.status === "PAID"
                              ? "bg-emerald-100 text-emerald-800"
                              : inv.status === "VERIFYING"
                              ? "bg-sky-100 text-sky-800"
                              : "bg-rose-100 text-rose-800"
                          }`}
                        >
                          {inv.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {inv.status !== "PAID" && (
                          <button
                            onClick={() => markInvoicePaid(inv.id)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] cursor-pointer"
                          >
                            Verifikasi Lunas (PAID)
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal Preview Bukti Transfer */}
      {previewProofUrl && (
        <div
          onClick={() => setPreviewProofUrl(null)}
          className="fixed inset-0 !mt-0 z-50 bg-slate-900/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-lg w-full p-4 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-slate-900 text-sm">
                Bukti Transfer Pembayaran OTA
              </h3>
              <button
                type="button"
                onClick={() => setPreviewProofUrl(null)}
                className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold cursor-pointer"
              >
                Tutup
              </button>
            </div>
            <img
              src={previewProofUrl}
              alt="Bukti Transfer"
              className="w-full max-h-[70vh] object-contain rounded-xl bg-slate-50 border border-slate-200"
            />
          </div>
        </div>
      )}

      {/* TAB 4: USERS & ROLE MANAGEMENT */}
      {tab === "users" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleCreateUser}
            className="bg-white rounded-2xl border border-blue-200 p-5 space-y-3.5 h-fit"
          >
            <div className="flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-[#1D63B8]" />
              <h2 className="font-extrabold text-slate-900 text-base">
                Tambah Akun Admin / Partner
              </h2>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Nama Lengkap *
              </label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Nama user"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Email *
              </label>
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="user@jtara.id"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Password *
              </label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Role Akses
                </label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as "ADMIN" | "PARTNER")}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold"
                >
                  <option value="ADMIN">ADMIN</option>
                  <option value="PARTNER">PARTNER</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Perusahaan
                </label>
                <input
                  type="text"
                  value={newCompany}
                  onChange={(e) => setNewCompany(e.target.value)}
                  placeholder="Opsional"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>
            {userFormMsg && (
              <div className="p-2.5 rounded-xl bg-[#EDF4FC] text-[#1D63B8] text-xs font-semibold">
                {userFormMsg}
              </div>
            )}
            <button
              type="submit"
              disabled={creatingUser}
              className="w-full py-2.5 rounded-xl bg-[#1D63B8] hover:bg-[#16509A] text-white font-bold text-xs cursor-pointer"
            >
              {creatingUser ? "Menyimpan..." : "Buat Akun Baru"}
            </button>
          </form>

          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3 font-bold">Pengguna</th>
                    <th className="px-4 py-3 font-bold">Perusahaan</th>
                    <th className="px-4 py-3 font-bold">Properti</th>
                    <th className="px-4 py-3 font-bold">Role</th>
                    <th className="px-4 py-3 font-bold text-right">Ubah Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-slate-900">{u.name}</div>
                        <div className="text-slate-500">{u.email}</div>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">
                        {u.companyName || "-"}
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-slate-700">
                        {u._count.properties}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold ${
                            u.role === "ADMIN"
                              ? "bg-[#EDF4FC] text-[#1D63B8]"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {u.role}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {u.id !== user.id ? (
                          <button
                            onClick={() => handleToggleRole(u)}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-[#EDF4FC] hover:text-[#1D63B8] text-slate-700 font-bold text-[11px] cursor-pointer"
                          >
                            Jadikan {u.role === "ADMIN" ? "PARTNER" : "ADMIN"}
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400 font-semibold">
                            Akun Anda
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
