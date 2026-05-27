import { Controller } from '@nestjs/common';
import { RestaurantService } from './restaurant.service';
import { GrpcMethod } from '@nestjs/microservices';
import {
  FindRestaurantByIdRequest,
  FindRestaurantsByCategoryRequest,
  RegisterRestaurantRequest,
} from '../../../proto/src/grpc/protobufs/restaurant';

@Controller()
export class RestaurantController {
  constructor(private readonly restaurantService: RestaurantService) {}

  @GrpcMethod('RestaurantProtoService', 'FindRestaurantById')
  public async findRestaurantById(request: FindRestaurantByIdRequest) {
    return await this.restaurantService.findById(request);
  }

  @GrpcMethod('RestaurantProtoService', 'FindRestaurantsByCategory')
  public async findRestaurantsByCategory(
    request: FindRestaurantsByCategoryRequest,
  ) {
    return await this.restaurantService.findRestaurantsByCategory(request);
  }

  @GrpcMethod('RestaurantProtoService', 'RegisterRestaurant')
  public async registerRestaurant(request: RegisterRestaurantRequest) {
    return await this.restaurantService.registerRestaurant(request);
  }
}
