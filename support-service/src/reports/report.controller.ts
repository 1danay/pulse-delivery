import { Controller, UseGuards } from '@nestjs/common';
import { ReportService } from './report.service';
import { GrpcMethod } from '@nestjs/microservices';
import {
  GetMessagesRequest,
  SendMessageRequest,
} from '../../../proto/src/grpc/protobufs/support';
import { GrpcAuthGuard } from '../../../shared/src/guards';
import { CurrentUser } from '../../../shared/src/decorators';

@Controller()
export class ReportController {
  constructor(private readonly reportService: ReportService) {}

  @UseGuards(GrpcAuthGuard)
  @GrpcMethod('SupportProtoService', 'SendMessage')
  public async sendMessage(
    @CurrentUser('id') userId: string,
    request: SendMessageRequest,
  ) {
    return await this.reportService.sendReportMessage(request, userId);
  }

  @UseGuards(GrpcAuthGuard)
  @GrpcMethod('SupportProtoService', 'GetTicketMessages')
  public async getTicketMessages(
    @CurrentUser('id') userId: string,
    request: GetMessagesRequest,
  ) {
    return await this.reportService.getTicketMessages(request, userId);
  }
}
