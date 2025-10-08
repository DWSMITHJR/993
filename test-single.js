import fetch from 'node-fetch';

const API_URL = 'http://localhost:3001';

async function testHealthCheck() {
  console.log('Testing Health Check...');
  try {
    const response = await fetch(`${API_URL}/health`);
    const data = await response.json();
    console.log('Response status:', response.status);
    console.log('Response data:', JSON.stringify(data, null, 2));
    console.log('✅ Health check passed');
  } catch (error) {
    console.error('❌ Health check failed:', error);
  }
}

async function testModels() {
  console.log('\nTesting Models Endpoint...');
  try {
    const response = await fetch(`${API_URL}/api/models`);
    const data = await response.json();
    console.log('Response status:', response.status);
    console.log('Available models:', data.models.map(m => m.id).join(', '));
    console.log('✅ Models test passed');
  } catch (error) {
    console.error('❌ Models test failed:', error);
  }
}

async function testGenerate() {
  console.log('\nTesting Generate Endpoint...');
  try {
    const response = await fetch(`${API_URL}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'gemini-pro-latest',
        messages: [
          { role: 'user', parts: [{ text: 'Hello, how are you?' }] }
        ]
      })
    });
    
    const data = await response.json();
    console.log('Response status:', response.status);
    console.log('Generated text:', data.text?.substring(0, 100) + '...');
    console.log('✅ Generate test passed');
  } catch (error) {
    console.error('❌ Generate test failed:', error);
    if (error.response) {
      const errorData = await error.response.json().catch(() => ({}));
      console.error('Error details:', errorData);
    }
  }
}

async function runTests() {
  await testHealthCheck();
  await testModels();
  await testGenerate();
  process.exit(0);
}

runTests().catch(console.error);
