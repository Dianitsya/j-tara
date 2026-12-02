/**
 * J-TARA Affiliate & OTA Referral Tracking Script
 * Pasang di <head> web properti / PMS Anda:
 * <script src="http://localhost:3000/jtara-affiliate.js" data-jtara-origin="http://localhost:3000"></script>
 *
 * Saat pembayaran tamu sukses / PAID, panggil:
 * window.JTara.confirmBooking({ bookingAmount: 2695692, pmsBookingId: "BK-20261202O0ND", guestName: "Vinul" });
 */
(function () {
  var STORAGE_KEY = "jtara_referral_code";
  var EXPIRY_KEY = "jtara_referral_exp";
  var TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 hari

  var currentScript = document.currentScript;
  var origin =
    (currentScript && currentScript.getAttribute("data-jtara-origin")) ||
    "http://localhost:3000";

  // 1. Otomatis tangkap ?ref=JTARA-XXXXXX dari URL
  try {
    var params = new URLSearchParams(window.location.search);
    var ref = params.get("ref");
    if (ref && ref.toUpperCase().indexOf("JTARA-") === 0) {
      var cleanRef = ref.trim().toUpperCase();
      localStorage.setItem(STORAGE_KEY, cleanRef);
      localStorage.setItem(EXPIRY_KEY, String(Date.now() + TTL_MS));
      document.cookie =
        "jtara_ref=" +
        encodeURIComponent(cleanRef) +
        "; path=/; max-age=" +
        30 * 24 * 60 * 60;
    }
  } catch (e) {
    // ignore storage errors
  }

  function getReferralCode() {
    try {
      var exp = Number(localStorage.getItem(EXPIRY_KEY) || "0");
      if (exp && Date.now() > exp) {
        localStorage.removeItem(STORAGE_KEY);
        localStorage.removeItem(EXPIRY_KEY);
        return null;
      }
      return localStorage.getItem(STORAGE_KEY);
    } catch (e) {
      return null;
    }
  }

  function confirmBooking(options) {
    var opts = options || {};
    var code = opts.referralCode || getReferralCode();
    if (!code) {
      return Promise.resolve({ skipped: true, reason: "Tidak ada kode referral J-Tara" });
    }

    return fetch(origin.replace(/\/$/, "") + "/api/webhooks/pms-confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        referralCode: code,
        bookingAmount: Number(opts.bookingAmount) || 0,
        pmsBookingId: opts.pmsBookingId || undefined,
        guestName: opts.guestName || undefined,
      }),
    })
      .then(function (res) {
        return res.json();
      })
      .then(function (data) {
        if (data && data.ok) {
          try {
            localStorage.removeItem(STORAGE_KEY);
            localStorage.removeItem(EXPIRY_KEY);
          } catch (e) {}
        }
        return data;
      });
  }

  window.JTara = {
    getReferralCode: getReferralCode,
    confirmBooking: confirmBooking,
  };
})();
