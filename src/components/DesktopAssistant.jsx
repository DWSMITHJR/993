import { useState, useEffect, useCallback } from 'react';

// JSON Schema for the Gemini API
const ACTION_SCHEMA = {
  type: "OBJECT",
  properties: {
    tool_call: {
      type: "OBJECT",
      properties: {
        name: {
          type: "STRING",
          description: "The name of the tool to use: 'open_application', 'create_file', 'search_web', 'send_email', or 'schedule_meeting'."
        },
        args: {
          type: "OBJECT",
          description: "The arguments for the tool call. The LLM should only fill in the arguments relevant to the chosen tool name.",
          properties: {
            app_name: { "type": "STRING", "description": "The application name to open (e.g., 'Browser', 'Terminal')." },
            file_path: { "type": "STRING", "description": "The path/name for file creation (e.g., 'notes.txt')." },
            content: { "type": "STRING", "description": "The content for the file or email body." },
            query: { "type": "STRING", "description": "The search query (if searching the web)." },
            recipient: { "type": "STRING", "description": "The email recipient (e.g., 'bob@example.com')." },
            subject: { "type": "STRING", "description": "The email subject." },
            attendees: { "type": "STRING", "description": "Comma-separated list of attendees (e.g., 'Joe, Jane, PM')." },
            time: { "type": "STRING", "description": "When the meeting is scheduled (e.g., 'Friday at 2pm')." },
            duration: { "type": "STRING", "description": "How long the meeting is (e.g., '30 minutes')." }
          }
        }
      },
      required: ["name", "args"]
    }
  },
  required: ["tool_call"]
};

const DesktopAssistant = ({ config }) => {
  const [command, setCommand] = useState('');
  const [loading, setLoading] = useState(false);
  const [actionPlan, setActionPlan] = useState(null);
  const [executionResult, setExecutionResult] = useState(null);
  const [error, setError] = useState(null);

  // Initialize Firebase (if needed)
  useEffect(() => {
    let isMounted = true;
    
    const initializeFirebase = async () => {
      if (config?.firebaseConfig) {
        try {
          // Initialize Firebase here if needed
          if (isMounted) {
            console.log('Initializing Firebase with config:', config.firebaseConfig);
          }
        } catch (e) {
          if (isMounted) {
            console.error("Firebase initialization failed:", e);
          }
        }
      }
    };

    initializeFirebase();

    return () => {
      isMounted = false;
    };
  }, [config]);

  // Handle form submission
  const handleSubmit = (e) => {
    e.preventDefault();
    generateActionPlan();
  };

  // Handle Enter key press in the input field
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      generateActionPlan();
    }
  };

  // Helper function to fetch available models from our backend
  const fetchAvailableModels = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/models');
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error?.message || `Failed to fetch models: ${response.status}`);
      }
      const data = await response.json();
      return data.models || [];
    } catch (error) {
      console.error('Error fetching models:', error);
      // Return a default set of models if the API call fails
      return [
        { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro (Latest)', version: 'v1beta' },
        { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash (Faster)', version: 'v1beta' },
        { id: 'gemini-pro-latest', name: 'Gemini Pro (Latest)', version: 'v1beta' }
      ];
    }
  };

  // Find a working model from the list of available models
  const findWorkingModel = async () => {
    try {
      // First check if the server is healthy
      const healthResponse = await fetch('http://localhost:3001/health');
      if (!healthResponse.ok) {
        throw new Error(`Server returned status ${healthResponse.status}`);
      }

      // Then get available models
      const models = await fetchAvailableModels();
      if (models.length === 0) {
        throw new Error('No models available. Please check your server configuration.');
      }
      
      console.log(`✅ Backend server is healthy. Found ${models.length} available models.`);
      
      // Return the first available model
      return models[0];
    } catch (error) {
      console.error('Error finding working model:', error);
      throw new Error(`Could not connect to the backend server: ${error.message}. Make sure the server is running and properly configured.`);
    }
  };

  // Generate action plan using our backend proxy
  const generateActionPlan = useCallback(async () => {
    if (!command.trim()) return;

    // Create an AbortController for this request
    const controller = new AbortController();
    const { signal } = controller;
    
    // Set loading and clear previous state
    setLoading(true);
    setError(null);
    setExecutionResult(null);
    setActionPlan(null);

    // Helper function to check if component is still mounted
    const isMounted = () => !signal.aborted;

    try {
      // Get a working model
      const model = await findWorkingModel();
      if (!isMounted()) return;
      
      console.log('Using model:', model);

      const systemPrompt = `You are an AI Desktop Assistant. Your sole purpose is to analyze the user's natural language command and translate it into a structured tool call (JSON format) defined by the schema.`;
      const apiUrl = 'http://localhost:3001/api/generate';
      
      const payload = {
        model: model.id,
        messages: [{
          role: 'user',
          parts: [{
            text: `${systemPrompt}\n\nUser command: ${command}\n\nRespond with a valid JSON object that matches this schema: ${JSON.stringify(ACTION_SCHEMA)}`
          }]
        }]
      };

      console.log('Sending request to backend:', { apiUrl, payload });

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(payload),
        signal // Pass the AbortSignal to the fetch request
      });

      if (!response.ok) {
        // Check if the request was aborted
        if (signal.aborted) return;
        
        const errorData = await response.json().catch(() => ({}));
        console.error('API Error:', errorData);
        
        // Handle specific error cases
        if (response.status === 401) {
          throw new Error('Authentication failed. Please check your API key.');
        } else if (response.status === 404) {
          throw new Error('The requested model or endpoint was not found.');
        } else if (response.status >= 500) {
          throw new Error('Server error. Please try again later.');
        }
        
        throw new Error(
          errorData.error?.message || 
          `Request failed with status ${response.status}: ${response.statusText}`
        );
      }

      const result = await response.json();
      if (!isMounted()) return;
      
      console.log('API Response:', result);

      // Handle the response format from our backend
      let jsonResponse;
      
      // Check for error in response
      if (result.error) {
        throw new Error(result.error);
      }

      // Extract the text response from the Gemini API response format
      const textResponse = result.candidates?.[0]?.content?.parts?.[0]?.text || 
                          result.text || 
                          (result.choices && result.choices[0]?.message?.content);
      
      if (!textResponse) {
        throw new Error("No text response from the model");
      }

      // Try to parse the response as JSON
      try {
        // First try to parse as raw JSON
        jsonResponse = JSON.parse(textResponse);
      } catch (e) {
        // If that fails, try to extract JSON from markdown code block
        const jsonMatch = textResponse.match(/```(?:json)?\n([\s\S]*?)\n```/);
        if (jsonMatch) {
          jsonResponse = JSON.parse(jsonMatch[1]);
        } else {
          // If no code block, try to clean and parse the entire response
          const cleanText = textResponse
            .replace(/^```json\n?|```$/g, '') // Remove code block markers
            .replace(/^\s*[\r\n]+|\s*[\r\n]+$/g, '') // Trim whitespace
            .replace(/^[^{]*?({[\s\S]*})[^}]*?$/, '$1'); // Extract JSON object
          
          jsonResponse = JSON.parse(cleanText);
        }
      }

      // Validate the response format
      if (!jsonResponse.tool_call) {
        console.warn('Invalid response format, missing tool_call:', jsonResponse);
        throw new Error("The model's response couldn't be processed. Please try again with a different prompt.");
      }

      // Check if component is still mounted before updating state
      if (!isMounted()) return;
      setActionPlan(jsonResponse);
      
      try {
        const actionResult = await executeAction(jsonResponse);
        if (!isMounted()) return;
        setExecutionResult(actionResult);
      } catch (actionError) {
        console.error("Error executing action:", actionError);
        throw new Error(`Failed to execute action: ${actionError.message}`);
      }

    } catch (err) {
      // Don't update state if the error is due to abort
      if (err.name === 'AbortError') return;
      
      console.error("Error in generateActionPlan:", err);
      if (isMounted()) {
        setError(err.message || "An unexpected error occurred. Please try again.");
      }
    } finally {
      // Only update loading state if not aborted
      if (isMounted()) {
        setLoading(false);
      }
    }
    
    // Return a cleanup function that can be called to abort the request
    return () => {
      controller.abort();
    };
  }, [command]);

  // Execute the action based on the generated plan
  const executeAction = async (plan) => {
    try {
      // Simulate action execution
      console.log("Executing action plan:", plan);
      setExecutionResult({
        success: true,
        message: `Successfully executed: ${JSON.stringify(plan.tool_call)}`
      });
    } catch (err) {
      console.error("Error executing action:", err);
      setExecutionResult({
        success: false,
        message: `Failed to execute: ${err.message}`
      });
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        {/* API Links Menu */}
        <div className="flex justify-center space-x-4 mb-8">
          <a 
            href="http://localhost:3001/health" 
            target="_blank" 
            rel="noopener noreferrer"
            className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors duration-200"
          >
            <svg className="-ml-1 mr-2 h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z" clipRule="evenodd" />
            </svg>
            Health Check
          </a>
          <a 
            href="http://localhost:3001/api/models" 
            target="_blank" 
            rel="noopener noreferrer"
            className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 transition-colors duration-200"
          >
            <svg className="-ml-1 mr-2 h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
              <path d="M7 3.5A1.5 1.5 0 018.5 2h3.879a1.5 1.5 0 011.06.44l3.122 3.12A1.5 1.5 0 0117 7.622V16.5a1.5 1.5 0 01-1.5 1.5h-1v-3.379a3 3 0 00-.879-2.12l-3.122-3.122A3 3 0 009.5 8.5H8.5a1 1 0 00-1 1v1a1 1 0 001 1h1a1 1 0 110 2h-1a3 3 0 01-3-3v-1a3 3 0 013-3h1a1 1 0 00.707-.293l3.122-3.121A1 1 0 0012.38 3H8.5a1 1 0 00-1 1v1a1 1 0 01-1 1h-1a1 1 0 010-2h1a3 3 0 013-3z" />
              <path d="M4.5 14.5a1 1 0 01-1 1h-1a3 3 0 01-3-3v-1a3 3 0 013-3h1a1 1 0 011 1v1a1 1 0 01-1 1h-1a1 1 0 000 2h1a1 1 0 011 1v1z" />
            </svg>
            View Models
          </a>
        </div>
        
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Gemini AI Desktop Assistant</h1>
          <p className="text-gray-600">Describe what you'd like to do in natural language</p>
        </div>

        {/* Command Input */}
        <div className="bg-white rounded-xl shadow-sm p-6 mb-8 border border-gray-100">
          <form onSubmit={handleSubmit}>
            <div className="space-y-4">
              <div>
                <label htmlFor="command-input" className="block text-lg font-semibold text-gray-800 mb-2">
                  Your Natural Language Command
                </label>
                <div className="relative rounded-md shadow-sm">
                  <input
                    id="command-input"
                    type="text"
                    value={command}
                    onChange={(e) => setCommand(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="E.g., Book a 30-minute meeting with Alice and Bob for 10 AM tomorrow about the budget review."
                    className={`block w-full rounded-lg border-0 py-4 px-4 text-gray-900 ring-1 ring-inset ring-gray-300 placeholder:text-gray-400 focus:ring-2 focus:ring-inset focus:ring-indigo-600 text-base leading-6 ${
                      loading ? 'bg-gray-50' : 'bg-white'
                    }`}
                    disabled={loading}
                    aria-describedby="command-hint"
                    aria-required="true"
                    required
                  />
                  {loading && (
                    <div className="absolute inset-y-0 right-0 flex items-center pr-3">
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-indigo-600"></div>
                    </div>
                  )}
                </div>
                <p id="command-hint" className="mt-2 text-sm text-gray-500">
                  Press Enter or click the button to submit
                </p>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={loading || !command.trim()}
                  className={`inline-flex items-center justify-center rounded-md px-6 py-3 text-base font-medium text-white shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                    loading || !command.trim()
                      ? 'bg-indigo-300 cursor-not-allowed'
                      : 'bg-indigo-600 hover:bg-indigo-700'
                  } transition-colors duration-200 ease-in-out`}
                >
                  {loading ? (
                    <>
                      <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Processing...
                    </>
                  ) : (
                    <>
                      <svg className="-ml-1 mr-2 h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z" clipRule="evenodd" />
                      </svg>
                      Generate Action Plan
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>

        {/* Results Section */}
        {error && (
          <div className="bg-red-50 border-l-4 border-red-500 p-4 mb-8 rounded-r">
            <div className="flex">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-red-500" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 101.06 1.06L10 11.06l1.72 1.72a.75.75 0 101.06-1.06L11.06 10l1.72-1.72a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm text-red-700">{error}</p>
              </div>
            </div>
          </div>
        )}

        {actionPlan && (
          <div className="space-y-6">
            <div className="bg-white shadow overflow-hidden sm:rounded-lg">
              <div className="px-4 py-5 sm:px-6 bg-gray-50">
                <h3 className="text-lg leading-6 font-medium text-gray-900">Generated Action Plan</h3>
                <p className="mt-1 max-w-2xl text-sm text-gray-500">Here's what I'll do:</p>
              </div>
              <div className="border-t border-gray-200 px-4 py-5 sm:p-0">
                <dl className="sm:divide-y sm:divide-gray-200">
                  <div className="py-4 sm:py-5 sm:grid sm:grid-cols-3 sm:gap-4 sm:px-6">
                    <dt className="text-sm font-medium text-gray-500">Action</dt>
                    <dd className="mt-1 text-sm text-gray-900 sm:mt-0 sm:col-span-2 font-mono">
                      {actionPlan.tool_call.name}
                    </dd>
                  </div>
                  <div className="py-4 sm:py-5 sm:grid sm:grid-cols-3 sm:gap-4 sm:px-6">
                    <dt className="text-sm font-medium text-gray-500">Details</dt>
                    <dd className="mt-1 text-sm text-gray-900 sm:mt-0 sm:col-span-2">
                      <pre className="bg-gray-50 p-4 rounded-md overflow-x-auto">
                        {JSON.stringify(actionPlan.tool_call.args, null, 2)}
                      </pre>
                    </dd>
                  </div>
                </dl>
              </div>
            </div>

            {executionResult && (
              <div className={`p-4 rounded-md ${
                executionResult.success ? 'bg-green-50 border-l-4 border-green-500' : 'bg-red-50 border-l-4 border-red-500'
              }`}>
                <div className="flex">
                  <div className="flex-shrink-0">
                    {executionResult.success ? (
                      <svg className="h-5 w-5 text-green-500" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z" clipRule="evenodd" />
                      </svg>
                    ) : (
                      <svg className="h-5 w-5 text-red-500" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 101.06 1.06L10 11.06l1.72 1.72a.75.75 0 101.06-1.06L11.06 10l1.72-1.72a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z" clipRule="evenodd" />
                      </svg>
                    )}
                  </div>
                  <div className="ml-3">
                    <p className={`text-sm ${
                      executionResult.success ? 'text-green-700' : 'text-red-700'
                    }`}>
                      {executionResult.message}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default DesktopAssistant;
