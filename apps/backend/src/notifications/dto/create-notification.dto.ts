import {
  IsEnum,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { NotificationType } from '@prisma/client';

export class CreateNotificationDto {
  @ApiProperty({
    description: 'The user who should receive the notification',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @IsUUID()
  userId: string;

  @ApiProperty({
    description: 'Notification delivery channel',
    enum: NotificationType,
    example: NotificationType.EMAIL,
  })
  @IsEnum(NotificationType)
  type: NotificationType;

  @ApiProperty({
    description: 'Template identifier to use for rendering',
    example: 'welcome-email-v2',
  })
  @IsString()
  @IsNotEmpty()
  templateId: string;

  @ApiProperty({
    description: 'Template variables for rendering',
    example: { userName: 'Alice', activationLink: 'https://example.com/activate' },
  })
  @IsObject()
  payload: Record<string, unknown>;

  @ApiPropertyOptional({
    description:
      'Optional client-provided idempotency key. If not provided, one will be generated.',
    example: 'order-123-welcome-email',
  })
  @IsOptional()
  @IsString()
  idempotencyKey?: string;
}
