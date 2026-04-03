/*
  Warnings:

  - You are about to drop the column `longtitude` on the `restaurant_locations` table. All the data in the column will be lost.
  - Added the required column `longitude` to the `restaurant_locations` table without a default value. This is not possible if the table is not empty.

*/
-- DropIndex
DROP INDEX "restaurant_locations_longtitude_latitude_idx";

-- AlterTable
ALTER TABLE "restaurant_locations" DROP COLUMN "longtitude",
ADD COLUMN     "longitude" DOUBLE PRECISION NOT NULL;

-- CreateIndex
CREATE INDEX "restaurant_locations_longitude_latitude_idx" ON "restaurant_locations"("longitude", "latitude");
