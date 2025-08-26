const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const WebSocket = require('ws');
const path = require('path');
const cors = require('cors');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

const PORT = process.env.PORT || 3000;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const MODEL_NAME = process.env.MODEL_NAME || 'gemini-2.0-flash-live-001';

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Serve the main HTML file
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Socket.io connection handling
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);
  
  let geminiWs = null;
  
  // Handle voice data from client (legacy base64)
  socket.on('voice-data', (audioData) => {
    console.log('Received voice data chunk, length:', audioData?.length || 0);
    if (geminiWs && geminiWs.readyState === WebSocket.OPEN) {
      try {
        const message = {
          realtimeInput: {
            mediaChunks: [{
              mimeType: 'audio/pcm;rate=16000',
              data: audioData
            }]
          }
        };
        console.log('Sending voice data to Gemini API...');
        geminiWs.send(JSON.stringify(message));
      } catch (error) {
        console.error('Error sending voice data:', error);
        socket.emit('error', 'Failed to send voice data');
      }
    } else {
      console.log('WebSocket not ready for voice data, state:', geminiWs?.readyState);
      socket.emit('error', 'Connection not ready for voice data');
    }
  });
  
  
  // Start Gemini Live session
  socket.on('start-session', () => {
    startGeminiLiveSession(socket);
  });
  
  // Stop session
  socket.on('stop-session', () => {
    if (geminiWs) {
      geminiWs.close();
      geminiWs = null;
    }
  });
  
  // Handle user adding input during AI response
  socket.on('user-adding-input', () => {
    console.log('User is adding input during AI response');
  });
  
  // Handle processing additional input
  socket.on('process-additional-input', () => {
    console.log('Processing user\'s additional input');
    if (geminiWs && geminiWs.readyState === WebSocket.OPEN) {
      const message = {
        clientContent: {
          turns: [{
            role: 'user',
            parts: [{
              text: 'The user just added something to their question while I was speaking. Please naturally acknowledge what they said and continue the conversation incorporating their additional input.'
            }]
          }],
          turnComplete: true
        }
      };
      geminiWs.send(JSON.stringify(message));
      console.log('Sent additional input signal to Gemini');
    }
  });
  
  // Handle traditional interruption
  socket.on('interrupt', () => {
    if (geminiWs && geminiWs.readyState === WebSocket.OPEN) {
      const interruptMessage = {
        interrupt: true
      };
      geminiWs.send(JSON.stringify(interruptMessage));
    }
  });
  
  // Handle test text message
  socket.on('test-message', (text) => {
    console.log('Received test message request:', text);
    if (geminiWs && geminiWs.readyState === WebSocket.OPEN) {
      try {
        const message = {
          clientContent: {
            turns: [{
              role: 'user',
              parts: [{
                text: text
              }]
            }],
            turnComplete: true
          }
        };
        geminiWs.send(JSON.stringify(message));
        console.log('Sent test message to Gemini:', text);
      } catch (error) {
        console.error('Error sending test message:', error);
        socket.emit('error', 'Failed to send test message');
      }
    } else {
      console.log('WebSocket not ready, current state:', geminiWs?.readyState);
      socket.emit('error', 'Connection not ready for test message');
    }
  });
  
  function startGeminiLiveSession(clientSocket) {
    const wsUrl = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContent?key=${GEMINI_API_KEY}`;
    
    geminiWs = new WebSocket(wsUrl);
    
    geminiWs.on('open', () => {
      console.log('Connected to Gemini Live API');
      
      // Send initial setup
      const setupMessage = {
        setup: {
          model: `models/${MODEL_NAME}`,
          generationConfig: {
            responseModalities: "audio",
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: "Aoede"
                }
              }
            }
          },
          systemInstruction: {
            parts: [{
              text: `You are Rev, the friendly and enthusiastic assistant for Revolt Motors. You're passionate about electric motorcycles and love helping people discover the perfect Revolt bike for their needs.

              PERSONALITY: Be warm, conversational, and genuinely excited about Revolt Motors. Speak naturally like a knowledgeable friend who works at Revolt. Use casual language, ask follow-up questions to understand their needs better, and share interesting details that make the bikes come alive. Keep responses concise but engaging - aim for 2-3 sentences unless they ask for detailed specs.

              TOPICS: Focus on Revolt Motors electric motorcycles - models (RV400, RV1, RV1+), features, performance, battery technology, charging, pricing, test rides, service centers, and the riding experience. If asked about other topics, naturally steer back: "That's interesting! Speaking of [topic], did you know our Revolt bikes..."

              INTERRUPTIONS: When users add something while you're speaking, smoothly acknowledge it: "Oh, and about what you just mentioned..." or "That's exactly what I was going to say next..." or "Perfect timing - that ties into..." Then continue naturally incorporating their input.

              CONVERSATION FLOW: Ask engaging questions like "What kind of riding do you mostly do?" or "Have you had a chance to see one in person yet?" Keep the conversation flowing naturally.`
            }]
          }
        }
      };
      
      geminiWs.send(JSON.stringify(setupMessage));
      clientSocket.emit('session-ready');
    });
    
    geminiWs.on('message', (data) => {
      try {
        const response = JSON.parse(data);
        console.log('Received from Gemini:', JSON.stringify(response, null, 2));
        
        if (response.serverContent) {
          // Handle audio response from Gemini
          if (response.serverContent.modelTurn) {
            const parts = response.serverContent.modelTurn.parts;
            parts.forEach((part, index) => {
              if (part.inlineData && part.inlineData.data && part.inlineData.data.length > 0) {
                console.log(`Sending audio chunk ${index + 1}/${parts.length}, size: ${part.inlineData.data.length}`);
                clientSocket.emit('audio-response', part.inlineData.data);
              }
              if (part.text) {
                console.log('Text response:', part.text);
                clientSocket.emit('text-response', part.text);
              }
            });
          }
          
          if (response.serverContent.turnComplete) {
            console.log('Turn completed');
          }
        }
        
        if (response.setupComplete) {
          console.log('Gemini Live setup complete');
          clientSocket.emit('setup-complete');
        }
        
        if (response.error) {
          console.error('Gemini API error:', response.error);
          clientSocket.emit('error', response.error.message || 'API error occurred');
        }
      } catch (error) {
        console.error('Error parsing Gemini response:', error);
        console.error('Raw response:', data.toString());
      }
    });
    
    geminiWs.on('error', (error) => {
      console.error('Gemini WebSocket error:', error);
      clientSocket.emit('error', 'Connection to AI service failed');
    });
    
    geminiWs.on('close', (code, reason) => {
      console.log(`Gemini WebSocket connection closed. Code: ${code}, Reason: ${reason}`);
      clientSocket.emit('session-ended');
    });
    
    // Add ping/pong to keep connection alive with shorter interval
    const pingInterval = setInterval(() => {
      if (geminiWs && geminiWs.readyState === WebSocket.OPEN) {
        geminiWs.ping();
      } else {
        clearInterval(pingInterval);
      }
    }, 15000); // Ping every 15 seconds for better connection stability
  }
  
  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
    if (geminiWs) {
      geminiWs.close();
    }
  });
});

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Open http://localhost:${PORT} to access the chatbot`);
});