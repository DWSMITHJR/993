import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import fetch from 'node-fetch';
import { createServer } from 'http';
import { networkInterfaces } from 'os';
import process from 'process';
import { fileURLToPath } from 'url';
import path from 'path';

// Get directory name in ES module
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables
dotenv.config({ 
  path: path.join(__dirname, '.env.local') 
});

// Initialize Express app
const app = express();
const server = createServer(app);

// Configuration
const config = {
  port: parseInt(process.env.PORT, 10) || 3001,
  host: process.env.HOST || '0.0.0.0',
  apiVersion: 'v1',
  maxRetries: parseInt(process.env.MAX_RETRIES, 10) || 3,
  retryDelay: parseInt(process.env.RETRY_DELAY, 10) || 1000, // ms
  requestTimeout: parseInt(process.env.REQUEST_TIMEOUT, 10) || 30000, // 30s
  allowedOrigins: process.env.ALLOWED_ORIGINS 
    ? process.env.ALLOWED_ORIGINS.split(',').map(origin => origin.trim())
    : ['http://localhost:3000', 'http://127.0.0.1:3000']
};

// API Endpoints
const ENDPOINTS = {
  HEALTH: '/health',
  MODELS: '/api/models',
  GENERATE: '/api/generate'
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
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    
    if (config.allowedOrigins.includes(origin) || 
        config.allowedOrigins.includes('*') ||
        process.env.NODE_ENV === 'development') {
      return callback(null, true);
    }
    
    return callback(new Error('Not allowed by CORS'));
  },
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  credentials: true,
  maxAge: 600 // Cache preflight request for 10 minutes
}));

// Add security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logging middleware
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`);
  next();
});

// Health check endpoint
app.get(ENDPOINTS.HEALTH, (req, res) => {
  const healthCheck = {
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0',
    node: process.version,
    platform: process.platform,
    memory: process.memoryUsage(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development',
    endpoints: Object.entries(ENDPOINTS).map(([key, path]) => ({
      name: key.toLowerCase(),
      path,
      methods: key === 'GENERATE' ? ['POST'] : ['GET']
    }))
  };

  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.json(healthCheck);
});

// Environment variables
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

if (!GEMINI_API_KEY) {
  console.error('Error: GEMINI_API_KEY is not set in .env file');
  process.exit(1);
}

// Available models with metadata
const AVAILABLE_MODELS = [
  {
    id: 'gemini-2.5-pro',
    name: 'Gemini 2.5 Pro',
    description: 'Most capable model for complex tasks',
    maxTokens: 131072,
    contextWindow: 131072,
  },
  {
    id: 'gemini-2.5-flash',
    name: 'Gemini 2.5 Flash',
    description: 'Fast and efficient model for most tasks',
    maxTokens: 131072,
    contextWindow: 131072,
  },
  {
    id: 'gemini-pro-latest',
    name: 'Gemini Pro (Latest)',
    description: 'Latest stable version of Gemini Pro',
    maxTokens: 32768,
    contextWindow: 32768,
  },
  {
    id: 'gemini-2.0-pro',
    name: 'Gemini 2.0 Pro',
    description: 'Previous generation pro model',
    maxTokens: 8192,
    contextWindow: 8192,
  }
];

// Default model
const DEFAULT_MODEL = 'gemini-pro-latest';

// Models endpoint
app.get(ENDPOINTS.MODELS, (req, res) => {
  try {
    console.log('Models endpoint hit, returning available models');
    res.setHeader('Cache-Control', 'public, max-age=3600'); // Cache for 1 hour
    res.json({
      status: 'success',
      models: AVAILABLE_MODELS,
      default_model: DEFAULT_MODEL,
      timestamp: new Date().toISOString(),
      count: AVAILABLE_MODELS.length
    });
  } catch (error) {
    console.error('Error in models endpoint:', error);
    res.status(500).json({
      status: 'error',
      error: 'Failed to fetch available models',
      details: error.message
    });
  }
});

// Helper function to calculate response time
const calculateResponseTime = (startTime) => {
  const [seconds, nanoseconds] = process.hrtime(startTime);
  return (seconds * 1000 + nanoseconds / 1e6).toFixed(2); // Convert to milliseconds
};

// Helper function to validate message object
const isValidMessage = (message) => {
  return (
    message && 
    typeof message === 'object' &&
    ['user', 'model'].includes(message.role) &&
    Array.isArray(message.parts) &&
    message.parts.every(part => 
      part && 
      typeof part === 'object' &&
      typeof part.text === 'string' &&
      part.text.trim().length > 0
    )
  );
};

// Generate text endpoint
app.post(ENDPOINTS.GENERATE, async (req, res) => {
  const startTime = process.hrtime();
  const requestId = `req-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  
  console.log(`[${new Date().toISOString()}] [${requestId}] Processing generate request`);
  
  try {
    const { 
      model = DEFAULT_MODEL, 
      messages, 
      temperature = 0.7,
      maxOutputTokens = 1024,
      topP = 0.8,
      topK = 40
    } = req.body;

    // Validate model
    if (!model || typeof model !== 'string') {
      return res.status(400).json({
        error: 'Model is required and must be a string',
        request_id: requestId,
        timestamp: new Date().toISOString()
      });
    }

    // Check if model exists
    const selectedModel = AVAILABLE_MODELS.find(m => m.id === model);
    if (!selectedModel) {
      return res.status(400).json({
        error: `Invalid model '${model}'. Available models: ${AVAILABLE_MODELS.map(m => m.id).join(', ')}`,
        available_models: AVAILABLE_MODELS.map(m => ({
          id: m.id,
          name: m.name,
          description: m.description
        })),
        request_id: requestId,
        timestamp: new Date().toISOString()
      });
    }

    // Validate parameters
    const params = { temperature, maxOutputTokens, topP, topK };
    const paramChecks = [
      { name: 'temperature', min: 0, max: 1 },
      { name: 'maxOutputTokens', min: 1, max: 8192 },
      { name: 'topP', min: 0, max: 1 },
      { name: 'topK', min: 1, max: 100 }
    ];

    for (const { name, min, max } of paramChecks) {
      const value = params[name];
      if (typeof value !== 'number' || isNaN(value) || value < min || value > max) {
        return res.status(400).json({
          error: `Invalid ${name}: ${value}. Must be a number between ${min} and ${max}`,
          request_id: requestId,
          timestamp: new Date().toISOString()
        });
      }
    }
    
    // Validate model
    if (!model) {
      console.error('[%s] No model specified in request', requestId);
      return res.status(400).json({ 
        error: 'No model specified. Please provide a model parameter.',
        available_models: AVAILABLE_MODELS.map(m => m.id),
        request_id: requestId
      });
    }
    
    const modelInfo = AVAILABLE_MODELS.find(m => m.id === model);
    if (!modelInfo) {
      console.error('[%s] Invalid model requested: %s', requestId, model);
      return res.status(400).json({ 
        error: `Invalid model '${model}'.`,
        available_models: AVAILABLE_MODELS.map(m => m.id),
        request_id: requestId
      });
    }
    
    console.log('[%s] Using model: %s', requestId, model);

    // Log the request for debugging
    console.log(`[${requestId}] Sending request to Gemini API for model: ${model}`);
    
    try {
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
              temperature: Number(temperature) || 0.7,
              topP: Number(topP) || 0.8,
              topK: Number(topK) || 40,
              maxOutputTokens: Number(maxOutputTokens) || 1024,
            },
          }),
        }
      );

      const responseData = await response.json();
      
      if (!response.ok) {
        console.error(`[${requestId}] Gemini API error:`, responseData);
        return res.status(response.status).json({
          error: responseData.error?.message || 'Failed to fetch from Gemini API',
          details: responseData.error,
          request_id: requestId,
          model_used: model
        });
      }

      const responseTime = calculateResponseTime(startTime);
      console.log(`[${requestId}] Successfully processed request in ${responseTime}ms`);
      
      // Format the response to be more user-friendly
      const result = {
        text: responseData.candidates?.[0]?.content?.parts?.[0]?.text || 'No text generated',
        model: model,
        request_id: requestId,
        usage: {
          prompt_tokens: responseData.usageMetadata?.promptTokenCount || 0,
          candidates_tokens: responseData.usageMetadata?.candidatesTokenCount || 0,
          total_tokens: responseData.usageMetadata?.totalTokenCount || 0,
          response_time_ms: parseFloat(responseTime)
        },
        timestamps: {
          started: new Date(Date.now() - parseFloat(responseTime)).toISOString(),
          completed: new Date().toISOString()
        },
        // Only include full response in development for security
        ...(process.env.NODE_ENV === 'development' && { full_response: responseData })
      };
      
      // Add response time header
      res.setHeader('X-Response-Time', `${responseTime}ms`);
      res.json(result);
    } catch (error) {
      console.error(`[${requestId}] Proxy server error:`, error);
      res.status(500).json({ 
        error: 'Internal server error',
        details: error.message,
        request_id: requestId,
        timestamp: new Date().toISOString()
      });
    }
  } catch (error) {
    console.error(`[${requestId}] Request processing error:`, error);
    res.status(400).json({
      error: 'Invalid request',
      details: error.message,
      request_id: requestId,
      timestamp: new Date().toISOString()
    });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  const errorId = `err-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  console.error(`[${new Date().toISOString()}] [${errorId}] Error:`, err.stack || err);
  
  res.status(err.status || 500).json({
    error: err.message || 'Internal Server Error',
    error_id: errorId,
    timestamp: new Date().toISOString(),
    path: req.path,
    method: req.method
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    path: req.path,
    method: req.method,
    available_endpoints: Object.entries(ENDPOINTS).map(([key, path]) => ({
      name: key.toLowerCase(),
      path,
      methods: key === 'GENERATE' ? ['POST'] : ['GET']
    }))
  });
});

// Start server with retry logic
const startServer = (retryCount = 0) => {
  const { port, host, maxRetries, retryDelay } = config;
  
  server.listen(port, host, () => {
    const networkAddresses = getNetworkAddress();
    console.log('\n=== Gemini Desktop Assistant ===');
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`Server running on port ${port}`);
    console.log('\nAvailable Network Interfaces:');
    Object.entries(networkAddresses).forEach(([name, address]) => {
      console.log(`- ${name}: http://${address}:${port}`);
    });
    
    console.log('\nAvailable Endpoints:');
    Object.entries(ENDPOINTS).forEach(([name, path]) => {
      console.log(`- ${name === 'GENERATE' ? 'POST' : 'GET '} http://${host}:${port}${path}`);
    });
    console.log('\nPress Ctrl+C to stop the server\n');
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
    console.log('Server terminated');
    process.exit(1);
  });
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

// Handle graceful shutdown
const shutdown = () => {
  console.log('\nShutting down server...');
  server.close(() => {
    console.log('Server stopped');
    process.exit(0);
  });
  
  // Force shutdown after 5 seconds
  setTimeout(() => {
    console.error('Could not close connections in time, forcing shutdown');
    process.exit(1);
  }, 5000);
};

// Handle process termination
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

// Start the server
if (process.env.NODE_ENV !== 'test') {
  startServer();
}

export { app, server, config, ENDPOINTS }; // For testing
