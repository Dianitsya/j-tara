"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  MessageCircle,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";
import { isFnbCategory } from "@/lib/utils";

export interface PropertySummary {
  id: string;
  name: string;
  category?: string;
  city: string;
  priceFrom: number;
  bookingUrl?: string | null;
  whatsappNumber?: string | null;
  otaCommissionType: string;
  otaCommissionRate: number;
}

interface ReferralModalProps {
  property: PropertySummary | null;
  onClose: () => void;
}

interface TrackResult {
  referral: {
    id: string;
    code: string;
    channel: string;
    webhookDelivered: boolean;
    webhookStatus: string;
  };
  targetUrl: string;
  commissionInfo: {
    type: string;
    rate: number;
    estimatedCommission: number;
  };
}

export default function ReferralModal({ property, onClose }: ReferralModalProps) {
  const isFnb = isFnbCategory(property?.category);
  const [channel, setChannel] = useState<"WEBSITE_PMS" | "WHATSAPP">(
    property?.bookingUrl ? "WEBSITE_PMS" : "WHATSAPP"
  );
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [checkInDate, setCheckInDate] = useState("");
  const [visitTime, setVisitTime] = useState("19:00");
  const [nights, setNights] = useState(1);
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<TrackResult | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!property) return;
    const fnb = isFnbCategory(property.category);
    setChannel(fnb ? "WHATSAPP" : property.bookingUrl ? "WEBSITE_PMS" : "WHATSAPP");
    setNights(fnb ? 2 : 1);
    setVisitTime("19:00");
    setNotes("");
    setError("");
    setResult(null);
    setCopied(false);
  }, [property]);

  if (!property) return null;

  const handleGenerateReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/referrals/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId: property.id,
          channel,
          guestName: guestName || undefined,
          guestPhone: guestPhone || undefined,
          checkInDate: checkInDate || undefined,
          visitTime: isFnb ? visitTime || undefined : undefined,
          nights,
          notes: isFnb && notes.trim() ? notes.trim() : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal memproses referral");
        return;
      }
      setResult(data);
    } catch {
      setError("Terjadi kesalahan jaringan");
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (!result) return;
    navigator.clipboard.writeText(result.referral.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 bg-gradient-to-r from-[#0F2A47] to-[#1D63B8] text-white flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-200">
              J-TARA Verified Referral
            </p>
            <h3 className="text-lg font-bold leading-snug">{property.name}</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/15 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {!result ? (
            <form onSubmit={handleGenerateReferral} className="space-y-4">
              <div className="p-3.5 rounded-xl bg-[#EDF4FC] border border-blue-200/70 text-xs text-[#0F2A47] flex gap-2.5">
                <Sparkles className="w-4 h-4 text-[#1D63B8] shrink-0 mt-0.5" />
                <p>
                  {isFnb ? (
                    <>
                      J-Tara akan membuat <strong>Kode Referral / Reservasi</strong>{" "}
                      unik sebelum mengarahkan Anda ke{" "}
                      <strong>{property.name}</strong>, agar kunjungan/reservasi
                      meja Anda tercatat dari J-Tara.
                    </>
                  ) : (
                    <>
                      J-Tara akan membuat <strong>Kode Referral unik</strong> secara
                      otomatis sebelum mengarahkan Anda ke properti, agar reservasi
                      Anda terverifikasi sebagai tamu dari J-Tara.
                    </>
                  )}
                </p>
              </div>

              {isFnb ? (
                <div className="p-3 rounded-xl border border-emerald-600 bg-emerald-50/70 flex items-center gap-3">
                  <MessageCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      Reservasi via WhatsApp Resmi
                    </div>
                    <div className="text-[11px] text-slate-600">
                      Chat WhatsApp otomatis berisi kode referral, tanggal/jam kunjungan &amp; jumlah tamu.
                    </div>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-2">
                    Pilih Tujuan Kontak / Reservasi
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    {property.bookingUrl && (
                      <button
                        type="button"
                        onClick={() => setChannel("WEBSITE_PMS")}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          channel === "WEBSITE_PMS"
                            ? "border-[#1D63B8] bg-[#EDF4FC] ring-2 ring-[#1D63B8]/20"
                            : "border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        <Globe className="w-5 h-5 text-[#1D63B8] mb-1" />
                        <div className="text-sm font-bold text-slate-900">
                          Website / PMS
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Redirect otomatis dengan ?ref=JTARA
                        </div>
                      </button>
                    )}
                    {property.whatsappNumber && (
                      <button
                        type="button"
                        onClick={() => setChannel("WHATSAPP")}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          channel === "WHATSAPP"
                            ? "border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-600/20"
                            : "border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        <MessageCircle className="w-5 h-5 text-emerald-600 mb-1" />
                        <div className="text-sm font-bold text-slate-900">
                          WhatsApp Properti
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Chat otomatis berisi kode referral
                        </div>
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Anda (Opsional)
                  </label>
                  <input
                    type="text"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="cth: Budi Santoso"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    No. HP / WA (Opsional)
                  </label>
                  <input
                    type="text"
                    value={guestPhone}
                    onChange={(e) => setGuestPhone(e.target.value)}
                    placeholder="0812xxxx"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>

              {isFnb ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Tanggal Kunjungan
                      </label>
                      <input
                        type="date"
                        value={checkInDate}
                        onChange={(e) => setCheckInDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Jam Kunjungan
                      </label>
                      <input
                        type="time"
                        value={visitTime}
                        onChange={(e) => setVisitTime(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Jumlah Orang (Pax)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={nights}
                        onChange={(e) =>
                          setNights(Math.max(1, Number(e.target.value)))
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Catatan Reservasi (Opsional)
                    </label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="cth: Area outdoor, butuh colokan WFC, acara ulang tahun"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Rencana Check-in
                    </label>
                    <input
                      type="date"
                      value={checkInDate}
                      onChange={(e) => setCheckInDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Durasi (Malam)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={nights}
                      onChange={(e) =>
                        setNights(Math.max(1, Number(e.target.value)))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                </div>
              )}

              {error && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 rounded-xl bg-[#1D63B8] hover:bg-[#16509A] disabled:opacity-60 text-white font-bold text-sm shadow-md transition-colors cursor-pointer"
              >
                {loading
                  ? "Membuat Kode Referral & Mengirim Notifikasi..."
                  : isFnb
                    ? "Dapatkan Kode Reservasi & Lanjut"
                    : "Dapatkan Kode Referral & Lanjut ke Properti"}
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="p-5 rounded-2xl bg-[#EDF4FC] border border-blue-200 text-center">
                <p className="text-xs font-bold uppercase tracking-wider text-[#1D63B8] mb-1">
                  Kode Referensi J-TARA Anda Siap
                </p>
                <div className="flex items-center justify-center gap-2">
                  <span className="text-2xl font-extrabold tracking-widest text-slate-900 font-mono">
                    {result.referral.code}
                  </span>
                  <button
                    onClick={handleCopy}
                    className="p-2 rounded-lg bg-white border border-blue-200 hover:bg-blue-50 text-[#1D63B8] transition-colors cursor-pointer"
                    title="Salin kode referensi"
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-xs text-slate-600 mt-2">
                  Pihak <strong>{property.name}</strong> telah menerima info{" "}
                  {isFnb ? "rencana kunjungan / reservasi" : "rencana reservasi"}{" "}
                  Anda.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex gap-2.5">
                <ShieldAlert className="w-4 h-4 text-[#1D63B8] shrink-0 mt-0.5" />
                <p>
                  Klik tombol di bawah untuk langsung melanjutkan pemesanan di{" "}
                  <strong>
                    {result.referral.channel === "WEBSITE_PMS"
                      ? "website resmi properti"
                      : "WhatsApp resmi properti"}
                  </strong>
                  . Kode <strong>{result.referral.code}</strong> sudah otomatis
                  disertakan.
                </p>
              </div>

              <div className="flex gap-3">
                <a
                  href={result.targetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 py-3 px-4 rounded-xl bg-[#1D63B8] hover:bg-[#16509A] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md transition-colors"
                >
                  Lanjut ke{" "}
                  {result.referral.channel === "WEBSITE_PMS"
                    ? isFnb
                      ? "Website / Menu"
                      : "Website Properti"
                    : isFnb
                      ? "WhatsApp Resto / Kafe"
                      : "WhatsApp Properti"}
                  <ExternalLink className="w-4 h-4" />
                </a>
                <button
                  onClick={onClose}
                  className="px-4 py-3 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm hover:bg-slate-50 cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
