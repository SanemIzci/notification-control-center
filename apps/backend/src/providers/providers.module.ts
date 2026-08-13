import { Module } from '@nestjs/common';
import { MockEmailProvider } from './mock-email.provider';
import { MockSmsProvider } from './mock-sms.provider';
import { MockPushProvider } from './mock-push.provider';
import { ProviderFactory } from './provider.factory';

@Module({
  providers: [
    MockEmailProvider,
    MockSmsProvider,
    MockPushProvider,
    ProviderFactory,
  ],
  exports: [ProviderFactory],
})
export class ProvidersModule {}
