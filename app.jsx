import { StrictMode, useState, useEffect, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';

// Lazy load the main component
const DesktopAssistant = lazy(() => import('./src/components/DesktopAssistant'));

// Loading component
const LoadingSpinner = ({ message = 'Loading...' }) => (
  <div className="flex flex-col items-center justify-center p-8 space-y-4">
    <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
    <p className="text-gray-500">{message}</p>
  </div>
);

// Error boundary component
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Error caught by boundary:', error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-lg p-6 max-w-md w-full">
            <div className="flex items-center justify-center mb-4">
              <div className="bg-red-100 p-3 rounded-full">
                <svg className="h-8 w-8 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
            </div>
            <h2 className="text-xl font-semibold text-gray-900 text-center mb-2">Something went wrong</h2>
            <p className="text-gray-600 text-center mb-6">
              We're having trouble loading the application. Please try again or contact support if the problem persists.
            </p>
            <div className="flex flex-col space-y-3">
              <button
                onClick={this.handleRetry}
                className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium"
              >
                Try Again
              </button>
              <button
                onClick={() => window.location.reload()}
                className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors font-medium"
              >
                Reload Page
              </button>
            </div>
            {process.env.NODE_ENV === 'development' && (
              <details className="mt-6 text-sm text-gray-500">
                <summary className="cursor-pointer mb-2">Error Details</summary>
                <pre className="bg-gray-50 p-3 rounded-lg overflow-auto max-h-40">
                  {this.state.error?.toString()}
                </pre>
              </details>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// Main App component
function App() {
  const [isInitialized, setIsInitialized] = useState(false);
  const [error, setError] = useState(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  // Configuration for the application
  const config = {
    appId: 'gemini-desktop-assistant',
    version: '1.0.0',
    environment: import.meta.env.MODE || 'development',
    firebaseConfig: {
      // Add your Firebase config here if needed
      // apiKey: "YOUR_API_KEY",
      // authDomain: "your-app.firebaseapp.com",
      // projectId: "your-project-id",
    },
    initialAuthToken: null
  };

  // Handle online/offline status
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Initialize the application
  useEffect(() => {
    const initializeApp = async () => {
      try {
        // Check for required environment variables
        if (!import.meta.env.VITE_GEMINI_API_KEY) {
          console.warn('GEMINI_API_KEY is not set in .env file');
        }

        // Simulate initialization (remove in production)
        await new Promise(resolve => setTimeout(resolve, 1000));
        setIsInitialized(true);
      } catch (err) {
        console.error('Initialization error:', err);
        setError({
          message: 'Failed to initialize application',
          details: err.message
        });
      }
    };

    initializeApp();
  }, []);

  // Render loading state
  if (!isInitialized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <LoadingSpinner message="Initializing application..." />
      </div>
    );
  }

  // Render error state
  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <div className="bg-white rounded-xl shadow-lg p-6 max-w-md w-full">
          <div className="flex items-center justify-center mb-4">
            <div className="bg-red-100 p-3 rounded-full">
              <svg className="h-8 w-8 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
          <h2 className="text-xl font-semibold text-gray-900 text-center mb-2">Initialization Error</h2>
          <p className="text-gray-600 text-center mb-6">
            {error.message || 'Failed to initialize the application'}
          </p>
          <div className="flex flex-col space-y-3">
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium"
            >
              Reload Application
            </button>
          </div>
          {process.env.NODE_ENV === 'development' && error.details && (
            <details className="mt-6 text-sm text-gray-500">
              <summary className="cursor-pointer mb-2">Error Details</summary>
              <pre className="bg-gray-50 p-3 rounded-lg overflow-auto max-h-40">
                {error.details}
              </pre>
            </details>
          )}
          <p className="mt-4 text-sm text-gray-500 text-center">
            Please check the console for more details.
          </p>
        </div>
      </div>
    );
  }

  // Main app layout
  return (
    <StrictMode>
      <div className="min-h-screen flex flex-col bg-gray-50">
        {/* Header */}
        <header className="bg-white shadow-sm">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex justify-between items-center">
              <div className="flex items-center space-x-3">
                <div className="flex-shrink-0">
                  <svg className="h-8 w-8 text-indigo-600" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
                  </svg>
                </div>
                <h1 className="text-xl font-bold text-gray-900">Gemini AI Assistant</h1>
              </div>
              <div className="flex items-center space-x-4">
                <div className={`flex items-center text-sm ${isOnline ? 'text-green-600' : 'text-red-600'}`}>
                  <span className={`h-2 w-2 rounded-full mr-2 ${isOnline ? 'bg-green-500' : 'bg-red-500'}`}></span>
                  {isOnline ? 'Online' : 'Offline'}
                </div>
                <button className="p-2 text-gray-500 hover:text-gray-700 focus:outline-none">
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* Main content */}
        <main className="flex-1">
          <ErrorBoundary>
            <Suspense fallback={
              <div className="flex items-center justify-center h-64">
                <LoadingSpinner message="Loading assistant..." />
              </div>
            }>
              <DesktopAssistant config={config} />
            </Suspense>
          </ErrorBoundary>
        </main>

        {/* Footer */}
        <footer className="bg-white border-t border-gray-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex flex-col md:flex-row justify-between items-center text-sm text-gray-500">
              <div className="flex items-center space-x-4">
                <span>v{config.version}</span>
                <span className="hidden md:inline-block">•</span>
                <span className="hidden md:inline-block">{config.environment}</span>
              </div>
              <div className="mt-2 md:mt-0">
                <span>© {new Date().getFullYear()} Gemini AI Assistant. All rights reserved.</span>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </StrictMode>
  );
}

// Create root and render the app
const container = document.getElementById('root');
const root = createRoot(container);
root.render(<App />);
