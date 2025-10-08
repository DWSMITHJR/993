import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const REPORT_DIR = path.join(__dirname, 'test-reports');
const MAX_RETRIES = 3;

// Ensure report directory exists
if (!fs.existsSync(REPORT_DIR)) {
  fs.mkdirSync(REPORT_DIR, { recursive: true });
}

// Clear previous reports
const clearReports = () => {
  const files = fs.readdirSync(REPORT_DIR);
  for (const file of files) {
    fs.unlinkSync(path.join(REPORT_DIR, file));
  }
};

// Run tests with retry logic
const runTests = async (retryCount = 0) => {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const reportFile = path.join(REPORT_DIR, `test-report-${timestamp}.json`);
  
  try {
    console.log(`\n🚀 Running tests... (Attempt ${retryCount + 1}/${MAX_RETRIES})`);
    
    const command = `npx mocha --require @babel/register --reporter mochawesome --reporter-options reportDir=${REPORT_DIR},reportFilename=test-report-${timestamp} test/**/*.test.js`;
    
    console.log(`📝 Command: ${command}\n`);
    
    execSync(command, { 
      stdio: 'inherit',
      env: { ...process.env, NODE_ENV: 'test' }
    });
    
    console.log('\n✅ All tests passed!');
    return true;
  } catch (error) {
    console.error('\n❌ Some tests failed:', error.message);
    
    if (retryCount < MAX_RETRIES - 1) {
      console.log(`\n🔄 Retrying failed tests... (${retryCount + 2}/${MAX_RETRIES})`);
      return runTests(retryCount + 1);
    }
    
    console.log('\n❌ Max retries reached. Some tests are still failing.');
    return false;
  }
};

// Main function
const main = async () => {
  console.log('🚀 Starting test runner...');
  console.log(`📂 Reports will be saved to: ${REPORT_DIR}`);
  
  clearReports();
  
  const success = await runTests();
  
  if (success) {
    console.log('\n🎉 All tests passed successfully!');
  } else {
    console.log('\n❌ Some tests failed. Please check the reports for details.');
    process.exit(1);
  }
};

// Run the main function
main().catch(console.error);
