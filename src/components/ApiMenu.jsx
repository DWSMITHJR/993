import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  Box, 
  Typography, 
  Paper, 
  Button, 
  TextField, 
  Snackbar, 
  Alert,
  CircularProgress,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  FormHelperText,
  Divider,
  Chip,
  Grid,
  InputAdornment,
  IconButton,
  Tooltip,
  Link,
  useTheme,
  useMediaQuery,
  Collapse,
  Card,
  CardContent,
  CardActions,
  LinearProgress,
  Fade,
  Zoom,
  Slide,
  Grow,
  alpha,
  styled
} from '@mui/material';
import { 
  Send as SendIcon,
  FileCopy as FileCopyIcon,
  AutoAwesome as AutoAwesomeIcon,
  AutoFixHigh as AutoFixHighIcon,
  ClearAll as ClearAllIcon,
  CheckCircleOutline as CheckCircleOutlineIcon,
  ErrorOutline as ErrorOutlineIcon,
  WarningAmber as WarningAmberIcon,
  InfoOutlined as InfoOutlinedIcon,
  Refresh as RefreshIcon,
  Settings as SettingsIcon,
  Code as CodeIcon,
  Terminal as TerminalIcon,
  SmartToy as SmartToyIcon,
  Psychology as PsychologyIcon,
  History as HistoryIcon
} from '@mui/icons-material';
import { CopyToClipboard } from 'react-copy-to-clipboard';
import { 
  API_CONFIG, 
  getApiUrl, 
  getDefaultHeaders, 
  getModelInfo,
  isValidModel 
} from '../config/api';

// Styled components
const StyledPaper = styled(Paper)(({ theme }) => ({
  borderRadius: theme.shape.borderRadius * 2,
  boxShadow: theme.shadows[4],
  transition: 'all 0.3s ease-in-out',
  '&:hover': {
    boxShadow: theme.shadows[8],
    transform: 'translateY(-2px)'
  },
  background: theme.palette.background.paper,
  border: `1px solid ${theme.palette.divider}`,
  overflow: 'hidden'
}));

const MessageBubble = styled(Box)(({ theme, isUser }) => ({
  padding: theme.spacing(1.5, 2),
  borderRadius: theme.shape.borderRadius * 2,
  marginBottom: theme.spacing(1),
  maxWidth: '85%',
  wordBreak: 'break-word',
  ...(isUser 
    ? {
        backgroundColor: theme.palette.primary.main,
        color: theme.palette.primary.contrastText,
        marginLeft: 'auto',
        borderBottomRightRadius: theme.shape.borderRadius / 2,
        boxShadow: theme.shadows[1]
      }
    : {
        backgroundColor: theme.palette.grey[100],
        color: theme.palette.text.primary,
        marginRight: 'auto',
        borderBottomLeftRadius: theme.shape.borderRadius / 2,
        boxShadow: theme.shadows[1]
      })
}));

const LoadingDots = styled('span')({
  '&::after': {
    display: 'inline-block',
    animation: 'ellipsis 1.5s infinite',
    content: '""',
    width: '1em',
    textAlign: 'left'
  },
  '@keyframes ellipsis': {
    '0%': { content: '".  "' },
    '33%': { content: '".. "' },
    '66%': { content: '"..."' }
  }
});

/**
 * Generate menu items with proper API endpoints
 * @param {string} baseUrl - Base URL of the API
 * @returns {Array} Array of menu item objects
 */
const getMenuItems = (baseUrl) => {
  const { ENDPOINTS } = API_CONFIG;
  return [
    { 
      name: 'Health Check', 
      path: getApiUrl(ENDPOINTS.HEALTH),
      method: 'GET',
      description: 'Check if the API server is running',
      icon: '🩺'
    },
    { 
      name: 'Available Models', 
      path: getApiUrl(ENDPOINTS.MODELS),
      method: 'GET',
      description: 'List all available Gemini models',
      icon: '📋'
    },
    { 
      name: 'Generate Text', 
      path: getApiUrl(ENDPOINTS.GENERATE),
      method: 'POST',
      description: 'Generate text using the Gemini API',
      icon: '✨'
    },
    { 
      name: 'Stream (Experimental)', 
      path: getApiUrl(ENDPOINTS.STREAM),
      method: 'GET',
      description: 'Stream responses from the API',
      icon: '⚡',
      disabled: true
    }
  ];
};

const ApiMenu = () => {
  // State management
  const [prompt, setPrompt] = useState('');
  const [response, setResponse] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [openSnackbar, setOpenSnackbar] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');
  const [snackbarSeverity, setSnackbarSeverity] = useState('info');
  const [selectedModel, setSelectedModel] = useState(API_CONFIG.DEFAULTS.MODEL);
  const [availableModels, setAvailableModels] = useState([]);
  const [menuItems, setMenuItems] = useState(() => getMenuItems(API_CONFIG.BASE_URL));
  const [serverStatus, setServerStatus] = useState('checking');
  
  // Check server health on component mount
  const checkServerHealth = useCallback(async () => {
    try {
      const response = await fetch(getApiUrl(API_CONFIG.ENDPOINTS.HEALTH), {
        method: 'GET',
        headers: getDefaultHeaders()
      });
      
      if (!response.ok) throw new Error('Server not healthy');
      setServerStatus('healthy');
      return true;
    } catch (error) {
      console.error('Server health check failed:', error);
      setServerStatus('unhealthy');
      return false;
    }
  }, []);
  
  // Fetch available models
  const fetchModels = useCallback(async () => {
    try {
      const response = await fetch(getApiUrl(API_CONFIG.ENDPOINTS.MODELS), {
        headers: getDefaultHeaders()
      });
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      const data = await response.json();
      const models = Array.isArray(data) ? data : (data.models || []);
      
      // Transform models to match our expected format if needed
      const formattedModels = models.map(model => ({
        id: model.id || model.name,
        name: model.name || model.id,
        description: model.description || 'No description available',
        maxTokens: model.maxTokens || 0,
        contextWindow: model.contextWindow || 0
      }));
      
      setAvailableModels(formattedModels);
      
      // Update selected model if current selection is not valid
      if (!isValidModel(selectedModel) && formattedModels.length > 0) {
        setSelectedModel(formattedModels[0].id);
      }
      
      return formattedModels;
    } catch (error) {
      console.error('Error fetching models:', error);
      setSnackbarMessage('Failed to load models. Using default configuration.');
      setSnackbarSeverity('warning');
      setOpenSnackbar(true);
      
      // Fallback to default models if API is not available
      const defaultModels = [{
        id: API_CONFIG.DEFAULTS.MODEL,
        name: 'Gemini Pro (Default)',
        description: 'Default model when API is unavailable',
        maxTokens: 2048,
        contextWindow: 2048
      }];
      
      setAvailableModels(defaultModels);
      return defaultModels;
    }
  }, [selectedModel]);
  
  // Initialize component
  useEffect(() => {
    const initialize = async () => {
      const isHealthy = await checkServerHealth();
      if (isHealthy) {
        await fetchModels();
      }
      // Update menu items with current server URL
      setMenuItems(getMenuItems(API_CONFIG.BASE_URL));
    };
    
    initialize();
  }, [checkServerHealth, fetchModels]);

  /**
   * Handle text generation request
   * @param {Event} [event] - Optional form submission event
   */
  const handleGenerate = async (event = null) => {
    // Prevent default if this is from a form submission
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }

    // Validate input
    if (!prompt.trim()) {
      showSnackbar('Please enter a prompt', 'error');
      return;
    }

    // Check if server is healthy
    const isHealthy = await checkServerHealth();
    if (!isHealthy) {
      showSnackbar('Server is not available. Please try again later.', 'error');
      return;
    }

    // Validate model
    if (!selectedModel || !isValidModel(selectedModel)) {
      showSnackbar('Please select a valid model', 'error');
      return;
    }

    setResponse(''); // Clear previous response
    setIsLoading(true);
    
    const controller = new AbortController();
    const timeoutId = setTimeout(
      () => controller.abort(), 
      API_CONFIG.DEFAULTS.TIMEOUT
    );

    try {
      const requestBody = {
        model: selectedModel,
        messages: [{
          role: 'user',
          parts: [{ text: prompt }]
        }],
        temperature: API_CONFIG.DEFAULTS.TEMPERATURE,
        maxOutputTokens: API_CONFIG.DEFAULTS.MAX_TOKENS,
        topP: API_CONFIG.DEFAULTS.TOP_P,
        topK: API_CONFIG.DEFAULTS.TOP_K
      };

      console.log('Sending request to server:', {
        url: getApiUrl(API_CONFIG.ENDPOINTS.GENERATE),
        method: 'POST',
        body: requestBody
      });

      const response = await fetch(
        getApiUrl(API_CONFIG.ENDPOINTS.GENERATE), 
        {
          method: 'POST',
          headers: getDefaultHeaders(),
          body: JSON.stringify(requestBody),
          signal: controller.signal,
          credentials: 'include'
        }
      );

      clearTimeout(timeoutId);

      if (!response.ok) {
        let errorData;
        try {
          errorData = await response.json();
          console.error('Error response from server:', errorData);
        } catch (e) {
          console.error('Failed to parse error response:', e);
          errorData = { error: { message: 'Invalid server response' } };
        }
        
        throw new Error(
          errorData.error?.message || 
          `HTTP ${response.status}: ${response.statusText}`
        );
      }

      const data = await response.json();
      console.log('Received response:', data);
      
      if (data.error) {
        throw new Error(data.error);
      }
      
      setResponse(data.text || JSON.stringify(data, null, 2));
      showSnackbar('Text generated successfully!', 'success');
    } catch (error) {
      console.error('Error generating text:', error);
      let errorMessage = error.message || 'An unknown error occurred';
      
      // Handle specific error cases
      if (error.name === 'AbortError') {
        errorMessage = 'Request timed out. Please try again.';
      } else if (errorMessage.includes('model not found')) {
        errorMessage = 'The selected model is not available. Please choose a different model.';
      }
      
      showSnackbar(`Error: ${errorMessage}`, 'error');
    } finally {
      clearTimeout(timeoutId);
      setIsLoading(false);
    }
  };

  /**
   * Show a snackbar message
   * @param {string} message - Message to display
   * @param {'success'|'error'|'warning'|'info'} severity - Severity level
   */
  const showSnackbar = (message, severity = 'info') => {
    setSnackbarMessage(message);
    setSnackbarSeverity(severity);
    setOpenSnackbar(true);
  };

  const handleCloseSnackbar = (event, reason) => {
    if (reason === 'clickaway') {
      return;
    }
    setOpenSnackbar(false);
  };
  
  // Get current model info
  const currentModel = getModelInfo(selectedModel) || {
    id: selectedModel,
    name: selectedModel,
    description: 'Custom model',
    maxTokens: 0,
    contextWindow: 0
  };
  return (
    <Box sx={{ 
      display: 'flex', 
      flexDirection: 'column', 
      alignItems: 'center',
      minHeight: '100vh',
      padding: { xs: 2, sm: 4 },
      backgroundColor: 'background.default',
      color: 'text.primary',
      width: '100%',
      maxWidth: '100%',
      overflowX: 'hidden',
      transition: 'background-color 0.3s ease',
      '& *': {
        transition: 'background-color 0.3s ease, color 0.3s ease, border-color 0.3s ease',
      }
    }}>
      <Paper 
        elevation={3} 
        sx={{ 
          padding: { xs: 2, sm: 3, md: 4 },
          width: '100%',
          maxWidth: 900,
          borderRadius: 3,
          position: 'relative',
          overflow: 'hidden',
          backgroundColor: 'background.paper',
          border: '1px solid',
          borderColor: 'divider',
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.36)',
          '&:hover': {
            boxShadow: '0 12px 40px rgba(0, 0, 0, 0.4)'
          },
          transition: 'all 0.3s ease-in-out'
        }}
      >
        {/* Status indicator */}
        <Box 
          sx={{
            position: 'absolute',
            top: 0,
            right: 0,
            p: 1,
            display: 'flex',
            alignItems: 'center',
            bgcolor: serverStatus === 'healthy' ? 'success.dark' : 'error.dark',
            color: 'common.white',
            borderRadius: '0 0 0 12px',
            fontSize: '0.75rem',
            fontWeight: 'medium',
            boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
            zIndex: 1
          }}
        >
          {serverStatus === 'healthy' ? '🟢 Connected' : '🔴 Disconnected'}
        </Box>
        
        <Box sx={{ textAlign: 'center', mb: 4, position: 'relative', zIndex: 0 }}>
          <Typography 
            variant="h3" 
            component="h1" 
            gutterBottom 
            sx={{ 
              fontWeight: 'bold',
              background: 'linear-gradient(45deg, #90caf9 30%, #ce93d8 90%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              display: 'inline-block',
              fontSize: { xs: '2rem', sm: '2.5rem', md: '3rem' },
              mb: 1,
              textShadow: '0 2px 10px rgba(144, 202, 249, 0.3)'
            }}
          >
            Gemini AI Assistant
          </Typography>
          
          <Typography 
            variant="subtitle1" 
            color="text.secondary"
            sx={{ 
              mt: 1,
              fontSize: { xs: '0.9rem', sm: '1rem' },
              maxWidth: '80%',
              mx: 'auto',
              lineHeight: 1.6
            }}
          >
            Interact with advanced AI models through a beautiful, intuitive interface
          </Typography>
        </Box>
        
        <Divider sx={{ 
          my: 4, 
          '&::before, &::after': {
            borderColor: 'divider',
          },
          '& .MuiChip-root': {
            bgcolor: 'background.paper',
            border: '1px solid',
            borderColor: 'divider',
            color: 'text.secondary',
            px: 2,
            py: 1.5
          }
        }}>
          <Chip 
            label="AI Playground" 
            size="medium" 
            icon={<AutoAwesomeIcon color="primary" />}
          />
        </Divider>
        
        <Box 
          component="form"
          onSubmit={handleGenerate}
          sx={{ 
            mt: 3,
            '& .MuiFormControl-root': {
              mb: 3
            }
          }}
        >
          <FormControl fullWidth variant="outlined">
            <TextField
              label="Enter your prompt"
              variant="outlined"
              fullWidth
              multiline
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask me anything..."
              required
              disabled={isLoading}
              InputProps={{
                sx: {
                  backgroundColor: 'background.default',
                  borderRadius: 2,
                  '&:hover .MuiOutlinedInput-notchedOutline': {
                    borderColor: 'primary.light',
                  },
                  '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                    borderColor: 'primary.main',
                    boxShadow: '0 0 0 2px rgba(144, 202, 249, 0.3)'
                  },
                },
                endAdornment: (
                  <InputAdornment position="end" sx={{ position: 'absolute', right: 8, bottom: 8 }}>
                    <Tooltip title={!prompt.trim() ? 'Enter a prompt to enable' : 'Generate response'}>
                      <span>
                        <IconButton
                          type="submit"
                          color="primary"
                          disabled={!prompt.trim() || isLoading}
                          sx={{
                            backgroundColor: 'primary.main',
                            color: 'primary.contrastText',
                            '&:hover': {
                              backgroundColor: 'primary.dark',
                              transform: 'translateY(-2px)',
                              boxShadow: 3
                            },
                            '&:active': {
                              transform: 'translateY(0)',
                              boxShadow: 1
                            },
                            transition: 'all 0.2s ease-in-out',
                            width: 48,
                            height: 48
                          }}
                        >
                          {isLoading ? (
                            <CircularProgress size={24} color="inherit" />
                          ) : (
                            <SendIcon />
                          )}
                        </IconButton>
                      </span>
                    </Tooltip>
                  </InputAdornment>
                ),
              }}
            />
          </FormControl>
          
          <Grid container spacing={3} sx={{ mb: 2 }}>
            <Grid item xs={12} md={6}>
              <FormControl fullWidth variant="outlined">
                <InputLabel id="model-select-label">AI Model</InputLabel>
                <Select
                  labelId="model-select-label"
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  label="AI Model"
                  disabled={isLoading}
                  sx={{
                    '& .MuiSelect-select': {
                      display: 'flex',
                      alignItems: 'center',
                      py: 1.5
                    },
                    '& .MuiOutlinedInput-notchedOutline': {
                      borderColor: 'divider',
                    },
                    '&:hover .MuiOutlinedInput-notchedOutline': {
                      borderColor: 'primary.light',
                    },
                    '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                      borderColor: 'primary.main',
                      boxShadow: '0 0 0 2px rgba(144, 202, 249, 0.3)'
                    },
                  }}
                >
                  {availableModels.map((model) => (
                    <MenuItem key={model.id} value={model.id}>
                      <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <AutoAwesomeIcon fontSize="small" color="primary" />
                          <Typography variant="subtitle2">{model.name}</Typography>
                        </Box>
                        <Typography variant="caption" color="text.secondary" sx={{ ml: 3.5, mt: 0.5 }}>
                          {model.description}
                        </Typography>
                      </Box>
                    </MenuItem>
                  ))}
                </Select>
                <FormHelperText sx={{ ml: 1.5, mt: 1 }}>
                  <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                    {currentModel.maxTokens > 0 && (
                      <Chip 
                        label={`Max Tokens: ${currentModel.maxTokens.toLocaleString()}`}
                        size="small"
                        variant="outlined"
                        sx={{ 
                          borderRadius: 1,
                          height: 24,
                          '& .MuiChip-label': { px: 1.5 }
                        }}
                      />
                    )}
                    {currentModel.contextWindow > 0 && (
                      <Chip 
                        label={`Context: ${currentModel.contextWindow.toLocaleString()}`}
                        size="small"
                        variant="outlined"
                        sx={{ 
                          borderRadius: 1,
                          height: 24,
                          '& .MuiChip-label': { px: 1.5 }
                        }}
                      />
                    )}
                  </Box>
                </FormHelperText>
              </FormControl>
            </Grid>
            <Grid item xs={12} md={6}>
              <Box sx={{ 
                display: 'flex', 
                gap: 2,
                height: '100%',
                '& > *': {
                  flex: 1
                }
              }}>
                <Button
                  type="submit"
                  variant="contained"
                  color="primary"
                  size="large"
                  disabled={isLoading || !prompt.trim()}
                  startIcon={isLoading ? <CircularProgress size={20} color="inherit" /> : <AutoFixHighIcon />}
                  sx={{
                    height: '100%',
                    py: 1.5,
                    borderRadius: 2,
                    textTransform: 'none',
                    fontWeight: 600,
                    letterSpacing: '0.5px',
                    boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
                    '&:hover': {
                      boxShadow: '0 6px 8px rgba(0, 0, 0, 0.15)',
                      transform: 'translateY(-2px)',
                    },
                    '&:active': {
                      transform: 'translateY(0)',
                    },
                    '&.Mui-disabled': {
                      backgroundColor: 'action.disabledBackground',
                      color: 'text.disabled',
                      boxShadow: 'none',
                      transform: 'none'
                    },
                    transition: 'all 0.2s ease-in-out',
                  }}
                >
                  {isLoading ? 'Generating...' : 'Generate'}
                </Button>
                
                <Button
                  type="button"
                  variant="outlined"
                  color="secondary"
                  size="large"
                  onClick={() => setPrompt('')}
                  disabled={isLoading || !prompt}
                  startIcon={<ClearAllIcon />}
                  sx={{
                    height: '100%',
                    py: 1.5,
                    borderRadius: 2,
                    textTransform: 'none',
                    fontWeight: 500,
                    '&:hover': {
                      backgroundColor: 'action.hover',
                      transform: 'translateY(-2px)',
                    },
                    '&:active': {
                      transform: 'translateY(0)',
                    },
                    transition: 'all 0.2s ease-in-out',
                  }}
                >
                  Clear
                </Button>
              </Box>
            </Grid>
          </Grid>
          
          {response && (
            <Paper 
              elevation={0} 
              sx={{ 
                p: 3, 
                mt: 3, 
                backgroundColor: 'background.default',
                borderRadius: 3,
                position: 'relative',
                border: '1px solid',
                borderColor: 'divider',
                transition: 'all 0.3s ease-in-out',
                '&:hover': {
                  borderColor: 'primary.light',
                  boxShadow: '0 4px 20px rgba(0, 0, 0, 0.15)'
                }
              }}
            >
              <Box sx={{ 
                display: 'flex', 
                justifyContent: 'space-between', 
                alignItems: 'center', 
                mb: 2 
              }}>
                <Typography variant="h6" sx={{ 
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1
                }}>
                  <AutoAwesomeIcon color="primary" fontSize="small" />
                  AI Response
                </Typography>
                <CopyToClipboard text={response} onCopy={() => showSnackbar('Copied to clipboard!', 'success')}>
                  <Tooltip title="Copy to clipboard">
                    <IconButton
                      size="small"
                      sx={{
                        color: 'text.secondary',
                        '&:hover': {
                          color: 'primary.main',
                          backgroundColor: 'action.hover'
                        }
                      }}
                    >
                      <FileCopyIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </CopyToClipboard>
              </Box>
              
              <Box 
                component="div"
                sx={{ 
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  fontFamily: '"Fira Code", "Roboto Mono", monospace',
                  p: 2,
                  backgroundColor: 'background.paper',
                  borderRadius: 2,
                  maxHeight: '60vh',
                  overflow: 'auto',
                  fontSize: '0.95rem',
                  lineHeight: 1.7,
                  border: '1px solid',
                  borderColor: 'divider',
                  '&::-webkit-scrollbar': {
                    width: '8px',
                    height: '8px',
                  },
                  '&::-webkit-scrollbar-track': {
                    backgroundColor: 'background.default',
                  },
                  '&::-webkit-scrollbar-thumb': {
                    backgroundColor: 'text.secondary',
                    borderRadius: '4px',
                    '&:hover': {
                      backgroundColor: 'text.primary',
                    },
                  },
                }}
                dangerouslySetInnerHTML={{ 
                  __html: response.replace(/\n/g, '<br />') 
                }}
              />
            </Paper>
          )}
          
          <Box sx={{ mt: 4, textAlign: 'center' }}>
            <Typography variant="body2" color="text.secondary" sx={{ 
              fontSize: '0.8rem',
              opacity: 0.8,
              '& a': {
                color: 'primary.main',
                textDecoration: 'none',
                '&:hover': {
                  textDecoration: 'underline',
                }
              }
            }}>
              Powered by Gemini AI • {new Date().getFullYear()} • 
              <Link href="https://ai.google/" target="_blank" rel="noopener">
                Learn more
              </Link>
            </Typography>
            
            <Typography variant="caption" color="text.disabled" sx={{ 
              display: 'block', 
              mt: 1,
              fontSize: '0.7rem',
              opacity: 0.6
            }}>
              API Endpoint: {getApiUrl('').replace(/^https?:\/\//, '')}
            </Typography>
          </Box>
        </Box>
      </Paper>
      
      {/* Snackbar for notifications */}
      <Snackbar
        open={openSnackbar}
        autoHideDuration={6000}
        onClose={handleCloseSnackbar}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        sx={{
          '& .MuiPaper-root': {
            borderRadius: 2,
            boxShadow: 6,
          }
        }}
      >
        <Alert 
          onClose={handleCloseSnackbar} 
          severity={snackbarSeverity}
          variant="filled"
          sx={{ 
            width: '100%',
            boxShadow: 3,
            '& .MuiAlert-message': {
              display: 'flex',
              alignItems: 'center',
            },
            '& .MuiAlert-icon': {
              alignItems: 'center'
            }
          }}
          iconMapping={{
            success: <CheckCircleOutlineIcon fontSize="inherit" />,
            error: <ErrorOutlineIcon fontSize="inherit" />,
            warning: <WarningAmberIcon fontSize="inherit" />,
            info: <InfoOutlinedIcon fontSize="inherit" />,
          }}
        >
          {snackbarMessage}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default ApiMenu;
