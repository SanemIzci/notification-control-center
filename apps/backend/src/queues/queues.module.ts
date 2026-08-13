import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { EmailProcessor } from './processors/email.processor';
import { SmsProcessor } from './processors/sms.processor';
import { PushProcessor } from './processors/push.processor';
import { DlqProcessor } from './processors/dlq.processor';
import { QueuesController } from './queues.controller';
import { EMAIL_QUEUE, SMS_QUEUE, PUSH_QUEUE, DLQ_QUEUE } from './queues.constants';
import { ProvidersModule } from '../providers/providers.module';

@Module({
  imports: [
    BullModule.forRootAsync({
      useFactory: (configService: ConfigService) => ({
        connection: {
          host: configService.get<string>('redis.host') ?? 'localhost',
          port: configService.get<number>('redis.port') ?? 6380,
          password: configService.get<string>('redis.password'),
        },
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: 'exponential', delay: 1000 },
          removeOnComplete: { count: 500 }, // Keep last 500 completed jobs
          removeOnFail: false,              // Always keep failed jobs for inspection
        },
      }),
      inject: [ConfigService],
    }),
    // ─── Queues — rate limiting handled at processor concurrency level ─────
    BullModule.registerQueue(
      { name: EMAIL_QUEUE },
      { name: SMS_QUEUE },
      { name: PUSH_QUEUE },
      {
        name: DLQ_QUEUE,
        defaultJobOptions: {
          attempts: 1, // DLQ jobs don't retry
          removeOnComplete: false,
          removeOnFail: false,
        },
      },
    ),
    ProvidersModule,
  ],
  controllers: [QueuesController],
  providers: [EmailProcessor, SmsProcessor, PushProcessor, DlqProcessor],
  exports: [BullModule],
})
export class QueuesModule {}
