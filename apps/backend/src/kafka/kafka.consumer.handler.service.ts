import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../database/prisma.service';
import {
  NotificationStatus,
  NotificationEvent,
  NotificationType,
} from '@prisma/client';
import { KafkaNotificationMessage } from './dto/kafka-notification.dto';
import {
  EMAIL_QUEUE,
  SMS_QUEUE,
  PUSH_QUEUE,
} from '../queues/queues.constants';

@Injectable()
export class KafkaConsumerHandlerService {
  private readonly logger = new Logger(KafkaConsumerHandlerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly eventEmitter: EventEmitter2,
    @InjectQueue(EMAIL_QUEUE) private readonly emailQueue: Queue,
    @InjectQueue(SMS_QUEUE) private readonly smsQueue: Queue,
    @InjectQueue(PUSH_QUEUE) private readonly pushQueue: Queue,
  ) {}

  async handle(message: KafkaNotificationMessage): Promise<void> {
    this.logger.log(`Processing notification: ${message.idempotencyKey}`);

    // ─── Idempotency Check ───────────────────────────────────────────────
    const existing = await this.prisma.notification.findUnique({
      where: { idempotencyKey: message.idempotencyKey },
    });

    if (existing) {
      this.logger.warn(
        `Duplicate notification detected: ${message.idempotencyKey} (status: ${existing.status})`,
      );
      return; // Skip — already processed or processing
    }

    // ─── Persist to DB as PENDING ────────────────────────────────────────
    const notification = await this.prisma.notification.create({
      data: {
        idempotencyKey: message.idempotencyKey,
        userId: message.userId,
        type: message.type as NotificationType,
        templateId: message.templateId,
        payload: message.payload as object,
        status: NotificationStatus.PENDING,
        logs: {
          create: {
            event: NotificationEvent.ENQUEUED,
            metadata: { source: 'kafka', topic: 'notifications' },
          },
        },
      },
    });

    this.logger.log(`Notification ${notification.id} persisted as PENDING`);

    // ─── Enqueue to appropriate BullMQ queue ────────────────────────────
    const jobData = {
      notificationId: notification.id,
      userId: notification.userId,
      type: notification.type,
      templateId: notification.templateId,
      payload: notification.payload,
    };

    const jobOptions = {
      attempts: 3,
      backoff: { type: 'exponential', delay: 1000 },
      removeOnComplete: { count: 100 },
      removeOnFail: { count: 50 },
    };

    switch (notification.type) {
      case NotificationType.EMAIL:
        await this.emailQueue.add('send-email', jobData, jobOptions);
        break;
      case NotificationType.SMS:
        await this.smsQueue.add('send-sms', jobData, jobOptions);
        break;
      case NotificationType.PUSH:
        await this.pushQueue.add('send-push', jobData, jobOptions);
        break;
    }

    // Emit SSE event
    this.eventEmitter.emit('notification.enqueued', notification);
    this.logger.log(
      `Notification ${notification.id} enqueued to ${notification.type} queue`,
    );
  }
}
