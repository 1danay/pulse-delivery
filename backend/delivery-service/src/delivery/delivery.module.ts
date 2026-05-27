import { Module } from '@nestjs/common';
import { DeliveryService } from './delivery.service';
import { DeliveryRmqController } from './controllers';
import { DeliveryHttpController } from './controllers';
import { RedisService } from '@pulse-delivery/shared';
import { PrismaService } from '@/prisma.service';

@Module({
  imports: [],
  controllers: [DeliveryRmqController, DeliveryHttpController],
  providers: [DeliveryService, PrismaService, RedisService],
})
export class DeliveryModule {}
