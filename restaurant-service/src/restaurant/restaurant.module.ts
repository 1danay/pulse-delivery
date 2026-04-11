import { Module } from '@nestjs/common';
import { RestaurantService } from './restaurant.service';
import { RestaurantController } from './restaurant.controller';
import { PrismaService } from '@/prisma.service';
import { RedisService } from '../../../shared/src/infra/redis/redis.service';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { RestaurantUtils } from '@/shared/utils';

@Module({
  imports: [
    ConfigModule,
    ClientsModule.registerAsync([
      {
        name: 'SUPPORT_SERVICE',
        imports: [ConfigModule],
        inject: [ConfigService],
        useFactory: (configService: ConfigService) => {
          const url = configService.get<string>('RMQ_CONNECT_URL');
          if (!url) {
            throw new Error('RMQ_CONNECT_URL is not defined');
          }
          return {
            transport: Transport.RMQ,
            options: {
              urls: [url],
              queue: 'support.requests.queue',
              queueOptions: { durable: false },
            },
          };
        },
      },
    ]),
  ],
  controllers: [RestaurantController],
  providers: [RestaurantService, PrismaService, RedisService, RestaurantUtils],
})
export class RestaurantModule {}
