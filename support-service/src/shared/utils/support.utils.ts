import { Message } from '@prisma/client';
import { MessageModel } from '../../../../proto/src/grpc/protobufs/support';
import { dateToTimestamp } from '../../../../shared/lib/helper/utils';
import { mapUserRoleToProto } from '../utils/mappers/user-role';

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
}
