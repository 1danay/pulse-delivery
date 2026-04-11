import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  MessageModel,
  SendMessageRequest,
} from '../../../proto/src/grpc/protobufs/support';
import {
  GetUserRoleRequest,
  GetUserRoleResponse,
  UserProtoServiceClient,
} from '../../../proto/src/grpc/protobufs/user';
import {
  Message,
  ReportStatus,
  Ticket,
  TicketReportType,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '@/prisma.service';
import { RedisService } from '../../../shared/src/infra/redis/redis.service';
import { type ClientGrpc, RpcException } from '@nestjs/microservices';
import { mapReportType, mapUserRole } from '@/shared/utils';
import { firstValueFrom } from 'rxjs';
import { SupportUtils } from '@/shared/utils/support.utils';
@Injectable()
export class ReportService {
  private readonly logger = new Logger();

  constructor(
    @Inject('USER_SERVICE') private userClient: ClientGrpc,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly supportUtils: SupportUtils,
  ) {}

  public async sendReportMessage(
    request: SendMessageRequest,
    userId: string,
  ): Promise<MessageModel> {
    let ticketId = request.ticketId;
    if (!ticketId) {
      this.logger.log('Ticket not found. Creating new');

      if (!request.reportType) {
        this.logger.error('Missing report type');
        throw new RpcException({
          code: 3, // gRPC INVALID_ARGUMENT
          message: 'Either ticketId or reportType must be provided',
        });
      }

      if (!request.text || !request.attachmentUrl) {
        this.logger.error('Message text or attachment must be provided');
        throw new RpcException({
          code: 3, // gRPC INVALID_ARGUMENT
          message: 'Message text or attachment must be provided',
        });
      }

      const reportType = mapReportType(request.reportType);

      ticketId = (await this.createReportTicket(reportType, userId)).id;
    }

    const user = await this.getUserRole(userId);

    if (!user) {
      this.logger.error(`User with id=${userId} not found`);
      throw new RpcException({
        code: 5, // gRPC NOT_FOUND
        message: 'User not found',
      });
    }

    const message = await this.createSupportMessage(
      mapUserRole[user.role],
      user.userId,
      ticketId,
      request.attachmentUrl,
      request.text,
    );

    return this.supportUtils.mapMessageToMessageModel(message);
  }

  private async createReportTicket(
    reportType: TicketReportType,
    userId: string,
  ) {
    const ticket = await this.prisma.ticket.create({
      data: {
        userId,
        reportType,
      },
    });

    this.logger.log(`Ticket created, ticketId=${ticket.id}`);

    const ticketCacheKey = `pulse:support:ticket:${ticket.id}`;

    try {
      await this.redis.set(ticketCacheKey, JSON.stringify(ticket), 'EX', 600);

      this.logger.log(`Cached ticket info, ticketId=${ticket.id}`);
    } catch (err) {
      this.logger.warn(
        `Failed to cache ticket information, ticketId=${ticket.id}: ${err}`,
      );
    }

    return ticket;
  }

  private async createSupportMessage(
    userRole: UserRole,
    userId: string,
    ticketId: string,
    attachmentUrl: string | undefined,
    messageText: string | undefined,
  ): Promise<Message> {
    let ticket: Ticket | null = null;
    try {
      const cacheKey = `pulse:support:ticket:${ticketId}`;

      const cachedTicket = await this.redis.get(cacheKey);

      if (cachedTicket) {
        ticket = JSON.parse(cachedTicket) as Ticket;

        this.logger.log(
          `Successfully fetched ticket with id=${ticketId} from cache`,
        );
      }
    } catch (err) {
      this.logger.warn(
        `Failed to fetch ticket from cache, ticketId=${ticketId}: ${err}`,
      );
    }

    if (!ticket) {
      this.logger.log('Ticket not found in cache, searching in database');
      ticket = await this.prisma.ticket.findUnique({
        where: {
          id: ticketId,
        },
      });
    }

    // If ticket wasnt found in redis and db
    if (!ticket) {
      this.logger.error(`Ticket not found in database, ticketId=${ticketId}`);
      throw new RpcException({
        code: 5, // gRPC NOT_FOUND
        message: 'Ticket not found',
      });
    }

    this.canUserSendTicketMessage(ticket, userId, userRole);

    const message = await this.prisma.message.create({
      data: {
        senderId: userId,
        senderRole: userRole,
        ticketId: ticket.id,
        text: messageText,
        attachmentUrl: attachmentUrl,
      },
    });

    const messageCacheKey = `pulse:support:ticket:${ticket.id}:message:${message.id}`;
    try {
      await this.redis.set(messageCacheKey, JSON.stringify(message), 'EX', 90);

      this.logger.log(
        `Successfully cached ticket message, ticketId=${ticket.id}:messageId=${message.id}`,
      );
    } catch (err) {
      this.logger.warn(
        `Failed to cache ticket message: ticketId=${ticket.id}:messageId=${message.id}: ${err}`,
      );
    }

    return message;
  }

  public async getUserRole(
    userId: string,
  ): Promise<GetUserRoleResponse | null> {
    const request: GetUserRoleRequest = { userId };

    const grpcClient = this.getUserGrpcService();
    const response = await firstValueFrom(grpcClient.getUserRole(request));

    return response;
  }

  private canUserSendTicketMessage(
    ticket: Ticket,
    userId: string,
    userRole: UserRole,
  ): void {
    if (ticket.status !== ReportStatus.Pending || ticket.resolvedAt) {
      this.logger.error(`Ticket with id=${ticket.id} is not active`);
      throw new RpcException({
        code: 7,
        message: 'Ticket is already closed',
      });
    }

    const isOwner = ticket.userId === userId;
    const isSupport = userRole === UserRole.Support;
    const isOwnerRole = userRole === UserRole.Owner;

    if (!isOwner && !isSupport && !isOwnerRole) {
      this.logger.error(
        `User ${userId} with role ${userRole} has no access to ticket ${ticket.id}`,
      );

      throw new RpcException({
        code: 7,
        message: 'Permission denied',
      });
    }
  }

  private getUserGrpcService(): UserProtoServiceClient {
    return this.userClient.getService<UserProtoServiceClient>(
      'UserProtoService',
    );
  }
}
