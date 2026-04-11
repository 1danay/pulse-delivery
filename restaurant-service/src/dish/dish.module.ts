import { Module } from '@nestjs/common';
import { DishService } from './dish.service';
import { DishController } from './dish.controller';
import { RedisService } from '../../../shared/src/infra/redis/redis.service';

@Module({
  controllers: [DishController],
  providers: [DishService, RedisService],
})
export class DishModule {}
