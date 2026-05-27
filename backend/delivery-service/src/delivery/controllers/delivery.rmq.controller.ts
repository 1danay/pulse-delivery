import { Controller } from '@nestjs/common';
import { DeliveryService } from '../delivery.service';
import { EventPattern, Payload } from '@nestjs/microservices';

@Controller()
export class DeliveryRmqController {
  constructor(private readonly deliveryService: DeliveryService) {}

  @EventPattern('order.created')
  async handleOrderCreated(@Payload() data: any) {
    return await this.deliveryService.handleOrderCreated(data);
  }
}
