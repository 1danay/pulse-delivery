import { RpcException } from '@nestjs/microservices';
import { ReportStatus as GrpcReportStatus } from '../../../../../proto/src/grpc/protobufs/support';

import { ReportStatus as DbReportStatus } from '@prisma/client';
import { assertNever } from '.';

export function mapGrpcReportStatus(status: GrpcReportStatus): DbReportStatus {
  switch (status) {
    case GrpcReportStatus.Pending:
      return DbReportStatus.Pending;

    case GrpcReportStatus.Resolved:
      return DbReportStatus.Resolved;

    case GrpcReportStatus.Rejected:
      return DbReportStatus.Rejected;

    case GrpcReportStatus.UNRECOGNIZED:
      throw new RpcException({
        code: 3, // gRPC INVALID_ARGUMENT
        message: `Unrecognized gRPC report status: ${status}`,
      });

    default:
      return assertNever(status);
  }
}

export function mapDbReportStatus(status: DbReportStatus): GrpcReportStatus {
  switch (status) {
    case DbReportStatus.Pending:
      return GrpcReportStatus.Pending;

    case DbReportStatus.Resolved:
      return GrpcReportStatus.Resolved;

    case DbReportStatus.Rejected:
      return GrpcReportStatus.Rejected;

    default:
      return assertNever(status);
  }
}
