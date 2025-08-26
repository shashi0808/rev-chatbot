# Rev Chatbot - Revolt Motors Voice Assistant

A real-time voice chatbot using the Gemini Live API that replicates the functionality of the Revolt Motors chatbot with proper PCM audio processing.

## Features

- **Real-time voice conversation** with low latency (1-2 seconds)
- **Proper PCM audio handling** - 16kHz input, 24kHz output
- **Interruption handling** - Users can interrupt the AI while it's speaking
- **Multi-language support** via Gemini Live API
- **Web Audio API integration** for high-quality audio processing
- **Server-to-server architecture** using Node.js/Express
- **WebSocket real-time communication**

## Quick Start

1. **Get API Key**: Visit [aistudio.google.com](https://aistudio.google.com) and create an API key
2. **Install**: `npm install`  
3. **Configure**: Create `.env` with your API key (see setup below)
4. **Run**: `npm start`
5. **Access**: Open `http://localhost:3004`

## Detailed Setup

### 1. Environment Setup

Create `.env` file:
```env
GEMINI_API_KEY=your_actual_api_key_here
PORT=3004
MODEL_NAME=gemini-2.0-flash-live-001
```

**Models Available:**
- `gemini-2.0-flash-live-001` (recommended for development - fewer rate limits)
- `gemini-2.5-flash-preview-native-audio-dialog` (production model)

### 2. Dependencies

```bash
cd rev-chatbot
npm install
```

### 3. Run Application

```bash
npm start
```

Access at: `http://localhost:3004`

## How to Use

1. **Test Message**: Click the blue "Test Message" button first to verify API connection
2. **Voice Chat**: Click "Start Voice Chat" to begin speaking
3. **Interrupt**: Press 'I' or click "Interrupt" to stop the AI mid-speech
4. **Stop**: Press 'Escape' or click "Stop" to end session

## Technical Implementation

### Audio Processing
- **Input**: 16kHz PCM (Web Audio API ScriptProcessor)
- **Output**: 24kHz PCM (Web Audio API AudioBuffer)
- **Format**: Raw PCM data converted to/from base64 for transmission
- **Latency**: Real-time processing with ~100ms chunks

### Architecture
- **Frontend**: Web Audio API for real-time audio processing
- **Backend**: Node.js/Express with Socket.io
- **API**: Gemini Live API v1alpha WebSocket connection
- **Communication**: Binary PCM data over WebSocket

### Key Files
- `server.js` - Express server with Gemini Live API integration
- `public/script.js` - Web Audio API implementation 
- `public/index.html` - Clean, responsive UI
- `public/style.css` - Modern styling with audio visualizer

## System Instructions

The AI (Rev) is configured to only discuss:
- Revolt Motors electric motorcycles
- Product features and specifications  
- Pricing and services
- Company information

Questions outside this scope are politely redirected.

## Troubleshooting

### Common Issues

1. **No audio response**:
   - Check browser console for errors
   - Ensure microphone permissions granted
   - Try the "Test Message" button first

2. **Connection fails**:
   - Verify API key in `.env` file
   - Check network connectivity
   - Look for rate limit errors in server console

3. **Audio quality issues**:
   - Use Chrome/Edge for best WebRTC support
   - Check microphone settings in browser
   - Ensure quiet environment

4. **Port conflicts**:
   - Change PORT in `.env` if 3004 is in use
   - Kill existing processes: `lsof -ti:3004 | xargs kill -9`

### Testing

1. **Audio Test**: Open `test-audio.html` to verify audio system
2. **API Test**: Use "Test Message" button to check Gemini connection
3. **Console Logs**: Check browser console and server terminal for errors

### Development Tips

- **Rate Limits**: Use `gemini-2.0-flash-live-001` for development
- **Debug Mode**: Server logs all WebSocket messages for debugging
- **Audio Format**: PCM 16-bit signed integers, little-endian
- **HTTPS**: Required for microphone access in production

## Browser Compatibility

- ✅ **Chrome** (recommended)
- ✅ **Edge**
- ⚠️ **Firefox** (limited WebRTC support)
- ⚠️ **Safari** (limited WebRTC support)

## Architecture Diagram

```
[Browser] ←→ [Socket.io] ←→ [Express Server] ←→ [Gemini Live API]
    ↓              ↓              ↓                    ↓
[Web Audio]   [WebSocket]   [PCM Processing]    [AI Response]
```

## Project Structure

```
rev-chatbot/
├── server.js              # Main server with Gemini integration
├── package.json           # Dependencies and scripts
├── .env                   # Environment variables (create this)
├── public/
│   ├── index.html         # Main interface
│   ├── script.js          # Web Audio API client
│   └── style.css          # Responsive styling
├── test-audio.html        # Audio system test page
└── README.md              # This file
```

This implementation properly handles PCM audio conversion, WebSocket communication, and provides a clean interface for real-time voice interaction with the Gemini Live API.