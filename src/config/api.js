/**
 * API Configuration for Gemini Desktop Assistant
 * Centralized configuration for all API-related settings
 */

export const API_CONFIG = Object.freeze({
  // Base configuration
  BASE_URL: (() => {
    // In browser environment
    if (typeof window !== 'undefined') {
      return process.env.NODE_ENV === 'production'
        ? window.location.origin
        : 'http://localhost:3001';
    }
    // In Node.js environment (for SSR/SSG)
    return process.env.API_BASE_URL || 'http://localhost:3001';
  })(),
  
  // API Versioning
  VERSION: 'v1',
  
  // API Endpoints
  ENDPOINTS: Object.freeze({
    HEALTH: '/health',
    MODELS: '/api/models',
    GENERATE: '/api/generate',
    STREAM: '/api/stream',  // For future streaming support
  }),
  
  // Default request settings
  DEFAULTS: Object.freeze({
    MODEL: 'gemini-pro-latest',
    TIMEOUT: 30000,       // 30 seconds
    MAX_RETRIES: 3,       // Maximum number of retry attempts
    RETRY_DELAY: 1000,    // 1 second between retries
    MAX_TOKENS: 2048,     // Maximum tokens in response
    TEMPERATURE: 0.7,     // Default creativity level (0.0 to 1.0)
    TOP_P: 0.9,           // Nucleus sampling parameter
    TOP_K: 40,            // Top-K sampling parameter
  }),
  
  // HTTP Methods
  METHODS: Object.freeze({
    GET: 'GET',
    POST: 'POST',
    PUT: 'PUT',
    DELETE: 'DELETE',
  }),
  
  // HTTP Status Codes
  STATUS_CODES: Object.freeze({
    OK: 200,
    CREATED: 201,
    BAD_REQUEST: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    TOO_MANY_REQUESTS: 429,
    INTERNAL_SERVER_ERROR: 500,
    SERVICE_UNAVAILABLE: 503,
  }),
});

// Available models with metadata
export const AVAILABLE_MODELS = Object.freeze([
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
  },
]);

/**
 * Get complete API URL for the given endpoint
 * @param {string} endpoint - The API endpoint (e.g., API_CONFIG.ENDPOINTS.GENERATE)
 * @param {Object} [params] - Optional query parameters
 * @returns {string} Full API URL with query parameters
 */
export const getApiUrl = (endpoint, params = {}) => {
  const url = new URL(endpoint, API_CONFIG.BASE_URL);
  
  // Add query parameters if provided
  if (params && typeof params === 'object') {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        url.searchParams.append(key, String(value));
      }
    });
  }
  
  return url.toString();
};

/**
 * Get default request headers
 * @param {string} [contentType='application/json'] - Content type for the request
 * @returns {Object} Headers object
 */
export const getDefaultHeaders = (contentType = 'application/json') => ({
  'Content-Type': contentType,
  'Accept': 'application/json',
  'X-Requested-With': 'XMLHttpRequest',
  ...(process.env.REACT_APP_API_KEY && {
    'Authorization': `Bearer ${process.env.REACT_APP_API_KEY}`
  }),
});

/**
 * Validate if a model ID is valid
 * @param {string} modelId - The model ID to validate
 * @returns {boolean} True if valid, false otherwise
 */
export const isValidModel = (modelId) => {
  return AVAILABLE_MODELS.some(model => model.id === modelId);
};

/**
 * Get model metadata by ID
 * @param {string} modelId - The model ID
 * @returns {Object|undefined} Model metadata or undefined if not found
 */
export const getModelInfo = (modelId) => {
  return AVAILABLE_MODELS.find(model => model.id === modelId);
};
