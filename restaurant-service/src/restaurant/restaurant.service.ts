import { PrismaService } from '@/prisma.service';
import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../../../shared/src/infra/redis/redis.service';
import {
  FindRestaurantByIdRequest,
  FindRestaurantByIdResponse,
} from '../../../proto/src/grpc/protobufs/restaurant';
import { Prisma } from '@prisma/client';
import { RpcException } from '@nestjs/microservices';
import { RestaurantUtils } from '@/shared/utils';

export type RestaurantWithLocations = Prisma.RestaurantGetPayload<{
  include: { locations: true };
}>;

@Injectable()
export class RestaurantService {
  public constructor(
    public readonly prisma: PrismaService,
    public readonly redis: RedisService,
    public readonly logger: Logger,
    public readonly restaurantUtils: RestaurantUtils,
  ) {}

  public async findById(
    request: FindRestaurantByIdRequest,
  ): Promise<FindRestaurantByIdResponse> {
    const { restaurantId }: FindRestaurantByIdRequest = request;
    const restaurant = await this.fetchRestaurantById(restaurantId);
    return this.restaurantUtils.mapRestaurantToRestaurantModel(restaurant);
  }

  public async fetchRestaurantById(
    restaurantId: string,
  ): Promise<RestaurantWithLocations> {
    const cacheKey = `pulse:restaurant:${restaurantId}`;
    const cachedRestaurant = await this.redis.get(cacheKey);

    if (cachedRestaurant) {
      const parsed = JSON.parse(cachedRestaurant) as RestaurantWithLocations;
      return parsed;
    }

    const restaurant = await this.prisma.restaurant.findUnique({
      where: { id: restaurantId },
      include: { locations: true },
    });

    if (!restaurant) {
      this.logger.error(`Restaurant with id ${restaurantId} not found`);
      throw new RpcException({
        code: 5, // gRPC NOT_FOUND
        message: 'Restaurant not found',
      });
    }

    try {
      await this.redis.set(cacheKey, JSON.stringify(restaurant), 'EX', 900);
      this.logger.log(
        `Successfully cached information about restaurant: ${restaurant.id}`,
      );
    } catch (e) {
      this.logger.warn(
        'Failed to cache information about restaurant: restaurantId={}: {}',
        restaurantId,
        e,
      );
    }

    return restaurant;
  }
}
