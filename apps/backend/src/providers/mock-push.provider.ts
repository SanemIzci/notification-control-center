import { Injectable, Logger } from '@nestjs/common';
import { NotificationProvider, NotificationPayload, SendResult } from './provider.interface';

/**
 * Mock Push Provider — simulates Firebase Cloud Messaging (FCM) behavior.
 * In production: replace with Firebase Admin SDK.
 */
@Injectable()
export class MockPushProvider implements NotificationProvider {
  readonly name = 'mock-push';
  private readonly logger = new Logger(MockPushProvider.name);

  async send(notification: NotificationPayload): Promise<SendResult> {
    // Push notifications are typically fastest (20–80ms)
    await this.sleep(20 + Math.random() * 60);

    // Simulate ~3% failure rate (device offline etc.)
    if (Math.random() < 0.03) {
      this.logger.warn(`[SIMULATED FAILURE] Push for ${notification.userId}`);
      throw new Error('Device token expired (simulated)');
    }

    const messageId = `mock-push-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

    this.logger.log(
      `🔔 [MOCK] Push sent | userId=${notification.userId} | template=${notification.templateId} | msgId=${messageId}`,
    );

    return {
      success: true,
      messageId,
      metadata: {
        provider: 'mock-fcm',
        template: notification.templateId,
        deviceToken: notification.payload['deviceToken'] ?? 'mock-device-token',
      },
    };
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
