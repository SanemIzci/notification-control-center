import { Test, TestingModule } from '@nestjs/testing';
import { ProviderFactory } from './provider.factory';
import { MockEmailProvider } from './mock-email.provider';
import { MockSmsProvider } from './mock-sms.provider';
import { MockPushProvider } from './mock-push.provider';
import { NotificationType } from '@prisma/client';
import { ConfigService } from '@nestjs/config';

describe('ProviderFactory', () => {
  let factory: ProviderFactory;
  let emailProvider: MockEmailProvider;
  let smsProvider: MockSmsProvider;
  let pushProvider: MockPushProvider;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProviderFactory,
        MockEmailProvider,
        MockSmsProvider,
        MockPushProvider,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockReturnValue(0), // Set errorRate to 0 for deterministic testing
          },
        },
      ],
    }).compile();

    factory = module.get<ProviderFactory>(ProviderFactory);
    emailProvider = module.get<MockEmailProvider>(MockEmailProvider);
    smsProvider = module.get<MockSmsProvider>(MockSmsProvider);
    pushProvider = module.get<MockPushProvider>(MockPushProvider);
  });

  it('should be defined', () => {
    expect(factory).toBeDefined();
  });

  it('should return EmailProvider for EMAIL type', () => {
    const provider = factory.getProvider(NotificationType.EMAIL);
    expect(provider).toBeInstanceOf(MockEmailProvider);
    expect(provider).toBe(emailProvider);
  });

  it('should return SmsProvider for SMS type', () => {
    const provider = factory.getProvider(NotificationType.SMS);
    expect(provider).toBeInstanceOf(MockSmsProvider);
    expect(provider).toBe(smsProvider);
  });

  it('should return PushProvider for PUSH type', () => {
    const provider = factory.getProvider(NotificationType.PUSH);
    expect(provider).toBeInstanceOf(MockPushProvider);
    expect(provider).toBe(pushProvider);
  });

  it('should throw an error for unsupported types', () => {
    expect(() => factory.getProvider('UNKNOWN_TYPE' as any)).toThrow(
      'No provider registered for notification type: UNKNOWN_TYPE',
    );
  });
});
