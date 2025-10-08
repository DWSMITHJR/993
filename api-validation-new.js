import { API_CONFIG } from './src/config/api.js';
import fetch from 'node-fetch';
import chalk from 'chalk';

// Test configuration
const TEST_CONFIG = {
  baseUrl: 'http://localhost:3001',
  testUser: 'test-user',
  verbose: true,
  timeout: 10000, // 10 seconds
};

// Test results
const testResults = {
  total: 0,
  passed: 0,
  failed: 0,
  details: [],
};

// Helper functions
const log = (message, type = 'info') => {
  const colors = {
    info: chalk.blue,
    success: chalk.green,
    error: chalk.red,
    warning: chalk.yellow,
  };
  console.log(colors[type] ? colors[type](message) : message);
};

const runTest = async (name, testFn) => {
  const startTime = Date.now();
  testResults.total++;
  
  try {
    await testFn();
    const duration = Date.now() - startTime;
    testResults.passed++;
    testResults.details.push({ name, status: 'PASSED', duration });
    log(`✓ ${name} (${duration}ms)`, 'success');
    return true;
  } catch (error) {
    const duration = Date.now() - startTime;
    testResults.failed++;
    testResults.details.push({ 
      name, 
      status: 'FAILED', 
      duration,
      error: error.message 
    });
    log(`✗ ${name} (${duration}ms): ${error.message}`, 'error');
    if (TEST_CONFIG.verbose) {
      console.error(error);
    }
    return false;
  }
};

// Test cases
const testCases = [
  // Health check
  {
    name: 'Health Check',
    run: async () => {
      const response = await fetch(`${TEST_CONFIG.baseUrl}${API_CONFIG.ENDPOINTS.HEALTH}`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });
      
      if (!response.ok) {
        throw new Error(`Status: ${response.status} ${response.statusText}`);
      }
      
      const data = await response.json();
      if (data.status !== 'ok') {
        throw new Error('Health check failed');
      }
    },
  },
  
  // Get available models
  {
    name: 'Get Available Models',
    run: async () => {
      const response = await fetch(`${TEST_CONFIG.baseUrl}${API_CONFIG.ENDPOINTS.MODELS}`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });
      
      if (!response.ok) {
        throw new Error(`Status: ${response.status} ${response.statusText}`);
      }
      
      const data = await response.json();
      if (!Array.isArray(data.models) || data.models.length === 0) {
        throw new Error('No models returned');
      }
      
      // Verify default model is in the list
      const defaultModel = data.models.find(m => m.id === API_CONFIG.DEFAULTS.MODEL);
      if (!defaultModel) {
        throw new Error(`Default model ${API_CONFIG.DEFAULTS.MODEL} not found`);
      }
    },
  },
  
  // Test valid text generation
  {
    name: 'Valid Text Generation',
    run: async () => {
      const prompt = 'Hello, how are you today?';
      const response = await fetch(`${TEST_CONFIG.baseUrl}${API_CONFIG.ENDPOINTS.GENERATE}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: API_CONFIG.DEFAULTS.MODEL,
          messages: [
            { role: 'user', parts: [{ text: prompt }] }
          ],
          temperature: 0.7,
          maxOutputTokens: 100,
        }),
      });
      
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(`Status: ${response.status} - ${error.error || response.statusText}`);
      }
      
      const data = await response.json();
      if (!data.text || typeof data.text !== 'string') {
        throw new Error('Invalid response format: missing or invalid text field');
      }
      
      if (TEST_CONFIG.verbose) {
        log(`\nGenerated text (${data.text.length} chars):\n${data.text.substring(0, 200)}...\n`);
      }
    },
  },
  
  // Test invalid model
  {
    name: 'Invalid Model Handling',
    run: async () => {
      const response = await fetch(`${TEST_CONFIG.baseUrl}${API_CONFIG.ENDPOINTS.GENERATE}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'invalid-model-123',
          messages: [
            { role: 'user', parts: [{ text: 'Hello' }] }
          ],
        }),
      });
      
      if (response.ok) {
        throw new Error('Expected error response for invalid model');
      }
      
      const data = await response.json();
      if (!data.error || !data.available_models) {
        throw new Error('Expected error details and available_models in response');
      }
    },
  },
  
  // Test empty messages
  {
    name: 'Empty Messages Validation',
    run: async () => {
      const response = await fetch(`${TEST_CONFIG.baseUrl}${API_CONFIG.ENDPOINTS.GENERATE}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: API_CONFIG.DEFAULTS.MODEL,
          messages: [],
        }),
      });
      
      if (response.ok) {
        throw new Error('Expected error response for empty messages');
      }
      
      const data = await response.json();
      if (!data.error) {
        throw new Error('Expected error message in response');
      }
    },
  },
  
  // Test invalid message format
  {
    name: 'Invalid Message Format',
    run: async () => {
      const response = await fetch(`${TEST_CONFIG.baseUrl}${API_CONFIG.ENDPOINTS.GENERATE}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: API_CONFIG.DEFAULTS.MODEL,
          messages: [
            { invalid: 'format' }
          ],
        }),
      });
      
      if (response.ok) {
        throw new Error('Expected error response for invalid message format');
      }
      
      const data = await response.json();
      if (!data.error) {
        throw new Error('Expected error message in response');
      }
    },
  },
  
  // Test invalid parameters
  {
    name: 'Invalid Parameters',
    run: async () => {
      const response = await fetch(`${TEST_CONFIG.baseUrl}${API_CONFIG.ENDPOINTS.GENERATE}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: API_CONFIG.DEFAULTS.MODEL,
          messages: [
            { role: 'user', parts: [{ text: 'Hello' }] }
          ],
          temperature: 1.5, // Invalid value
          topP: -1,         // Invalid value
        }),
      });
      
      if (response.ok) {
        throw new Error('Expected error response for invalid parameters');
      }
      
      const data = await response.json();
      if (!data.error) {
        throw new Error('Expected error message for invalid parameters');
      }
    },
  },
];

// Main test runner
const runAllTests = async () => {
  console.clear();
  log('Starting API Validation Tests\n', 'info');
  log(`Base URL: ${TEST_CONFIG.baseUrl}\n`, 'info');
  
  // Run all tests
  for (const testCase of testCases) {
    await runTest(testCase.name, testCase.run);
  }
  
  // Print summary
  console.log('\n' + '='.repeat(50));
  log(`\nTest Summary:`, 'info');
  log(`Total: ${testResults.total}`, 'info');
  log(`Passed: ${testResults.passed}`, 'success');
  log(`Failed: ${testResults.failed}`, testResults.failed > 0 ? 'error' : 'info');
  
  // Print detailed results
  if (testResults.failed > 0) {
    console.log('\nFailed Tests:');
    testResults.details
      .filter(t => t.status === 'FAILED')
      .forEach((test, index) => {
        console.log(`\n${index + 1}. ${test.name}`);
        console.log(`   Status: ${chalk.red('FAILED')}`);
        console.log(`   Error: ${test.error}`);
        console.log(`   Duration: ${test.duration}ms`);
      });
  }
  
  process.exit(testResults.failed > 0 ? 1 : 0);
};

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  log(`\nUncaught Exception: ${error.message}`, 'error');
  if (TEST_CONFIG.verbose) {
    console.error(error);
  }
  process.exit(1);
});

// Run the tests
runAllTests().catch(error => {
  log(`\nTest runner failed: ${error.message}`, 'error');
  if (TEST_CONFIG.verbose) {
    console.error(error);
  }
  process.exit(1);
});
