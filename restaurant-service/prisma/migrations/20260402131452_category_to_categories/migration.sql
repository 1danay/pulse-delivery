/*
  Warnings:

  - You are about to drop the column `category` on the `restaurants` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "restaurants" DROP COLUMN "category",
ADD COLUMN     "categories" "RestaurantCategory"[];
