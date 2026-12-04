"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Crosshair, Loader2, MapPin, Search } from "lucide-react";

interface MapPinPickerProps {
  latitude: number | null;
  longitude: number | null;
  defaultQuery?: string;
  onChange: (lat: number, lng: number) => void;
}

const DEFAULT_CENTER: [number, number] = [-7.7956, 110.3695]; // Yogyakarta

function createPinIcon() {
  return L.divIcon({
    className: "jtara-map-pin",
    html: `<div style="position:relative;width:32px;height:40px;display:flex;align-items:center;justify-content:center;">
      <svg width="32" height="40" viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 3px 5px rgba(15,42,71,0.35));">
        <path d="M16 0C7.163 0 0 7.163 0 16C0 27.2 16 40 16 40C16 40 32 27.2 32 16C32 7.163 24.837 0 16 0Z" fill="#E11D48"/>
        <circle cx="16" cy="15.5" r="6" fill="white"/>
      </svg>
    </div>`,
    iconSize: [32, 40],
    iconAnchor: [16, 40],
  });
}

export default function MapPinPicker({
  latitude,
  longitude,
  defaultQuery = "",
  onChange,
}: MapPinPickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [searchQuery, setSearchQuery] = useState(defaultQuery);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  const hasCoords =
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter: [number, number] = hasCoords
      ? [latitude, longitude]
      : DEFAULT_CENTER;

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: hasCoords ? 15 : 12,
      zoomControl: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const placeOrMoveMarker = (lat: number, lng: number, emit = true) => {
      const roundedLat = Number(lat.toFixed(6));
      const roundedLng = Number(lng.toFixed(6));

      if (!markerRef.current) {
        const marker = L.marker([roundedLat, roundedLng], {
          draggable: true,
          icon: createPinIcon(),
        }).addTo(map);

        marker.on("dragend", () => {
          const pos = marker.getLatLng();
          onChangeRef.current(
            Number(pos.lat.toFixed(6)),
            Number(pos.lng.toFixed(6))
          );
        });

        markerRef.current = marker;
      } else {
        markerRef.current.setLatLng([roundedLat, roundedLng]);
      }

      if (emit) {
        onChangeRef.current(roundedLat, roundedLng);
      }
    };

    if (hasCoords) {
      placeOrMoveMarker(latitude, longitude, false);
    }

    map.on("click", (e: L.LeafletMouseEvent) => {
      placeOrMoveMarker(e.latlng.lat, e.latlng.lng, true);
      setStatusMsg("");
    });

    mapRef.current = map;

    // Ensure proper sizing if rendered inside animated/conditional container
    const resizeTimer = setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync external lat/lng changes to map marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !hasCoords) return;

    const currentPos = markerRef.current?.getLatLng();
    const isSame =
      currentPos &&
      Math.abs(currentPos.lat - latitude) < 0.000001 &&
      Math.abs(currentPos.lng - longitude) < 0.000001;

    if (isSame) return;

    if (!markerRef.current) {
      const marker = L.marker([latitude, longitude], {
        draggable: true,
        icon: createPinIcon(),
      }).addTo(map);
      marker.on("dragend", () => {
        const pos = marker.getLatLng();
        onChangeRef.current(
          Number(pos.lat.toFixed(6)),
          Number(pos.lng.toFixed(6))
        );
      });
      markerRef.current = marker;
    } else {
      markerRef.current.setLatLng([latitude, longitude]);
    }

    map.setView([latitude, longitude], Math.max(map.getZoom(), 15), {
      animate: true,
    });
  }, [latitude, longitude, hasCoords]);

  const handleSearchLocation = async () => {
    const q = searchQuery.trim();
    if (!q) return;
    setSearching(true);
    setStatusMsg("");
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`
      );
      const results = await res.json();
      if (Array.isArray(results) && results.length > 0) {
        const lat = Number(Number(results[0].lat).toFixed(6));
        const lng = Number(Number(results[0].lon).toFixed(6));
        onChange(lat, lng);
        setStatusMsg(`Titik ditemukan: ${results[0].display_name}`);
      } else {
        setStatusMsg("Lokasi tidak ditemukan. Coba ketik nama jalan/kecamatan atau klik langsung di peta.");
      }
    } catch {
      setStatusMsg("Gagal mencari lokasi. Anda tetap bisa klik langsung di peta untuk menaruh pin.");
    } finally {
      setSearching(false);
    }
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setStatusMsg("Browser tidak mendukung deteksi lokasi otomatis.");
      return;
    }
    setLocating(true);
    setStatusMsg("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        onChange(lat, lng);
        setLocating(false);
      },
      () => {
        setStatusMsg("Izin lokasi ditolak. Silakan klik langsung di peta untuk menentukan titik.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="flex-1 flex gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleSearchLocation();
                }
              }}
              placeholder="Cari lokasi di peta (cth: Prawirotaman Yogyakarta, Ubud Bali)..."
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#1D63B8]"
            />
          </div>
          <button
            type="button"
            onClick={handleSearchLocation}
            disabled={searching}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-60"
          >
            {searching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
            Cari Peta
          </button>
        </div>
        <button
          type="button"
          onClick={handleUseMyLocation}
          disabled={locating}
          className="px-3 py-2 rounded-xl border border-[#1D63B8]/30 bg-[#EDF4FC] hover:bg-[#dceafb] text-[#1D63B8] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-60"
        >
          {locating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Crosshair className="w-3.5 h-3.5" />}
          Lokasi Saya
        </button>
      </div>

      <div className="relative rounded-xl overflow-hidden border border-slate-300 bg-slate-100">
        <div ref={containerRef} className="w-full h-64 sm:h-72 z-0" />
        <div className="px-3 py-1.5 bg-white/95 border-t border-slate-200 flex items-center justify-between gap-2 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-rose-600 shrink-0" />
            <span>
              <strong>Klik di peta</strong> atau <strong>geser pin merah</strong> untuk menentukan titik lokasi properti.
            </span>
          </span>
          {hasCoords && (
            <span className="font-mono font-semibold text-[#1D63B8] shrink-0">
              {latitude.toFixed(5)}, {longitude.toFixed(5)}
            </span>
          )}
        </div>
      </div>

      {statusMsg && (
        <p className="text-[11px] text-slate-600">{statusMsg}</p>
      )}
    </div>
  );
}
