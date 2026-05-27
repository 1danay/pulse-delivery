import { PrismaService } from '@/prisma.service';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../../../shared/src/infra/redis/redis.service';
import {
  FindRestaurantByIdRequest,
  FindRestaurantsByCategoryRequest,
  FindRestaurantsByCategoryResponse,
  PrimaryLocation,
  RegisterRestaurantRequest,
  RegisterRestaurantResponse,
  RestaurantRequestStatus,
  RestaurantResponse,
} from '../../../proto/src/grpc/protobufs/restaurant';
import { Prisma, RestaurantLocation } from '@prisma/client';
import { ClientProxy, RpcException } from '@nestjs/microservices';
import { buildOrderBy, buildRestaurantAggregates } from '@/shared/builders';
import { RestaurantUtils } from '@/shared/utils';
import { categoryMap } from '@/shared/types';
import { validateEmail } from '../../../shared/lib/helper/utils/validators';
import { ulid } from 'ulid';
import { firstValueFrom } from 'rxjs';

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
    @Inject('SUPPORT_SERVICE') private readonly supportClient: ClientProxy,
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

  public async registerRestaurant(
    request: RegisterRestaurantRequest,
  ): Promise<RegisterRestaurantResponse> {
    if (!request.companyName.trim() || !request.restaurantName.trim()) {
      this.logger.error(`Invalid company or restaurants name:`);
      throw new RpcException({
        code: 3, // gRPC INVALID_ARGUMENT
        message: 'Invalid company name',
      });
    }

    const contactEmail = validateEmail(request.contactEmail);
    if (!contactEmail) {
      this.logger.error('Incorrect email');
      throw new RpcException({
        code: 3, // gRPC INVALID_ARGUMENT
        message: 'Incorrect email format',
      });
    }

    this.validateDescription(request.description);

    // TODO: File-service integration with request.iconUri

    if (request.categories.length === 0) {
      this.logger.error('Restaurant must have at least one category');
      throw new RpcException({
        code: 3, // gRPC INVALID_ARGUMENT
        message: 'Restaurant must have at least one category',
      });
    }

    if (request.primaryLocation) this.validateLocation(request.primaryLocation);

    const requestUlid = ulid();
    this.logger.log(
      `Request id for restaurant=${request.restaurantName}: ${requestUlid}`,
    );

    await this.notifySupport({
      requestId: requestUlid,
      companyName: request.companyName,
      restaurantName: request.restaurantName,
      contactEmail,
      categories: request.categories,
      primaryLocation: request.primaryLocation,
    });

    this.logger.log('Request has been successfully sent');

    return {
      requestId: requestUlid,
      status: RestaurantRequestStatus.Pending,
      message: 'Request has been successfully sent',
    };
  }

  // MQ Methods
  private async notifySupport(payload: any) {
    await firstValueFrom(
      this.supportClient.emit('support.restaurant.requests', payload),
    );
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

  private async fetchRestaurantById(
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

  private validateLocation(location: PrimaryLocation) {
    const { address, city, latitude, longitude } = location;

    if (!address || address.trim().length === 0) {
      throw new Error('Address is required');
    }

    if (!city || city.trim().length === 0) {
      throw new Error('City is required');
    }

    if (latitude < -90 || latitude > 90) {
      throw new Error('Latitude must be between -90 and 90');
    }

    if (longitude < -180 || longitude > 180) {
      throw new Error('Longitude must be between -180 and 180');
    }

    return {
      address: address.trim(),
      city: city.trim(),
      latitude,
      longitude,
    };
  }

  private validateDescription(description?: string): string | undefined {
    if (!description) return undefined;

    const normalized = description.trim();

    if (normalized.length === 0) return undefined;
    if (normalized.length > 500) {
      this.logger.error('Description too long');
      throw new RpcException({
        code: 3, // gRPC INVALID_ARGUMENT
        message: 'Description too long',
      });
    }

    return normalized;
  }
}
