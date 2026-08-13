import { Processor, WorkerHost, OnWorkerEvent, InjectQueue } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job, Queue } from 'bullmq';
import { NotificationStatus, NotificationEvent, NotificationType } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ProviderFactory } from '../../providers/provider.factory';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { SMS_QUEUE, DLQ_QUEUE } from '../queues.constants';
import { NotificationJobData } from './email.processor';

@Processor(SMS_QUEUE, { concurrency: 3 })
export class SmsProcessor extends WorkerHost {
  private readonly logger = new Logger(SmsProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly providerFactory: ProviderFactory,
    private readonly eventEmitter: EventEmitter2,
    @InjectQueue(DLQ_QUEUE) private readonly dlqQueue: Queue,
  ) {
    super();
  }

  async process(job: Job<NotificationJobData>): Promise<void> {
    const { notificationId, userId, templateId, payload } = job.data;
    const attempt = job.attemptsMade + 1;
    const maxAttempts = job.opts.attempts ?? 3;

    this.logger.log(
      `Processing SMS job ${job.id} | notificationId=${notificationId} | attempt=${attempt}`,
    );

    await this.prisma.notification.update({
      where: { id: notificationId },
      data: {
        status: NotificationStatus.PROCESSING,
        attemptCount: { increment: 1 },
        logs: {
          create: {
            event: NotificationEvent.PROCESSING,
            metadata: { jobId: job.id, attempt },
          },
        },
      },
    });

    const provider = this.providerFactory.getProvider(NotificationType.SMS);

    try {
      const result = await provider.send({ notificationId, userId, templateId, payload });

      const updated = await this.prisma.notification.update({
        where: { id: notificationId },
        data: {
          status: NotificationStatus.SENT,
          sentAt: new Date(),
          logs: {
            create: {
              event: NotificationEvent.SENT,
              provider: provider.name,
              metadata: result.metadata as never,
            },
          },
        },
      });

      this.eventEmitter.emit('notification.sent', updated);
      this.logger.log(`✅ SMS sent | notificationId=${notificationId} | msgId=${result.messageId}`);
    } catch (error) {
      const isLastAttempt = attempt >= maxAttempts;
      const errorMessage = (error as Error).message;

      this.logger.error(
        `❌ SMS failed | notificationId=${notificationId} | attempt=${attempt} | error=${errorMessage}`,
      );

      await this.prisma.notification.update({
        where: { id: notificationId },
        data: {
          status: isLastAttempt ? NotificationStatus.FAILED : NotificationStatus.PROCESSING,
          failedAt: isLastAttempt ? new Date() : undefined,
          logs: {
            create: {
              event: isLastAttempt ? NotificationEvent.FAILED : NotificationEvent.RETRY,
              provider: provider.name,
              errorMessage,
              metadata: { attempt, isLastAttempt },
            },
          },
        },
      });

      if (isLastAttempt) {
        await this.dlqQueue.add('failed-notification', {
          ...job.data,
          reason: errorMessage,
          originalQueue: SMS_QUEUE,
          failedAt: new Date().toISOString(),
        }, { removeOnComplete: false });

        const notification = await this.prisma.notification.findUnique({ where: { id: notificationId } });
        this.eventEmitter.emit('notification.failed', notification);
        this.logger.warn(`☠️  SMS moved to DLQ | notificationId=${notificationId}`);
      }

      throw error;
    }
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job<NotificationJobData>, error: Error) {
    const isLastAttempt = job.attemptsMade >= (job.opts.attempts ?? 3) - 1;
    if (isLastAttempt) {
      this.logger.error(`SMS Job ${job.id} permanently failed: ${error.message}`);
    }
  }
}
