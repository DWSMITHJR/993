import { test } from 'node:test';
import assert from 'node:assert/strict';
import { app, server, config, ENDPOINTS } from './server.js';
import supertest from 'supertest';

const request = supertest(app);
const baseUrl = `http://localhost:${config.port}`;

// Test data
const testMessage = {
  model: 'gemini-pro-latest',
  messages: [
    {
      role: 'user',
      parts: [{ text: 'Hello, how are you?' }]
    }
  ]
};

// Health check test
test('GET /health should return 200 and server status', async () => {
  const res = await request.get(ENDPOINTS.HEALTH);
  
  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.body.status, 'ok');
  assert.ok(Array.isArray(res.body.endpoints));
  console.log('✓ Health check passed');
});

// Models endpoint test
test('GET /api/models should return 200 and list of available models', async () => {
  const res = await request.get(ENDPOINTS.MODELS);
  
  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.body.status, 'success');
  assert.ok(Array.isArray(res.body.models));
  assert.ok(res.body.models.length > 0);
  console.log('✓ Models endpoint passed');
});

// Generate endpoint test
test('POST /api/generate should generate text with valid input', async () => {
  const res = await request
    .post(ENDPOINTS.GENERATE)
    .send(testMessage)
    .expect('Content-Type', /json/)
    .expect(200);
  
  assert.strictEqual(typeof res.body.text, 'string');
  assert.strictEqual(res.body.model, testMessage.model);
  assert.ok(res.body.usage);
  assert.ok('total_tokens' in res.body.usage);
  console.log('✓ Generate endpoint passed with valid input');
});

// Invalid model test
test('POST /api/generate should return 400 with invalid model', async () => {
  const res = await request
    .post(ENDPOINTS.GENERATE)
    .send({
      ...testMessage,
      model: 'invalid-model'
    })
    .expect(400);
  
  assert.match(res.body.error, /Invalid model/);
  assert.ok(Array.isArray(res.body.available_models));
  console.log('✓ Generate endpoint handles invalid model');
});

// Empty messages test
test('POST /api/generate should return 400 with empty messages', async () => {
  const testData = {
    ...testMessage,
    messages: []
  };
  
  console.log('Sending test data:', JSON.stringify(testData, null, 2));
  
  const res = await request
    .post(ENDPOINTS.GENERATE)
    .send(testData);
  
  console.log('Response status:', res.status);
  console.log('Response body:', JSON.stringify(res.body, null, 2));
  
  assert.strictEqual(res.status, 400);
  assert.match(res.body.error, /Invalid request/);
  console.log('✓ Generate endpoint handles empty messages');
});

// 404 test
test('GET /non-existent-route should return 404', async () => {
  const res = await request.get('/non-existent-route').expect(404);
  
  assert.strictEqual(res.body.error, 'Not Found');
  assert.ok(Array.isArray(res.body.available_endpoints));
  console.log('✓ 404 handler works correctly');
});

// Cleanup
test.after(() => {
  if (server && typeof server.close === 'function') {
    server.close(() => {
      console.log('Test server closed');
    });
  }
});
