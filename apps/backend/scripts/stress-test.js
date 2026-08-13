const crypto = require('crypto');

const API_URL = 'http://localhost:3001/api/v1/notifications';
const TOTAL_REQUESTS = 1000;
const CONCURRENCY = 50; // How many requests to send simultaneously

const TYPES = ['EMAIL', 'SMS', 'PUSH'];
const TEMPLATES = ['welcome', 'password_reset', 'promo', 'security_alert'];

async function sendNotification(index) {
  const type = TYPES[Math.floor(Math.random() * TYPES.length)];
  const templateId = TEMPLATES[Math.floor(Math.random() * TEMPLATES.length)];
  // Use a predictable UUID pattern for the user
  const userId = `a1b2c3d4-e5f6-7890-abcd-ef1234567${String(index % 1000).padStart(3, '0')}`;
  
  // Generating a unique payload for each to avoid exact idempotency matches in rapid succession,
  // unless we intentionally want to test idempotency
  const idempotencyKey = crypto.randomBytes(16).toString('hex');

  const payload = {
    userId,
    type,
    templateId,
    idempotencyKey,
    payload: {
      name: `User ${index}`,
      message: `Stress test message #${index}`,
      timestamp: new Date().toISOString()
    }
  };

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (response.status !== 202) {
      const errorText = await response.text();
      console.error(`❌ Request ${index} failed: ${response.status} - ${errorText}`);
      return false;
    }
    return true;
  } catch (error) {
    console.error(`❌ Request ${index} error: ${error.message}`);
    return false;
  }
}

async function runStressTest() {
  console.log(`🚀 Starting Stress Test: Sending ${TOTAL_REQUESTS} notifications...`);
  const startTime = Date.now();
  
  let successCount = 0;
  let failCount = 0;

  // Process in chunks (concurrency limit)
  for (let i = 0; i < TOTAL_REQUESTS; i += CONCURRENCY) {
    const batch = [];
    const chunkEnd = Math.min(i + CONCURRENCY, TOTAL_REQUESTS);
    
    for (let j = i; j < chunkEnd; j++) {
      batch.push(sendNotification(j));
    }

    const results = await Promise.all(batch);
    const chunkSuccesses = results.filter(r => r).length;
    
    successCount += chunkSuccesses;
    failCount += (results.length - chunkSuccesses);
    
    process.stdout.write(`\rProgress: ${chunkEnd}/${TOTAL_REQUESTS} (Success: ${successCount}, Fail: ${failCount})`);
  }

  const duration = (Date.now() - startTime) / 1000;
  console.log(`\n\n✅ Stress Test Completed in ${duration} seconds.`);
  console.log(`📊 Throughput: ${(TOTAL_REQUESTS / duration).toFixed(2)} req/sec`);
  console.log(`Open the Dashboard (http://localhost:3000) to watch BullMQ melt the queue down! 🔥`);
}

runStressTest().catch(console.error);
