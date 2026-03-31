import { Controller } from '@nestjs/common';
import { RestaurantService } from './restaurant.service';
import { GrpcMethod } from '@nestjs/microservices';
import { FindRestaurantByIdRequest } from '../../../proto/src/grpc/protobufs/restaurant';

@Controller()
export class RestaurantController {
  constructor(private readonly restaurantService: RestaurantService) {}

  @GrpcMethod('RestaurantProtoService', 'FindRestaurantById')
  public async findRestaurantById(request: FindRestaurantByIdRequest) {
    return await this.restaurantService.findById(request);
  }
}
