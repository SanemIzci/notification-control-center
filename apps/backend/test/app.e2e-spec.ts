import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { KafkaProducerService } from '../src/kafka/kafka.producer.service';
import { KafkaConsumerService } from '../src/kafka/kafka.consumer.service';
import { GlobalExceptionFilter } from '../src/common/filters/global-exception.filter';

describe('Notifications API (e2e)', () => {
  let app: INestApplication<App>;
  let kafkaProducerMock: any;

  beforeAll(async () => {
    kafkaProducerMock = {
      publishNotification: jest.fn().mockResolvedValue(undefined),
      onModuleInit: jest.fn(),
      onModuleDestroy: jest.fn(),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      // Override Kafka to avoid connecting to real broker during tests
      .overrideProvider(KafkaProducerService)
      .useValue(kafkaProducerMock)
      .overrideProvider(KafkaConsumerService)
      .useValue({
        onModuleInit: jest.fn(),
        onModuleDestroy: jest.fn(),
      })
      .compile();

    app = moduleFixture.createNestApplication();
    
    // Apply the same global pipes and filters as main.ts
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new GlobalExceptionFilter());

    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Health Check', () => {
    it('/api/v1/health (GET)', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/health')
        .expect(200);
      
      expect(response.body).toHaveProperty('status', 'ok');
      expect(response.body).toHaveProperty('info');
    });
  });

  describe('Notifications API', () => {
    it('/api/v1/notifications (POST) - Valid payload', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/notifications')
        .send({
          userId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', // Must be UUID
          type: 'EMAIL',
          templateId: 'welcome',
          payload: { name: 'E2E Test' },
        })
        .expect(202);

      expect(response.body).toHaveProperty('accepted', true);
      expect(response.body).toHaveProperty('idempotencyKey');
      expect(response.body.message).toBe('Notification queued for processing');

      // Verify kafka producer was called
      expect(kafkaProducerMock.publishNotification).toHaveBeenCalledTimes(1);
    });

    it('/api/v1/notifications (POST) - Invalid payload (missing type)', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/notifications')
        .send({
          userId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
          templateId: 'welcome',
          payload: { name: 'E2E Test' },
        })
        .expect(400);

      // Verify the GlobalExceptionFilter structure
      expect(response.body).toHaveProperty('statusCode', 400);
      expect(response.body).toHaveProperty('message');
      expect(Array.isArray(response.body.message)).toBe(true);
      expect(response.body.message[0]).toContain('type must be one of the following values');
      expect(response.body).toHaveProperty('error', 'Bad Request');
    });

    it('/api/v1/notifications (GET) - Pagination', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/notifications?page=1&limit=5')
        .expect(200);

      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('total');
      expect(response.body).toHaveProperty('page', 1);
      expect(response.body).toHaveProperty('limit', 5);
      expect(Array.isArray(response.body.data)).toBe(true);
    });
  });
});
