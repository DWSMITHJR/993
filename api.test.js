import { expect } from 'chai';
import supertest from 'supertest';
import { app, server, config, ENDPOINTS } from './server.js';

// Increase timeout for all tests
const TEST_TIMEOUT = 15000; // 15 seconds

describe('Gemini Desktop Assistant API', function() {
  // Set a longer timeout for all tests in this suite
  this.timeout(TEST_TIMEOUT);
  
  const request = supertest(app);
  const baseUrl = `http://localhost:${config.port}`;
  
  // Start server before tests
  before((done) => {
    // Server is already started by the imported server.js
    if (server.listening) {
      return done();
    }
    
    server.on('listening', () => {
      console.log(`Test server running on port ${config.port}`);
      done();
    });
  });
  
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

  // Test health endpoint
  describe('GET /health', () => {
    it('should return 200 and server status', async () => {
      const res = await request.get(ENDPOINTS.HEALTH);
      
      expect(res.status).to.equal(200);
      expect(res.body).to.have.property('status', 'ok');
      expect(res.body).to.have.property('version');
      expect(res.body).to.have.property('endpoints').that.is.an('array');
    });
  });

  // Test models endpoint
  describe('GET /api/models', () => {
    it('should return 200 and list of available models', async () => {
      const res = await request.get(ENDPOINTS.MODELS);
      
      expect(res.status).to.equal(200);
      expect(res.body).to.have.property('status', 'success');
      expect(res.body).to.have.property('models').that.is.an('array');
      expect(res.body.models.length).to.be.greaterThan(0);
      expect(res.body).to.have.property('default_model');
    });
  });

  // Test generate endpoint
  describe('POST /api/generate', () => {
    it('should generate text with valid input', async () => {
      const res = await request
        .post(ENDPOINTS.GENERATE)
        .send(testMessage)
        .expect('Content-Type', /json/)
        .expect(200);
      
      expect(res.body).to.have.property('text').that.is.a('string');
      expect(res.body).to.have.property('model', testMessage.model);
      expect(res.body).to.have.property('usage').that.is.an('object');
      expect(res.body.usage).to.have.property('total_tokens').that.is.a('number');
      expect(res.headers).to.have.property('x-response-time');
    });

    it('should return 400 with invalid model', async () => {
      const res = await request
        .post(ENDPOINTS.GENERATE)
        .send({
          ...testMessage,
          model: 'invalid-model'
        })
        .expect(400);
      
      expect(res.body).to.have.property('error').that.includes('Invalid model');
      expect(res.body).to.have.property('available_models').that.is.an('array');
    });

    it('should return 400 with empty messages', async () => {
      const res = await request
        .post(ENDPOINTS.GENERATE)
        .send({
          ...testMessage,
          messages: []
        })
        .expect(400);
      
      expect(res.body).to.have.property('error').that.includes('Messages array is required');
    });
  });

  // Test 404 handler
  describe('Non-existent endpoint', () => {
    it('should return 404 for unknown routes', async () => {
      const res = await request.get('/non-existent-route').expect(404);
      
      expect(res.body).to.have.property('error', 'Not Found');
      expect(res.body).to.have.property('available_endpoints').that.is.an('array');
    });
  });

  // Close the server after tests
  after((done) => {
    // Only close the server if we're the ones who started it
    if (server && typeof server.close === 'function') {
      server.close((err) => {
        if (err) console.error('Error closing server:', err);
        done();
      });
    } else {
      done();
    }
  });
});
