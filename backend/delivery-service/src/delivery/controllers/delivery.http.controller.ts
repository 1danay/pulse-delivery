import { Controller } from '@nestjs/common';
import { DeliveryService } from '../delivery.service';

@Controller()
export class DeliveryHttpController {
  constructor(private readonly deliveryService: DeliveryService) {}
}
