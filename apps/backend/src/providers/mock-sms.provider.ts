import { Injectable, Logger } from '@nestjs/common';
import { NotificationProvider, NotificationPayload, SendResult } from './provider.interface';

/**
 * Mock SMS Provider — simulates Twilio behavior.
 * In production: replace with Twilio REST API client.
 */
@Injectable()
export class MockSmsProvider implements NotificationProvider {
  readonly name = 'mock-sms';
  private readonly logger = new Logger(MockSmsProvider.name);

  async send(notification: NotificationPayload): Promise<SendResult> {
    // Simulate network latency (100–300ms — SMS gateways are slower)
    await this.sleep(100 + Math.random() * 200);

    // Simulate ~5% failure rate
    if (Math.random() < 0.05) {
      this.logger.warn(`[SIMULATED FAILURE] SMS for ${notification.userId}`);
      throw new Error('SMS gateway rate limit exceeded (simulated)');
    }

    const messageId = `mock-sms-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const phoneNumber = notification.payload['phone'] ?? `+1555${Math.floor(Math.random() * 9000000) + 1000000}`;

    this.logger.log(
      `📱 [MOCK] SMS sent | userId=${notification.userId} | template=${notification.templateId} | to=${phoneNumber} | msgId=${messageId}`,
    );

    return {
      success: true,
      messageId,
      metadata: {
        provider: 'mock-twilio',
        template: notification.templateId,
        to: phoneNumber,
        segments: 1,
      },
    };
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
