import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { NotificationStatus, NotificationEvent, NotificationType } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ProviderFactory } from '../../providers/provider.factory';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { EMAIL_QUEUE, DLQ_QUEUE } from '../queues.constants';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

export interface NotificationJobData {
  notificationId: string;
  userId: string;
  type: NotificationType;
  templateId: string;
  payload: Record<string, unknown>;
}

@Processor(EMAIL_QUEUE, { concurrency: 5 })
export class EmailProcessor extends WorkerHost {
  private readonly logger = new Logger(EmailProcessor.name);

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
      `Processing email job ${job.id} | notificationId=${notificationId} | attempt=${attempt}`,
    );

    // ─── Mark as PROCESSING ───────────────────────────────────────────────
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

    // ─── Send via Provider (Strategy Pattern) ────────────────────────────
    const provider = this.providerFactory.getProvider(NotificationType.EMAIL);

    try {
      const result = await provider.send({ notificationId, userId, templateId, payload });

      // ─── Mark as SENT ─────────────────────────────────────────────────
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
      this.logger.log(`✅ Email sent | notificationId=${notificationId} | msgId=${result.messageId}`);
    } catch (error) {
      const isLastAttempt = attempt >= maxAttempts;
      const errorMessage = (error as Error).message;

      this.logger.error(
        `❌ Email failed | notificationId=${notificationId} | attempt=${attempt} | error=${errorMessage}`,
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
        // ─── Move to Dead Letter Queue ─────────────────────────────────
        await this.dlqQueue.add('failed-notification', {
          ...job.data,
          reason: errorMessage,
          originalQueue: EMAIL_QUEUE,
          failedAt: new Date().toISOString(),
        }, { removeOnComplete: false });

        const notification = await this.prisma.notification.findUnique({
          where: { id: notificationId },
        });
        this.eventEmitter.emit('notification.failed', notification);
        this.logger.warn(`☠️  Email moved to DLQ | notificationId=${notificationId}`);
      }

      throw error; // Re-throw so BullMQ can schedule retry
    }
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job<NotificationJobData>, error: Error) {
    const isLastAttempt = job.attemptsMade >= (job.opts.attempts ?? 3) - 1;
    if (isLastAttempt) {
      this.logger.error(`Job ${job.id} permanently failed: ${error.message}`);
    }
  }
}
