import React, { useState } from 'react';
import { Box, Typography, List, ListItem, ListItemText, Paper, Link, Button, TextField, Snackbar, Alert } from '@mui/material';

const menuItems = [
  { name: 'Health Check', path: 'http://localhost:3001/health' },
  { name: 'Available Models', path: 'http://localhost:3001/api/models' },
  { name: 'Generate Text (POST 3001)', path: 'http://localhost:3001/api/generate', method: 'POST' },
  { name: 'Generate Text (POST 80)', path: 'http://localhost/api/generate', method: 'POST' }
];

const ApiMenu = () => {
  const [prompt, setPrompt] = useState('');
  const [response, setResponse] = useState('');
  const [openSnackbar, setOpenSnackbar] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');
  const [snackbarSeverity, setSnackbarSeverity] = useState('success');

  const handleGenerate = async (endpoint = 'http://localhost:3001/api/generate', event = null) => {
    // Prevent default if this is from a form submission
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }

    if (!prompt.trim()) {
      setSnackbarMessage('Please enter a prompt');
      setSnackbarSeverity('error');
      setOpenSnackbar(true);
      return;
    }

    setResponse(''); // Clear previous response
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000); // 30s timeout

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          prompt,
          model: 'gemini-pro-latest',
          messages: [{
            role: 'user',
            parts: [{ text: prompt }]
          }]
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error?.message || `HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      setResponse(data.text || JSON.stringify(data, null, 2));
      setSnackbarMessage('Text generated successfully!');
      setSnackbarSeverity('success');
    } catch (error) {
      console.error('Error generating text:', error);
      setSnackbarMessage(`Error: ${error.name === 'AbortError' ? 'Request timed out' : error.message}`);
      setSnackbarSeverity('error');
    } finally {
      clearTimeout(timeoutId);
      setOpenSnackbar(true);
    }
  };

  const handleCloseSnackbar = () => {
    setOpenSnackbar(false);
  };
  return (
    <Box sx={{ 
      display: 'flex', 
      flexDirection: 'column', 
      alignItems: 'center',
      minHeight: '100vh',
      padding: 4,
      backgroundColor: '#f5f5f5'
    }}>
      <Paper elevation={3} sx={{ 
        padding: 4, 
        width: '100%', 
        maxWidth: 600,
        borderRadius: 2
      }}>
        <Typography variant="h4" component="h1" gutterBottom align="center" color="primary">
          Gemini Desktop Assistant
        </Typography>
        
        <Typography variant="h6" component="h2" sx={{ mt: 3, mb: 2 }}>
          API Endpoints
        </Typography>
        
        <List>
          {menuItems.map((item, index) => (
            <ListItem 
              key={index} 
              component={Link} 
              href={item.path} 
              target="_blank"
              rel="noopener noreferrer"
              sx={{
                mb: 1,
                borderRadius: 1,
                '&:hover': {
                  backgroundColor: 'action.hover',
                  textDecoration: 'none'
                }
              }}
            >
              <ListItemText 
                primary={
                  <Typography variant="body1" color="primary">
                    {item.name}
                  </Typography>
                } 
                secondary={
                  <Typography variant="body2" color="text.secondary">
                    {item.path}
                  </Typography>
                }
              />
            </ListItem>
          ))}
        </List>
        
        <Box 
          component="form"
          onSubmit={(e) => handleGenerate('http://localhost:3001/api/generate', e)}
          sx={{ mt: 3, display: 'flex', flexDirection: 'column', gap: 2 }}
        >
          <TextField
            label="Enter your prompt"
            variant="outlined"
            fullWidth
            multiline
            rows={4}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Type your prompt here..."
            required
            sx={{ 
              '& .MuiOutlinedInput-root': {
                backgroundColor: 'background.paper',
              },
              mb: 2
            }}
          />
          
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            <Button
              type="submit"
              variant="contained"
              color="primary"
              size="large"
              sx={{ flex: 1, minWidth: 200 }}
            >
              Generate Text (Port 3001)
            </Button>
            
            <Button
              type="button"
              variant="contained"
              color="secondary"
              size="large"
              onClick={() => handleGenerate('http://localhost/api/generate')}
              sx={{ flex: 1, minWidth: 200 }}
            >
              Try Port 80
            </Button>
          </Box>
          
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mt: 1 }}>
            <Button
              variant="outlined"
              color="primary"
              component="a"
              href="http://localhost:3001/api/generate"
              target="_blank"
              rel="noopener noreferrer"
              sx={{ flex: 1, minWidth: 200 }}
            >
              Open API (Port 3001)
            </Button>
            
            <Button
              variant="outlined"
              color="secondary"
              component="a"
              href="http://localhost/api/generate"
              target="_blank"
              rel="noopener noreferrer"
              sx={{ flex: 1, minWidth: 200 }}
            >
              Open API (Port 80)
            </Button>
          </Box>
          
          {response && (
            <Paper elevation={1} sx={{ p: 2, mt: 2, backgroundColor: 'grey.100' }}>
              <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                Response:
              </Typography>
              <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap' }}>
                {response}
              </Typography>
            </Paper>
          )}
          
          <Box sx={{ mt: 2, textAlign: 'center' }}>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              {response ? 'Response received!' : 'Enter a prompt and click generate'}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
              Server: {window.location.hostname} (Port 3001 or 80)
            </Typography>
          </Box>
        </Box>
        
        <Snackbar
          open={openSnackbar}
          autoHideDuration={6000}
          onClose={handleCloseSnackbar}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        >
          <Alert onClose={handleCloseSnackbar} severity={snackbarSeverity} sx={{ width: '100%' }}>
            {snackbarMessage}
          </Alert>
        </Snackbar>
      </Paper>
    </Box>
  );
};

export default ApiMenu;
