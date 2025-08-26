class AudioProcessor extends AudioWorkletProcessor {
    constructor(options) {
        super();
        this.bufferSize = options?.processorOptions?.bufferSize || 1024;
        this.buffer = new Float32Array(this.bufferSize);
        this.bufferIndex = 0;
        this.lastSendTime = 0;
        this.minSendInterval = 16; // ~60fps, reduce audio chunk frequency
    }
    
    process(inputs, outputs, parameters) {
        const input = inputs[0];
        const currentTime = performance.now();
        
        if (input.length > 0) {
            const inputChannel = input[0];
            // Don't pass through to output to avoid echo
            
            // Buffer audio data for processing with throttling
            for (let i = 0; i < inputChannel.length; i++) {
                this.buffer[this.bufferIndex] = inputChannel[i];
                this.bufferIndex++;
                
                if (this.bufferIndex >= this.bufferSize) {
                    // Throttle sending to reduce CPU load
                    if (currentTime - this.lastSendTime >= this.minSendInterval) {
                        // Use transferable objects for better performance
                        const bufferCopy = new Float32Array(this.buffer.buffer.slice(0, this.bufferIndex * 4));
                        this.port.postMessage(bufferCopy, [bufferCopy.buffer]);
                        this.lastSendTime = currentTime;
                    }
                    this.bufferIndex = 0;
                }
            }
        }
        
        return true; // Keep processor alive
    }
}

registerProcessor('audio-processor', AudioProcessor);