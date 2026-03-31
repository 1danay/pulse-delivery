import { Module } from '@nestjs/common';
import { RestaurantService } from './restaurant.service';
import { RestaurantController } from './restaurant.controller';
import { PrismaService } from '@/prisma.service';
import { RedisService } from '../../../shared/src/infra/redis/redis.service';

@Module({
  controllers: [RestaurantController],
  providers: [RestaurantService, PrismaService, RedisService],
})
export class RestaurantModule {}
