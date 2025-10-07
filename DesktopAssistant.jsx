<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Gemini AI Desktop Assistant Demo</title>
    <!-- Load Tailwind CSS for styling -->
    <script src="https://cdn.tailwindcss.com"></script>
    <script>
      tailwind.config = {
        theme: {
          extend: {
            fontFamily: {
              sans: ['Inter', 'sans-serif'],
            },
          }
        }
      }
    </script>
    <!-- Load React, ReactDOM, and Babel -->
    <script src="https://unpkg.com/react@18/umd/react.development.js"></script>
    <script src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"></script>
    <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
    <style>
        /* Apply Inter font */
        body { font-family: 'Inter', sans-serif; }
    </style>
</head>
<body>
    <div id="root">
        <!-- The React application will be rendered here -->
    </div>

    <!-- 
        The content of DesktopAssistant.jsx is now inlined here to avoid file loading 
        errors when running from the local file system (file:// protocol). 
    -->
    <script type="text/babel">
      // START OF INLINED DESKTOPASSISTANT.JSX CONTENT

      // Required Firebase imports (though not used for core API logic, mandated for persistent apps)
      // Note: These imports are typically handled by a bundler but are defined here for the
      // sake of environment compatibility.
      const initializeApp = (config) => { console.log('Simulated initializeApp:', config); return { name: 'fake-app' }; };
      const getAuth = (app) => { console.log('Simulated getAuth:', app); return { currentUser: { uid: 'simulated-user-id' } }; };
      const signInAnonymously = (auth) => { console.log('Simulated signInAnonymously'); return Promise.resolve({ user: { uid: 'simulated-anon-user' } }); };
      const signInWithCustomToken = (auth, token) => { console.log('Simulated signInWithCustomToken:', token); return Promise.resolve({ user: { uid: 'simulated-custom-user' } }); };
      const getFirestore = (app) => { console.log('Simulated getFirestore:', app); return {}; };


      // --- Simulation Environment Setup ---
      const { useState, useEffect, useCallback } = React;


      // Placeholder for global variables
      const __app_id = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';
      const __firebase_config = typeof __firebase_config !== 'undefined' ? __firebase_config : '{}';
      const __initial_auth_token = typeof __initial_auth_token !== 'undefined' ? __initial_auth_token : null;

      // The JSON Schema that defines the structured action plan the LLM must return.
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
                  // New scheduling arguments for the business case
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

      // --- Main Component ---

      // Rename App to DesktopAssistantApp internally for clarity, but export as default App
      // This is a common pattern in the Canvas environment where the main component must be named App.
      const App = () => {
        const [command, setCommand] = useState('');
        const [loading, setLoading] = useState(false);
        const [actionPlan, setActionPlan] = useState(null);
        const [executionResult, setExecutionResult] = useState(null);
        const [error, setError] = useState(null);

        // 1. Initialize Firebase (Mandatory for compliance)
        useEffect(() => {
          try {
            const firebaseConfig = JSON.parse(__firebase_config);
            if (Object.keys(firebaseConfig).length > 0) {
              // Simulate dynamic imports used in React component structure
              const app = initializeApp(firebaseConfig);
              const auth = getAuth(app);
              getFirestore(app);

              const authenticate = async () => {
                if (__initial_auth_token) {
                  await signInWithCustomToken(auth, __initial_auth_token);
                } else {
                  await signInAnonymously(auth);
                }
              };
              authenticate();
            }
          } catch (e) {
            console.error("Firebase initialization failed:", e);
          }
        }, []);

        // 2. LLM Call to generate the Structured Action Plan
        const generateActionPlan = useCallback(async () => {
          if (!command.trim()) return;

          setLoading(true);
          setError(null);
          setExecutionResult(null);
          setActionPlan(null);

          // System instruction: Crucial for guiding the model to act as a structured decision-maker.
          const systemPrompt = `You are an AI Desktop Assistant. Your sole purpose is to analyze the user's natural language command and translate it into a structured tool call (JSON format) defined by the schema. You must choose the single best tool and provide all necessary arguments, inferring missing details where reasonable (e.g., 'notes.txt' for a file creation request, or '1 hour' for a meeting). Do not output any text outside of the required JSON structure.`;

          const userQuery = command;
          const apiKey = ""; // API Key remains empty

          const payload = {
            contents: [{ parts: [{ text: userQuery }] }],
            systemInstruction: { parts: [{ text: systemPrompt }] },
            generationConfig: {
              responseMimeType: "application/json",
              responseSchema: ACTION_SCHEMA,
            }
          };

          const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${apiKey}`;

          let resultJson = null;

          // Simple retry mechanism for fetch
          const fetchWithRetry = async (url, options, maxRetries = 3) => {
            for (let i = 0; i < maxRetries; i++) {
              try {
                const response = await fetch(url, options);
                if (response.ok) return response;
                if (response.status === 429 && i < maxRetries - 1) { // 429 Too Many Requests
                  const delay = Math.pow(2, i) * 1000 + Math.random() * 1000;
                  await new Promise(resolve => setTimeout(resolve, delay));
                  continue;
                }
                throw new Error(`HTTP error! status: ${response.status}`);
              } catch (e) {
                if (i === maxRetries - 1) throw e;
              }
            }
          };

          try {
            const response = await fetchWithRetry(apiUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload)
            });

            const result = await response.json();
            const rawText = result?.candidates?.[0]?.content?.parts?.[0]?.text;

            if (!rawText) {
              throw new Error("Model response was empty.");
            }

            // Try to parse the JSON output from the model
            try {
              resultJson = JSON.parse(rawText);
              setActionPlan(resultJson);
              // Automatically execute the action once the plan is received
              executeAction(resultJson);

            } catch (e) {
              throw new Error(`Failed to parse model's JSON output: ${rawText}`);
            }

          } catch (err) {
            console.error("API or Parsing Error:", err);
            setError(err.message || "An unknown error occurred during API call.");
          } finally {
            setLoading(false);
          }
        }, [command]);

        // 3. Simulated Action Execution (The 'Computer' taking the action)
        const executeAction = (plan) => {
          if (!plan || !plan.tool_call) {
            setExecutionResult({ status: 'Error', message: 'Invalid action plan received.' });
            return;
          }

          const { name, args } = plan.tool_call;
          let message = '';
          let status = 'Success';

          switch (name) {
            case 'open_application':
              message = `Application '${args.app_name || 'Unknown'}' successfully launched.`;
              break;
            case 'create_file':
              message = `File '${args.file_path || 'untitled.txt'}' created with content: "${(args.content || '...').substring(0, 50)}..."`;
              break;
            case 'search_web':
              message = `Web search initiated for query: '${args.query || 'nothing'}' in the default browser.`;
              break;
            case 'send_email':
              message = `Email successfully drafted for '${args.recipient || 'Unknown Recipient'}' with subject: '${args.subject || 'No Subject'}'.`;
              break;
            case 'schedule_meeting':
              message = `Meeting scheduled for ${args.time || 'TBD'} for ${args.duration || 'TBD'} with attendees: ${args.attendees || 'None'}.`;
              break;
            default:
              status = 'Error';
              message = `Unknown action '${name}' requested by the AI assistant. Execution aborted.`;
              break;
          }

          setExecutionResult({ status, message });
        };

        // UI Components
        const ToolButton = ({ name, icon, color }) => (
          <div className={`p-3 rounded-xl shadow-lg flex flex-col items-center space-y-1 ${color} bg-opacity-10 backdrop-blur-md transition hover:shadow-xl`}>
            <span className="text-3xl">{icon}</span>
            <span className="font-semibold text-sm text-gray-800 text-center">{name.replace('_', ' ')}</span>
          </div>
        );

        return (
          <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
            <div className="w-full max-w-4xl bg-white shadow-2xl rounded-2xl overflow-hidden transform transition-all duration-300">
              <header className="bg-indigo-700 p-6 text-white text-center rounded-t-2xl">
                <h1 className="text-3xl font-extrabold tracking-tight">Gemini AI Desktop Assistant</h1>
                <p className="mt-1 text-indigo-200">Structured Output for "Computer Use" Simulation</p>
              </header>

              <main className="p-6 md:p-8 space-y-8">
                {/* Concept Explanation */}
                <div className="p-4 bg-indigo-50 border-l-4 border-indigo-500 rounded-lg shadow-sm">
                  <p className="text-sm text-gray-700">
                    **Concept:** The AI model processes your natural language command and converts it into a machine-readable JSON object (a "Tool Call"). This JSON object is the instruction a computer system would execute.
                  </p>
                </div>

                {/* Tools/Functions Display */}
                <div className="space-y-4">
                  <h2 className="text-xl font-bold text-gray-700 border-b pb-2 mb-4">Available Tools (Functions)</h2>
                  <div className="grid grid-cols-3 lg:grid-cols-5 gap-4">
                    <ToolButton name="open_application" icon="💻" color="text-blue-600" />
                    <ToolButton name="create_file" icon="📝" color="text-green-600" />
                    <ToolButton name="search_web" icon="🌐" color="text-yellow-600" />
                    <ToolButton name="send_email" icon="📧" color="text-red-600" />
                    <ToolButton name="schedule_meeting" icon="📅" color="text-purple-600" />
                  </div>
                </div>

                {/* Command Input Area */}
                <div className="space-y-4">
                  <label htmlFor="command-input" className="block text-lg font-medium text-gray-700">
                    Your Natural Language Command:
                  </label>
                  <div className="flex space-x-3">
                    <input
                      id="command-input"
                      type="text"
                      value={command}
                      onChange={(e) => setCommand(e.target.value)}
                      placeholder="E.g., Book a 30-minute meeting with Alice and Bob for 10 AM tomorrow about the budget review."
                      className="flex-grow p-3 border border-gray-300 rounded-lg focus:ring-indigo-500 focus:border-indigo-500 shadow-sm"
                      disabled={loading}
                    />
                    <button
                      onClick={generateActionPlan}
                      disabled={loading || !command.trim()}
                      className="px-6 py-3 bg-indigo-600 text-white font-semibold rounded-lg shadow-md hover:bg-indigo-700 transition duration-150 disabled:bg-indigo-300 flex items-center"
                    >
                      {loading ? (
                        <>
                          <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          Analyzing...
                        </>
                      ) : 'Generate Action Plan'}
                    </button>
                  </div>
                </div>

                {/* Output Area */}
                {(actionPlan || executionResult || error) && (
                  <div className="bg-gray-100 p-6 rounded-xl shadow-inner space-y-4">
                    <h2 className="text-xl font-bold text-gray-700">AI Response & Execution:</h2>

                    {/* Error Display */}
                    {error && (
                      <div className="p-3 bg-red-100 border border-red-400 text-red-700 rounded-lg">
                        <span className="font-bold">Error:</span> {error}
                      </div>
                    )}

                    {/* Execution Result (Simulated Computer Action) */}
                    {executionResult && (
                      <div className={`p-4 rounded-lg font-medium ${executionResult.status === 'Success' ? 'bg-green-100 border border-green-400 text-green-700' : 'bg-red-100 border border-red-400 text-red-700'}`}>
                        <span className="font-extrabold">🖥️ Computer Action Status:</span> {executionResult.message}
                      </div>
                    )}

                    {/* LLM Structured Output (Action Plan) */}
                    {actionPlan && (
                      <div className="space-y-2">
                        <p className="text-lg font-semibold text-indigo-600">
                          Model's Generated JSON (Structured Tool Call):
                        </p>
                        <pre className="bg-gray-800 text-green-400 p-4 rounded-lg overflow-x-auto text-sm shadow-md">
                          {JSON.stringify(actionPlan, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                )}
              </main>
            </div>
          </div>
        );
      }

      // Basic React setup
      const root = ReactDOM.createRoot(document.getElementById('root'));
      // The App component is now defined in the script block above
      root.render(<App />);
    </script>
</body>
</html>
