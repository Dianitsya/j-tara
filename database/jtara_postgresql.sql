-- ============================================================================
-- J-TARA TRAVEL — PostgreSQL Database Schema (Property Ads & OTA Referral)
-- Terintegrasi dalam 1 database dengan Property Management Software (schema: jtara)
-- Kompatibel dengan PostgreSQL 14 - 17 (DBeaver / psql)
-- ============================================================================
-- Jalankan langsung di database PMS (misal: postgres / terrasys_pms).
-- Schema `public` milik PMS tidak akan tersentuh.
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS "jtara";
SET search_path TO "jtara";

CREATE TABLE IF NOT EXISTS "jtara"."users" (
    "id" TEXT PRIMARY KEY,
    "pms_admin_id" INTEGER UNIQUE,          -- Opsional: relasi ke public.admins(id) untuk akun SSO PMS
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL UNIQUE,
    "password_hash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'PARTNER', -- 'ADMIN' | 'PARTNER'
    "phone" TEXT,
    "company_name" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "jtara"."properties" (
    "id" TEXT PRIMARY KEY,
    "pms_property_id" INTEGER UNIQUE,       -- Opsional: relasi ke public.properties(id) untuk properti dari PMS
    "owner_id" TEXT NOT NULL REFERENCES "jtara"."users"("id") ON DELETE CASCADE,
    "slug" TEXT NOT NULL UNIQUE,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,               -- 'Villa' | 'Hotel' | 'Resort' | 'Homestay' | 'Glamping' | 'Apartemen'
    "city" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "price_from" INTEGER NOT NULL DEFAULT 500000,
    "photos" TEXT NOT NULL DEFAULT '[]',    -- JSON array of photo URLs
    "facilities" TEXT NOT NULL DEFAULT '[]',-- JSON array of facility strings
    "booking_url" TEXT,                     -- URL Website / PMS Booking properti
    "whatsapp_number" TEXT,                 -- Nomor WhatsApp properti
    "webhook_url" TEXT,                     -- Optional webhook endpoint PMS properti
    "ota_commission_type" TEXT NOT NULL DEFAULT 'PERCENTAGE', -- 'PERCENTAGE' | 'FLAT'
    "ota_commission_rate" DOUBLE PRECISION NOT NULL DEFAULT 10,
    "status" TEXT NOT NULL DEFAULT 'PENDING', -- 'PENDING' | 'APPROVED' | 'REJECTED'
    "featured" BOOLEAN NOT NULL DEFAULT FALSE,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "idx_properties_owner_id" ON "properties"("owner_id");
CREATE INDEX IF NOT EXISTS "idx_properties_status_city" ON "properties"("status", "city");

CREATE TABLE IF NOT EXISTS "referrals" (
    "id" TEXT PRIMARY KEY,
    "code" TEXT NOT NULL UNIQUE,            -- Contoh: 'JTARA-8K4M2P'
    "property_id" TEXT NOT NULL REFERENCES "properties"("id") ON DELETE CASCADE,
    "guest_name" TEXT,
    "guest_phone" TEXT,
    "guest_email" TEXT,
    "check_in_date" TEXT,
    "nights" INTEGER NOT NULL DEFAULT 1,
    "channel" TEXT NOT NULL,                -- 'WEBSITE_PMS' | 'WHATSAPP'
    "target_url" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'CLICKED', -- 'CLICKED' | 'BOOKING_CONFIRMED' | 'CANCELLED' | 'PAID'
    "booking_amount" INTEGER,
    "estimated_commission" INTEGER NOT NULL DEFAULT 0,
    "final_commission" INTEGER,
    "webhook_delivered" BOOLEAN NOT NULL DEFAULT FALSE,
    "webhook_status" TEXT,
    "notes" TEXT,
    "ota_invoice_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "idx_referrals_property_id" ON "referrals"("property_id");
CREATE INDEX IF NOT EXISTS "idx_referrals_status" ON "referrals"("status");
CREATE INDEX IF NOT EXISTS "idx_referrals_ota_invoice_id" ON "referrals"("ota_invoice_id");

CREATE TABLE IF NOT EXISTS "notifications" (
    "id" TEXT PRIMARY KEY,
    "user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
    "property_id" TEXT,
    "referral_id" TEXT,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "type" TEXT NOT NULL,                   -- 'REFERRAL_NEW' | 'OTA_OBLIGATION' | 'PROPERTY_APPROVED' | 'PAYMENT_CONFIRMED'
    "is_read" BOOLEAN NOT NULL DEFAULT FALSE,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "idx_notifications_user_read" ON "notifications"("user_id", "is_read");

CREATE TABLE IF NOT EXISTS "ota_invoices" (
    "id" TEXT PRIMARY KEY,
    "invoice_number" TEXT NOT NULL UNIQUE,  -- Contoh: 'INV-JTARA-202612-A1B2'
    "property_id" TEXT NOT NULL REFERENCES "properties"("id") ON DELETE CASCADE,
    "referral_id" TEXT,
    "amount" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'UNPAID', -- 'UNPAID' | 'VERIFYING' | 'PAID'
    "payment_method" TEXT,
    "payment_note" TEXT,
    "payment_proof_url" TEXT,
    "paid_at" TIMESTAMP(3),
    "due_date" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "idx_ota_invoices_property_status" ON "ota_invoices"("property_id", "status");

CREATE TABLE IF NOT EXISTS "platform_settings" (
    "id" TEXT PRIMARY KEY DEFAULT 'default',
    "bank_name" TEXT NOT NULL DEFAULT 'BCA',
    "bank_account_number" TEXT NOT NULL DEFAULT '8810-2233-44',
    "bank_account_name" TEXT NOT NULL DEFAULT 'PT J-Tara Digital Hospitality',
    "payment_instruction" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
