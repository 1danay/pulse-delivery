import { RestaurantCategory as RestaurantCategoryDb } from '@prisma/client';
import { RestaurantCategory as RestaurantCategoryGrpc } from '../../../proto/src/grpc/protobufs/restaurant';

export const categoryMap: Record<RestaurantCategoryDb, RestaurantCategoryGrpc> =
  {
    Burgers: RestaurantCategoryGrpc.Burgers,
    Pizza: RestaurantCategoryGrpc.Pizza,
    Sushi: RestaurantCategoryGrpc.Sushi,
    Pasta: RestaurantCategoryGrpc.Pasta,
    FastFood: RestaurantCategoryGrpc.FastFood,
    Chicken: RestaurantCategoryGrpc.Chicken,
    Sandwiches: RestaurantCategoryGrpc.Sandwiches,
    Desserts: RestaurantCategoryGrpc.Desserts,
  };
