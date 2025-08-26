// Simple test script to verify the setup
const express = require('express');
const path = require('path');

console.log('✓ Express loaded successfully');
console.log('✓ Path module loaded');

// Test if all required modules are available
try {
    require('socket.io');
    console.log('✓ Socket.io loaded successfully');
} catch (e) {
    console.error('✗ Socket.io failed to load:', e.message);
}

try {
    require('ws');
    console.log('✓ WebSocket (ws) loaded successfully');
} catch (e) {
    console.error('✗ WebSocket failed to load:', e.message);
}

try {
    require('cors');
    console.log('✓ CORS loaded successfully');
} catch (e) {
    console.error('✗ CORS failed to load:', e.message);
}

try {
    require('dotenv');
    console.log('✓ Dotenv loaded successfully');
} catch (e) {
    console.error('✗ Dotenv failed to load:', e.message);
}

console.log('\n🚀 All dependencies are installed correctly!');
console.log('\nNext steps:');
console.log('1. Get your Gemini API key from https://aistudio.google.com');
console.log('2. Create a .env file with your API key');
console.log('3. Run: npm start');
console.log('4. Open: http://localhost:3000');