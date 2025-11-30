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

  const audioContextRef = useRef<AudioContext | null>(null);
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const inputSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const analyzerRef = useRef<AnalyserNode | null>(null);
  const analyzerIntervalRef = useRef<number | null>(null);
  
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

    // Clear Analyzer
    if (analyzerIntervalRef.current) {
      window.clearInterval(analyzerIntervalRef.current);
      analyzerIntervalRef.current = null;
    }

    // Reset refs
    processorRef.current = null;
    inputSourceRef.current = null;
    nextStartTimeRef.current = 0;
    sessionPromiseRef.current = null;
    currentTurnBuffersRef.current = [];
    lastTurnBuffersRef.current = [];
    setCanReplay(false);
    setIsReplaying(false);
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

  const connect = useCallback(async (topicPromptContext: string) => {
    try {
      cleanup(); // Ensure clean slate
      setConnectionState(ConnectionState.CONNECTING);
      setError(null);

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      inputAudioContextRef.current = inputCtx;
      
      const outputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      audioContextRef.current = outputCtx;

      // Input Pipeline setup
      const source = inputCtx.createMediaStreamSource(stream);
      inputSourceRef.current = source;
      
      // Analyzer for visualizer
      const analyzer = inputCtx.createAnalyser();
      analyzer.fftSize = 64; // Small FFT size for fewer, punchier bars
      analyzer.smoothingTimeConstant = 0.5;
      source.connect(analyzer);
      analyzerRef.current = analyzer;
      
      // Visualizer loop
      analyzerIntervalRef.current = window.setInterval(() => {
        if (analyzerRef.current && connectionState === ConnectionState.CONNECTED) {
          const dataArray = new Uint8Array(analyzerRef.current.frequencyBinCount);
          analyzerRef.current.getByteFrequencyData(dataArray);
          
          // Select 5-7 meaningful frequency bands for the wave
          // Speech is mostly in the lower-mid range of these bins
          const relevantData = [];
          // Skip the first few bins (rumble) and take a few slices
          // With fftSize 64, we have 32 bins.
          const indices = [2, 4, 6, 8, 10, 14, 20];
          for (const idx of indices) {
             if (idx < dataArray.length) {
                 relevantData.push(dataArray[idx] / 255);
             } else {
                 relevantData.push(0);
             }
          }
          setVisualizerData(relevantData);
        }
      }, 80);

      // Script Processor for raw PCM extraction
      const scriptProcessor = inputCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = scriptProcessor;

      scriptProcessor.onaudioprocess = (e) => {
        // Don't send input while replaying to avoid feedback loops or interruptions
        if (isReplaying) return;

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
        },
        callbacks: {
          onopen: () => {
            setConnectionState(ConnectionState.CONNECTED);
            console.log("Live Session Opened");
          },
          onmessage: async (message: LiveServerMessage) => {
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
                nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
                const sourceNode = ctx.createBufferSource();
                sourceNode.buffer = buffer;
                sourceNode.connect(ctx.destination);
                
                sourceNode.addEventListener('ended', () => {
                    activeSourcesRef.current.delete(sourceNode);
                });
                
                sourceNode.start(nextStartTimeRef.current);
                activeSourcesRef.current.add(sourceNode);
                nextStartTimeRef.current += buffer.duration;
            }
            
            // Handle turn completion to finalize the replay buffer
            if (message.serverContent?.turnComplete) {
                // Determine if we have audio to save
                if (currentTurnBuffersRef.current.length > 0) {
                    lastTurnBuffersRef.current = [...currentTurnBuffersRef.current];
                    setCanReplay(true);
                    // Clear current for the next turn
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
    
    setIsReplaying(true);
    const ctx = audioContextRef.current;
    
    // We play relative to now
    let startTime = ctx.currentTime;
    
    const buffers = lastTurnBuffersRef.current;
    const totalDuration = buffers.reduce((acc, b) => acc + b.duration, 0);

    buffers.forEach((buffer, index) => {
       const source = ctx.createBufferSource();
       source.buffer = buffer;
       source.connect(ctx.destination);
       source.start(startTime);
       startTime += buffer.duration;
       
       if (index === buffers.length - 1) {
           source.addEventListener('ended', () => {
               setIsReplaying(false);
           });
       }
    });

  }, [isReplaying]);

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
    isReplaying
  };
}