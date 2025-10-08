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
