import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  GetMessagesRequest,
  GetMessagesResponse,
  GetTicketsRequest,
  GetTicketsResponse,
  MessageModel,
  OrderDirection as GrpcOrderDirection,
  SendMessageRequest,
  TicketModel,
  AssignTicketReviewerRequest,
  AssignTicketReviewerResponse,
  ResolveTicketRequest,
  ResolveTicketResponse,
} from '../../../proto/src/grpc/protobufs/support';
import {
  GetUserRoleRequest,
  GetUserRoleResponse,
  UserProtoServiceClient,
} from '../../../proto/src/grpc/protobufs/user';
import {
  Message,
  Prisma,
  ReportStatus,
  Ticket,
  TicketReportType,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '@/prisma.service';
import { type ClientGrpc, RpcException } from '@nestjs/microservices';
import {
  mapGrpcReportStatus,
  mapGrpcReportType,
  mapUserRole,
} from '@/shared/utils';
import { firstValueFrom } from 'rxjs';
import { SupportUtils } from '@/shared/utils/support.utils';
import { TicketWithRestaurantRequest } from '@/shared/utils/types';
import { RedisService } from '@pulse-delivery/shared';

@Injectable()
export class ReportService {
  private readonly logger = new Logger();

  constructor(
    @Inject('USER_SERVICE') private userClient: ClientGrpc,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly supportUtils: SupportUtils,
  ) {}

  paginationTakeLimit: number = 30;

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

      const reportType = mapGrpcReportType(request.reportType);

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
      mapUserRole(user.role),
      user.userId,
      ticketId,
      request.attachmentUrl,
      request.text,
    );

    return this.supportUtils.mapMessageToMessageModel(message);
  }

  public async getTicketMessages(
    request: GetMessagesRequest,
    userId: string,
  ): Promise<GetMessagesResponse> {
    const ticket = await this.getTicketById(request.ticketId);

    const user = await this.getUserRole(userId);

    if (!user) {
      this.logger.error(`User with id=${userId} not found`);
      throw new RpcException({
        code: 5, // gRPC NOT_FOUND
        message: 'User not found',
      });
    }

    const userRole = mapUserRole(user.role);
    this.hasAccessToTicket(ticket.id, ticket.userId, userId, userRole);

    const raw = await this.fetchTicketMessages(
      ticket.id,
      this.paginationTakeLimit,
      request.cursor,
    );

    const hasNext = raw.length > this.paginationTakeLimit;
    const messages = hasNext ? raw.slice(0, this.paginationTakeLimit) : raw;
    const nextCursor = hasNext ? messages[messages.length - 1].id : null;

    return {
      ticket: this.supportUtils.mapTicketToTicketModel(ticket),
      messages: {
        messages: messages.map((m) =>
          this.supportUtils.mapMessageToMessageModel(m),
        ),
        nextCursor: nextCursor ?? undefined,
        hasNext,
      },
    };
  }

  public async getTickets(
    request: GetTicketsRequest,
    userId: string,
  ): Promise<GetTicketsResponse> {
    const user = await this.getUserRole(userId);

    if (!user) {
      this.logger.error(`User with id=${userId} not found`);
      throw new RpcException({
        code: 5, // gRPC NOT_FOUND
        message: 'User not found',
      });
    }

    this.hasAccessToTicketsList(userId, mapUserRole(user.role));

    const status = request.status ? mapGrpcReportStatus[request.status] : null;
    const direction = request.orderDirection
      ? this.mapOrderDirection[request.orderDirection]
      : null;
    const cursor = request.cursor ?? null;

    const tickets = await this.fetchTickets(status, direction, cursor);

    return { tickets };
  }

  public async assignTicketReviewer(
    request: AssignTicketReviewerRequest,
    userId: string,
  ): Promise<AssignTicketReviewerResponse> {
    const user = await this.getUserRole(userId);

    if (!user) {
      this.logger.error(`User with id=${userId} not found`);
      throw new RpcException({
        code: 5, // gRPC NOT_FOUND
        message: 'User not found',
      });
    }

    const ticket = await this.fetchTicketById(request.ticketId);

    this.assertCanBeAssignedToTicket(
      mapUserRole(user.role),
      ticket.reviewerId,
      userId,
    );

    const updatedTicket = await this.updateTicketReviewer(ticket.id, userId);

    return { ticket: this.supportUtils.mapTicketToTicketModel(updatedTicket) };
  }

  public async closeTicket(
    request: ResolveTicketRequest,
    userId: string,
    reportStatus: ReportStatus,
  ): Promise<ResolveTicketResponse> {
    const user = await this.getUserRole(userId);

    if (!user) {
      this.logger.error(`User with id=${userId} not found`);
      throw new RpcException({
        code: 5, // gRPC NOT_FOUND
        message: 'User not found',
      });
    }

    const ticket = await this.fetchTicketById(request.ticketId);

    this.assertCanCloseTicket(
      userId,
      mapUserRole(user.role),
      ticket.reviewerId,
    );

    const updatedTicket = await this.updateTicketStatus(
      ticket.id,
      reportStatus,
    );

    return { ticket: this.supportUtils.mapTicketToTicketModel(updatedTicket) };
  }

  private async createReportTicket(
    reportType: TicketReportType,
    userId: string,
  ) {
    const ticket: Ticket = await this.prisma.ticket.create({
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

  private async fetchTicketMessages(
    ticketId: string,
    limit = 30,
    cursor?: string,
  ) {
    return await this.prisma.message.findMany({
      where: {
        ticketId,
      },
      take: limit + 1,
      orderBy: { createdAt: 'desc' },
      ...(cursor && {
        cursor: { id: cursor },
        skip: 1,
      }),
    });
  }

  private async fetchTickets(
    status: ReportStatus,
    direction: Prisma.SortOrder,
    cursor: string | null,
  ): Promise<TicketModel[]> {
    const isCacheMode =
      status === undefined && direction === undefined && cursor === undefined;
    const cacheKey = `pulse:support:ticket:list`;

    if (isCacheMode) {
      this.logger.log('Fetching tickets from cache');

      try {
        const cachedTickets = await this.redis.get(cacheKey);

        if (cachedTickets) {
          this.logger.log('Successfully fetched tickets from cache');
          return JSON.parse(cachedTickets);
        }
      } catch (err) {
        this.logger.warn(`Cache error: ${err}`);
      }
    }

    const tickets = await this.prisma.ticket.findMany({
      take: this.paginationTakeLimit,
      skip: cursor ? 1 : 0, // Skipping cursor row if exists
      ...(cursor && {
        cursor: { id: cursor },
      }),
      where: {
        status,
      },
      include: {
        restaurantRequest: true,
      },
      orderBy: {
        id: direction,
      },
    });

    this.logger.log(
      `Successfully fetched tickets with params, status=${status}:direction=${direction}:cursor=${cursor}`,
    );

    if (isCacheMode) {
      try {
        await this.redis.set(cacheKey, JSON.stringify(tickets), 'EX', 60);
      } catch (err) {
        this.logger.warn(`Failed to cache ticket list information: ${err}`);
      }
    }

    return tickets.map((ticket) =>
      this.supportUtils.mapTicketToTicketModel(ticket),
    );
  }

  private async createSupportMessage(
    userRole: UserRole,
    userId: string,
    ticketId: string,
    attachmentUrl: string | undefined,
    messageText: string | undefined,
  ): Promise<Message> {
    const ticket = await this.getTicketById(ticketId);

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

  private async getTicketById(ticketId: string) {
    let ticket: TicketWithRestaurantRequest | null = null;
    const cacheKey = `pulse:support:ticket:${ticketId}`;
    try {
      const cachedTicket = await this.redis.get(cacheKey);

      if (cachedTicket) {
        ticket = JSON.parse(cachedTicket) as TicketWithRestaurantRequest;

        this.logger.log(
          `Successfully fetched ticket with id=${ticketId} from cache`,
        );

        return ticket;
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
        include: {
          restaurantRequest: true,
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

    try {
      await this.redis.set(cacheKey, JSON.stringify(ticket), 'EX', 600);

      this.logger.log(`Successfully cached ticket, ticketId=${ticket.id}`);
    } catch (err) {
      this.logger.warn(`Failed to cache ticket, ticketId=${ticket.id}: ${err}`);
    }

    return ticket;
  }

  private async getUserRole(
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

    this.hasAccessToTicket(ticket.id, ticket.userId, userId, userRole);
  }

  private async fetchTicketById(ticketId: string): Promise<Ticket> {
    this.logger.log(`Searching for ticket in cache, ticketId=${ticketId}`);
    const ticketCacheKey = `pulse:support:ticket:${ticketId}`;
    try {
      const cachedTicket = await this.redis.get(ticketCacheKey);

      this.logger.log(
        `Successfully fetched ticket from cache, ticketId=${ticketId}`,
      );

      if (cachedTicket) {
        return JSON.parse(cachedTicket);
      }
    } catch (err) {
      this.logger.warn(
        `Failed to fetch cached ticket, ticketId=${ticketId}: ${err}`,
      );
    }

    const ticket = await this.prisma.ticket.findUnique({
      where: {
        id: ticketId,
      },
    });

    if (!ticket) {
      this.logger.error(`Ticket with id=${ticketId} not found`);
      throw new RpcException({
        code: 5, // gRPC NOT_FOUND
        message: 'Ticket not found',
      });
    }

    try {
      await this.redis.set(ticketCacheKey, JSON.stringify(ticket), 'EX', 300);

      this.logger.log(`Successfully cached ticket, ticketId=${ticket.id}`);
    } catch (err) {
      this.logger.warn(`Failed to cache ticket, ticketId=${ticket.id}: ${err}`);
    }

    return ticket;
  }

  private async updateTicketReviewer(
    ticketId: string,
    userId: string,
  ): Promise<TicketWithRestaurantRequest> {
    const ticketCacheKey = `pulse:support:ticket:${ticketId}`;

    const updatedTicket = await this.prisma.ticket.update({
      where: {
        id: ticketId,
      },
      data: {
        reviewerId: userId,
      },
      include: {
        restaurantRequest: true,
      },
    });

    try {
      await this.redis.set(
        ticketCacheKey,
        JSON.stringify(updatedTicket),
        'EX',
        300,
      );

      this.logger.log(
        `Successfully updated reviewer of the ticket ticketId=${ticketId}`,
      );
    } catch (err) {
      this.logger.warn(
        `Failed to update reviewerId of the ticket, ticketId=${ticketId}: ${err}`,
      );
    }

    return updatedTicket;
  }

  private async updateTicketStatus(
    ticketId: string,
    reportStatus: ReportStatus,
  ): Promise<TicketWithRestaurantRequest> {
    const ticketCacheKey = `pulse:support:ticket:${ticketId}`;

    const updatedTicket = await this.prisma.ticket.update({
      where: {
        id: ticketId,
      },
      data: {
        status: reportStatus,
        resolvedAt: new Date(),
      },
      include: {
        restaurantRequest: true,
      },
    });

    try {
      await this.redis.set(
        ticketCacheKey,
        JSON.stringify(updatedTicket),
        'EX',
        300,
      );
      this.logger.log(
        `Ticket status has been successfully updated, ticketId=${ticketId}:status:${updatedTicket.status}`,
      );
    } catch (err) {
      this.logger.warn(
        `Failed to update ticket cache, ticketId=${ticketId}: ${err}`,
      );
    }

    return updatedTicket;
  }

  private assertCanBeAssignedToTicket(
    userRole: UserRole,
    ticketReviewerId: string | null,
    userId: string,
  ) {
    const isSupport = userRole === UserRole.Support;
    const isOwner = userRole === UserRole.Owner;

    if (!isSupport && !isOwner) {
      this.logger.error(`Insufficient permissions to manage tickets`);
      throw new RpcException({
        code: 7, // PERMISSION_DENIED
        message: 'Insufficient permissions to manage tickets',
      });
    }

    if (ticketReviewerId) {
      this.logger.error('Ticket has already been assigned to other user');
      throw new RpcException({
        code: 3, // INVALID_ARGUMENT
        message: 'Ticket has already been assigned to other user',
      });
    }

    if (ticketReviewerId === userId) {
      this.logger.error(`User has been already assigned to ticket`);
      throw new RpcException({
        code: 3, // gRPC INVALID_ARGUMENT
        message: 'User has been already assigned to ticket',
      });
    }
  }

  private assertCanCloseTicket(
    userId: string,
    userRole: UserRole,
    reviewerId: string | null,
  ) {
    const canClose =
      reviewerId === userId ||
      userRole === UserRole.Owner ||
      userRole === UserRole.Support;

    if (!canClose) {
      this.logger.error('Insufficient permission to manage ticket');
      throw new RpcException({
        code: 7, // gRPC PERMISSION_DENIED
        message: 'Insufficient permission to manage ticket',
      });
    }
  }

  private hasAccessToTicket(
    ticketId: string,
    ticketReporterId: string,
    userId: string,
    userRole: UserRole,
  ): void {
    const isReporter = ticketReporterId === userId;
    const isSupport = userRole === UserRole.Support;
    const isOwnerRole = userRole === UserRole.Owner;

    if (!isReporter && !isSupport && !isOwnerRole) {
      this.logger.error(
        `User ${userId} with role ${userRole} has no access to ticket ${ticketId}`,
      );

      throw new RpcException({
        code: 7,
        message: 'Permission denied',
      });
    }
  }

  private hasAccessToTicketsList(userId: string, userRole: UserRole): void {
    const isSupport = userRole === UserRole.Support;
    const isOwnerRole = userRole === UserRole.Owner;

    if (!isSupport && !isOwnerRole) {
      this.logger.error(
        `User ${userId} with role ${userRole} has no access to ticket list`,
      );

      throw new RpcException({
        code: 7, // gRPC PERMISSION_DENIED
        message: 'Permission denied',
      });
    }
  }

  private getUserGrpcService(): UserProtoServiceClient {
    return this.userClient.getService<UserProtoServiceClient>(
      'UserProtoService',
    );
  }

  private mapOrderDirection(
    grpcDirection: GrpcOrderDirection,
  ): Prisma.SortOrder {
    switch (grpcDirection) {
      case GrpcOrderDirection.Asc:
        return 'asc';

      case GrpcOrderDirection.Desc:
        return 'desc';

      default:
        throw new RpcException({
          code: 3, // gRPC INVALID_ARGUMENT
          message: `Invalid order direction: ${grpcDirection}`,
        });
    }
  }
}
