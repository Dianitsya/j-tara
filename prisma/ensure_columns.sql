ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "pms_admin_id" INTEGER;
CREATE UNIQUE INDEX IF NOT EXISTS "users_pms_admin_id_key" ON "users"("pms_admin_id");

ALTER TABLE "properties" ADD COLUMN IF NOT EXISTS "pms_property_id" INTEGER;
CREATE UNIQUE INDEX IF NOT EXISTS "properties_pms_property_id_key" ON "properties"("pms_property_id");

ALTER TABLE "properties" ADD COLUMN IF NOT EXISTS "latitude" DOUBLE PRECISION;
ALTER TABLE "properties" ADD COLUMN IF NOT EXISTS "longitude" DOUBLE PRECISION;
ALTER TABLE "properties" ADD COLUMN IF NOT EXISTS "map_url" TEXT;
ALTER TABLE "properties" ADD COLUMN IF NOT EXISTS "nearby_places" TEXT NOT NULL DEFAULT '[]';
