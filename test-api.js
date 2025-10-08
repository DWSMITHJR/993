const request = require('supertest');
const { app } = require('./server-new');

const BASE_URL = 'http://localhost:3001';

async function runTests() {
  console.log('🚀 Starting API Tests...\n');

  // Test 1: Health Check
  console.log('1. Testing Health Check...');
  try {
    const healthRes = await request(BASE_URL).get('/health');
    console.log(`✅ Health Check Status: ${healthRes.status}`);
    console.log(`   Response: ${JSON.stringify(healthRes.body, null, 2)}\n`);
  } catch (error) {
    console.error('❌ Health Check Failed:', error.message);
  }

  // Test 2: List Models
  console.log('2. Testing List Models...');
  try {
    const modelsRes = await request(BASE_URL).get('/api/models');
    console.log(`✅ List Models Status: ${modelsRes.status}`);
    console.log(`   Available Models: ${modelsRes.body.models.map(m => m.id).join(', ')}\n`);
  } catch (error) {
    console.error('❌ List Models Failed:', error.message);
  }

  // Test 3: Generate Text
  console.log('3. Testing Text Generation...');
  try {
    const genRes = await request(BASE_URL)
      .post('/api/generate')
      .send({
        model: 'gemini-pro',
        messages: [
          { role: 'user', parts: [{ text: 'Hello, how are you?' }] }
        ]
      });
    
    console.log(`✅ Text Generation Status: ${genRes.status}`);
    console.log(`   Generated Text: ${genRes.body.text.substring(0, 100)}...\n`);
  } catch (error) {
    console.error('❌ Text Generation Failed:', error.message);
    if (error.response) {
      console.error('   Error Details:', error.response.body);
    }
  }

  console.log('\n✨ Test completed!');
  process.exit(0);
}

// Start the tests
runTests().catch(console.error);
