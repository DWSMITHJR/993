import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import fetch from 'node-fetch';
import { createServer } from 'http';
import { networkInterfaces } from 'os';
import process from 'process';

// Load environment variables
dotenv.config({ path: '.env.local' });

// Initialize Express app
const app = express();
const server = createServer(app);

// Configuration
const config = {
  port: parseInt(process.env.PORT, 10) || 3001,
  host: process.env.HOST || '0.0.0.0',
  apiVersion: 'v1',
  maxRetries: 3,
  retryDelay: 1000, // ms
};

// Get network interfaces for better logging
const getNetworkAddress = () => {
  const interfaces = networkInterfaces();
  const results = {};
  
  for (const [name, netInterface] of Object.entries(interfaces)) {
    for (const net of netInterface) {
      if (net.family === 'IPv4' && !net.internal) {
        results[name] = net.address;
      }
    }
  }
  
  return results;
};

// Middleware
app.use(cors({
  origin: process.env.NODE_ENV === 'production' 
    ? process.env.ALLOWED_ORIGINS?.split(',') || []
    : '*',
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logging middleware
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`);
  next();
});

// Health check endpoint (single implementation)
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version,
    node: process.version,
    platform: process.platform,
    memory: process.memoryUsage(),
    uptime: process.uptime(),
    endpoints: [
      { method: 'POST', path: '/api/generate' },
      { method: 'GET', path: '/api/models' },
      { method: 'GET', path: '/health' }
    ]
  });
});

// Environment variables
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

if (!GEMINI_API_KEY) {
  console.error('Error: GEMINI_API_KEY is not set in .env file');
  process.exit(1);
}

// Available models
const AVAILABLE_MODELS = [
  'gemini-2.5-pro',
  'gemini-2.5-flash',
  'gemini-pro-latest',
  'gemini-2.0-flash',
  'gemini-2.0-pro'
];

// Proxy endpoint for Gemini API
app.post('/api/generate', async (req, res) => {
  console.log('Received request to /api/generate');
  console.log('Request body:', JSON.stringify(req.body, null, 2));
  try {
    const { model = 'gemini-pro-latest', messages } = req.body;
    
    if (!model) {
      console.error('No model specified in request');
      return res.status(400).json({ 
        error: 'No model specified',
        available_models: AVAILABLE_MODELS
      });
    }

    if (!AVAILABLE_MODELS.includes(model)) {
      console.error(`Invalid model requested: ${model}`);
      return res.status(400).json({ 
        error: `Invalid model. Available models: ${AVAILABLE_MODELS.join(', ')}`,
        available_models: AVAILABLE_MODELS
      });
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: messages,
          generationConfig: {
            temperature: 0.7,
            topP: 0.8,
            topK: 40,
            maxOutputTokens: 2048,
          },
        }),
      }
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      return res.status(response.status).json({
        error: errorData.error?.message || 'Failed to fetch from Gemini API',
        details: errorData.error
      });
    }

    const data = await response.json();
    res.json(data);
  } catch (error) {
    console.error('Proxy server error:', error);
    res.status(500).json({ 
      error: 'Internal server error',
      details: error.message 
    });
  }
});

// List available models
app.get('/api/models', (req, res) => {
  res.json({
    models: AVAILABLE_MODELS.map(model => ({
      name: model,
      id: model,
      version: 'v1beta'
    }))
  });
});

// Remove duplicate health check endpoint

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err.stack);
  res.status(500).json({
    error: 'Internal Server Error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong!'
  });
});

// Start server with retry logic
const startServer = (retryCount = 0) => {
  const { port, host, maxRetries, retryDelay } = config;
  
  server.listen(port, host, () => {
    const networkAddresses = getNetworkAddress();
    console.log('\n=== Server Started ===');
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`Server running on port ${port}`);
    console.log('\nAvailable Network Interfaces:');
    Object.entries(networkAddresses).forEach(([name, address]) => {
      console.log(`- ${name}: http://${address}:${port}`);
    });
    
    console.log('\nAvailable Endpoints:');
    console.log(`- POST http://${host}:${port}/api/generate`);
    console.log(`- GET  http://${host}:${port}/api/models`);
    console.log(`- GET  http://${host}:${port}/health\n`);
  });

  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      if (retryCount < maxRetries) {
        const newPort = port + 1;
        console.warn(`Port ${port} is in use, trying port ${newPort}... (${retryCount + 1}/${maxRetries})`);
        config.port = newPort;
        setTimeout(() => startServer(retryCount + 1), retryDelay);
      } else {
        console.error(`Failed to start server after ${maxRetries} attempts.`);
        process.exit(1);
      }
    } else {
      console.error('Server error:', error);
      process.exit(1);
    }
  });
};

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  // Attempt to gracefully shut down
  server.close(() => {
    process.exit(1);
  });
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

// Handle process termination
process.on('SIGTERM', () => {
  console.log('SIGTERM received. Shutting down gracefully...');
  server.close(() => {
    console.log('Server terminated');
    process.exit(0);
  });
});

// Start the server
if (process.env.NODE_ENV !== 'test') {
  startServer();
}

export { app, server, config }; // For testing
