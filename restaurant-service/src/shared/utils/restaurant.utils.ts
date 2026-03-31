import { RestaurantWithLocations } from '@/restaurant/restaurant.service';
import {
  FindRestaurantByIdResponse,
  RestaurantLocation,
} from '../../../../proto/src/grpc/protobufs/restaurant';
import { Timestamp } from '../../../../proto/src/grpc/google/protobuf/timestamp';

export class RestaurantUtils {
  public mapRestaurantToRestaurantModel(
    restaurant: RestaurantWithLocations,
  ): FindRestaurantByIdResponse {
    return {
      id: restaurant.id,
      name: restaurant.name,
      description: restaurant.description ?? undefined,
      rating: restaurant.rating,
      reviewsCount: restaurant.reviewsCount,
      iconUri: restaurant.iconUri ?? undefined,
      images: restaurant.images,
      categories: restaurant.categories,
      isActive: restaurant.isActive,
      createdAt: this.dateToTimestamp(restaurant.createdAt),
      updatedAt: this.dateToTimestamp(restaurant.updatedAt),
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
      longtitude: loc.longtitude,
      isOpen: loc.isOpen,
      isActive: loc.isActive,
      deliveryFee: loc.deliveryFee,
      deliveryTime: loc.deliveryTime,
      minOrder: loc.minOrder,
      openingHours: (loc.openingHours as { [key: string]: any }) ?? undefined,
      createdAt: this.dateToTimestamp(loc.createdAt),
      updatedAt: this.dateToTimestamp(loc.updatedAt),
    };
  }

  private dateToTimestamp(date: Date): Timestamp {
    return {
      seconds: Math.floor(date.getTime() / 1000).toString(),
      nanos: (date.getTime() % 1000) * 1_000_000,
    } as Timestamp;
  }
}
