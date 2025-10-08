import express from 'express';
import { createServer } from 'http';

// Create a simple Express app for testing
const app = express();

// Basic middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    environment: 'test',
    nodeVersion: process.version,
    platform: process.platform
  });
});

// Create HTTP server
const server = createServer(app);

// Export the app and server
export { app, server };

// Function to start the server
export function startServer(port = 0) {
  return new Promise((resolve, reject) => {
    server.listen(port, '127.0.0.1', (err) => {
      if (err) return reject(err);
      console.log(`Test server running on port ${server.address().port}`);
      resolve(server);
    });
  });
}

// Function to stop the server
export function stopServer() {
  return new Promise((resolve) => {
    server.close(() => {
      console.log('Test server stopped');
      resolve();
    });
  });
}
