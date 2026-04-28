import { Controller, UseGuards } from '@nestjs/common';
import { ReportService } from './report.service';
import { GrpcMethod } from '@nestjs/microservices';
import {
  AssignTicketReviewerRequest,
  AssignTicketReviewerResponse,
  GetMessagesRequest,
  GetMessagesResponse,
  GetTicketsRequest,
  GetTicketsResponse,
  MessageModel,
  RejectTicketRequest,
  RejectTicketResponse,
  ResolveTicketRequest,
  ResolveTicketResponse,
  SendMessageRequest,
} from '../../../proto/src/grpc/protobufs/support';
import { CurrentUser, GrpcAuthGuard } from '@pulse-delivery/shared';
import { ReportStatus } from '@prisma/client';

@Controller()
export class ReportController {
  constructor(private readonly reportService: ReportService) {}

  @UseGuards(GrpcAuthGuard)
  @GrpcMethod('SupportProtoService', 'SendMessage')
  public async sendMessage(
    @CurrentUser('id') userId: string,
    request: SendMessageRequest,
  ): Promise<MessageModel> {
    return await this.reportService.sendReportMessage(request, userId);
  }

  @UseGuards(GrpcAuthGuard)
  @GrpcMethod('SupportProtoService', 'GetTicketMessages')
  public async getTicketMessages(
    @CurrentUser('id') userId: string,
    request: GetMessagesRequest,
  ): Promise<GetMessagesResponse> {
    return await this.reportService.getTicketMessages(request, userId);
  }

  @UseGuards(GrpcAuthGuard)
  @GrpcMethod('SupportProtoService', 'GetTickets')
  public async getTickets(
    @CurrentUser('id') userId: string,
    request: GetTicketsRequest,
  ): Promise<GetTicketsResponse> {
    return await this.reportService.getTickets(request, userId);
  }

  @UseGuards(GrpcAuthGuard)
  @GrpcMethod('SupportProtoService', 'AssignTicketReviewer')
  public async assignTicketReviewer(
    @CurrentUser('id') userId: string,
    request: AssignTicketReviewerRequest,
  ): Promise<AssignTicketReviewerResponse> {
    return await this.reportService.assignTicketReviewer(request, userId);
  }

  @UseGuards(GrpcAuthGuard)
  @GrpcMethod('SupportProtoService', 'ResolveTicket')
  public async resolveTicket(
    @CurrentUser('id') userId: string,
    request: ResolveTicketRequest,
  ): Promise<ResolveTicketResponse> {
    return await this.reportService.closeTicket(
      request,
      userId,
      ReportStatus.Resolved,
    );
  }

  @UseGuards(GrpcAuthGuard)
  @GrpcMethod('SupportProtoService', 'ResolveTicket')
  public async rejectTicket(
    @CurrentUser('id') userId: string,
    request: RejectTicketRequest,
  ): Promise<RejectTicketResponse> {
    return await this.reportService.closeTicket(
      request,
      userId,
      ReportStatus.Rejected,
    );
  }
}
