import supertest from 'supertest';
import { createServer } from 'http';

// Simple test helper to create a test server
let testServer = null;
let testRequest = null;

// Initialize the test server
export async function setupTestServer() {
  if (testServer) return { request: testRequest };

  try {
    // Import the app dynamically
    const serverModule = await import('../server-new.js');
    const app = serverModule.app || serverModule.default?.app;
    
    if (!app) {
      throw new Error('Could not find app in server module');
    }
    
    // Create server instance
    const server = createServer(app);
    
    // Start the server on a random available port
    await new Promise((resolve, reject) => {
      server.listen(0, '127.0.0.1', (err) => {
        if (err) return reject(err);
        
        const port = server.address().port;
        console.log(`Test server started on port ${port}`);
        
        // Create a supertest instance for this server
        testRequest = supertest(`http://127.0.0.1:${port}`);
        testServer = server;
        
        resolve();
      });
    });
    
    return { request: testRequest };
  } catch (error) {
    console.error('Failed to start test server:', error);
    throw error;
  }
}

// Clean up the test server
export async function teardownTestServer() {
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
export const mochaHooks = {
  async beforeAll() {
    console.log('Setting up test environment...');
    await setupTestServer();
    console.log('Test environment ready');
  },
  
  async afterAll() {
    console.log('Cleaning up test environment...');
    await teardownTestServer();
    console.log('Test environment cleaned up');
  }
};

// Export the request for direct use
export const request = testRequest;
