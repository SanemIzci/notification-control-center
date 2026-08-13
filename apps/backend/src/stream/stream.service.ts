import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { Observable, Subject } from 'rxjs';
import { MessageEvent } from '@nestjs/common';

/**
 * StreamService — bridges internal EventEmitter events to SSE clients.
 *
 * When processors emit 'notification.sent', 'notification.failed' etc.,
 * this service broadcasts them to all connected SSE clients in real-time.
 */
@Injectable()
export class StreamService implements OnModuleDestroy {
  private readonly logger = new Logger(StreamService.name);
  private readonly subject = new Subject<MessageEvent>();

  getStream(): Observable<MessageEvent> {
    return this.subject.asObservable();
  }

  @OnEvent('notification.enqueued')
  handleEnqueued(notification: unknown) {
    this.broadcast('notification.enqueued', notification);
  }

  @OnEvent('notification.sent')
  handleSent(notification: unknown) {
    this.broadcast('notification.sent', notification);
  }

  @OnEvent('notification.failed')
  handleFailed(notification: unknown) {
    this.broadcast('notification.failed', notification);
  }

  private broadcast(event: string, data: unknown) {
    const message: MessageEvent = {
      type: event,
      data: JSON.stringify(data),
    };
    this.subject.next(message);
    this.logger.debug(`SSE broadcast: ${event}`);
  }

  onModuleDestroy() {
    this.subject.complete();
  }
}
