# Gemini Desktop Assistant

A powerful desktop application that integrates with Google's Gemini AI to provide intelligent text generation and AI assistance directly from your desktop.

![Gemini Desktop Assistant](https://img.shields.io/badge/status-active-success.svg)
![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)

## ✨ Features

- 💬 Chat with Gemini AI models
- 🚀 Multiple model support (Gemini Pro, Gemini Flash, etc.)
- 🖥️ Desktop application with a clean, modern UI
- ⚡ Fast and responsive interface
- 🔄 Real-time text generation
- 🌐 Web interface for easy access
- 🔒 Secure API key management

## 🚀 Quick Start

### Prerequisites

- Node.js 16+ (LTS recommended)
- npm (comes with Node.js) or yarn
- Google Gemini API key

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/yourusername/gemini-desktop-assistant.git
   cd gemini-desktop-assistant
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   Create a `.env.local` file in the root directory with your Gemini API key:
   ```env
   GEMINI_API_KEY=your_api_key_here
   PORT=3001
   NODE_ENV=development
   ```

4. **Start the application**
   ```bash
   # Start both frontend and backend
   npm run dev:full
   ```

5. **Access the application**
   Open your browser and navigate to:
   ```
   http://localhost:3000
   ```

## 🛠️ Available Scripts

- `npm run dev` - Start the development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run server` - Start the backend server only
- `npm run dev:full` - Start both frontend and backend with hot-reload

## 🌐 API Endpoints

The backend provides the following endpoints:

- `POST /api/generate` - Generate text using Gemini AI
- `GET /api/models` - List available models
- `GET /health` - Health check endpoint

## 🔧 Configuration

You can configure the application by modifying the `.env.local` file:

```env
# Server configuration
PORT=3001
HOST=0.0.0.0
NODE_ENV=development

# Gemini API
GEMINI_API_KEY=your_api_key_here

# CORS (comma-separated list of allowed origins)
ALLOWED_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
```

## 🤖 Available Models

The application supports the following Gemini models:

- `gemini-pro-latest` (Default)
- `gemini-2.5-pro`
- `gemini-2.5-flash`
- `gemini-2.0-pro`
- `gemini-2.0-flash`

## 🚨 Troubleshooting

### Common Issues

1. **Port already in use**
   ```bash
   # On Linux/macOS
   lsof -i :3001
   kill -9 <PID>
   
   # On Windows
   netstat -ano | findstr :3001
   taskkill /PID <PID> /F
   ```

2. **Missing API Key**
   Ensure you've set the `GEMINI_API_KEY` in your `.env.local` file.

3. **CORS Issues**
   Make sure your `ALLOWED_ORIGINS` in `.env.local` includes your frontend URL.

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- [Google Gemini API](https://ai.google.dev/)
- [React](https://reactjs.org/)
- [Material-UI](https://mui.com/)
- [Express.js](https://expressjs.com/)

---

<div align="center">
  Made with ❤️ by Your Name
</div>
