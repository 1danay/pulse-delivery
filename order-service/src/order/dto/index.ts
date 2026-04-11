import { Type } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  ValidateNested,
} from 'class-validator';
import { OrderStatus } from 'prisma/generated/enums';

export class CreateOrderRequest {
  @IsUUID()
  @IsNotEmpty()
  restaurantId: string;

  @IsString()
  currency: string;

  @IsOptional()
  @IsString()
  deliveryAddress?: string;

  @Type(() => CreateOrderItemDto)
  items: CreateOrderItemDto;
}

export class CreateOrderItemDto {
  @IsString()
  @IsNotEmpty()
  productId: string;

  @IsInt()
  quantity: number;
}

export class CreateOrderResponse {
  id: string;
  user_id: string;
  finalPrice?: string;
  restrauntId: string;
  currency: string;
  orderStatus: OrderStatus;
  deliveryAddress?: string;
  deliveredAt?: string;
  created_at: string;
  updated_at: string;
  orderItems: OrderItemResponse[];
}

export class OrderItemResponse {
  id: string;
  orderId: string;
  productId: string;
  iconUrl: string;
  price: number;
  quantity: number;
}
