"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Bell,
  Building2,
  CheckCheck,
  LogIn,
  LogOut,
  Menu,
  ShieldCheck,
  User as UserIcon,
  X,
} from "lucide-react";

interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
  companyName?: string | null;
}

interface NotifItem {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

export function JTaraLogo({ inverted = false }: { inverted?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div
        className={`w-10 h-10 rounded-full flex items-center justify-center shadow-sm shrink-0 ${
          inverted ? "bg-white text-[#1D63B8]" : "bg-[#1D63B8] text-white"
        }`}
      >
        {/* 4-point Compass Star matching J-TARA TRAVEL reference */}
        <svg
          viewBox="0 0 24 24"
          className="w-6 h-6"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M12 2.5L14.3 9.7L21.5 12L14.3 14.3L12 21.5L9.7 14.3L2.5 12L9.7 9.7L12 2.5Z" />
        </svg>
      </div>
      <div className="leading-none">
        <div
          className={`text-xl font-extrabold tracking-tight ${
            inverted ? "text-white" : "text-[#1D63B8]"
          }`}
        >
          J-TARA
        </div>
        <div
          className={`text-[10px] font-semibold uppercase tracking-[0.22em] mt-0.5 ${
            inverted ? "text-blue-200" : "text-slate-500"
          }`}
        >
          TRAVEL
        </div>
      </div>
    </div>
  );
}

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [unread, setUnread] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifs, setNotifs] = useState<NotifItem[]>([]);
  const [loadingNotifs, setLoadingNotifs] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const fetchMe = async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
        setUnread(data.unreadNotifications || 0);
      }
    } catch {
      // ignore
    }
  };

  const handleToggleNotif = async () => {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next) {
      setLoadingNotifs(true);
      try {
        const res = await fetch("/api/notifications", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          setNotifs(data.notifications || []);
        }
        if (unread > 0) {
          await fetch("/api/notifications", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ markAllRead: true }),
          });
          setUnread(0);
        }
      } finally {
        setLoadingNotifs(false);
      }
    }
  };

  useEffect(() => {
    fetchMe();
    setMobileOpen(false);
    setNotifOpen(false);
  }, [pathname]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setUnread(0);
    router.push("/");
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        <Link href="/" className="shrink-0">
          <JTaraLogo />
        </Link>

        {/* Center/Right actions matching reference */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <Link
            href="/#cari-tempat"
            className="px-4 py-1.5 rounded-full border border-slate-200 bg-white hover:border-[#1D63B8] hover:text-[#1D63B8] text-slate-800 text-xs sm:text-sm font-semibold shadow-2xs transition-colors"
          >
            Cari tempat
          </Link>

          <nav className="hidden md:flex items-center gap-1 ml-1">
            {(!user || user.role === "PARTNER") && (
              <Link
                href="/partner"
                className={`px-3.5 py-2 rounded-full text-sm font-semibold flex items-center gap-1.5 transition-colors ${
                  pathname.startsWith("/partner")
                    ? "bg-[#EDF4FC] text-[#1D63B8]"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Building2 className="w-4 h-4" />
                {user ? "Portal Partner" : "Pasang Iklan"}
              </Link>
            )}
            {user?.role === "ADMIN" && (
              <Link
                href="/admin"
                className={`px-3.5 py-2 rounded-full text-sm font-semibold flex items-center gap-1.5 transition-colors ${
                  pathname.startsWith("/admin")
                    ? "bg-[#EDF4FC] text-[#1D63B8]"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                Dashboard Admin
              </Link>
            )}
          </nav>

          {user ? (
            <div className="hidden md:flex items-center gap-2 relative">
              <button
                type="button"
                onClick={handleToggleNotif}
                className="relative p-2 rounded-full text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                title="Notifikasi"
              >
                <Bell className="w-5 h-5" />
                {unread > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {unread}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-12 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden z-50">
                  <div className="px-4 py-3 bg-[#F7FAFE] border-b border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Bell className="w-4 h-4 text-[#1D63B8]" />
                      <span className="text-xs font-extrabold text-slate-900">
                        Notifikasi
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                        <CheckCheck className="w-3.5 h-3.5" />
                        Semua dibaca
                      </span>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="p-1 rounded-lg hover:bg-slate-200 text-slate-500 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {loadingNotifs ? (
                      <div className="p-6 text-center text-xs text-slate-400">
                        Memuat notifikasi...
                      </div>
                    ) : notifs.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-400">
                        Belum ada notifikasi.
                      </div>
                    ) : (
                      notifs.slice(0, 15).map((n) => (
                        <div
                          key={n.id}
                          className={`p-3.5 text-xs ${
                            n.isRead ? "bg-white" : "bg-[#EDF4FC]/60"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-bold text-slate-900 leading-snug">
                              {n.title}
                            </span>
                            {!n.isRead && (
                              <span className="w-2 h-2 rounded-full bg-[#1D63B8] shrink-0 mt-1" />
                            )}
                          </div>
                          <p className="text-slate-600 mt-1 leading-relaxed">
                            {n.message}
                          </p>
                          <div className="text-[10px] text-slate-400 mt-1.5">
                            {new Date(n.createdAt).toLocaleString("id-ID")}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#EDF4FC] text-xs">
                <UserIcon className="w-3.5 h-3.5 text-[#1D63B8]" />
                <span className="font-semibold text-slate-800 max-w-[110px] truncate">
                  {user.name}
                </span>
                <span className="px-1.5 py-0.5 rounded-full bg-[#1D63B8] text-white text-[10px] font-bold">
                  {user.role}
                </span>
              </div>
              <button
                onClick={handleLogout}
                className="p-2 rounded-full text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer"
                title="Keluar"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="hidden md:inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1D63B8] hover:bg-[#16509A] text-white text-sm font-semibold shadow-sm transition-colors"
            >
              <LogIn className="w-4 h-4" />
              Masuk
            </Link>
          )}

          {/* Hamburger Menu Button (visible on mobile & matching reference) */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-lg text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-white border-t border-slate-200 px-4 py-4 space-y-2 shadow-lg">
          <Link
            href="/"
            className="block px-3.5 py-2.5 rounded-xl text-sm font-semibold text-slate-800 hover:bg-[#EDF4FC] hover:text-[#1D63B8]"
          >
            Jelajah Properti
          </Link>
          {(!user || user.role === "PARTNER") && (
            <Link
              href="/partner"
              className="block px-3.5 py-2.5 rounded-xl text-sm font-semibold text-slate-800 hover:bg-[#EDF4FC] hover:text-[#1D63B8]"
            >
              {user ? "Portal Partner" : "Pasang Iklan Properti"}
            </Link>
          )}
          {user?.role === "ADMIN" && (
            <Link
              href="/admin"
              className="block px-3.5 py-2.5 rounded-xl text-sm font-semibold text-slate-800 hover:bg-[#EDF4FC] hover:text-[#1D63B8]"
            >
              Dashboard Admin J-Tara
            </Link>
          )}
          <div className="pt-2 border-t border-slate-100">
            {user ? (
              <div className="flex items-center justify-between px-3 py-2">
                <div className="text-xs">
                  <div className="font-bold text-slate-900">{user.name}</div>
                  <div className="text-slate-500">{user.role}</div>
                </div>
                <button
                  onClick={handleLogout}
                  className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-bold cursor-pointer"
                >
                  Keluar
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="block text-center py-2.5 rounded-xl bg-[#1D63B8] text-white text-sm font-bold"
              >
                Masuk / Daftar Partner
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
