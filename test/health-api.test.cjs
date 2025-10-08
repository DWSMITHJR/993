const { expect } = require('chai');
const request = require('supertest');
const express = require('express');

// Create a simple Express app for testing
const app = express();

// Add health endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    environment: 'test',
    nodeVersion: process.version,
    platform: process.platform
  });
});

describe('Health API', function() {
  let server;
  
  before(function(done) {
    // Start the server on a random port
    server = app.listen(0, '127.0.0.1', () => {
      console.log(`Test server running on port ${server.address().port}`);
      done();
    });
  });
  
  after(function(done) {
    server.close(done);
  });
  
  it('should return 200 and status ok', async function() {
    const port = server.address().port;
    const res = await request(`http://localhost:${port}`).get('/health');
    
    console.log('Health check response:', {
      status: res.status,
      body: res.body
    });
    
    expect(res.status).to.equal(200);
    expect(res.body).to.be.an('object');
    expect(res.body).to.have.property('status', 'ok');
    expect(res.body).to.have.property('timestamp');
    
    // Check if timestamp is a valid date string
    const timestamp = new Date(res.body.timestamp);
    expect(timestamp.toString()).not.to.equal('Invalid Date');
  });

  it('should include basic environment information', async function() {
    const port = server.address().port;
    const res = await request(`http://localhost:${port}`).get('/health');
    
    // Check for required properties
    const requiredProps = ['status', 'timestamp'];
    requiredProps.forEach(prop => {
      expect(res.body, `Missing required property: ${prop}`).to.have.property(prop);
    });
    
    // Check types of basic properties
    expect(res.body.status, 'status should be "ok"').to.equal('ok');
    
    // Check optional properties if they exist
    const optionalProps = ['environment', 'nodeVersion', 'platform'];
    optionalProps.forEach(prop => {
      if (prop in res.body) {
        expect(res.body[prop], `${prop} should be a string`).to.be.a('string');
      }
    });
  });
});
