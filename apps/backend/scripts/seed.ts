/**
 * Seed script — sends test notifications to verify the full pipeline.
 * Usage: npx ts-node scripts/seed.ts
 *
 * Tests:
 * 1. EMAIL, SMS, PUSH notifications sent in batch
 * 2. Idempotency: same request sent twice → only 1 processed
 * 3. Various payload types
 */

const API_URL = process.env.API_URL || 'http://localhost:3001/api/v1';

interface NotificationRequest {
  userId: string;
  type: 'EMAIL' | 'SMS' | 'PUSH';
  templateId: string;
  payload: Record<string, unknown>;
  idempotencyKey?: string;
}

async function sendNotification(req: NotificationRequest): Promise<void> {
  try {
    const res = await fetch(`${API_URL}/notifications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
    });

    const data = await res.json();
    const status = res.status === 202 ? '✅' : '❌';
    console.log(`${status} [${req.type}] userId=${req.userId.slice(0, 8)}... → key=${data.idempotencyKey}`);
  } catch (err) {
    console.error(`❌ Failed: ${(err as Error).message}`);
  }
}

async function main() {
  console.log('\n🚀 NCC Seed Script — Testing notification pipeline\n');
  console.log(`API: ${API_URL}\n`);

  // ─── Health check ─────────────────────────────────────────────────────
  try {
    const health = await fetch(`${API_URL}/health`);
    const healthData = await health.json();
    console.log('🏥 Health check:', JSON.stringify(healthData.status), '\n');
  } catch {
    console.error('❌ API is not reachable. Make sure backend is running.\n');
    process.exit(1);
  }

  // ─── Batch: 5 EMAIL, 3 SMS, 2 PUSH ──────────────────────────────────
  console.log('📦 Sending batch notifications...\n');

  const users = [
    'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    'b2c3d4e5-f6a7-8901-bcde-f01234567891',
    'c3d4e5f6-a7b8-9012-cdef-012345678902',
  ];

  const requests: NotificationRequest[] = [
    // Email notifications
    ...users.map((userId, i) => ({
      userId,
      type: 'EMAIL' as const,
      templateId: 'welcome-email-v1',
      payload: { email: `user${i}@example.com`, name: `User ${i}` },
    })),
    // SMS notifications
    ...users.slice(0, 2).map((userId, i) => ({
      userId,
      type: 'SMS' as const,
      templateId: 'otp-sms-v1',
      payload: { phone: `+1555000000${i}`, otp: `${Math.floor(100000 + Math.random() * 900000)}` },
    })),
    // Push notifications
    {
      userId: users[0],
      type: 'PUSH' as const,
      templateId: 'promo-push-v1',
      payload: { deviceToken: 'mock-device-abc123', title: '50% off today!', body: 'Limited time offer' },
    },
  ];

  for (const req of requests) {
    await sendNotification(req);
    await new Promise((r) => setTimeout(r, 100)); // Small delay between requests
  }

  // ─── Idempotency test ───────────────────────────────────────────────
  console.log('\n🔑 Testing idempotency — same key sent 3 times...\n');
  const idempotencyKey = 'idempotency-test-key-12345';

  for (let i = 0; i < 3; i++) {
    await sendNotification({
      userId: users[0],
      type: 'EMAIL',
      templateId: 'idempotency-test',
      payload: { attempt: i + 1 },
      idempotencyKey,
    });
  }
  console.log('\n✅ Only the first should be processed. Check DB: notifications where idempotency_key = \'idempotency-test-key-12345\'');

  console.log('\n🎉 Seed complete! Check the dashboard at http://localhost:3000\n');
}

main();
