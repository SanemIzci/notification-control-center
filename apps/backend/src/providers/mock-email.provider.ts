import { Injectable, Logger } from '@nestjs/common';
import { NotificationProvider, NotificationPayload, SendResult } from './provider.interface';

/**
 * Mock Email Provider — simulates SendGrid behavior.
 * Introduces realistic latency and occasional failures to test retry logic.
 *
 * In production: replace with:
 *   const sgMail = require('@sendgrid/mail');
 *   sgMail.setApiKey(process.env.SENDGRID_API_KEY);
 */
@Injectable()
export class MockEmailProvider implements NotificationProvider {
  readonly name = 'mock-email';
  private readonly logger = new Logger(MockEmailProvider.name);

  async send(notification: NotificationPayload): Promise<SendResult> {
    // Simulate network latency (50–200ms)
    await this.sleep(50 + Math.random() * 150);

    // Simulate ~10% failure rate for testing retry logic
    if (Math.random() < 0.1) {
      this.logger.warn(`[SIMULATED FAILURE] Email for ${notification.userId}`);
      throw new Error('SMTP connection timeout (simulated)');
    }

    const messageId = `mock-email-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

    this.logger.log(
      `📧 [MOCK] Email sent | userId=${notification.userId} | template=${notification.templateId} | msgId=${messageId}`,
    );

    return {
      success: true,
      messageId,
      metadata: {
        provider: 'mock-sendgrid',
        template: notification.templateId,
        recipient: notification.payload['email'] ?? `user-${notification.userId}@example.com`,
      },
    };
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
