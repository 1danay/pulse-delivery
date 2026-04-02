-- AlterTable
ALTER TABLE "restaurants" ADD COLUMN     "maxDeliveryFee" DOUBLE PRECISION,
ADD COLUMN     "maxDeliveryTime" INTEGER,
ADD COLUMN     "minDeliveryFee" DOUBLE PRECISION,
ADD COLUMN     "minDeliveryTime" INTEGER;
