import { IsEnum, IsNotEmpty, IsObject, IsString, IsUUID } from 'class-validator';
import { NotificationType } from '@prisma/client';

export class KafkaNotificationMessage {
  @IsUUID()
  userId: string;

  @IsEnum(NotificationType)
  type: NotificationType;

  @IsString()
  @IsNotEmpty()
  templateId: string;

  @IsObject()
  payload: Record<string, unknown>;

  @IsString()
  @IsNotEmpty()
  idempotencyKey: string;
}
