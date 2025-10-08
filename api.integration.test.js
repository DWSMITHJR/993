const request = require('supertest');
const { app, ENDPOINTS, shutdown } = require('./server-new');

// Use a different port for testing
const TEST_PORT = 3002;
let server;

// Start the server before tests
beforeAll((done) => {
  // Close any existing server
  if (server) {
    server.close();
  }
  
  // Start a new server on test port
  server = app.listen(TEST_PORT, '0.0.0.0', () => {
    console.log(`Test server running on port ${TEST_PORT}`);
    done();
  });
});

// Close the server after tests
afterAll(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  // Call the shutdown function to clean up
  await shutdown('test-complete');
});

// Helper function to make test requests
const testRequest = (method, endpoint) => {
  const baseUrl = `http://localhost:${TEST_PORT}`;
  return request(baseUrl)[method.toLowerCase()](endpoint);
};

describe('API Integration Tests', () => {

  describe('Health Check', () => {
    it('should return 200 and server status', async () => {
      const res = await testRequest('GET', ENDPOINTS.HEALTH);
      
      expect(res.statusCode).toEqual(200);
      expect(res.body).toHaveProperty('status', 'ok');
      expect(res.body).toHaveProperty('environment');
      expect(res.body).toHaveProperty('nodeVersion');
      expect(res.body).toHaveProperty('endpoints');
      expect(Array.isArray(res.body.endpoints)).toBe(true);
    });
  });

  describe('Models Endpoint', () => {
    it('should return 200 and list of available models', async () => {
      const res = await testRequest('GET', ENDPOINTS.MODELS);
      
      expect(res.statusCode).toEqual(200);
      expect(res.body).toHaveProperty('status', 'success');
      expect(Array.isArray(res.body.models)).toBe(true);
      expect(res.body.models.length).toBeGreaterThan(0);
      expect(res.body).toHaveProperty('default_model');
      
      // Check model structure
      const model = res.body.models[0];
      expect(model).toHaveProperty('id');
      expect(model).toHaveProperty('name');
      expect(model).toHaveProperty('description');
      expect(model).toHaveProperty('capabilities');
      expect(model).toHaveProperty('limits');
    });
  });

  describe('Generate Endpoint', () => {
    const testMessage = {
      model: 'gemini-pro',
      messages: [
        {
          role: 'user',
          parts: [{ text: 'Hello, how are you?' }]
        }
      ],
      temperature: 0.7,
      maxOutputTokens: 100
    };

    it('should generate text with valid input', async () => {
      const res = await testRequest('POST', ENDPOINTS.GENERATE)
        .send(testMessage);
      
      expect(res.statusCode).toEqual(200);
      expect(res.body).toHaveProperty('text');
      expect(typeof res.body.text).toBe('string');
      expect(res.body.text.length).toBeGreaterThan(0);
      expect(res.body).toHaveProperty('model', testMessage.model);
      expect(res.body).toHaveProperty('request_id');
      expect(res.body).toHaveProperty('usage');
      expect(res.body).toHaveProperty('response_time_ms');
    });

    it('should return 400 with invalid model', async () => {
      const res = await testRequest('POST', ENDPOINTS.GENERATE)
        .send({
          ...testMessage,
          model: 'invalid-model-123'
        });
      
      expect(res.statusCode).toEqual(400);
      expect(res.body).toHaveProperty('error');
      expect(res.body).toHaveProperty('available_models');
      expect(Array.isArray(res.body.available_models)).toBe(true);
    });

    it('should return 400 with empty messages', async () => {
      const res = await testRequest('POST', ENDPOINTS.GENERATE)
        .send({
          ...testMessage,
          messages: []
        });
      
      expect(res.statusCode).toEqual(400);
      expect(res.body).toHaveProperty('error');
    });

    it('should return 400 with invalid message format', async () => {
      const res = await testRequest('POST', ENDPOINTS.GENERATE)
        .send({
          ...testMessage,
          messages: [{ invalid: 'format' }]
        });
      
      expect(res.statusCode).toEqual(400);
      expect(res.body).toHaveProperty('error');
    });
  });

  describe('404 Handler', () => {
    it('should return 404 for non-existent routes', async () => {
      const res = await testRequest('GET', '/non-existent-route');
      
      expect(res.statusCode).toEqual(404);
      expect(res.body).toHaveProperty('error', 'Not Found');
      expect(res.body).toHaveProperty('available_endpoints');
      expect(Array.isArray(res.body.available_endpoints)).toBe(true);
    });
  });
});
