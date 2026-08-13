import { Injectable, Logger } from '@nestjs/common';
import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { DLQ_QUEUE } from '../queues.constants';

export interface DlqJobData {
  notificationId: string;
  userId: string;
  type: string;
  templateId: string;
  payload: Record<string, unknown>;
  reason: string;
  originalQueue: string;
  failedAt: string;
}

/**
 * Dead Letter Queue Processor — handles permanently failed notifications.
 * In production this would alert on-call engineers, write to an audit log,
 * or trigger a manual review workflow.
 */
@Injectable()
@Processor(DLQ_QUEUE, { concurrency: 1 })
export class DlqProcessor extends WorkerHost {
  private readonly logger = new Logger(DlqProcessor.name);

  async process(job: Job<DlqJobData>): Promise<void> {
    const { notificationId, userId, type, originalQueue, reason, failedAt } = job.data;

    this.logger.warn(
      `☠️  DLQ — Permanent failure recorded | notificationId=${notificationId} ` +
      `| type=${type} | userId=${userId} | queue=${originalQueue} | reason=${reason} | failedAt=${failedAt}`,
    );

    // In production: send alert to PagerDuty / Slack / email on-call
    // For now, we just log it clearly so the mülakat demo shows the pattern
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job<DlqJobData>) {
    this.logger.log(`DLQ job ${job.id} acknowledged | notificationId=${job.data.notificationId}`);
  }
}
