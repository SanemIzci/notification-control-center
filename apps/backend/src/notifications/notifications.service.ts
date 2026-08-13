import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'crypto';
import { PrismaService } from '../database/prisma.service';
import { KafkaProducerService } from '../kafka/kafka.producer.service';
import { CreateNotificationDto } from './dto/create-notification.dto';
import { QueryNotificationsDto } from './dto/query-notifications.dto';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly kafkaProducer: KafkaProducerService,
    private readonly configService: ConfigService,
  ) {}

  async create(dto: CreateNotificationDto) {
    // ─── Generate Idempotency Key ────────────────────────────────────────
    const idempotencyKey =
      dto.idempotencyKey ?? this.generateIdempotencyKey(dto);

    this.logger.log(
      `Received notification request: type=${dto.type}, userId=${dto.userId}, key=${idempotencyKey}`,
    );

    // ─── Publish to Kafka (fire-and-forget) ──────────────────────────────
    await this.kafkaProducer.publishNotification({
      ...dto,
      idempotencyKey,
    });

    // ─── Return 202 Accepted immediately ─────────────────────────────────
    return {
      accepted: true,
      idempotencyKey,
      message: 'Notification queued for processing',
    };
  }

  async findAll(query: QueryNotificationsDto) {
    const { page = 1, limit = 20, status, type, userId } = query;
    const skip = (page - 1) * limit;

    const where = {
      ...(status && { status }),
      ...(type && { type }),
      ...(userId && { userId }),
    };

    const [data, total] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { logs: { orderBy: { createdAt: 'asc' } } },
      }),
      this.prisma.notification.count({ where }),
    ]);

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(id: string) {
    const notification = await this.prisma.notification.findUnique({
      where: { id },
      include: { logs: { orderBy: { createdAt: 'asc' } } },
    });

    if (!notification) {
      throw new NotFoundException(`Notification #${id} not found`);
    }

    return notification;
  }

  async getStats() {
    const [total, pending, processing, sent, failed, duplicate] =
      await Promise.all([
        this.prisma.notification.count(),
        this.prisma.notification.count({ where: { status: 'PENDING' } }),
        this.prisma.notification.count({ where: { status: 'PROCESSING' } }),
        this.prisma.notification.count({ where: { status: 'SENT' } }),
        this.prisma.notification.count({ where: { status: 'FAILED' } }),
        this.prisma.notification.count({ where: { status: 'DUPLICATE' } }),
      ]);

    return { total, pending, processing, sent, failed, duplicate };
  }

  private generateIdempotencyKey(dto: CreateNotificationDto): string {
    const windowHours = this.configService.get<number>(
      'idempotency.windowHours',
      24,
    );
    // Time window: floor to N-hour bucket
    const windowMs = windowHours * 60 * 60 * 1000;
    const timeWindow = Math.floor(Date.now() / windowMs);

    const raw = `${dto.userId}:${dto.type}:${dto.templateId}:${timeWindow}`;
    return createHash('sha256').update(raw).digest('hex').slice(0, 32);
  }
}
