const { expect } = require('chai');
const request = require('supertest');
const express = require('express');

// Create a simple Express app for testing
const app = express();

// Add a test endpoint
app.get('/test', (req, res) => {
  res.status(200).json({ status: 'ok', message: 'Test endpoint works!' });
});

describe('Direct Test', function() {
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
  
  it('should return 200 from test endpoint', async function() {
    const port = server.address().port;
    const res = await request(`http://localhost:${port}`).get('/test');
    
    console.log('Test response:', {
      status: res.status,
      body: res.body
    });
    
    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({
      status: 'ok',
      message: 'Test endpoint works!'
    });
  });
});
