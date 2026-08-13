import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';
import { KAFKA_CLIENT, KAFKA_TOPICS } from './kafka.constants';

@Injectable()
export class KafkaProducerService implements OnModuleInit {
  private readonly logger = new Logger(KafkaProducerService.name);

  constructor(
    @Inject(KAFKA_CLIENT) private readonly kafkaClient: ClientKafka,
  ) {}

  async onModuleInit() {
    await this.kafkaClient.connect();
    this.logger.log('Kafka producer connected');
  }

  async publishNotification(message: unknown): Promise<void> {
    const topic = KAFKA_TOPICS.NOTIFICATIONS;
    this.logger.debug(`Publishing to topic "${topic}": ${JSON.stringify(message)}`);

    // emit() is fire-and-forget — producer doesn't wait for consumer ACK
    this.kafkaClient.emit(topic, {
      value: JSON.stringify(message),
    });
  }
}
