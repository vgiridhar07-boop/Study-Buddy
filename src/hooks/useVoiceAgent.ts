'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useSpatialStore } from '@/store/useSpatialStore';
import { sanitizeForSpeech, splitIntoSpeechChunks } from '@/lib/voice/sanitizeForSpeech';
import type { LlmStudentContext } from '@/lib/llm/client';

export type VoiceAgentState = 'idle' | 'listening' | 'thinking' | 'speaking' | 'error';

const LANG_TO_BCP47: Record<string, string> = {
  English: 'en-IN',
  Hindi: 'hi-IN',
  Telugu: 'te-IN',
  Tamil: 'ta-IN',
  Kannada: 'kn-IN',
  Malayalam: 'ml-IN',
  Marathi: 'mr-IN',
  Bengali: 'bn-IN',
};

export interface UseVoiceAgentOptions {
  studentContext: LlmStudentContext;
  language?: string;
  onReply?: (payload: { userText: string; reply: string; spokenReply: string }) => void;
}

export function useVoiceAgent({
  studentContext,
  language = 'English',
  onReply,
}: UseVoiceAgentOptions) {
  const { setRobotEmotion, setRobotSpeech } = useSpatialStore();

  const [agentState, setAgentState] = useState<VoiceAgentState>('idle');
  const [interimTranscript, setInterimTranscript] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [voicesReady, setVoicesReady] = useState<boolean>(false);

  const recognitionRef = useRef<any>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finalTranscriptRef = useRef<string>('');
  const ttsQueueRef = useRef<string[]>([]);
  const isSpeakingRef = useRef<boolean>(false);
  const historyRef = useRef<Array<{ role: 'user' | 'assistant'; content: string }>>([]);

  // Sync mascot emotion cleanly with agent state
  useEffect(() => {
    switch (agentState) {
      case 'listening':
        setRobotEmotion('HOVER_CURIOUS_PEEK');
        setRobotSpeech('Listening... Speak your question clearly.');
        break;
      case 'thinking':
        setRobotEmotion('THINKING_GENERATING');
        setRobotSpeech('Thinking about your question...');
        break;
      case 'speaking':
        setRobotEmotion('SPEAKING_STREAMING');
        break;
      case 'idle':
      case 'error':
        setRobotEmotion('IDLE_ALIVE');
        break;
    }
  }, [agentState, setRobotEmotion, setRobotSpeech]);

  // Fix Chrome speechSynthesis.getVoices() empty-array bug
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      if (list.length > 0) setVoicesReady(true);
    };
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);

    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {}
        recognitionRef.current = null;
      }
      window.speechSynthesis.cancel();
    };
  }, []);

  const pickNaturalVoice = useCallback(
    (bcp47: string): SpeechSynthesisVoice | null => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
      const voices = window.speechSynthesis.getVoices();
      if (!voices.length) return null;
      const prefix = bcp47.split('-')[0];
      return (
        voices.find((v) => v.lang === bcp47 && /Natural|Neural|Google|Online/i.test(v.name)) ||
        voices.find((v) => v.lang === bcp47) ||
        voices.find((v) => v.lang === 'en-IN') ||
        voices.find((v) => v.lang.startsWith(prefix)) ||
        voices[0] ||
        null
      );
    },
    []
  );

  const stopSpeaking = useCallback(() => {
    ttsQueueRef.current = [];
    isSpeakingRef.current = false;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setAgentState((prev) => (prev === 'speaking' ? 'idle' : prev));
  }, []);

  const speakNextChunk = useCallback(
    (bcp47: string) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        isSpeakingRef.current = false;
        setAgentState('idle');
        return;
      }
      const next = ttsQueueRef.current.shift();
      if (!next) {
        isSpeakingRef.current = false;
        setAgentState('idle');
        return;
      }
      isSpeakingRef.current = true;
      setAgentState('speaking');
      setRobotSpeech(next.slice(0, 140));

      const utterance = new SpeechSynthesisUtterance(next);
      utterance.lang = bcp47;
      utterance.rate = 0.98;
      utterance.pitch = 0.96;
      const chosen = pickNaturalVoice(bcp47);
      if (chosen) utterance.voice = chosen;

      utterance.onend = () => {
        if (isSpeakingRef.current) {
          speakNextChunk(bcp47);
        }
      };
      utterance.onerror = () => {
        isSpeakingRef.current = false;
        ttsQueueRef.current = [];
        setAgentState('idle');
      };
      window.speechSynthesis.speak(utterance);
    },
    [pickNaturalVoice, setRobotSpeech]
  );

  // Split spoken reply into ~160-220 char chunks to avoid Chrome's 15s cutoff bug
  const speakText = useCallback(
    (rawText: string) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      stopSpeaking();
      const chunks = splitIntoSpeechChunks(rawText);
      if (chunks.length === 0) return;
      ttsQueueRef.current = chunks;
      const bcp47 = LANG_TO_BCP47[language] || 'en-IN';
      speakNextChunk(bcp47);
    },
    [language, speakNextChunk, stopSpeaking]
  );

  const submitVoiceQuery = useCallback(
    async (transcriptText: string) => {
      const clean = transcriptText.trim();
      if (!clean) {
        setAgentState('idle');
        return;
      }

      setAgentState('thinking');
      setErrorMessage('');
      historyRef.current = [...historyRef.current.slice(-8), { role: 'user', content: clean }];

      try {
        const res = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: historyRef.current,
            mode: 'voice',
            language,
            studentContext,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) {
          throw new Error(data.error || `LLM error (HTTP ${res.status})`);
        }

        const reply = data.reply || '';
        const spokenReply = data.spokenReply || sanitizeForSpeech(reply);
        historyRef.current = [...historyRef.current, { role: 'assistant', content: reply }];
        onReply?.({ userText: clean, reply, spokenReply });

        if (spokenReply) {
          speakText(spokenReply);
        } else {
          setAgentState('idle');
        }
      } catch (err: any) {
        setErrorMessage(err?.message || 'Unable to get an answer from the AI tutor.');
        setAgentState('error');
      }
    },
    [language, onReply, speakText, studentContext]
  );

  const stopListening = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
    }
  }, []);

  const startListening = useCallback(async () => {
    setErrorMessage('');
    setInterimTranscript('');
    finalTranscriptRef.current = '';

    // Barge-in: cancel ongoing TTS immediately
    stopSpeaking();

    // Clean up any previous recognition instance to prevent InvalidStateError
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {}
      recognitionRef.current = null;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setErrorMessage('Microphone access is unavailable in this browser.');
      setAgentState('error');
      return;
    }

    // Explicitly request mic permission first
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
    } catch (err: any) {
      const name = err?.name || '';
      setErrorMessage(
        name === 'NotAllowedError' || name === 'PermissionDeniedError'
          ? 'Microphone permission denied. Please allow mic access in browser settings and retry.'
          : name === 'NotFoundError'
          ? 'No microphone device detected. Plug in a mic or type your question.'
          : err?.message || 'Failed to access microphone.'
      );
      setAgentState('error');
      return;
    }

    const SpeechRec =
      (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: any }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setErrorMessage(
        'Browser speech recognition is unavailable here. Use Chrome/Edge or Gemini Live / text chat.'
      );
      setAgentState('error');
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = LANG_TO_BCP47[language] || 'en-IN';
      recognition.interimResults = true;
      recognition.continuous = false;

      recognition.onstart = () => {
        setAgentState('listening');
      };

      recognition.onresult = (event: any) => {
        if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);

        let interim = '';
        let finalized = '';
        for (let i = 0; i < event.results.length; i++) {
          const res = event.results[i];
          if (res.isFinal) {
            finalized += res[0].transcript + ' ';
          } else {
            interim += res[0].transcript + ' ';
          }
        }

        const combined = (finalized || interim).trim();
        finalTranscriptRef.current = finalized.trim() || combined;
        setInterimTranscript(combined);

        if (finalized.trim()) {
          stopListening();
          return;
        }

        // Auto-commit after 1.8s of silence
        silenceTimerRef.current = setTimeout(() => {
          stopListening();
        }, 1800);
      };

      recognition.onerror = (event: any) => {
        if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
        recognitionRef.current = null;
        if (event.error === 'aborted') return;
        setErrorMessage(
          event.error === 'not-allowed'
            ? 'Microphone permission denied.'
            : `Voice recognition notice: ${event.error}. Please try again or type.`
        );
        setAgentState('error');
      };

      recognition.onend = () => {
        if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
        recognitionRef.current = null;
        const text = finalTranscriptRef.current.trim();
        setInterimTranscript('');
        if (text) {
          finalTranscriptRef.current = '';
          void submitVoiceQuery(text);
        } else {
          setAgentState((prev) => (prev === 'listening' ? 'idle' : prev));
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err: any) {
      setErrorMessage(err?.message || 'Could not start speech recognition.');
      setAgentState('error');
    }
  }, [language, stopListening, stopSpeaking, submitVoiceQuery]);

  return {
    agentState,
    interimTranscript,
    errorMessage,
    voicesReady,
    startListening,
    stopListening,
    stopSpeaking,
    speakText,
    submitVoiceQuery,
  };
}
