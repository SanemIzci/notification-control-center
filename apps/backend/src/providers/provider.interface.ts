export interface SendResult {
  success: boolean;
  messageId?: string;
  error?: string;
  metadata?: Record<string, unknown>;
}

export interface NotificationPayload {
  notificationId: string;
  userId: string;
  templateId: string;
  payload: Record<string, unknown>;
}

/**
 * Strategy Pattern interface for notification providers.
 * Any new provider (SendGrid, Twilio, Firebase, etc.) simply implements this interface.
 * The rest of the system doesn't need to change — Open/Closed Principle.
 */
export interface NotificationProvider {
  readonly name: string;
  send(notification: NotificationPayload): Promise<SendResult>;
}
