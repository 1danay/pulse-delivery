/*
  Warnings:

  - You are about to drop the column `category` on the `dishes` table. All the data in the column will be lost.
  - You are about to drop the column `categories` on the `restaurants` table. All the data in the column will be lost.

*/
-- CreateEnum
CREATE TYPE "RestaurantCategory" AS ENUM ('Burgers', 'Pizza', 'Sushi', 'Pasta', 'FastFood', 'Chicken', 'Sandwiches', 'Desserts');

-- AlterTable
ALTER TABLE "dishes" DROP COLUMN "category";

-- AlterTable
ALTER TABLE "restaurants" DROP COLUMN "categories",
ADD COLUMN     "category" "RestaurantCategory"[];
