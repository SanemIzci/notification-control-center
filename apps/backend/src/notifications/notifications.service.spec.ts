import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { NotificationsService } from './notifications.service';
import { PrismaService } from '../database/prisma.service';
import { KafkaProducerService } from '../kafka/kafka.producer.service';
import { NotificationType } from '@prisma/client';

describe('NotificationsService', () => {
  let service: NotificationsService;
  let kafkaProducerMock: Record<string, jest.Mock>;
  let prismaMock: Record<string, jest.Mock>;
  let configMock: Record<string, jest.Mock>;

  beforeEach(async () => {
    kafkaProducerMock = {
      publishNotification: jest.fn(),
    };

    prismaMock = {
      notification: {
        findMany: jest.fn(),
        count: jest.fn(),
        findUnique: jest.fn(),
      },
    };

    configMock = {
      get: jest.fn().mockImplementation((key: string, defaultValue: any) => defaultValue),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationsService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: KafkaProducerService, useValue: kafkaProducerMock },
        { provide: ConfigService, useValue: configMock },
      ],
    }).compile();

    service = module.get<NotificationsService>(NotificationsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    const dto = {
      userId: 'user-123',
      type: NotificationType.EMAIL,
      templateId: 'welcome',
      payload: { name: 'Test' },
    };

    it('should generate an idempotency key if not provided', async () => {
      const result = await service.create(dto);

      expect(result.accepted).toBe(true);
      expect(result.idempotencyKey).toBeDefined();
      expect(typeof result.idempotencyKey).toBe('string');
      expect(result.idempotencyKey.length).toBeGreaterThan(0);

      expect(kafkaProducerMock.publishNotification).toHaveBeenCalledWith({
        ...dto,
        idempotencyKey: result.idempotencyKey,
      });
    });

    it('should use the provided idempotency key if provided', async () => {
      const customDto = { ...dto, idempotencyKey: 'custom-key-123' };
      const result = await service.create(customDto);

      expect(result.idempotencyKey).toBe('custom-key-123');
      expect(kafkaProducerMock.publishNotification).toHaveBeenCalledWith({
        ...customDto,
        idempotencyKey: 'custom-key-123',
      });
    });

    it('should generate the same idempotency key for the same payload within the same time window', async () => {
      const result1 = await service.create(dto);
      const result2 = await service.create(dto);

      expect(result1.idempotencyKey).toEqual(result2.idempotencyKey);
    });

    it('should generate different keys for different users', async () => {
      const result1 = await service.create(dto);
      const result2 = await service.create({ ...dto, userId: 'user-456' });

      expect(result1.idempotencyKey).not.toEqual(result2.idempotencyKey);
    });
  });

  describe('findAll', () => {
    it('should return paginated data', async () => {
      prismaMock.notification.findMany.mockResolvedValue([{ id: 'notif-1' }]);
      prismaMock.notification.count.mockResolvedValue(1);

      const result = await service.findAll({ page: 1, limit: 10 });

      expect(result.data).toEqual([{ id: 'notif-1' }]);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(10);
      expect(result.totalPages).toBe(1);
      expect(prismaMock.notification.findMany).toHaveBeenCalled();
    });
  });
});
