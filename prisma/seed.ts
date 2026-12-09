import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding J-Tara database...");

  const adminPassword = await bcrypt.hash("admin123", 10);
  const partnerPassword = await bcrypt.hash("partner123", 10);

  const admin = await prisma.user.upsert({
    where: { email: "admin@jtara.id" },
    update: {},
    create: {
      name: "Admin J-Tara",
      email: "admin@jtara.id",
      passwordHash: adminPassword,
      role: "ADMIN",
      phone: "628110000111",
      companyName: "PT J-Tara Digital Hospitality",
    },
  });

  const partner1 = await prisma.user.upsert({
    where: { email: "partner@nusavillas.id" },
    update: {},
    create: {
      name: "Budi Santoso",
      email: "partner@nusavillas.id",
      passwordHash: partnerPassword,
      role: "PARTNER",
      phone: "6281234567890",
      companyName: "Nusa Villas & Resorts",
    },
  });

  const partner2 = await prisma.user.upsert({
    where: { email: "owner@lembanghideaway.id" },
    update: {},
    create: {
      name: "Siti Rahmawati",
      email: "owner@lembanghideaway.id",
      passwordHash: partnerPassword,
      role: "PARTNER",
      phone: "6281398765432",
      companyName: "Lembang Hideaway Group",
    },
  });

  // Ensure sample Restoran & Kafe demo listings exist (idempotent)
  await prisma.property.upsert({
    where: { slug: "kopi-tara-roastery-bandung" },
    update: {},
    create: {
      ownerId: partner2.id,
      slug: "kopi-tara-roastery-bandung",
      name: "Kopi Tara Roastery & Space",
      category: "Kafe",
      city: "Dago, Bandung",
      address: "Jl. Ir. H. Juanda No. 142, Dago, Coblong, Bandung",
      latitude: -6.8832,
      longitude: 107.6145,
      nearbyPlaces: JSON.stringify([
        { name: "Taman Hutan Raya Ir. H. Djuanda", category: "Pantai / Alam", distance: "7 menit" },
        { name: "ITB Kampus Ganesha", category: "Kampus / Bisnis", distance: "6 menit" },
        { name: "Simpang Dago", category: "Transportasi", distance: "4 menit" },
      ]),
      description:
        "Kafe artisan dengan area garden rindang dan indoor AC yang nyaman untuk WFC maupun nongkrong sore. Menyajikan specialty single-origin Nusantara, pastry panggang harian, serta ruang meeting privat untuk tim kecil.\n\nJam Operasional: Setiap hari 07.30 – 22.30 WIB.",
      priceFrom: 45000,
      photos: JSON.stringify([
        "https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=1200&q=80",
        "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=1200&q=80",
        "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1200&q=80",
      ]),
      facilities: JSON.stringify([
        "WiFi Kencang / WFC",
        "Colokan Listrik",
        "Area Indoor AC",
        "Area Outdoor / Garden",
        "Musholla",
        "Halal",
        "Parkir Luas",
        "Reservasi Meja",
      ]),
      whatsappNumber: "6281398765432",
      otaCommissionType: "FLAT",
      otaCommissionRate: 15000,
      status: "APPROVED",
      featured: true,
    },
  });

  await prisma.property.upsert({
    where: { slug: "senja-bistro-nusantara-ubud" },
    update: {
      bookingUrl: null,
    },
    create: {
      ownerId: partner1.id,
      slug: "senja-bistro-nusantara-ubud",
      name: "Senja Bistro & Garden Ubud",
      category: "Restoran",
      city: "Ubud, Bali",
      address: "Jl. Monkey Forest No. 45, Ubud, Gianyar, Bali",
      latitude: -8.5137,
      longitude: 115.2611,
      nearbyPlaces: JSON.stringify([
        { name: "Sacred Monkey Forest", category: "Wisata", distance: "3 menit" },
        { name: "Ubud Art Market", category: "Belanja", distance: "5 menit" },
        { name: "Villa Amara Sanctuary Ubud", category: "Wisata", distance: "9 menit" },
      ]),
      description:
        "Restoran modern Nusantara dengan pemandangan taman tropis dan live acoustic setiap akhir pekan. Tersedia VIP Private Room untuk makan malam keluarga, gathering perusahaan, hingga paket dinner romantis.\n\nJam Operasional: Setiap hari 11.00 – 23.00 WITA.",
      priceFrom: 125000,
      photos: JSON.stringify([
        "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=80",
        "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1200&q=80",
        "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1200&q=80",
      ]),
      facilities: JSON.stringify([
        "Area Indoor AC",
        "Area Outdoor / Garden",
        "VIP / Private Room",
        "Live Music",
        "Vegetarian Friendly",
        "Parkir Luas",
        "Cocok untuk Acara / Meeting",
        "Reservasi Meja",
      ]),
      bookingUrl: null,
      whatsappNumber: "6281234567890",
      otaCommissionType: "PERCENTAGE",
      otaCommissionRate: 10,
      status: "APPROVED",
      featured: false,
    },
  });

  const existingProps = await prisma.property.count();
  if (existingProps > 2) {
    console.log("Database already seeded. Sample Resto & Kafe ensured.");
    return;
  }

  const prop1 = await prisma.property.create({
    data: {
      ownerId: partner1.id,
      slug: "villa-amara-ubud-bali",
      name: "Villa Amara Sanctuary Ubud",
      category: "Villa",
      city: "Ubud, Bali",
      address: "Jl. Raya Sanggingan No. 88, Ubud, Gianyar, Bali",
      latitude: -8.4979,
      longitude: 115.2528,
      nearbyPlaces: JSON.stringify([
        { name: "Campuhan Ridge Walk", category: "Wisata", distance: "5 menit" },
        { name: "Ubud Palace & Art Market", category: "Belanja", distance: "8 menit" },
        { name: "Museum Blanco Renaissance", category: "Wisata", distance: "4 menit" },
        { name: "Kawasan Kuliner Sanggingan", category: "Kuliner", distance: "3 menit" },
      ]),
      description:
        "Villa tropis privat dengan infinity pool menghadap lembah hijau Ubud. Dirancang untuk ketenangan maksimal dengan arsitektur kayu jati modern, dapur lengkap, dan layanan sarapan terapung.",
      priceFrom: 2450000,
      photos: JSON.stringify([
        "https://images.unsplash.com/photo-1582268611958-ebfd161ef9cf?auto=format&fit=crop&w=1200&q=80",
        "https://images.unsplash.com/photo-1540541338287-41700207dee6?auto=format&fit=crop&w=1200&q=80",
        "https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=1200&q=80",
      ]),
      facilities: JSON.stringify([
        "WiFi Gratis",
        "Kolam Renang",
        "AC",
        "Sarapan Gratis",
        "Dapur Lengkap",
        "View Alam / Gunung",
        "Smart TV / Netflix",
        "Antar-Jemput Bandara",
      ]),
      bookingUrl: "https://pms.nusavillas.id/book/villa-amara-ubud",
      whatsappNumber: "6281234567890",
      webhookUrl: "https://pms.nusavillas.id/api/webhooks/jtara",
      otaCommissionType: "PERCENTAGE",
      otaCommissionRate: 10,
      status: "APPROVED",
      featured: true,
    },
  });

  const prop2 = await prisma.property.create({
    data: {
      ownerId: partner2.id,
      slug: "pinewood-glamping-lembang",
      name: "Pinewood Ridge Glamping & Cabin",
      category: "Glamping",
      city: "Lembang, Bandung",
      address: "Jl. Maribaya Timur KM 6, Lembang, Bandung Barat",
      latitude: -6.8266,
      longitude: 107.6562,
      nearbyPlaces: JSON.stringify([
        { name: "The Lodge Maribaya", category: "Wisata", distance: "7 menit" },
        { name: "Air Terjun Maribaya", category: "Pantai / Alam", distance: "10 menit" },
        { name: "Floating Market Lembang", category: "Kuliner", distance: "15 menit" },
        { name: "Orchid Forest Cikole", category: "Pantai / Alam", distance: "20 menit" },
      ]),
      description:
        "Kabin kaca eksklusif di tengah hutan pinus sejuk Lembang. Dilengkapi dek api unggun, BBQ area pribadi, dan pemandangan sunrise pegunungan yang memukau.",
      priceFrom: 1150000,
      photos: JSON.stringify([
        "https://images.unsplash.com/photo-1510798831971-661eb04b3739?auto=format&fit=crop&w=1200&q=80",
        "https://images.unsplash.com/photo-1587061949409-02df41d5e562?auto=format&fit=crop&w=1200&q=80",
      ]),
      facilities: JSON.stringify([
        "WiFi Gratis",
        "Parkir Luas",
        "Sarapan Gratis",
        "View Alam / Gunung",
        "BBQ Area",
        "Pet Friendly",
      ]),
      bookingUrl: "https://booking.lembanghideaway.id/pinewood",
      whatsappNumber: "6281398765432",
      otaCommissionType: "PERCENTAGE",
      otaCommissionRate: 12,
      status: "APPROVED",
      featured: true,
    },
  });

  const prop3 = await prisma.property.create({
    data: {
      ownerId: partner1.id,
      slug: "the-kraton-heritage-boutique-jogja",
      name: "The Kraton Heritage Boutique Hotel",
      category: "Hotel",
      city: "Yogyakarta",
      address: "Jl. Prawirotaman II No. 21, Mergangsan, Yogyakarta",
      latitude: -7.8195,
      longitude: 110.3717,
      nearbyPlaces: JSON.stringify([
        { name: "Kawasan Kuliner Prawirotaman", category: "Kuliner", distance: "2 menit jalan kaki" },
        { name: "Keraton Yogyakarta", category: "Wisata", distance: "8 menit" },
        { name: "Jalan Malioboro", category: "Belanja", distance: "10 menit" },
        { name: "Stasiun Tugu Yogyakarta", category: "Transportasi", distance: "15 menit" },
      ]),
      description:
        "Hotel butik bernuansa Jawa kontemporer di jantung kawasan kuliner Prawirotaman. Dekat Malioboro dengan kolam renang courtyard, ruang meeting, dan kafe artisan.",
      priceFrom: 780000,
      photos: JSON.stringify([
        "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80",
        "https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=1200&q=80",
      ]),
      facilities: JSON.stringify([
        "WiFi Gratis",
        "Kolam Renang",
        "AC",
        "Parkir Luas",
        "Sarapan Gratis",
        "Resepsionis 24 Jam",
        "Ruang Meeting",
      ]),
      bookingUrl: "https://pms.nusavillas.id/book/kraton-heritage",
      whatsappNumber: "6281234567890",
      otaCommissionType: "PERCENTAGE",
      otaCommissionRate: 10,
      status: "APPROVED",
      featured: true,
    },
  });

  const prop4 = await prisma.property.create({
    data: {
      ownerId: partner2.id,
      slug: "samudra-cliff-resort-uluwatu",
      name: "Samudra Cliff Resort Uluwatu",
      category: "Resort",
      city: "Uluwatu, Bali",
      address: "Jl. Labuansait No. 102, Pecatu, Badung, Bali",
      latitude: -8.8149,
      longitude: 115.0884,
      nearbyPlaces: JSON.stringify([
        { name: "Pantai Padang Padang", category: "Pantai / Alam", distance: "5 menit" },
        { name: "Pura Luhur Uluwatu", category: "Wisata", distance: "10 menit" },
        { name: "Single Fin Beach Club", category: "Kuliner", distance: "7 menit" },
        { name: "Bandara Ngurah Rai", category: "Transportasi", distance: "45 menit" },
      ]),
      description:
        "Resort tepi tebing dengan panorama Samudra Hindia 180 derajat. Nikmati akses pantai privat, spa kelas dunia, dan sunset deck eksklusif.",
      priceFrom: 3600000,
      photos: JSON.stringify([
        "https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1200&q=80",
        "https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=1200&q=80",
      ]),
      facilities: JSON.stringify([
        "WiFi Gratis",
        "Kolam Renang",
        "AC",
        "View Pantai",
        "Gym / Fitness",
        "Spa & Sauna",
        "Resepsionis 24 Jam",
        "Antar-Jemput Bandara",
      ]),
      bookingUrl: "https://booking.lembanghideaway.id/samudra-uluwatu",
      whatsappNumber: "6281398765432",
      otaCommissionType: "FLAT",
      otaCommissionRate: 300000,
      status: "APPROVED",
      featured: false,
    },
  });

  const prop5 = await prisma.property.create({
    data: {
      ownerId: partner1.id,
      slug: "senopati-sky-suite-jakarta",
      name: "Senopati Sky Loft Apartment",
      category: "Apartemen",
      city: "Jakarta Selatan",
      address: "Jl. Senopati Raya No. 45, Kebayoran Baru, Jakarta Selatan",
      latitude: -6.2314,
      longitude: 106.8096,
      nearbyPlaces: JSON.stringify([
        { name: "Kawasan Bisnis SCBD", category: "Kampus / Bisnis", distance: "5 menit" },
        { name: "Stasiun MRT Senayan", category: "Transportasi", distance: "7 menit" },
        { name: "ASHTA District 8", category: "Belanja", distance: "4 menit" },
        { name: "Kuliner Senopati & Gunawarman", category: "Kuliner", distance: "3 menit jalan kaki" },
      ]),
      description:
        "Apartemen loft modern dengan pemandangan skyline SCBD. Ideal untuk pebisnis maupun staycation akhir pekan, lengkap dengan dapur modern dan gym.",
      priceFrom: 1350000,
      photos: JSON.stringify([
        "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80",
        "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80",
      ]),
      facilities: JSON.stringify([
        "WiFi Gratis",
        "Kolam Renang",
        "AC",
        "Dapur Lengkap",
        "Smart TV / Netflix",
        "Gym / Fitness",
        "Parkir Luas",
      ]),
      whatsappNumber: "6281234567890",
      otaCommissionType: "PERCENTAGE",
      otaCommissionRate: 10,
      status: "PENDING",
      featured: false,
    },
  });

  // Sample Referrals & OTA Invoices
  const ref1 = await prisma.referral.create({
    data: {
      code: "JTARA-8K4M2P",
      propertyId: prop1.id,
      guestName: "Andi Pratama",
      guestPhone: "6281700112233",
      checkInDate: "2026-12-18",
      nights: 2,
      channel: "WEBSITE_PMS",
      targetUrl: "https://pms.nusavillas.id/book/villa-amara-ubud?ref=JTARA-8K4M2P&utm_source=j-tara",
      status: "BOOKING_CONFIRMED",
      bookingAmount: 4900000,
      estimatedCommission: 490000,
      finalCommission: 490000,
      webhookDelivered: true,
      webhookStatus: "200 OK (Terkirim ke PMS)",
    },
  });

  await prisma.otaInvoice.create({
    data: {
      invoiceNumber: "INV-JTARA-202612-A1B2",
      propertyId: prop1.id,
      referralId: ref1.id,
      amount: 490000,
      status: "UNPAID",
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  const ref2 = await prisma.referral.create({
    data: {
      code: "JTARA-9X7N3Q",
      propertyId: prop3.id,
      guestName: "Rina Wijaya",
      guestPhone: "6285611223344",
      checkInDate: "2026-12-22",
      nights: 3,
      channel: "WHATSAPP",
      targetUrl: "https://wa.me/6281234567890?text=Halo...",
      status: "PAID",
      bookingAmount: 2340000,
      estimatedCommission: 234000,
      finalCommission: 234000,
      webhookDelivered: false,
      webhookStatus: "Notifikasi Dashboard Partner",
    },
  });

  await prisma.otaInvoice.create({
    data: {
      invoiceNumber: "INV-JTARA-202612-C3D4",
      propertyId: prop3.id,
      referralId: ref2.id,
      amount: 234000,
      status: "PAID",
      paymentMethod: "Transfer Bank BCA",
      paymentNote: "Lunas diverifikasi admin",
      paidAt: new Date(),
      dueDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
    },
  });

  const ref3 = await prisma.referral.create({
    data: {
      code: "JTARA-5T2V8R",
      propertyId: prop1.id,
      guestName: "Dimas Kurniawan",
      checkInDate: "2026-12-28",
      nights: 1,
      channel: "WEBSITE_PMS",
      targetUrl: "https://pms.nusavillas.id/book/villa-amara-ubud?ref=JTARA-5T2V8R&utm_source=j-tara",
      status: "CLICKED",
      estimatedCommission: 245000,
      webhookDelivered: true,
      webhookStatus: "200 OK (Terkirim ke PMS)",
    },
  });

  await prisma.notification.createMany({
    data: [
      {
        userId: partner1.id,
        propertyId: prop1.id,
        referralId: ref1.id,
        title: "Kewajiban Komisi OTA Terbit (JTARA-8K4M2P)",
        message:
          "Booking tamu Andi Pratama di Villa Amara Sanctuary Ubud telah terkonfirmasi. Tagihan komisi OTA sebesar Rp 490.000 (10%) telah diterbitkan.",
        type: "OTA_OBLIGATION",
        isRead: false,
      },
      {
        userId: partner1.id,
        propertyId: prop1.id,
        referralId: ref3.id,
        title: "Tamu Baru dari J-Tara! (JTARA-5T2V8R)",
        message:
          "Dimas Kurniawan mengklik properti Villa Amara Sanctuary Ubud via J-Tara dengan kode referral JTARA-5T2V8R. Mohon pantau booking di PMS Anda.",
        type: "REFERRAL_NEW",
        isRead: false,
      },
      {
        userId: admin.id,
        propertyId: prop5.id,
        title: "Iklan Properti Baru Menunggu Verifikasi",
        message:
          "Partner Nusa Villas & Resorts mengajukan iklan baru: Senopati Sky Loft Apartment (Jakarta Selatan).",
        type: "PROPERTY_APPROVED",
        isRead: false,
      },
    ],
  });

  console.log("Seed completed successfully!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
