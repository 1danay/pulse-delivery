import { Module } from '@nestjs/common';
import { RestaurantModule } from './restaurant/restaurant.module';
import { DishModule } from './dish/dish.module';

@Module({
  imports: [RestaurantModule, DishModule],
})
export class AppModule {}
