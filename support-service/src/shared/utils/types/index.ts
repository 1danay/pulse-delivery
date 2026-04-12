import { Prisma } from '@prisma/client';

export type TicketWithRestaurantRequest = Prisma.TicketGetPayload<{
  include: { restaurantRequest: true };
}>;
