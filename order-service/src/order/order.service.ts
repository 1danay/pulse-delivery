import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/infra/prisma/prisma.service';
import { RedisService } from 'src/infra/redis/redis.service';
import { CreateOrderRequest, CreateOrderResponse } from './dto';
import { OrderStatus } from 'prisma/generated/enums';

@Injectable()
export class OrderService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly redisService: RedisService,
  ) {}

  public async createOrder(
    dto: CreateOrderRequest,
    user_id: string,
  ): Promise<CreateOrderResponse> {
    const result = await this.prismaService.$transaction(async (tx: any) => {
      const order = await tx.order.create({
        data: {
          userId: user_id,
          restrauntId: dto.restaurantId,
          currency: dto.currency,
          orderStatus: OrderStatus.CREATED,
          deliveryAddress: dto.deliveryAddress,
        },
      });

      const price = await this.get_product_price(dto.items.productId);

      const orderItems = await tx.orderItem.create({
        data: {
          orderId: order.id,
          productId: dto.items.productId,
          quantity: dto.items.quantity,
          price: 0,
        },
      });

      return { order, orderItems };
    });
  }

  public async get_product_price(productId: string): number {}
}
