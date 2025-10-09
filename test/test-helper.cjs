// Use CommonJS require for compatibility
const chai = require('chai');
const { startServer, stopServer } = require('./test-server.cjs');

// Export expect for use in test files
global.expect = chai.expect;

let testServer = null;
let testRequest = null;

// Initialize the test server
async function setupTestServer() {
  if (testServer) return { request: testRequest };

  try {
    // Start the test server
    testServer = await startServer(0); // 0 = random available port
    
    // Create a supertest instance
    testRequest = require('supertest')(`http://127.0.0.1:${testServer.address().port}`);
    
    return { request: testRequest };
  } catch (error) {
    console.error('Failed to start test server:', error);
    await teardownTestServer();
    throw error;
  }
}

// Clean up the test server
async function teardownTestServer() {
  if (!testServer) return;
  
  return new Promise((resolve) => {
    testServer.close(() => {
      console.log('Test server stopped');
      testServer = null;
      testRequest = null;
      resolve();
    });
  });
}

// Mocha hooks
const mochaHooks = {
  async beforeAll() {
    console.log('Setting up test environment...');
    try {
      await setupTestServer();
      console.log('Test environment ready');
    } catch (error) {
      console.error('Failed to set up test environment:', error);
      throw error;
    }
  },
  
  async afterAll() {
    console.log('Cleaning up test environment...');
    try {
      await teardownTestServer();
      console.log('Test environment cleaned up');
    } catch (error) {
      console.error('Error during test environment cleanup:', error);
      throw error;
    }
  }
};

// Initialize the server immediately when this module is required
let isInitialized = false;

async function ensureInitialized() {
  if (!isInitialized) {
    await setupTestServer();
    isInitialized = true;
  }
  return testRequest;
}

// Export the request for direct use
module.exports = {
  mochaHooks,
  get request() {
    if (!testRequest) {
      throw new Error('Test server not initialized. Make sure to call setupTestServer() first.');
    }
    return testRequest;
  },
  setupTestServer,
  teardownTestServer,
  ensureInitialized
};

// For backward compatibility
module.exports.default = module.exports;
