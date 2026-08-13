import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { KafkaConsumerHandlerService } from '../kafka/kafka.consumer.handler.service';
import { KafkaConsumerService } from '../kafka/kafka.consumer.service';
import { EMAIL_QUEUE, SMS_QUEUE, PUSH_QUEUE, DLQ_QUEUE } from '../queues/queues.constants';

import { StreamModule } from '../stream/stream.module';

@Module({
  imports: [
    BullModule.registerQueue(
      { name: EMAIL_QUEUE },
      { name: SMS_QUEUE },
      { name: PUSH_QUEUE },
      { name: DLQ_QUEUE },
    ),
    StreamModule,
  ],
  controllers: [NotificationsController],
  providers: [NotificationsService, KafkaConsumerHandlerService, KafkaConsumerService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
