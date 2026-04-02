import { RpcException } from '@nestjs/microservices';
import { Prisma, RestaurantLocation } from '@prisma/client';
import {
  SearchOrder,
  SortBy,
  SortDirection,
} from '../../../../proto/src/grpc/protobufs/restaurant';

export function buildRestaurantAggregates(locations: RestaurantLocation[]) {
  if (locations.length === 0) {
    throw new RpcException({
      code: 5, // gRPC NOT_FOUND
      message: 'Locations not found',
    });
  }

  const locationsFee = locations.map((l) => l.deliveryFee);
  const locationsDeliveryTime = locations.map((l) => l.deliveryTime);

  const minDeliveryFee = Math.min(...locationsFee);
  const maxDeliveryFee = Math.max(...locationsFee);
  const minDeliveryTime = Math.min(...locationsDeliveryTime);
  const maxDeliveryTime = Math.max(...locationsDeliveryTime);

  return { minDeliveryFee, maxDeliveryFee, minDeliveryTime, maxDeliveryTime };
}

export function buildOrderBy(
  searchOrder?: SearchOrder,
): Prisma.RestaurantOrderByWithRelationInput {
  if (!searchOrder || searchOrder.sortBy === SortBy.SORT_UNKNOWN) {
    return { createdAt: 'desc' };
  }

  const fieldMap = {
    SORT_RATING: 'rating',
    SORT_REVIEWS_COUNT: 'reviewsCount',
  } as const;

  const field = fieldMap[searchOrder.sortBy];

  const direction: Prisma.SortOrder =
    searchOrder.sortDirection === SortDirection.ASC ? 'asc' : 'desc';

  if (!field) {
    return { createdAt: 'desc' };
  }

  return {
    [field]: direction,
  };
}
