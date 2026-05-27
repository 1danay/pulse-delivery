import { PrismaService } from '@/prisma.service';
import { DeliveryUtils } from '@/shared/utils';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { type ClientGrpc } from '@nestjs/microservices';
import { RedisService } from '@pulse-delivery/shared';

@Injectable()
export class DeliveryService {
  private readonly logger = new Logger(DeliveryService.name);

  constructor(
    @Inject('USER_SERVICE') private userClient: ClientGrpc,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly deliveryUtils: DeliveryUtils,
  ) {}

  public async handleOrderCreated(data: OrderCreatedDto);
}
