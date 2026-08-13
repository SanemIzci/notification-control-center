import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { EMAIL_QUEUE, SMS_QUEUE, PUSH_QUEUE, DLQ_QUEUE } from './queues.constants';

@ApiTags('queues')
@Controller('queues')
export class QueuesController {
  constructor(
    @InjectQueue(EMAIL_QUEUE) private readonly emailQueue: Queue,
    @InjectQueue(SMS_QUEUE) private readonly smsQueue: Queue,
    @InjectQueue(PUSH_QUEUE) private readonly pushQueue: Queue,
    @InjectQueue(DLQ_QUEUE) private readonly dlqQueue: Queue,
  ) {}

  @Get('stats')
  @ApiOperation({ summary: 'Get BullMQ queue statistics for all queues' })
  async getStats() {
    const [emailCounts, smsCounts, pushCounts, dlqCounts] = await Promise.all([
      this.emailQueue.getJobCounts('active', 'waiting', 'completed', 'failed', 'delayed'),
      this.smsQueue.getJobCounts('active', 'waiting', 'completed', 'failed', 'delayed'),
      this.pushQueue.getJobCounts('active', 'waiting', 'completed', 'failed', 'delayed'),
      this.dlqQueue.getJobCounts('active', 'waiting', 'completed', 'failed'),
    ]);

    return {
      timestamp: new Date().toISOString(),
      queues: [
        { name: EMAIL_QUEUE, label: 'Email', ...emailCounts },
        { name: SMS_QUEUE, label: 'SMS', ...smsCounts },
        { name: PUSH_QUEUE, label: 'Push', ...pushCounts },
        { name: DLQ_QUEUE, label: 'Dead Letter', ...dlqCounts },
      ],
    };
  }

  @Get('health')
  @ApiOperation({ summary: 'Check BullMQ connection health' })
  async getHealth() {
    try {
      await this.emailQueue.getJobCounts();
      return { status: 'ok', message: 'BullMQ Redis connection is healthy' };
    } catch {
      return { status: 'error', message: 'BullMQ Redis connection failed' };
    }
  }
}
