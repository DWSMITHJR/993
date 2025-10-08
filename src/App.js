import { StrictMode, useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import DesktopAssistant from './components/DesktopAssistant';

// Main App component
function App() {
  const [isInitialized, setIsInitialized] = useState(false);
  const [error, setError] = useState(null);

  // Configuration for the application
  const config = {
    appId: 'gemini-desktop-assistant',
    firebaseConfig: {
      // Add your Firebase config here if needed
      // apiKey: "YOUR_API_KEY",
      // authDomain: "your-app.firebaseapp.com",
      // projectId: "your-project-id",
      // ...
    },
    initialAuthToken: null
  };

  // Initialize the application
  useEffect(() => {
    let isMounted = true;

    const initializeApp = async () => {
      try {
        // Check for required environment variables
        if (!import.meta.env.VITE_GEMINI_API_KEY) {
          console.warn('GEMINI_API_KEY is not set in .env file');
        }

        // Simulate initialization (remove in production)
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        // Only update state if component is still mounted
        if (isMounted) {
          setIsInitialized(true);
        }
      } catch (err) {
        console.error('Initialization error:', err);
        if (isMounted) {
          setError('Failed to initialize application');
        }
      }
    };

    initializeApp();

    // Cleanup function
    return () => {
      isMounted = false;
    };
  }, []);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 max-w-md mx-4 rounded" role="alert">
          <p className="font-bold">Error</p>
          <p className="mt-2">{error}</p>
          <p className="mt-2 text-sm">Please check the console for more details.</p>
        </div>
      </div>
    );
  }

  if (!isInitialized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-indigo-500 border-t-transparent mx-auto"></div>
          <p className="mt-4 text-gray-600">Initializing application...</p>
        </div>
      </div>
    );
  }

  return (
    <StrictMode>
      <div className="min-h-screen bg-gray-50">
        <DesktopAssistant config={config} />
      </div>
    </StrictMode>
  );
}

// Create root and render the app
const container = document.getElementById('root');
const root = createRoot(container);
root.render(<App />);
