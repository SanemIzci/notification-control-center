import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Kafka, Consumer, EachMessagePayload } from 'kafkajs';
import { KafkaConsumerHandlerService } from './kafka.consumer.handler.service';
import { KAFKA_TOPICS } from './kafka.constants';

/**
 * KafkaConsumerService — uses KafkaJS directly for consuming messages.
 * This avoids NestJS microservice DI complexity while keeping full control.
 */
@Injectable()
export class KafkaConsumerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(KafkaConsumerService.name);
  private consumer: Consumer;

  constructor(
    private readonly configService: ConfigService,
    private readonly handler: KafkaConsumerHandlerService,
  ) {
    const kafka = new Kafka({
      clientId: this.configService.get<string>('kafka.clientId') ?? 'ncc-consumer',
      brokers: this.configService.get<string[]>('kafka.brokers') ?? ['localhost:29092'],
      retry: {
        initialRetryTime: 500,
        retries: 10,
      },
    });

    this.consumer = kafka.consumer({
      groupId: this.configService.get<string>('kafka.groupId') ?? 'ncc-consumer-group',
    });
  }

  async onModuleInit() {
    await this.consumer.connect();
    await this.consumer.subscribe({
      topic: KAFKA_TOPICS.NOTIFICATIONS,
      fromBeginning: false,
    });

    await this.consumer.run({
      eachMessage: async (payload: EachMessagePayload) => {
        const { message } = payload;
        const value = message.value?.toString();

        if (!value) return;

        try {
          const notification = JSON.parse(value);
          await this.handler.handle(notification);
        } catch (error) {
          this.logger.error(
            `Failed to process Kafka message: ${(error as Error).message}`,
            (error as Error).stack,
          );
        }
      },
    });

    this.logger.log(`✅ Kafka consumer connected | topic: ${KAFKA_TOPICS.NOTIFICATIONS}`);
  }

  async onModuleDestroy() {
    await this.consumer.disconnect();
    this.logger.log('Kafka consumer disconnected');
  }
}
