import { Module } from '@nestjs/common';
import { RestaurantModule } from './restaurant/restaurant.module';
import { DishModule } from './dish/dish.module';
import { PrismaService } from './prisma.service';

@Module({
  imports: [RestaurantModule, DishModule],
  providers: [PrismaService],
})
export class AppModule {}
