import { PrismaService } from '@/prisma.service';
import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../../../shared/src/infra/redis/redis.service';
import {
  FindRestaurantByIdRequest,
  FindRestaurantsByCategoryRequest,
  FindRestaurantsByCategoryResponse,
  RestaurantResponse,
} from '../../../proto/src/grpc/protobufs/restaurant';
import { Prisma, RestaurantLocation } from '@prisma/client';
import { RpcException } from '@nestjs/microservices';
import { buildOrderBy, buildRestaurantAggregates } from '@/shared/builders';
import { RestaurantUtils } from '@/shared/utils';
import { categoryMap } from '@/shared/types';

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
  ): Promise<RestaurantResponse> {
    const { restaurantId }: FindRestaurantByIdRequest = request;
    const restaurant = await this.fetchRestaurantById(restaurantId);
    return this.restaurantUtils.mapSingleRestaurantToRestaurantModel(
      restaurant,
    );
  }

  public async findRestaurantsByCategory(
    request: FindRestaurantsByCategoryRequest,
  ): Promise<FindRestaurantsByCategoryResponse> {
    const restaurants = await this.fetchRestaurantsByCategory(request);

    return { restaurants };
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

  // TODO: Avg dish price search
  public async fetchRestaurantsByCategory(
    request: FindRestaurantsByCategoryRequest,
  ): Promise<RestaurantResponse[]> {
    const isEmptySearch = this.isEmptySearch(request);
    const cacheKey = `pulse:restaurant:category:${request.category}`;

    if (isEmptySearch) {
      const cachedRestaurants = await this.redis.get(cacheKey);
      if (cachedRestaurants) {
        this.logger.log(
          'Successfully fetched restaurantsdata from cache, cacheKey={}',
          cacheKey,
        );
        return JSON.parse(cachedRestaurants);
      }
    }

    this.validateRatings(request.ratingRangeStart, request.ratingRangeEnd);

    const restaurants = await this.prisma.restaurant.findMany({
      where: {
        categories: {
          has: categoryMap[request.category],
        },
        rating: {
          gte: request.ratingRangeStart,
          lte: request.ratingRangeEnd,
        },
        reviewsCount: {
          gte: request.reviewsCount,
        },
      },
      orderBy: buildOrderBy(request.searchOrder),
      include: {
        locations: true,
      },
    });

    if (isEmptySearch) {
      try {
        await this.redis.set(cacheKey, JSON.stringify(restaurants), 'EX', 150);

        this.logger.log(`Successfully cached information about restaurants`);
      } catch (e) {
        this.logger.warn(`Failed to cache information about restaurants: ${e}`);
      }
    }

    return this.restaurantUtils.mapRestaurantToRestaurantModel(restaurants);
  }

  private async updateRestaurantAggregates(restaurantId: string) {
    const cacheKey = `pulse:restaurant:${restaurantId}:locations`;
    const cache = await this.redis.get(cacheKey);

    let locations: RestaurantLocation[] | undefined;

    if (cache) {
      locations = JSON.parse(cache);
    }

    if (!locations) {
      locations = await this.prisma.restaurantLocation.findMany({
        where: {
          restaurantId,
        },
      });

      if (!locations) {
        throw new RpcException({
          code: 5, // gRPC NOT_FOUND
        });
      }
    }

    const { minDeliveryFee, maxDeliveryFee, minDeliveryTime, maxDeliveryTime } =
      buildRestaurantAggregates(locations);

    const updatedRestaurant = await this.prisma.restaurant.update({
      where: {
        id: restaurantId,
      },
      data: {
        minDeliveryFee,
        maxDeliveryFee,
        minDeliveryTime,
        maxDeliveryTime,
      },
      include: {
        locations: true,
      },
    });

    const restarauntCacheKey = `pulse:restaurant:${restaurantId}`;

    try {
      await this.redis.set(
        restarauntCacheKey,
        JSON.stringify(updatedRestaurant),
        'EX',
        900,
      );
    } catch (e) {
      this.logger.warn(
        `Failed to update cache for restaurant=${restaurantId}: ${e}`,
      );
    }

    return {
      ...updatedRestaurant,
      locations,
    };
  }

  private validateRatings(rangeStart?: number, rangeEnd?: number) {
    if (rangeStart === undefined && rangeEnd === undefined) {
      return;
    }

    if (rangeStart !== undefined && rangeEnd !== undefined) {
      if (rangeStart > rangeEnd) {
        throw new RpcException({
          code: 3,
          message: "Rating start range can't be lower than end range",
        });
      }
    }
  }

  private isEmptySearch(request: FindRestaurantsByCategoryRequest) {
    return (
      request.ratingRangeStart == null &&
      request.ratingRangeEnd == null &&
      request.reviewsCount == null
    );
  }
}
