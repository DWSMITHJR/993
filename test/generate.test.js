const { expect } = require('chai');
const request = require('supertest');
const express = require('express');

// Create a test server with the generate endpoint
const createTestServer = () => {
  const app = express();
  app.use(express.json());
  
  // Mock the generate endpoint
  app.post('/api/generate', (req, res) => {
    const { model, messages, temperature = 0.7, maxOutputTokens = 1024, topP = 0.9, topK = 40 } = req.body;
    
    // Validate required fields
    if (!model || !messages) {
      return res.status(400).json({
        error: 'Model and messages are required',
        request_id: 'test-request-id',
        timestamp: new Date().toISOString()
      });
    }
    
    // Validate model
    const availableModels = ['gemini-pro'];
    if (!availableModels.includes(model)) {
      return res.status(400).json({
        error: `Invalid model '${model}'. Available models: ${availableModels.join(', ')}`,
        available_models: availableModels.map(id => ({ id, name: id })),
        request_id: 'test-request-id',
        timestamp: new Date().toISOString()
      });
    }
    
    // Validate messages
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        error: 'Messages array is required and must not be empty',
        request_id: 'test-request-id',
        timestamp: new Date().toISOString()
      });
    }
    
    // Mock successful response
    res.status(200).json({
      text: 'This is a test response',
      model,
      request_id: 'test-request-id',
      created: Math.floor(Date.now() / 1000),
      usage: {
        prompt_tokens: 10,
        completion_tokens: 5,
        total_tokens: 15,
      },
      response_time_ms: 500
    });
  });
  
  return app;
};

describe('Generate API', function() {
  let server;
  let testRequest;
  
  before(function(done) {
    const app = createTestServer();
    server = app.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      testRequest = request(`http://localhost:${port}`);
      done();
    });
  });
  
  after(function(done) {
    server.close(done);
  });
  
  it('should generate text with valid input', async function() {
    const payload = {
      model: 'gemini-pro',
      messages: [
        {
          role: 'user',
          parts: [{ text: 'Hello, how are you?' }]
        }
      ]
    };

    const res = await testRequest
      .post('/api/generate')
      .send(payload)
      .expect(200);

    expect(res.body).to.have.property('text').that.is.a('string');
    expect(res.body).to.have.property('model', 'gemini-pro');
    expect(res.body).to.have.property('request_id', 'test-request-id');
    expect(res.body).to.have.property('usage');
    expect(res.body.usage).to.have.property('prompt_tokens', 10);
    expect(res.body.usage).to.have.property('completion_tokens', 5);
    expect(res.body.usage).to.have.property('total_tokens', 15);
  });

  it('should return 400 for invalid model', async function() {
    const res = await testRequest
      .post('/api/generate')
      .send({
        model: 'invalid-model',
        messages: [{ role: 'user', parts: [{ text: 'test' }] }]
      })
      .expect(400);

    expect(res.body).to.have.property('error');
    expect(res.body.error).to.include('Invalid model');
  });

  it('should handle missing required fields', async function() {
    const res = await testRequest
      .post('/api/generate')
      .send({})
      .expect(400);

    expect(res.body).to.have.property('error', 'Model and messages are required');
  });

  it('should handle invalid message format', async function() {
    const res = await testRequest
      .post('/api/generate')
      .send({
        model: 'gemini-pro',
        messages: [{ invalid: 'format' }]
      })
      .expect(400);

    expect(res.body).to.have.property('error', 'Messages array is required and must not be empty');
  });
});
