import supertest from 'supertest';
import { app } from './server-new.js';

const request = supertest('http://localhost:3001');

async function runTests() {
  console.log('🚀 Starting API Tests...\n');
  let allTestsPassed = true;

  // Test 1: Health Check
  console.log('1. Testing Health Check...');
  try {
    const healthRes = await request.get('/health');
    console.log(`✅ Health Check Status: ${healthRes.status}`);
    console.log(`   Response: ${JSON.stringify(healthRes.body, null, 2)}\n`);
  } catch (error) {
    console.error('❌ Health Check Failed:', error.message);
    allTestsPassed = false;
  }

  // Test 2: List Models
  console.log('2. Testing List Models...');
  try {
    const modelsRes = await request.get('/api/models');
    console.log(`✅ List Models Status: ${modelsRes.status}`);
    console.log(`   Available Models: ${modelsRes.body.models.map(m => m.id).join(', ')}\n`);
  } catch (error) {
    console.error('❌ List Models Failed:', error.message);
    allTestsPassed = false;
  }

  // Test 3: Generate Text
  console.log('3. Testing Text Generation...');
  try {
    const genRes = await request
      .post('/api/generate')
      .send({
        model: 'gemini-pro',
        messages: [
          { role: 'user', parts: [{ text: 'Hello, how are you?' }] }
        ]
      });
    
    console.log(`✅ Text Generation Status: ${genRes.status}`);
    console.log(`   Generated Text: ${genRes.body.text?.substring(0, 100) || 'No text generated'}...\n`);
  } catch (error) {
    console.error('❌ Text Generation Failed:', error.message);
    if (error.response) {
      console.error('   Error Details:', error.response.body);
    }
    allTestsPassed = false;
  }

  // Test 4: Streaming
  console.log('4. Testing Streaming...');
  try {
    const streamRes = await request
      .post('/api/stream')
      .send({
        model: 'gemini-pro',
        messages: [
          { role: 'user', parts: [{ text: 'Say hello' }] }
        ],
        stream: true
      });
    
    console.log(`✅ Streaming Status: ${streamRes.status}`);
    console.log(`   Content-Type: ${streamRes.headers['content-type']}`);
    console.log(`   Response length: ${streamRes.text?.length || 0} bytes\n`);
  } catch (error) {
    console.error('❌ Streaming Test Failed:', error.message);
    allTestsPassed = false;
  }

  // Final result
  console.log('\n✨ Test completed!');
  console.log(allTestsPassed ? '✅ All tests passed successfully!' : '❌ Some tests failed.');
  
  if (!allTestsPassed) {
    process.exit(1); // Exit with error code if any test failed
  }
}  process.exit(0);
}

// Start the tests
runTests().catch(console.error);
