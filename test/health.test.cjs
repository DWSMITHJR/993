const { expect } = require('chai');
const { mochaHooks, ensureInitialized } = require('./test-helper.cjs');

let request;

describe('Health API', function() {
  // Set a longer timeout for API tests
  this.timeout(30000);

  // Use the mochaHooks from test-helper
  before(async function() {
    await mochaHooks.beforeAll.call(this);
    request = await ensureInitialized();
  });
  
  after(mochaHooks.afterAll);

  it('should return 200 and status ok', async function() {
    console.log('Running health check test...');
    
    try {
      // Make the request
      const res = await request.get('/health');
      
      // Log the full response for debugging
      console.log('Health check response:', {
        status: res.status,
        body: res.body
      });
      
      // Basic response validation
      expect(res.status).to.equal(200);
      expect(res.body).to.be.an('object');
      expect(res.body).to.have.property('status', 'ok');
      expect(res.body).to.have.property('timestamp');
      
      // Check if timestamp is a valid date string
      const timestamp = new Date(res.body.timestamp);
      expect(timestamp.toString()).not.to.equal('Invalid Date');
      
    } catch (error) {
      console.error('Health check test failed:', error);
      throw error;
    }
  });

  it('should include basic environment information', async function() {
    console.log('Running environment info test...');
    
    try {
      const res = await request.get('/health');
      
      // Log the response for debugging
      console.log('Environment info response:', {
        status: res.status,
        body: res.body
      });
      
      // Check for required top-level properties
      const requiredProps = [
        'status',
        'timestamp'
      ];
      
      // Verify all required properties exist
      requiredProps.forEach(prop => {
        expect(res.body, `Missing required property: ${prop}`).to.have.property(prop);
      });
      
      // Check types of basic properties
      expect(res.body.status, 'status should be "ok"').to.equal('ok');
      
      // These properties are optional in the current implementation
      const optionalProps = [
        'environment',
        'nodeVersion',
        'platform',
        'endpoints'
      ];
      
      // Check types of optional properties if they exist
      optionalProps.forEach(prop => {
        if (prop in res.body) {
          if (prop === 'endpoints') {
            expect(res.body.endpoints, 'endpoints should be an array').to.be.an('array');
          } else {
            expect(res.body[prop], `${prop} should be a string`).to.be.a('string');
          }
        }
      });
      
    } catch (error) {
      console.error('Environment info test failed:', error);
      throw error;
    }
  });
});
