import { useCallback, useEffect, useRef, useState } from 'react';
import { LanguageMode } from '../types/ledger';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  }
}

export interface VoiceEngineState {
  isListening: boolean;
  interimTranscript: string;
  errorMessage: string | null;
  errorCount: number;
  manualFallbackUnlocked: boolean;
  ttsSubtitle: string | null;
  isSpeechSupported: boolean;
  startListening: (onFinalTranscript: (text: string) => void) => void;
  stopListening: () => void;
  speakTelugu: (text: string) => void;
  playSuccessChime: () => void;
  triggerNoiseError: () => void;
  clearError: () => void;
  resetVoiceErrors: () => void;
}

export function useVoiceEngine(language: LanguageMode): VoiceEngineState {
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorCount, setErrorCount] = useState(0);
  const [ttsSubtitle, setTtsSubtitle] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const subtitleTimerRef = useRef<number | null>(null);
  const errorTimerRef = useRef<number | null>(null);

  const SpeechCtor =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : undefined;

  const isSpeechSupported = Boolean(SpeechCtor);
  const manualFallbackUnlocked = errorCount >= 2;

  const speakTelugu = useCallback(
    (text: string) => {
      setTtsSubtitle(text);
      if (subtitleTimerRef.current) {
        window.clearTimeout(subtitleTimerRef.current);
      }
      subtitleTimerRef.current = window.setTimeout(() => {
        setTtsSubtitle(null);
      }, 7500);

      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return;
      }

      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        const voices = window.speechSynthesis.getVoices();
        const preferredVoice =
          voices.find((v) => v.lang.toLowerCase().startsWith(language.toLowerCase())) ||
          voices.find((v) => v.lang.toLowerCase().startsWith('te')) ||
          voices.find((v) => v.lang.toLowerCase().startsWith('en-in')) ||
          voices[0];

        if (preferredVoice) {
          utterance.voice = preferredVoice;
          utterance.lang = preferredVoice.lang;
        } else {
          utterance.lang = language;
        }
        utterance.rate = 0.98;
        utterance.pitch = 1.0;
        window.speechSynthesis.speak(utterance);
      } catch {
        // Safe fallback: subtitle banner is always shown
      }
    },
    [language]
  );

  const handleVoiceFailure = useCallback(
    (reason: string) => {
      setIsListening(false);
      setErrorMessage(reason);
      setErrorCount((prev) => prev + 1);
      speakTelugu('Vinapadaledu, malli cheppandi');

      if (errorTimerRef.current) {
        window.clearTimeout(errorTimerRef.current);
      }
      errorTimerRef.current = window.setTimeout(() => {
        setErrorMessage(null);
      }, 5000);
    },
    [speakTelugu]
  );

  const triggerNoiseError = useCallback(() => {
    handleVoiceFailure('Vinapadaledu, malli cheppandi (Ambient noise detected)');
  }, [handleVoiceFailure]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors
      }
    }
    setIsListening(false);
  }, []);

  const startListening = useCallback(
    (onFinalTranscript: (text: string) => void) => {
      setErrorMessage(null);
      setInterimTranscript('');

      if (!SpeechCtor) {
        handleVoiceFailure('Mic Speech API unavailable here — use Demo Chips or Type below.');
        return;
      }

      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }

      const recognition = new SpeechCtor();
      recognition.lang = language;
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;

      let finalCaptured = '';

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const text = res[0]?.transcript ?? '';
          if (res.isFinal) {
            finalCaptured += (finalCaptured ? ' ' : '') + text;
          } else {
            interim += text;
          }
        }
        setInterimTranscript((finalCaptured + ' ' + interim).trim());
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        const code = event.error;
        if (code === 'not-allowed') {
          handleVoiceFailure('Microphone permission denied. Please allow mic or type/use Demo Chips.');
        } else if (code === 'no-speech') {
          handleVoiceFailure('Vinapadaledu, malli cheppandi (No speech detected)');
        } else if (code === 'network') {
          handleVoiceFailure('Vinapadaledu, malli cheppandi (Speech network offline — type or use Demo Chips)');
        } else {
          handleVoiceFailure(`Vinapadaledu, malli cheppandi (${code})`);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        const trimmed = finalCaptured.trim();
        if (trimmed) {
          setInterimTranscript('');
          onFinalTranscript(trimmed);
        }
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
      } catch {
        handleVoiceFailure('Could not start microphone.');
      }
    },
    [SpeechCtor, language, handleVoiceFailure]
  );

  const playSuccessChime = useCallback(() => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      const playTone = (freq: number, startOffset: number, duration: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + startOffset);
        gain.gain.setValueAtTime(0.001, now + startOffset);
        gain.gain.exponentialRampToValueAtTime(0.18, now + startOffset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + startOffset);
        osc.stop(now + startOffset + duration + 0.02);
      };

      playTone(587.33, 0, 0.16); // D5
      playTone(880.0, 0.13, 0.28); // A5
    } catch {
      // ignore audio errors
    }
  }, []);

  const clearError = useCallback(() => setErrorMessage(null), []);
  const resetVoiceErrors = useCallback(() => {
    setErrorCount(0);
    setErrorMessage(null);
  }, []);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
      if (subtitleTimerRef.current) window.clearTimeout(subtitleTimerRef.current);
      if (errorTimerRef.current) window.clearTimeout(errorTimerRef.current);
    };
  }, []);

  return {
    isListening,
    interimTranscript,
    errorMessage,
    errorCount,
    manualFallbackUnlocked,
    ttsSubtitle,
    isSpeechSupported,
    startListening,
    stopListening,
    speakTelugu,
    playSuccessChime,
    triggerNoiseError,
    clearError,
    resetVoiceErrors,
  };
}
