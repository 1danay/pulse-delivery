/*
  Warnings:

  - You are about to drop the column `longitude` on the `restaurant_locations` table. All the data in the column will be lost.
  - Added the required column `longtitude` to the `restaurant_locations` table without a default value. This is not possible if the table is not empty.

*/
-- DropIndex
DROP INDEX "restaurant_locations_longitude_latitude_idx";

-- AlterTable
ALTER TABLE "restaurant_locations" DROP COLUMN "longitude",
ADD COLUMN     "longtitude" DOUBLE PRECISION NOT NULL;

-- CreateIndex
CREATE INDEX "restaurant_locations_longtitude_latitude_idx" ON "restaurant_locations"("longtitude", "latitude");
