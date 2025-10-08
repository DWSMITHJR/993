import React, { useState, useMemo } from 'react';
import { ThemeProvider, CssBaseline, Container, Box, IconButton } from '@mui/material';
import { Brightness4 as Brightness4Icon, Brightness7 as Brightness7Icon } from '@mui/icons-material';
import { darkTheme } from './theme';
import ApiMenu from './components/ApiMenu';

// Create a light theme based on the dark theme
const lightTheme = {
  ...darkTheme,
  palette: {
    ...darkTheme.palette,
    mode: 'light',
    background: {
      default: '#f5f5f5',
      paper: '#ffffff',
    },
    text: {
      primary: 'rgba(0, 0, 0, 0.87)',
      secondary: 'rgba(0, 0, 0, 0.6)',
      disabled: 'rgba(0, 0, 0, 0.38)',
    },
  },
};

const App = () => {
  const [darkMode, setDarkMode] = useState(true);
  const theme = useMemo(() => (darkMode ? darkTheme : lightTheme), [darkMode]);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline enableColorScheme />
      <Container maxWidth="lg">
        <Box 
          sx={{ 
            display: 'flex',
            justifyContent: 'flex-end',
            py: 2,
            position: 'sticky',
            top: 0,
            zIndex: 1100,
            backgroundColor: 'background.paper',
            boxShadow: 1
          }}
        >
          <IconButton 
            onClick={() => setDarkMode(!darkMode)} 
            color="inherit"
            aria-label="toggle theme"
          >
            {darkMode ? <Brightness7Icon /> : <Brightness4Icon />}
          </IconButton>
        </Box>
        <Box sx={{ my: 4 }}>
          <ApiMenu />
        </Box>
      </Container>
    </ThemeProvider>
  );
};

export default App;
