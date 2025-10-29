
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { decode, decodeAudioData } from '../utils/audio';
import { PlayIcon, PauseIcon, LoadingIcon } from './IconComponents';

interface AudioPlayerProps {
  audioData: string;
}

const SAMPLE_RATE = 24000;
const NUM_CHANNELS = 1;

export const AudioPlayer: React.FC<AudioPlayerProps> = ({ audioData }) => {
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isReady, setIsReady] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const audioContextRef = useRef<AudioContext | null>(null);
  const audioBufferRef = useRef<AudioBuffer | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);

  const cleanupSourceNode = () => {
    if (sourceNodeRef.current) {
      sourceNodeRef.current.onended = null;
      sourceNodeRef.current.disconnect();
      sourceNodeRef.current = null;
    }
  };

  useEffect(() => {
    let isMounted = true;
    setIsReady(false);
    setError(null);
    setIsPlaying(false);

    const setupAudio = async () => {
      try {
        if (!audioContextRef.current) {
          audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({
            sampleRate: SAMPLE_RATE,
          });
        }
        
        const decodedBytes = decode(audioData);
        const buffer = await decodeAudioData(decodedBytes, audioContextRef.current, SAMPLE_RATE, NUM_CHANNELS);
        
        if (isMounted) {
          audioBufferRef.current = buffer;
          setIsReady(true);
        }
      } catch (e) {
        console.error("Failed to decode audio:", e);
        if (isMounted) {
            setError("Could not prepare audio for playback.");
        }
      }
    };

    if (audioData) {
      setupAudio();
    }
    
    return () => {
        isMounted = false;
        if (sourceNodeRef.current) {
            sourceNodeRef.current.stop();
        }
        cleanupSourceNode();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audioData]);

  const play = useCallback(() => {
    if (!audioBufferRef.current || !audioContextRef.current) return;
    if (audioContextRef.current.state === 'suspended') {
        audioContextRef.current.resume();
    }
    
    cleanupSourceNode();

    const source = audioContextRef.current.createBufferSource();
    source.buffer = audioBufferRef.current;
    source.connect(audioContextRef.current.destination);
    source.start(0);
    source.onended = () => {
        setIsPlaying(false);
        cleanupSourceNode();
    };
    sourceNodeRef.current = source;
    setIsPlaying(true);
  }, []);

  const pause = useCallback(() => {
    if (sourceNodeRef.current) {
      sourceNodeRef.current.stop();
    }
    setIsPlaying(false);
  }, []);

  const handleTogglePlay = () => {
    if (isPlaying) {
      pause();
    } else {
      play();
    }
  };

  if (error) {
    return <div className="p-4 bg-red-900/50 text-red-300 rounded-lg">{error}</div>;
  }

  return (
    <div className="flex items-center justify-center p-4 bg-slate-900 rounded-full border border-slate-700">
      <button 
        onClick={handleTogglePlay} 
        disabled={!isReady}
        className="flex items-center justify-center w-16 h-16 bg-gradient-to-br from-cyan-500 to-indigo-600 text-white rounded-full disabled:opacity-50 disabled:cursor-wait focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-900 focus:ring-cyan-400 transition-transform transform hover:scale-110"
        aria-label={isPlaying ? 'Pause summary' : 'Play summary'}
      >
        {!isReady ? (
            <LoadingIcon className="w-8 h-8 animate-spin" />
        ) : isPlaying ? (
            <PauseIcon className="w-8 h-8" />
        ) : (
            <PlayIcon className="w-8 h-8" />
        )}
      </button>
    </div>
  );
};
