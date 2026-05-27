export * from './restaurant.utils';
import { RestaurantCategory as GrpcCategory } from '../../../../proto/src/grpc/protobufs/restaurant';
import { RestaurantCategory as DbCategory } from '@prisma/client';

export const categoryMap: Record<GrpcCategory, DbCategory> = {
  [GrpcCategory.Burgers]: DbCategory.Burgers,
  [GrpcCategory.Pizza]: DbCategory.Pizza,
  [GrpcCategory.Sushi]: DbCategory.Sushi,
  [GrpcCategory.Pasta]: DbCategory.Pasta,
  [GrpcCategory.FastFood]: DbCategory.FastFood,
  [GrpcCategory.Chicken]: DbCategory.Chicken,
  [GrpcCategory.Sandwiches]: DbCategory.Sandwiches,
  [GrpcCategory.Desserts]: DbCategory.Desserts,
  [GrpcCategory.UNRECOGNIZED]: DbCategory.Burgers,
};
