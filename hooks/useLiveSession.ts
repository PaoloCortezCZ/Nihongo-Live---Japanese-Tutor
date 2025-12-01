import { useState, useRef, useEffect, useCallback } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { ConnectionState } from '../types';
import { createBlob, decode, decodeAudioData } from '../utils/audioUtils';
import { SYSTEM_INSTRUCTION_BASE } from '../constants';

export function useLiveSession() {
  const [connectionState, setConnectionState] = useState<ConnectionState>(ConnectionState.DISCONNECTED);
  const [visualizerData, setVisualizerData] = useState<number[]>(new Array(7).fill(0));
  const [error, setError] = useState<string | null>(null);
  const [isReplaying, setIsReplaying] = useState(false);
  const [canReplay, setCanReplay] = useState(false);
  const [duration, setDuration] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [currentCaption, setCurrentCaption] = useState<string>('');

  const audioContextRef = useRef<AudioContext | null>(null);
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const inputSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  
  // Refs for state that needs to be accessed in loops/callbacks
  const pausedRef = useRef(false);
  const currentCaptionRef = useRef<string>('');
  const isCaptionFinalRef = useRef<boolean>(false);
  
  // Analyzers
  const inputAnalyzerRef = useRef<AnalyserNode | null>(null);
  const outputAnalyzerRef = useRef<AnalyserNode | null>(null);
  const analyzerIntervalRef = useRef<number | null>(null);
  const timerIntervalRef = useRef<number | null>(null);
  
  // Buffers for replay functionality
  const currentTurnBuffersRef = useRef<AudioBuffer[]>([]);
  const lastTurnBuffersRef = useRef<AudioBuffer[]>([]);

  const cleanup = useCallback(() => {
    // Stop all playing audio sources
    activeSourcesRef.current.forEach(source => {
      try { source.stop(); } catch (e) { /* ignore */ }
    });
    activeSourcesRef.current.clear();

    // Close Audio Contexts
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    if (inputAudioContextRef.current) {
      inputAudioContextRef.current.close();
      inputAudioContextRef.current = null;
    }

    // Stop Media Stream
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }

    // Clear Intervals
    if (analyzerIntervalRef.current) {
      window.clearInterval(analyzerIntervalRef.current);
      analyzerIntervalRef.current = null;
    }
    if (timerIntervalRef.current) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }

    // Reset refs
    processorRef.current = null;
    inputSourceRef.current = null;
    inputAnalyzerRef.current = null;
    outputAnalyzerRef.current = null;
    nextStartTimeRef.current = 0;
    sessionPromiseRef.current = null;
    currentTurnBuffersRef.current = [];
    lastTurnBuffersRef.current = [];
    pausedRef.current = false;
    currentCaptionRef.current = '';
    isCaptionFinalRef.current = false;
    
    // Reset state
    setCanReplay(false);
    setIsReplaying(false);
    setDuration(0);
    setIsPaused(false);
    setCurrentCaption('');
  }, []);

  const disconnect = useCallback(() => {
    if (sessionPromiseRef.current) {
        sessionPromiseRef.current.then(session => {
            try {
                if (typeof session.close === 'function') {
                    session.close();
                }
            } catch (e) {
                console.warn("Error closing session:", e);
            }
        }).catch(() => {});
    }

    cleanup();
    setConnectionState(ConnectionState.DISCONNECTED);
    setVisualizerData(new Array(7).fill(0));
  }, [cleanup]);

  const togglePause = useCallback(async () => {
    if (connectionState !== ConnectionState.CONNECTED) return;

    if (pausedRef.current) {
        // RESUME
        if (audioContextRef.current?.state === 'suspended') {
            await audioContextRef.current.resume();
        }
        if (inputAudioContextRef.current?.state === 'suspended') {
            await inputAudioContextRef.current.resume();
        }
        pausedRef.current = false;
        setIsPaused(false);
    } else {
        // PAUSE
        if (audioContextRef.current) {
            await audioContextRef.current.suspend();
        }
        if (inputAudioContextRef.current) {
            await inputAudioContextRef.current.suspend();
        }
        pausedRef.current = true;
        setIsPaused(true);
    }
  }, [connectionState]);

  const connect = useCallback(async (topicPromptContext: string) => {
    try {
      cleanup(); // Ensure clean slate
      setConnectionState(ConnectionState.CONNECTING);
      setError(null);
      setDuration(0);

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      inputAudioContextRef.current = inputCtx;
      
      const outputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      audioContextRef.current = outputCtx;

      // Resume contexts just in case
      await inputCtx.resume();
      await outputCtx.resume();

      // --- Setup Input Analysis (User Voice) ---
      const source = inputCtx.createMediaStreamSource(stream);
      inputSourceRef.current = source;
      
      const inputAnalyzer = inputCtx.createAnalyser();
      inputAnalyzer.fftSize = 64; 
      inputAnalyzer.smoothingTimeConstant = 0.6;
      source.connect(inputAnalyzer);
      inputAnalyzerRef.current = inputAnalyzer;

      // --- Setup Output Analysis (AI Voice) ---
      // We create the analyzer here, and connect sources to it as they are created
      const outputAnalyzer = outputCtx.createAnalyser();
      outputAnalyzer.fftSize = 64;
      outputAnalyzer.smoothingTimeConstant = 0.6;
      outputAnalyzerRef.current = outputAnalyzer;
      // Connect output analyzer to destination so we can hear it
      outputAnalyzer.connect(outputCtx.destination);
      
      // --- Visualizer Loop ---
      analyzerIntervalRef.current = window.setInterval(() => {
        // Only run if we are connected or connecting
        if (connectionState === ConnectionState.DISCONNECTED) return;
        
        // If paused, maybe show zeros or just static? Let's show low activity
        if (pausedRef.current) {
            setVisualizerData(new Array(7).fill(0.05)); // Flat line
            return;
        }

        const combinedData = new Array(7).fill(0);
        const indices = [2, 4, 6, 8, 10, 14, 20]; // Frequency bins to sample

        // 1. Get Input Data
        if (inputAnalyzerRef.current) {
            const inputData = new Uint8Array(inputAnalyzerRef.current.frequencyBinCount);
            inputAnalyzerRef.current.getByteFrequencyData(inputData);
            for (let i = 0; i < indices.length; i++) {
                const idx = indices[i];
                if (idx < inputData.length) {
                    combinedData[i] = Math.max(combinedData[i], inputData[idx] / 255);
                }
            }
        }

        // 2. Get Output Data
        if (outputAnalyzerRef.current) {
            const outputData = new Uint8Array(outputAnalyzerRef.current.frequencyBinCount);
            outputAnalyzerRef.current.getByteFrequencyData(outputData);
            for (let i = 0; i < indices.length; i++) {
                const idx = indices[i];
                if (idx < outputData.length) {
                    // Mix output into combined data (using Max to show whichever is louder)
                    combinedData[i] = Math.max(combinedData[i], outputData[idx] / 255);
                }
            }
        }
        
        setVisualizerData(combinedData);
      }, 50);

      // --- Timer Loop ---
      timerIntervalRef.current = window.setInterval(() => {
         // Only increment if not paused
         if (!pausedRef.current) {
             setDuration(d => d + 1);
         }
      }, 1000);

      // --- Input Processing ---
      const scriptProcessor = inputCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = scriptProcessor;

      scriptProcessor.onaudioprocess = (e) => {
        // Don't send input while replaying OR PAUSED
        if (isReplaying || pausedRef.current) return;

        const inputData = e.inputBuffer.getChannelData(0);
        const pcmBlob = createBlob(inputData);
        
        if (sessionPromiseRef.current) {
            sessionPromiseRef.current.then(session => {
                session.sendRealtimeInput({ media: pcmBlob });
            }).catch(e => console.error("Send Error:", e));
        }
      };

      source.connect(scriptProcessor);
      scriptProcessor.connect(inputCtx.destination);

      // Initialize Gemini Client
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      const fullSystemInstruction = `${SYSTEM_INSTRUCTION_BASE}\n${topicPromptContext}`;

      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Puck' } },
          },
          systemInstruction: fullSystemInstruction,
          outputAudioTranscription: {}, // Enable captions
        },
        callbacks: {
          onopen: () => {
            setConnectionState(ConnectionState.CONNECTED);
            console.log("Live Session Opened");
          },
          onmessage: async (message: LiveServerMessage) => {
            // Handle Captions (Transcription)
            if (message.serverContent?.outputTranscription) {
                const text = message.serverContent.outputTranscription.text;
                if (text) {
                    // If we previously finished a turn, start fresh for visual clarity on new chunks
                    if (isCaptionFinalRef.current) {
                        currentCaptionRef.current = "";
                        isCaptionFinalRef.current = false;
                    }
                    currentCaptionRef.current += text;
                    setCurrentCaption(currentCaptionRef.current);
                }
            }

            // Handle Audio
            const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            
            if (base64Audio && audioContextRef.current) {
                const ctx = audioContextRef.current;
                const buffer = await decodeAudioData(
                    decode(base64Audio),
                    ctx,
                    24000,
                    1
                );

                // Store for replay
                currentTurnBuffersRef.current.push(buffer);

                // Schedule playback
                // If paused, this will queue up and play when resumed because ctx.currentTime is frozen
                nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
                const sourceNode = ctx.createBufferSource();
                sourceNode.buffer = buffer;
                
                // Route through output analyzer to hear and see it
                if (outputAnalyzerRef.current) {
                    sourceNode.connect(outputAnalyzerRef.current);
                    // Analyzer is already connected to destination
                } else {
                    sourceNode.connect(ctx.destination);
                }
                
                sourceNode.addEventListener('ended', () => {
                    activeSourcesRef.current.delete(sourceNode);
                });
                
                sourceNode.start(nextStartTimeRef.current);
                activeSourcesRef.current.add(sourceNode);
                nextStartTimeRef.current += buffer.duration;
            }
            
            // Handle turn completion
            if (message.serverContent?.turnComplete) {
                isCaptionFinalRef.current = true; // Mark caption as "complete" so next turn starts fresh
                if (currentTurnBuffersRef.current.length > 0) {
                    lastTurnBuffersRef.current = [...currentTurnBuffersRef.current];
                    setCanReplay(true);
                    currentTurnBuffersRef.current = [];
                }
            }

            if (message.serverContent?.interrupted) {
                 activeSourcesRef.current.forEach(s => {
                    try { s.stop(); } catch {}
                 });
                 activeSourcesRef.current.clear();
                 nextStartTimeRef.current = 0;
                 currentTurnBuffersRef.current = [];
                 currentCaptionRef.current = ""; // Clear caption on interrupt
                 setCurrentCaption("");
            }
          },
          onclose: () => {
             console.log("Session Closed");
             setConnectionState(ConnectionState.DISCONNECTED);
          },
          onerror: (e) => {
              console.error("Session Error", e);
              setError("Connection error occurred.");
              setConnectionState(ConnectionState.ERROR);
              cleanup();
          }
        }
      });

      sessionPromiseRef.current = sessionPromise;

    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to access microphone or connect.");
      setConnectionState(ConnectionState.ERROR);
      cleanup();
    }
  }, [cleanup, connectionState, isReplaying]);

  const replayLastResponse = useCallback(() => {
    if (isReplaying || lastTurnBuffersRef.current.length === 0 || !audioContextRef.current) return;
    
    // Resume if paused to play this
    if (pausedRef.current) {
        togglePause();
    }
    
    setIsReplaying(true);
    const ctx = audioContextRef.current;
    
    // We play relative to now
    let startTime = ctx.currentTime;
    
    const buffers = lastTurnBuffersRef.current;

    buffers.forEach((buffer, index) => {
       const source = ctx.createBufferSource();
       source.buffer = buffer;
       
       // Route through analyzer for replay visualization too
       if (outputAnalyzerRef.current) {
           source.connect(outputAnalyzerRef.current);
       } else {
           source.connect(ctx.destination);
       }

       source.start(startTime);
       startTime += buffer.duration;
       
       if (index === buffers.length - 1) {
           source.addEventListener('ended', () => {
               setIsReplaying(false);
           });
       }
    });

  }, [isReplaying, togglePause]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  return {
    connectionState,
    connect,
    disconnect,
    visualizerData,
    error,
    replayLastResponse,
    canReplay,
    isReplaying,
    duration,
    isPaused,
    togglePause,
    currentCaption
  };
}