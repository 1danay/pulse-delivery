import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ConfigService } from '@nestjs/config';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { join } from 'path';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const config = app.get(ConfigService);

  const host = config.getOrThrow<string>('GRPC_HOST');
  const port = config.getOrThrow<number>('GRPC_PORT');

  const url = `${host}:${port}`;

  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.GRPC,
    options: {
      package: 'DeliveryProto',
      protoPath: join(process.cwd(), '../proto/protobufs/delivery.proto'),
      url,
      loader: {
        keepCase: false,
        longs: String,
        enums: String,
        default: String,
        defaults: true,
        oneofs: true,
      },
    },
  });

  const rmqUrl = config.getOrThrow<string>('RMQ_CONNECT_URL');
  console.log('MAIN.TS RMQ URL >>>', rmqUrl);

  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.RMQ,
    options: {
      urls: [rmqUrl],
      queue: 'order_queue',
      queueOptions: {
        durable: false,
      },
    },
  });

  await app.startAllMicroservices();
  await app.init();
}
bootstrap();
