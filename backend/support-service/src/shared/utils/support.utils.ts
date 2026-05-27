import { Message, RestaurantRequest } from '@prisma/client';
import {
  MessageModel,
  RestaurantRequestModel,
  TicketModel,
} from '../../../../proto/src/grpc/protobufs/support';
import { dateToTimestamp } from '@pulse-delivery/shared';
import { mapUserRoleToProto } from '../utils/mappers/user-role';
import { TicketWithRestaurantRequest } from './types';
import { mapDbReportStatus, mapDbReportType } from './mappers';

export class SupportUtils {
  public mapMessageToMessageModel(message: Message): MessageModel {
    return {
      id: message.id,
      senderId: message.senderId,
      senderRole: mapUserRoleToProto(message.senderRole),
      ticketId: message.ticketId,
      text: message.text ?? undefined,
      attachmentUrl: message.attachmentUrl ?? undefined,
      createdAt: dateToTimestamp(message.createdAt),
      updatedAt: dateToTimestamp(message.updatedAt),
    };
  }

  public mapTicketToTicketModel(
    ticket: TicketWithRestaurantRequest,
  ): TicketModel {
    return {
      id: ticket.id,
      userId: ticket.userId,
      reviewerId: ticket.reviewerId ?? undefined,
      reportType: mapDbReportType(ticket.reportType),
      status: mapDbReportStatus(ticket.status),
      createdAt: dateToTimestamp(ticket.createdAt),
      updatedAt: dateToTimestamp(ticket.updatedAt),
      resolvedAt: ticket.resolvedAt
        ? dateToTimestamp(ticket.resolvedAt)
        : undefined,
      restaurantRequest: ticket.restaurantRequest
        ? this.mapRestaurantRequestToRestaurantRequestModel(
            ticket.restaurantRequest,
          )
        : undefined,
    };
  }

  public mapRestaurantRequestToRestaurantRequestModel(
    request: RestaurantRequest,
  ): RestaurantRequestModel {
    return {
      id: request.id,
      ticketId: request.ticketId,
      restaurantId: request.restaurantId ?? undefined,
      companyName: request.companyName,
      restaurantName: request.restaurantName,
      contactEmail: request.contactEmail,
      description: request.description ?? undefined,
      iconUri: request.iconUri ?? undefined,
      categories: request.categories,
      primaryLocation:
        request.primaryLocation && typeof request.primaryLocation === 'object'
          ? request.primaryLocation
          : undefined,
    };
  }
}
