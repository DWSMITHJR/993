// Load environment variables first
import 'dotenv/config';

// Core Node.js modules
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

// Third-party dependencies
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { v4 as uuidv4 } from 'uuid';

// ES modules equivalent of __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Constants
const DEFAULT_PORT = 3000;
const MAX_REQUEST_SIZE = '10mb';
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const RATE_LIMIT_MAX_REQUESTS = 100;

// Initialize Express app
const app = express();
const PORT = process.env.PORT || DEFAULT_PORT;

// Security middleware
app.use(helmet());

// CORS configuration
const corsOptions = {
  origin: process.env.NODE_ENV === 'production' 
    ? process.env.ALLOWED_ORIGINS?.split(',') || []
    : '*',
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
  maxAge: 600, // 10 minutes
  optionsSuccessStatus: 204
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

// Request parsing
app.use(express.json({ limit: MAX_REQUEST_SIZE }));
app.use(express.urlencoded({ extended: true, limit: MAX_REQUEST_SIZE }));

// Logging
const logFormat = process.env.NODE_ENV === 'production' 
  ? 'combined' 
  : 'dev';
  
app.use(morgan(logFormat, {
  skip: (req) => req.path === '/health'
}));

// Rate limiting
const apiLimiter = rateLimit({
  windowMs: RATE_LIMIT_WINDOW_MS,
  max: RATE_LIMIT_MAX_REQUESTS,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    error: 'Too many requests, please try again later.'
  },
  keyGenerator: (req) => {
    return req.headers['x-forwarded-for'] || req.connection.remoteAddress;
  }
});

// Apply rate limiting to all API routes
app.use(['/api', '/v1'], apiLimiter);

// API Endpoints
const ENDPOINTS = {
  HEALTH: '/health',
  MODELS: '/api/models',
  GENERATE: '/api/generate',
  STREAM: '/api/stream',
};

// Available models configuration
const AVAILABLE_MODELS = Object.freeze([
  {
    id: 'gemini-pro',
    name: 'Gemini Pro',
    description: 'Best for text generation tasks',
    maxTokens: 30720,
    maxInputTokens: 28672,
    maxOutputTokens: 2048,
    supportsStreaming: true,
    capabilities: ['text'],
    inputModes: ['text', 'chat'],
    icon: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAzMiAzMiIgZmlsbD0iIzRGNEE2NSI+PHBhdGggZD0iTTE2IDRjLTYuNiAwLTEyIDUuNC0xMiAxMnM1LjQgMTIgMTIgMTIgMTItNS40IDEyLTEyUzIyLjYgNCAxNiA0em0wIDIyYy01LjUgMC0xMC00LjUtMTAtMTBTMTAuNSA2IDE2IDZzMTAgNC41IDEwIDEwLTQuNSAxMC0xMCAxMHoiLz48L3N2Zz4='
  },
  {
    id: 'gemini-pro-vision',
    name: 'Gemini Pro Vision',
    description: 'Multimodal model for text and image inputs',
    maxTokens: 12288,
    maxInputTokens: 12288,
    maxOutputTokens: 4096,
    supportsStreaming: true,
    capabilities: ['text', 'image'],
    icon: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAzMiAzMiIgZmlsbD0iIj48cGF0aCBkPSJNMTYgNEM5LjQgNCA0IDkuNCA0IDE2czUuNCAxMiAxMiAxMiAxMi01LjQgMTItMTJTMjIuNiA0IDE2IDR6bTAgMjJjLTUuNSAwLTEwLTQuNS0xMC0xMHM0LjUtMTAgMTAtMTAgMTAgNC41IDEwIDEwLTQuNSAxMC0xMCAxMHoiIGZpbGw9IiM0RkFBNjUiLz48cGF0aCBkPSJNMjIgMTFIMTB2MTBoMTJWMTF6IiBmaWxsPSIjRkZGIi8+PC9zdmc+'
    inputModes: ['text', 'chat', 'multimodal'],
  },
]);

const DEFAULT_MODEL = 'gemini-pro';

// Initialize Google Generative AI
let genAI;
try {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY environment variable is not set');
  }
  genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  console.log('✅ Google Generative AI initialized successfully');
} catch (error) {
  console.error('❌ Failed to initialize Google Generative AI:', error.message);
  process.exit(1);
}

// Helper function to calculate response time
const calculateResponseTime = (startTime) => {
  const [seconds, nanoseconds] = process.hrtime(startTime);
  return (seconds * 1000 + nanoseconds / 1e6).toFixed(2);
};

// Health check endpoint
app.get(ENDPOINTS.HEALTH, (req, res) => {
  // Prevent caching of health check responses
  res.set({
    'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
    'Pragma': 'no-cache',
    'Expires': '0',
    'Surrogate-Control': 'no-store'
  });
  
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development',
    nodeVersion: process.version,
    platform: process.platform,
    memoryUsage: process.memoryUsage(),
    endpoints: Object.entries(ENDPOINTS).map(([key, value]) => ({
      name: key.toLowerCase(),
      path: value,
      method: key === 'HEALTH' || key === 'MODELS' ? 'GET' : 'POST'
    }))
  });
});

// Get available models
app.get(ENDPOINTS.MODELS, (req, res) => {
  try {
    res.status(200).json({
      status: 'success',
      models: AVAILABLE_MODELS.map(model => ({
        id: model.id,
        name: model.name,
        description: model.description,
        capabilities: model.capabilities,
        limits: {
          maxInputTokens: model.maxInputTokens,
          maxOutputTokens: model.maxOutputTokens,
        }
      })),
      default_model: DEFAULT_MODEL,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error fetching models:', error);
    res.status(500).json({
      status: 'error',
      error: 'Failed to fetch models',
      message: error.message,
      timestamp: new Date().toISOString(),
    });
  }
});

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
      topP = 0.95,
      topK = 40,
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
      { name: 'maxOutputTokens', min: 1, max: selectedModel.maxOutputTokens },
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

    // Validate messages
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        error: 'Messages array is required and must not be empty',
        request_id: requestId,
        timestamp: new Date().toISOString()
      });
    }

    // Validate each message
    const isValidMessage = (msg) => {
      return (
        msg &&
        typeof msg === 'object' &&
        ['user', 'model'].includes(msg.role) &&
        Array.isArray(msg.parts) &&
        msg.parts.every(part => 
          part && 
          typeof part === 'object' && 
          typeof part.text === 'string' && 
          part.text.trim().length > 0
        )
      );
    };

    for (let i = 0; i < messages.length; i++) {
      if (!isValidMessage(messages[i])) {
        return res.status(400).json({
          error: `Invalid message at index ${i}. Each message must have a role (user or model) and parts array with text content`,
          example: {
            role: 'user',
            parts: [{ text: 'Hello, how are you?' }]
          },
          request_id: requestId,
          timestamp: new Date().toISOString()
        });
      }
    }

    // Prepare the generation config
    const generationConfig = {
      temperature,
      maxOutputTokens,
      topP,
      topK,
    };

    // Get the model instance
    const genModel = genAI.getGenerativeModel({ 
      model: `models/${model}`,
      generationConfig
    });

    let response;
    let text;

    // Start a chat session if there's history, otherwise generate content directly
    if (messages.length > 1) {
      const chat = genModel.startChat({
        history: messages.slice(0, -1).map(msg => ({
          role: msg.role,
          parts: msg.parts.map(part => part.text).join('\n')
        })),
        generationConfig: generationConfig
      });

      // Get the last message
      const lastMessage = messages[messages.length - 1];
      const result = await chat.sendMessage(lastMessage.parts.map(part => part.text).join('\n'));
      response = await result.response;
      text = response.text();
    } else {
      // Single message, use generateContent
      const result = await genModel.generateContent(messages[0].parts[0].text);
      response = await result.response;
      text = response.text();
    }

    const responseTime = calculateResponseTime(startTime);
    console.log(`[${new Date().toISOString()}] [${requestId}] Request completed in ${responseTime}ms`);

    return res.status(200).json({
      text,
      model,
      request_id: requestId,
      created: Math.floor(Date.now() / 1000),
      usage: {
        prompt_tokens: 0, // Gemini doesn't provide token counts directly
        completion_tokens: 0,
        total_tokens: 0,
      },
      response_time_ms: parseFloat(responseTime)
    });

  } catch (error) {
    console.error(`[${new Date().toISOString()}] [${requestId}] Error:`, error);
    const statusCode = error.status || 500;
    const responseTime = calculateResponseTime(startTime);
    
    res.status(statusCode).json({
      error: error.message || 'An error occurred while processing your request',
      type: error.name || 'InternalServerError',
      request_id: requestId,
      timestamp: new Date().toISOString(),
      response_time_ms: parseFloat(responseTime)
    });
  }
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: `The requested URL ${req.originalUrl} was not found on this server.`,
    available_endpoints: Object.entries(ENDPOINTS).map(([key, value]) => ({
      name: key.toLowerCase(),
      path: value,
      method: key === 'HEALTH' || key === 'MODELS' ? 'GET' : 'POST'
    })),
    timestamp: new Date().toISOString()
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  
  const statusCode = err.statusCode || 500;
  const isProduction = process.env.NODE_ENV === 'production';
  
  res.status(statusCode).json({
    error: isProduction && statusCode === 500 
      ? 'Internal Server Error' 
      : err.message || 'An unexpected error occurred',
    ...(!isProduction && { stack: err.stack }),
    timestamp: new Date().toISOString()
  });
});

// Create HTTP server
const server = app.listen(PORT, '0.0.0.0', () => {
  const address = server.address();
  const host = address.address === '::' ? 'localhost' : address.address;
  const port = address.port;
  
  console.log(`\n🚀 Server is running on http://${host}:${port}`);
  console.log(`🌐 Health check: http://${host}:${port}${ENDPOINTS.HEALTH}`);
  console.log(`✅ Google Generative AI initialized successfully`);
  
  // Log network interfaces
  console.log('\n📡 Network Interfaces:');
  const interfaces = os.networkInterfaces();
  const addresses = [];
  
  Object.entries(interfaces).forEach(([name, iface]) => {
    iface.forEach((details) => {
      if (details.family === 'IPv4' && !details.internal) {
        addresses.push(`http://${details.address}:${PORT}`);
      }
    });
  });
  
  console.log(`\n🚀 Server is running on http://0.0.0.0:${PORT}`);
  console.log(`🌐 Health check: http://0.0.0.0:${PORT}/health`);
  
  if (addresses.length > 0) {
    console.log('\n📡 Network Interfaces:');
    addresses.forEach(addr => console.log(`- ${addr}`));
  }
  
  console.log('\n🔌 Press CTRL+C to stop the server');
});

// Handle server errors
server.on('error', (error) => {
  if (error.syscall !== 'listen') {
    throw error;
  }
  
  // Handle specific listen errors with friendly messages
  switch (error.code) {
    case 'EACCES':
      console.error(`Port ${PORT} requires elevated privileges`);
      process.exit(1);
      break;
    case 'EADDRINUSE':
      console.error(`Port ${PORT} is already in use`);
      process.exit(1);
      break;
    default:
      throw error;
  }
});

// Function to show error page
function showErrorPage(res, error) {
  res.status(500).send(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>Server Error</title>
        <style>
          body { 
            font-family: Arial, sans-serif; 
            text-align: center; 
            padding: 50px; 
            color: #333;
            background-color: #f8f9fa;
          }
          .error-container { 
            max-width: 600px; 
            margin: 0 auto; 
            padding: 20px; 
            border: 1px solid #e9ecef; 
            border-radius: 5px; 
            background: white;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
          }
          h1 { color: #dc3545; }
          .error-details {
            margin-top: 20px;
            padding: 15px;
            background: #f8d7da;
            border: 1px solid #f5c6cb;
            border-radius: 4px;
            color: #721c24;
            text-align: left;
            font-family: monospace;
            white-space: pre-wrap;
            word-wrap: break-word;
          }
        </style>
      </head>
      <body>
        <div class="error-container">
          <h1>Server Error</h1>
          <p>Failed to start the server on port ${PORT}.</p>
          <div class="error-details">
            ${error.message || 'Unknown error occurred'}
          </div>
          <p style="margin-top: 20px;">
            Please ensure no other application is using port ${PORT} and try again.
          </p>
        </div>
      </body>
    </html>
  `);
}

// Function to start the server
async function startServer() {
  return new Promise((resolve, reject) => {
    const onListening = () => {
      const addresses = [];
      const serverAddress = server.address();
      
      // Get network interfaces for logging
      const networkInterfaces = os.networkInterfaces();
      Object.keys(networkInterfaces).forEach((iface) => {
        networkInterfaces[iface].forEach((details) => {
          if (details.family === 'IPv4' && !details.internal) {
            addresses.push(`http://${details.address}:${serverAddress.port}`);
          }
        });
      });
      
      console.log(`\n🚀 Server is running on http://0.0.0.0:${serverAddress.port}`);
      console.log(`🌐 Health check: http://0.0.0.0:${serverAddress.port}/health`);
      
      if (addresses.length > 0) {
        console.log('\n📡 Network Interfaces:');
        addresses.forEach(addr => console.log(`- ${addr}`));
      }
      
      console.log('\n🔌 Press CTRL+C to stop the server');
      resolve(server);
    };
    
    const onError = (error) => {
      if (error.syscall !== 'listen') {
        reject(error);
        return;
      }
      
      // Create a temporary server to show error page
      const errorServer = express();
      
      errorServer.get('*', (req, res) => {
        showErrorPage(res, error);
      });
      
      // Try to start the error server on port 3001
      const errorServerInstance = errorServer.listen(3001, '0.0.0.0', () => {
        console.error(`\n❌ Failed to start server on port ${PORT}. Showing error page on port 3001`);
        console.error(`Error: ${error.code}: ${error.message}`);
        console.error(`\nPlease check the following:`);
        console.error(`1. No other application is using port ${PORT}`);
        console.error('2. You have the necessary permissions to use the port');
        console.error('3. The port is not blocked by your firewall');
        console.error(`\nVisit http://localhost:3001 to see the error details\n`);
      });
      
      // Don't reject the promise to keep the process running
      // This allows the error server to keep running
    };
    
    // Set up event listeners
    server.on('listening', onListening);
    server.on('error', onError);
    
    // Start the server
    server.listen(PORT, '0.0.0.0');
  });
}

// Export for testing and programmatic usage
export {
  app,
  server,
  ENDPOINTS,
  AVAILABLE_MODELS,
  DEFAULT_MODEL,
  shutdown,
  startServer
};

// Only start the server if this file is run directly (not imported)
if (process.env.NODE_ENV !== 'test' && process.env.NODE_ENV !== 'test-ci') {
  // Set up signal handlers
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  
  // Handle unhandled promise rejections
  process.on('unhandledRejection', (reason, promise) => {
    console.error('❌ Unhandled Rejection at:', promise, 'reason:', reason);
  });
  
  // Handle uncaught exceptions
  process.on('uncaughtException', (error) => {
    console.error('❌ Uncaught Exception:', error);
    shutdown('uncaughtException');
  });
  
  // Start the server
  startServer().catch(error => {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  });
}
