import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Sse,
  MessageEvent,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Observable } from 'rxjs';
import { NotificationsService } from './notifications.service';
import { StreamService } from '../stream/stream.service';
import { CreateNotificationDto } from './dto/create-notification.dto';
import { QueryNotificationsDto } from './dto/query-notifications.dto';

@ApiTags('notifications')
@Controller('notifications')
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly streamService: StreamService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary: 'Submit a notification',
    description:
      'Publishes the notification to Kafka and returns 202 immediately. The system processes it asynchronously.',
  })
  @ApiResponse({ status: 202, description: 'Notification accepted for processing' })
  @ApiResponse({ status: 400, description: 'Invalid request body' })
  create(@Body() createNotificationDto: CreateNotificationDto) {
    return this.notificationsService.create(createNotificationDto);
  }

  @Get()
  @ApiOperation({ summary: 'List all notifications with pagination and filtering' })
  findAll(@Query() query: QueryNotificationsDto) {
    return this.notificationsService.findAll(query);
  }

  @Get('stats')
  @ApiOperation({ summary: 'Get notification status statistics' })
  getStats() {
    return this.notificationsService.getStats();
  }

  @Get('stream')
  @Sse()
  @ApiOperation({
    summary: 'Real-time notification event stream (SSE)',
    description: 'Subscribe to live notification events via Server-Sent Events.',
  })
  stream(): Observable<MessageEvent> {
    return this.streamService.getStream();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single notification by ID' })
  @ApiResponse({ status: 404, description: 'Notification not found' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.notificationsService.findOne(id);
  }
}
