// Shared types between backend and frontend
// This package is imported by both apps

export enum NotificationType {
  EMAIL = 'EMAIL',
  SMS = 'SMS',
  PUSH = 'PUSH',
}

export enum NotificationStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  SENT = 'SENT',
  FAILED = 'FAILED',
  DUPLICATE = 'DUPLICATE',
}

export enum NotificationEvent {
  ENQUEUED = 'ENQUEUED',
  PROCESSING = 'PROCESSING',
  RETRY = 'RETRY',
  SENT = 'SENT',
  FAILED = 'FAILED',
  DUPLICATE = 'DUPLICATE',
}

export interface NotificationPayload {
  userId: string;
  type: NotificationType;
  templateId: string;
  payload: Record<string, unknown>;
  idempotencyKey?: string;
}

export interface NotificationRecord {
  id: string;
  idempotencyKey: string;
  userId: string;
  type: NotificationType;
  templateId: string;
  payload: Record<string, unknown>;
  status: NotificationStatus;
  attemptCount: number;
  createdAt: string;
  sentAt?: string;
  failedAt?: string;
}

export interface NotificationLog {
  id: string;
  notificationId: string;
  event: NotificationEvent;
  provider?: string;
  errorMessage?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface QueueStats {
  name: string;
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
