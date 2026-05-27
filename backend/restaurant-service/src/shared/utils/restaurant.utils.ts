import { RestaurantWithLocations } from '@/restaurant/restaurant.service';
import {
  RestaurantLocation,
  RestaurantResponse,
} from '../../../../proto/src/grpc/protobufs/restaurant';
import { dateToTimestamp } from '../../../../shared/lib/helper/utils';
import { categoryMap } from '../types';

export class RestaurantUtils {
  public mapRestaurantToRestaurantModel(
    restaurants: RestaurantWithLocations[],
  ): RestaurantResponse[] {
    return restaurants.map((restaurant) =>
      this.mapSingleRestaurant(restaurant),
    );
  }

  public mapSingleRestaurantToRestaurantModel(
    restaurant: RestaurantWithLocations,
  ): RestaurantResponse {
    return this.mapSingleRestaurant(restaurant);
  }

  private mapSingleRestaurant(
    restaurant: RestaurantWithLocations,
  ): RestaurantResponse {
    return {
      id: restaurant.id,
      name: restaurant.name,
      description: restaurant.description ?? undefined,
      rating: restaurant.rating,
      reviewsCount: restaurant.reviewsCount,
      iconUri: restaurant.iconUri ?? undefined,
      images: restaurant.images,
      categories: restaurant.categories.map((c) => categoryMap[c]),
      isActive: restaurant.isActive,
      createdAt: dateToTimestamp(restaurant.createdAt),
      updatedAt: dateToTimestamp(restaurant.updatedAt),
      locations: restaurant.locations.map((loc) => this.mapLocation(loc)),
    };
  }

  private mapLocation(
    loc: RestaurantWithLocations['locations'][number],
  ): RestaurantLocation {
    return {
      locationId: loc.locationId,
      restaurantId: loc.restaurantId,
      address: loc.address,
      city: loc.city,
      latitude: loc.latitude,
      longitude: loc.longitude,
      isOpen: loc.isOpen,
      isActive: loc.isActive,
      deliveryFee: loc.deliveryFee,
      deliveryTime: loc.deliveryTime,
      minOrder: loc.minOrder,
      openingHours: (loc.openingHours as { [key: string]: any }) ?? undefined,
      createdAt: dateToTimestamp(loc.createdAt),
      updatedAt: dateToTimestamp(loc.updatedAt),
    };
  }
}
