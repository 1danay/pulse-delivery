import { IsString, IsUlid } from 'class-validator';

export class OrderCreatedDto {
  @IsString()
  @IsUlid()
  orderId: string;
}
