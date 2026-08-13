import { Controller, Get } from '@nestjs/common';

@Controller()
export class AppController {
  @Get()
  getRoot() {
    return {
      name: 'Notification Control Center',
      version: '1.0.0',
      docs: '/api/docs',
      health: '/api/v1/health',
    };
  }
}
