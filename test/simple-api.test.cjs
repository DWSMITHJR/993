const { expect } = require('chai');
const { mochaHooks, ensureInitialized } = require('./test-helper.cjs');

let request;

describe('Simple API Test', function() {
  // Set a longer timeout for API tests
  this.timeout(10000);

  // Use the mochaHooks from test-helper
  before(async function() {
    await mochaHooks.beforeAll.call(this);
    request = await ensureInitialized();
  });
  
  after(mochaHooks.afterAll);

  it('should return 200 from health endpoint', async function() {
    console.log('Running health check test...');
    
    try {
      const res = await request.get('/health');
      
      console.log('Health check response:', {
        status: res.status,
        body: res.body
      });
      
      expect(res.status).to.equal(200);
      expect(res.body).to.be.an('object');
      expect(res.body).to.have.property('status', 'ok');
      
    } catch (error) {
      console.error('Test failed:', error);
      throw error;
    }
  });
});
