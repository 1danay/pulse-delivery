import { RpcException } from '@nestjs/microservices';
import { TicketReportType as GrpcTicketReportType } from '../../../../../proto/src/grpc/protobufs/support';

import { TicketReportType as DbTicketReportType } from '@prisma/client';

export function mapReportType(type: GrpcTicketReportType): DbTicketReportType {
  switch (type) {
    case GrpcTicketReportType.RegisterRestaurant:
      return DbTicketReportType.RegisterRestaurant;

    case GrpcTicketReportType.Complaint:
      return DbTicketReportType.Complaint;

    default:
      throw new RpcException({
        code: 3, // gRPC INVALID_ARGUMENT
        message: 'Invalid ticket report type',
      });
  }
}
