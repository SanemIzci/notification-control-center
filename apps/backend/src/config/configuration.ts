export default () => ({
  port: parseInt(process.env.PORT || '3001', 10),
  nodeEnv: process.env.NODE_ENV || 'development',

  database: {
    url: process.env.DATABASE_URL,
  },

  kafka: {
    brokers: (process.env.KAFKA_BROKERS || 'localhost:29092').split(','),
    clientId: process.env.KAFKA_CLIENT_ID || 'notification-control-center',
    groupId: process.env.KAFKA_GROUP_ID || 'ncc-consumer-group',
    topics: {
      notifications: process.env.KAFKA_TOPIC_NOTIFICATIONS || 'notifications',
    },
  },

  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || 'redis_pass',
  },

  rateLimits: {
    email: {
      max: parseInt(process.env.EMAIL_RATE_LIMIT_MAX || '10', 10),
      duration: parseInt(process.env.EMAIL_RATE_LIMIT_DURATION || '1000', 10),
    },
    sms: {
      max: parseInt(process.env.SMS_RATE_LIMIT_MAX || '5', 10),
      duration: parseInt(process.env.SMS_RATE_LIMIT_DURATION || '1000', 10),
    },
    push: {
      max: parseInt(process.env.PUSH_RATE_LIMIT_MAX || '50', 10),
      duration: parseInt(process.env.PUSH_RATE_LIMIT_DURATION || '1000', 10),
    },
  },

  idempotency: {
    windowHours: parseInt(process.env.IDEMPOTENCY_WINDOW_HOURS || '24', 10),
  },
});
