import { Injectable } from '@nestjs/common';
import { NotificationType } from '@prisma/client';
import { NotificationProvider } from './provider.interface';
import { MockEmailProvider } from './mock-email.provider';
import { MockSmsProvider } from './mock-sms.provider';
import { MockPushProvider } from './mock-push.provider';

/**
 * ProviderFactory — Factory + Strategy Pattern implementation.
 *
 * Selects the correct NotificationProvider implementation at runtime
 * based on the notification type. Adding a new channel (e.g., Slack, WhatsApp)
 * requires only:
 *   1. Implement NotificationProvider
 *   2. Register it here
 *   3. Zero changes to processors or service layer — Open/Closed Principle
 */
@Injectable()
export class ProviderFactory {
  private readonly providers: Map<NotificationType, NotificationProvider>;

  constructor(
    private readonly emailProvider: MockEmailProvider,
    private readonly smsProvider: MockSmsProvider,
    private readonly pushProvider: MockPushProvider,
  ) {
    this.providers = new Map<NotificationType, NotificationProvider>([
      [NotificationType.EMAIL, emailProvider as NotificationProvider],
      [NotificationType.SMS, smsProvider as NotificationProvider],
      [NotificationType.PUSH, pushProvider as NotificationProvider],
    ]);
  }

  getProvider(type: NotificationType): NotificationProvider {
    const provider = this.providers.get(type);

    if (!provider) {
      throw new Error(`No provider registered for notification type: ${type}`);
    }

    return provider;
  }
}
