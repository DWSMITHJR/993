require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const os = require('os');
const { v4: uuidv4 } = require('uuid');

// Constants
const DEFAULT_PORT = 3001;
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

// Start the server
const server = app.listen(PORT, '0.0.0.0', () => {
  const address = server.address();
  const host = address.address === '::' ? 'localhost' : address.address;
  const port = address.port;
  
  console.log(`\n🚀 Server is running on http://${host}:${port}`);
  console.log(`🌐 Health check: http://${host}:${port}${ENDPOINTS.HEALTH}`);
  
  // Log network interfaces
  console.log('\n📡 Network Interfaces:');
  const networkInterfaces = os.networkInterfaces();
  Object.entries(networkInterfaces).forEach(([name, iface]) => {
    iface.forEach((details) => {
      if (details.family === 'IPv4' && !details.internal) {
        console.log(`- ${name}: http://${details.address}:${port}`);
      }
    });
  });
  
  console.log('\n🔌 Press CTRL+C to stop the server\n');
});

// Handle graceful shutdown
const shutdown = async (signal) => {
  console.log(`\n${signal} received. Shutting down gracefully...`);
  
  try {
    // Close the server
    server.close(() => {
      console.log('✅ Server closed');
      process.exit(0);
    });
    
    // Force close after timeout
    setTimeout(() => {
      console.error('❌ Could not close connections in time, forcefully shutting down');
      process.exit(1);
    }, 10000);
    
  } catch (error) {
    console.error('❌ Error during shutdown:', error);
    process.exit(1);
  }
};

// Handle different termination signals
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

// Export for testing
module.exports = {
  app,
  server,
  ENDPOINTS,
  AVAILABLE_MODELS,
  DEFAULT_MODEL,
  shutdown
};
