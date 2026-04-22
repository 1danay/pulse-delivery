import { RpcException } from '@nestjs/microservices';
import { TicketReportType as GrpcTicketReportType } from '../../../../../proto/src/grpc/protobufs/support';

import { TicketReportType as DbTicketReportType } from '@prisma/client';
import { assertNever } from '.';

export function mapGrpcReportType(
  type: GrpcTicketReportType,
): DbTicketReportType {
  switch (type) {
    case GrpcTicketReportType.RegisterRestaurant:
      return DbTicketReportType.RegisterRestaurant;

    case GrpcTicketReportType.Complaint:
      return DbTicketReportType.Complaint;

    case GrpcTicketReportType.UNRECOGNIZED:
      throw new RpcException({
        code: 3, // gRPC INVALID_ARGUMENT
        message: `Unrecognized gRPC report type: ${type}`,
      });

    default:
      return assertNever(type);
  }
}

export function mapDbReportType(
  type: DbTicketReportType,
): GrpcTicketReportType {
  switch (type) {
    case DbTicketReportType.RegisterRestaurant:
      return GrpcTicketReportType.RegisterRestaurant;

    case DbTicketReportType.Complaint:
      return GrpcTicketReportType.Complaint;

    default:
      return assertNever(type);
  }
}
