import { Module } from '@nestjs/common';
import { DeliveryModule } from './delivery/delivery.module';
import { ConfigModule } from '@nestjs/config';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), DeliveryModule],
})
export class AppModule {}
