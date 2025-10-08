import http from 'http';

const API_BASE = 'http://localhost:3001';

async function testEndpoint(method, path, data = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 3001,
      path,
      method,
      headers: {
        'Content-Type': 'application/json',
      },
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        try {
          const result = {
            status: res.statusCode,
            headers: res.headers,
            body: data ? JSON.parse(data) : null,
          };
          resolve(result);
        } catch (error) {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: data,
            error: error.message,
          });
        }
      });
    });

    req.on('error', (error) => {
      reject(error);
    });

    if (data) {
      req.write(JSON.stringify(data));
    }
    req.end();
  });
}

async function runTests() {
  console.log('🚀 Starting API Tests...\n');
  let allTestsPassed = true;

  // Test 1: Health Check
  console.log('1. Testing Health Check...');
  try {
    const result = await testEndpoint('GET', '/health');
    console.log(`✅ Health Check Status: ${result.status}`);
    console.log(`   Response: ${JSON.stringify(result.body, null, 2)}\n`);
  } catch (error) {
    console.error('❌ Health Check Failed:', error.message);
    allTestsPassed = false;
  }

  // Test 2: List Models
  console.log('2. Testing List Models...');
  try {
    const result = await testEndpoint('GET', '/api/models');
    console.log(`✅ List Models Status: ${result.status}`);
    if (result.body && result.body.models) {
      console.log(`   Available Models: ${result.body.models.map(m => m.id).join(', ')}\n`);
    } else {
      console.log('   No models found or invalid response format');
      allTestsPassed = false;
    }
  } catch (error) {
    console.error('❌ List Models Failed:', error.message);
    allTestsPassed = false;
  }

  // Test 3: Generate Text
  console.log('3. Testing Text Generation...');
  try {
    const payload = {
      model: 'gemini-pro',
      messages: [
        { role: 'user', parts: [{ text: 'Hello, how are you?' }] }
      ]
    };
    
    const result = await testEndpoint('POST', '/api/generate', payload);
    console.log(`✅ Text Generation Status: ${result.status}`);
    if (result.body && result.body.text) {
      console.log(`   Generated Text: ${result.body.text.substring(0, 100)}...\n`);
    } else {
      console.log('   No text generated or invalid response format');
      allTestsPassed = false;
    }
  } catch (error) {
    console.error('❌ Text Generation Failed:', error.message);
    allTestsPassed = false;
  }

  // Final result
  console.log('\n✨ Test completed!');
  console.log(allTestsPassed ? '✅ All tests passed successfully!' : '❌ Some tests failed.');
  
  if (!allTestsPassed) {
    process.exit(1);
  }
}

// Start the tests
runTests().catch(error => {
  console.error('Test runner error:', error);
  process.exit(1);
});
