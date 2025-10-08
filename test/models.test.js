const { expect } = require('chai');
const request = require('supertest');
const express = require('express');

// Mock models data
const MOCK_MODELS = [
  {
    id: 'gemini-pro',
    name: 'Gemini Pro',
    description: 'Best for text generation tasks',
    maxTokens: 30720,
    maxInputTokens: 28672,
    maxOutputTokens: 2048,
    supportsStreaming: true,
    capabilities: ['text'],
    inputModes: ['text', 'chat']
  }
];

// Create a test server with the models endpoint
const createTestServer = () => {
  const app = express();
  
  // Mock the models endpoint
  app.get('/api/models', (req, res) => {
    res.status(200).json(MOCK_MODELS);
  });
  
  return app;
};

describe('Models API', function() {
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
  
  it('should return a successful response', async function() {
    const res = await testRequest.get('/api/models').expect(200);
    
    expect(res.body).to.be.an('array');
    expect(res.body.length).to.be.greaterThan(0);
    
    // Check that each model has required properties
    res.body.forEach(model => {
      expect(model).to.have.property('id').that.is.a('string');
      expect(model).to.have.property('name').that.is.a('string');
      expect(model).to.have.property('description').that.is.a('string');
      expect(model).to.have.property('maxTokens').that.is.a('number');
      expect(model).to.have.property('maxInputTokens').that.is.a('number');
      expect(model).to.have.property('maxOutputTokens').that.is.a('number');
      expect(model).to.have.property('supportsStreaming').that.is.a('boolean');
      expect(model).to.have.property('capabilities').that.is.an('array');
      expect(model).to.have.property('inputModes').that.is.an('array');
    });
  });

  it('should return an array of models with required properties', async function() {
    const res = await testRequest.get('/api/models').expect(200);
    
    // Check that all available models are returned
    const expectedModelIds = MOCK_MODELS.map(m => m.id);
    const returnedModelIds = res.body.map(m => m.id);
    
    expect(returnedModelIds).to.have.members(expectedModelIds);
  });

  it('should include expected models in the response', async function() {
    const res = await testRequest.get('/api/models').expect(200);
    
    // Check for specific models that should be available
    const modelIds = res.body.map(m => m.id);
    expect(modelIds).to.include('gemini-pro');
    
    // Log the models found for debugging
    console.log('Available models:', modelIds.join(', '));
  });
});
