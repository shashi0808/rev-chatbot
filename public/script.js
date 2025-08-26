class VoiceChatbot {
    constructor() {
        this.socket = io();
        this.mediaRecorder = null;
        this.audioContext = null;
        this.isRecording = false;
        this.isSessionActive = false;
        this.audioQueue = [];
        this.isPlaying = false;
        this.globalSpeakingState = false;
        this.currentAudioSources = [];
        this.audioProcessor = null;
        this.audioSource = null;
        
        // Interruption detection for additional input
        this.lastInterruptTime = 0;
        this.interruptThreshold = 0.12;
        this.isCapturingAddition = false;
        this.additionStartTime = 0;
        this.additionSilenceTimeout = null;
        
        this.initializeElements();
        this.setupSocketListeners();
        this.setupEventListeners();
    }
    
    initializeElements() {
        this.talkBtn = document.getElementById('talkBtn');
        this.status = document.getElementById('status');
        this.visualizer = document.getElementById('visualizer');
        this.avatar = document.querySelector('.avatar-circle');
    }
    
    setupSocketListeners() {
        this.socket.on('session-ready', () => {
            console.log('Session ready');
            this.updateStatus('Listening...', 'listening');
            this.isSessionActive = true;
            this.talkBtn.classList.add('active');
            this.talkBtn.querySelector('.talk-text').textContent = 'Listening...';
            this.startRecording();
        });
        
        this.socket.on('audio-response', (audioData) => {
            this.queueAudioResponse(audioData);
        });
        
        this.socket.on('text-response', (text) => {
            console.log('Text response:', text);
        });
        
        this.socket.on('session-ended', () => {
            this.endSession();
        });
        
        this.socket.on('error', (error) => {
            console.error('Socket error:', error);
            this.updateStatus(`Error: ${error}`, 'error');
        });
    }
    
    setupEventListeners() {
        this.talkBtn.addEventListener('click', () => this.toggleChat());
        
        document.addEventListener('keydown', (e) => {
            if (e.code === 'Space') {
                e.preventDefault();
                this.toggleChat();
            }
        });
    }
    
    async startSession() {
        try {
            console.log('Starting session...');
            this.updateStatus('Connecting...', 'loading');
            
            const stream = await navigator.mediaDevices.getUserMedia({ 
                audio: {
                    sampleRate: 16000,
                    channelCount: 1,
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true
                }
            });
            
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)({
                sampleRate: 16000
            });
            
            if (this.audioContext.state === 'suspended') {
                await this.audioContext.resume();
            }
            
            this.setupAudioProcessing(stream);
            this.socket.emit('start-session');
            
        } catch (error) {
            console.error('Error starting session:', error);
            this.updateStatus('Microphone access denied', 'error');
        }
    }
    
    setupAudioProcessing(stream) {
        const source = this.audioContext.createMediaStreamSource(stream);
        const processor = this.audioContext.createScriptProcessor(4096, 1, 1);
        
        processor.onaudioprocess = (event) => {
            if (this.isSessionActive) {
                const inputData = event.inputBuffer.getChannelData(0);
                this.processAudioData(inputData);
            }
        };
        
        source.connect(processor);
        processor.connect(this.audioContext.destination);
        
        this.audioProcessor = processor;
        this.audioSource = source;
    }
    
    processAudioData(float32Array) {
        try {
            // Check for additional input during AI speech
            if (this.globalSpeakingState) {
                const volume = this.calculateVolume(float32Array);
                const now = Date.now();
                
                if (volume > this.interruptThreshold) {
                    if (!this.isCapturingAddition && now - this.lastInterruptTime > 1000) {
                        console.log('User adding input during AI response...');
                        this.startCapturingAddition();
                        this.lastInterruptTime = now;
                    }
                    
                    // Reset silence timeout while user is speaking
                    if (this.additionSilenceTimeout) {
                        clearTimeout(this.additionSilenceTimeout);
                        this.additionSilenceTimeout = null;
                    }
                } else if (this.isCapturingAddition) {
                    // Start silence detection when user stops speaking
                    if (!this.additionSilenceTimeout) {
                        this.additionSilenceTimeout = setTimeout(() => {
                            this.finishCapturingAddition();
                        }, 1000); // 1 second of silence to finish
                    }
                }
            }
            
            // Convert to PCM
            const int16Array = new Int16Array(float32Array.length);
            for (let i = 0; i < float32Array.length; i++) {
                const sample = Math.max(-1, Math.min(1, float32Array[i]));
                int16Array[i] = sample * 0x7FFF;
            }
            
            const uint8Array = new Uint8Array(int16Array.buffer);
            const audioData = btoa(String.fromCharCode(...uint8Array));
            
            if (this.isSessionActive && this.isRecording) {
                this.socket.emit('voice-data', audioData);
            }
        } catch (error) {
            console.error('Error processing audio data:', error);
        }
    }
    
    calculateVolume(float32Array) {
        let sum = 0;
        for (let i = 0; i < float32Array.length; i++) {
            sum += float32Array[i] * float32Array[i];
        }
        return Math.sqrt(sum / float32Array.length);
    }
    
    startRecording() {
        this.isRecording = true;
        this.visualizer.classList.add('active');
        this.updateStatus('Listening...', 'listening');
    }
    
    queueAudioResponse(audioData) {
        this.audioQueue.push(audioData);
        if (!this.isPlaying) {
            this.processAudioQueue();
        }
    }
    
    async processAudioQueue() {
        if (this.audioQueue.length === 0) return;
        
        this.isPlaying = true;
        this.setGlobalSpeakingState(true);
        
        while (this.audioQueue.length > 0) {
            const audioData = this.audioQueue.shift();
            await this.playAudioResponse(audioData);
        }
        
        this.setGlobalSpeakingState(false);
        this.isPlaying = false;
    }
    
    setGlobalSpeakingState(isSpeaking) {
        this.globalSpeakingState = isSpeaking;
        
        if (isSpeaking) {
            this.avatar.classList.add('speaking');
            if (!this.isCapturingAddition) {
                this.visualizer.classList.remove('active');
                this.updateStatus('Rev is speaking...', 'speaking');
            }
        } else {
            this.avatar.classList.remove('speaking');
            if (this.isSessionActive && !this.isCapturingAddition) {
                this.visualizer.classList.add('active');
                this.updateStatus('Listening...', 'listening');
            }
        }
    }
    
    async playAudioResponse(audioData) {
        return new Promise((resolve) => {
            try {
                const binaryString = atob(audioData);
                const bytes = new Uint8Array(binaryString.length);
                
                for (let i = 0; i < binaryString.length; i++) {
                    bytes[i] = binaryString.charCodeAt(i);
                }
                
                const int16Array = new Int16Array(bytes.buffer);
                const float32Array = new Float32Array(int16Array.length);
                
                for (let i = 0; i < int16Array.length; i++) {
                    float32Array[i] = int16Array[i] / 32768.0;
                }
                
                const audioBuffer = this.audioContext.createBuffer(1, float32Array.length, 24000);
                audioBuffer.getChannelData(0).set(float32Array);
                
                const source = this.audioContext.createBufferSource();
                source.buffer = audioBuffer;
                source.connect(this.audioContext.destination);
                
                source.onended = () => {
                    const index = this.currentAudioSources.indexOf(source);
                    if (index > -1) {
                        this.currentAudioSources.splice(index, 1);
                    }
                    resolve();
                };
                
                source.start();
                this.currentAudioSources.push(source);
                
            } catch (error) {
                console.error('Error playing audio response:', error);
                resolve();
            }
        });
    }
    
    startCapturingAddition() {
        console.log('Starting to capture additional user input...');
        this.isCapturingAddition = true;
        this.additionStartTime = Date.now();
        
        // Lower AI volume but keep it playing
        this.currentAudioSources.forEach(source => {
            try {
                // Create gain node to lower volume
                const gainNode = this.audioContext.createGain();
                source.disconnect();
                source.connect(gainNode);
                gainNode.connect(this.audioContext.destination);
                gainNode.gain.setValueAtTime(0.3, this.audioContext.currentTime); // Lower to 30%
            } catch (e) {
                // If error, continue normally
            }
        });
        
        // Send signal to server that user is adding input
        this.socket.emit('user-adding-input');
        
        // Update UI to show we're listening for addition
        this.updateStatus('Listening...', 'listening');
        this.visualizer.classList.add('active'); // Show listening indicator
    }
    
    finishCapturingAddition() {
        console.log('User finished adding input, processing...');
        this.isCapturingAddition = false;
        
        // Clear any pending silence timeout
        if (this.additionSilenceTimeout) {
            clearTimeout(this.additionSilenceTimeout);
            this.additionSilenceTimeout = null;
        }
        
        // Stop current AI response
        this.currentAudioSources.forEach(source => {
            try {
                source.stop();
                source.disconnect();
            } catch (e) {}
        });
        this.currentAudioSources = [];
        this.audioQueue = [];
        this.isPlaying = false;
        
        // Send the additional input to server for processing
        this.socket.emit('process-additional-input');
        
        // Update status
        this.setGlobalSpeakingState(false);
        this.updateStatus('Listening...', 'listening');
    }
    
    toggleChat() {
        if (!this.isSessionActive) {
            this.startSession();
        } else {
            this.stopSession();
        }
    }
    
    stopSession() {
        this.socket.emit('stop-session');
        this.endSession();
    }
    
    endSession() {
        this.isSessionActive = false;
        this.isRecording = false;
        this.isPlaying = false;
        this.globalSpeakingState = false;
        this.isCapturingAddition = false;
        
        // Clear any addition timeouts
        if (this.additionSilenceTimeout) {
            clearTimeout(this.additionSilenceTimeout);
            this.additionSilenceTimeout = null;
        }
        
        this.audioQueue = [];
        this.currentAudioSources.forEach(source => {
            try {
                source.stop();
                source.disconnect();
            } catch (e) {}
        });
        this.currentAudioSources = [];
        
        if (this.audioProcessor) {
            this.audioProcessor.disconnect();
            this.audioProcessor = null;
        }
        if (this.audioSource) {
            this.audioSource.disconnect();
            this.audioSource = null;
        }
        if (this.audioContext && this.audioContext.state !== 'closed') {
            this.audioContext.close();
            this.audioContext = null;
        }
        
        this.visualizer.classList.remove('active');
        this.avatar.classList.remove('speaking');
        this.talkBtn.classList.remove('active');
        this.talkBtn.querySelector('.talk-text').textContent = 'Talk to Rev';
        this.updateStatus('Talk to Rev', 'ready');
    }
    
    updateStatus(message, type = '') {
        this.status.textContent = message;
        this.status.className = `status ${type}`;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new VoiceChatbot();
});