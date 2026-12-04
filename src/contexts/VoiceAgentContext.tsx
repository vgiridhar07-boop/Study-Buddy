'use client';

import React, {
  createContext,
  FC,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { LiveServerToolCall } from '@google/genai';
import type { GenAILiveClient } from '@/lib/voice-agent/genai-live-client';
import type { AudioRecorder } from '@/lib/voice-agent/audio-recorder';
import type { AudioStreamer } from '@/lib/voice-agent/audio-streamer';
import { useStudyStore } from '@/store/useStudyStore';
import { useSpatialStore } from '@/store/useSpatialStore';

export type VoiceAgentStatus =
  | 'idle'
  | 'connecting'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'interrupted'
  | 'reconnecting'
  | 'error';

export interface VoiceTurn {
  id: string;
  sender: 'student' | 'companion';
  text: string;
  time: string;
}

export interface VoiceLessonContext {
  chapterTitle?: string;
  pdfExcerpt?: string;
}

export interface VoiceAgentContextValue {
  status: VoiceAgentStatus;
  connected: boolean;
  micVolume: number;
  speakerVolume: number;
  isMuted: boolean;
  setIsMuted: (muted: boolean) => void;
  voiceName: string;
  setVoiceName: (voice: string) => void;
  turns: VoiceTurn[];
  liveUserDraft: string;
  liveAssistantDraft: string;
  activeToolName: string | null;
  errorMessage: string;
  connect: (lessonCtx?: VoiceLessonContext) => Promise<void>;
  disconnect: () => void;
  interrupt: () => void;
  sendText: (text: string) => boolean;
}

const VoiceAgentContext = createContext<VoiceAgentContextValue | undefined>(undefined);

function nowStr(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatMicError(err: any): string {
  const name = err?.name || '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Microphone permission denied. Please allow mic access in Chrome and click Retry.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No microphone device found. Plug in a mic or type your question below.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Microphone is busy in another app. Close it and retry.';
  }
  return err?.message || 'Unable to connect to Gemini Live Voice Tutor.';
}

export const VoiceAgentProvider: FC<{ children: ReactNode }> = ({ children }) => {
  const {
    selectedState,
    boardCategory,
    classGrade,
    activeSubject,
    preferredLanguage,
  } = useStudyStore();
  const { setRobotEmotion, setRobotSpeech } = useSpatialStore();

  const [status, setStatus] = useState<VoiceAgentStatus>('idle');
  const [connected, setConnected] = useState(false);
  const [micVolume, setMicVolume] = useState(0);
  const [speakerVolume, setSpeakerVolume] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [voiceName, setVoiceName] = useState('Aoede');
  const [turns, setTurns] = useState<VoiceTurn[]>([]);
  const [liveUserDraft, setLiveUserDraft] = useState('');
  const [liveAssistantDraft, setLiveAssistantDraft] = useState('');
  const [activeToolName, setActiveToolName] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  const clientRef = useRef<GenAILiveClient | null>(null);
  const recorderRef = useRef<AudioRecorder | null>(null);
  const streamerRef = useRef<AudioStreamer | null>(null);
  const statusRef = useRef<VoiceAgentStatus>('idle');
  const isMutedRef = useRef<boolean>(false);
  const manualCloseRef = useRef<boolean>(false);
  const reconnectCountRef = useRef<number>(0);
  const lessonContextRef = useRef<VoiceLessonContext>({});

  const userBufRef = useRef('');
  const assistantBufRef = useRef('');

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  const setSyncedStatus = useCallback((next: VoiceAgentStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  // Sync 3D Robot Mascot animation & speech bubble
  useEffect(() => {
    switch (status) {
      case 'connecting':
      case 'reconnecting':
        setRobotEmotion('HOVER_CURIOUS_PEEK');
        setRobotSpeech('Connecting to Gemini Live native voice session...');
        break;
      case 'listening':
      case 'interrupted':
        setRobotEmotion('HOVER_CURIOUS_PEEK');
        setRobotSpeech('Listening live... Speak naturally or interrupt anytime.');
        break;
      case 'thinking':
        setRobotEmotion('THINKING_GENERATING');
        setRobotSpeech(
          activeToolName
            ? `Checking Study Buddy (${activeToolName})...`
            : 'Thinking about your question...'
        );
        break;
      case 'speaking':
        setRobotEmotion('SPEAKING_STREAMING');
        if (liveAssistantDraft) {
          setRobotSpeech(
            liveAssistantDraft.slice(0, 140) + (liveAssistantDraft.length > 140 ? '...' : '')
          );
        }
        break;
      default:
        setRobotEmotion('IDLE_ALIVE');
        break;
    }
  }, [activeToolName, liveAssistantDraft, setRobotEmotion, setRobotSpeech, status]);

  const flushTranscriptBuffers = useCallback(() => {
    const uText = userBufRef.current.trim();
    const aText = assistantBufRef.current.trim();
    const appended: VoiceTurn[] = [];
    if (uText) {
      appended.push({
        id: `u_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        sender: 'student',
        text: uText,
        time: nowStr(),
      });
      userBufRef.current = '';
      setLiveUserDraft('');
    }
    if (aText) {
      appended.push({
        id: `a_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        sender: 'companion',
        text: aText,
        time: nowStr(),
      });
      assistantBufRef.current = '';
      setLiveAssistantDraft('');
    }
    if (appended.length > 0) {
      setTurns((prev) => [...prev, ...appended]);
    }
  }, []);

  const cleanupMediaAndClient = useCallback(() => {
    if (recorderRef.current) {
      recorderRef.current.stop();
      recorderRef.current.removeAllListeners();
      recorderRef.current = null;
    }
    if (streamerRef.current) {
      streamerRef.current.stop();
    }
    if (clientRef.current) {
      clientRef.current.removeAllListeners();
      clientRef.current.disconnect();
      clientRef.current = null;
    }
    setConnected(false);
    setMicVolume(0);
    setSpeakerVolume(0);
    setActiveToolName(null);
  }, []);

  const handleToolCalls = useCallback(
    async (client: GenAILiveClient, toolCall: LiveServerToolCall) => {
      const calls = toolCall.functionCalls || [];
      if (calls.length === 0) return;

      const responses: Array<{ id?: string; name?: string; response: Record<string, any> }> = [];
      for (const call of calls) {
        const toolName = call.name || '';
        setActiveToolName(toolName);
        setSyncedStatus('thinking');

        try {
          const res = await fetch('/api/voice/live-tool', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              toolName,
              args: call.args || {},
              context: {
                state: selectedState,
                boardCategory,
                classGrade,
                activeSubject,
                preferredLanguage: preferredLanguage || 'English',
                ...lessonContextRef.current,
              },
            }),
          });
          const json = await res.json().catch(() => ({}));
          responses.push({
            id: call.id,
            name: toolName,
            response: json.success ? json.result : { error: json.error || 'Tool execution error' },
          });
        } catch (err: any) {
          responses.push({
            id: call.id,
            name: toolName,
            response: { error: err?.message || 'Network error calling Study Buddy tool' },
          });
        }
      }

      setActiveToolName(null);
      client.sendToolResponse({ functionResponses: responses });
    },
    [activeSubject, boardCategory, classGrade, preferredLanguage, selectedState, setSyncedStatus]
  );

  const connectInternal = useCallback(
    async (isReconnect = false) => {
      cleanupMediaAndClient();
      manualCloseRef.current = false;
      setErrorMessage('');
      setSyncedStatus(isReconnect ? 'reconnecting' : 'connecting');

      try {
        // Dynamically load heavy Gemini SDK & Web Audio modules only when connecting
        // so they never bloat the root app/layout.js bundle on initial page load.
        const [
          { GenAILiveClient },
          { AudioRecorder },
          { AudioStreamer },
          { audioContext },
          { default: VolMeterWorklet },
        ] = await Promise.all([
          import('@/lib/voice-agent/genai-live-client'),
          import('@/lib/voice-agent/audio-recorder'),
          import('@/lib/voice-agent/audio-streamer'),
          import('@/lib/voice-agent/utils'),
          import('@/lib/voice-agent/worklets/vol-meter'),
        ]);

        // 1. Initialize output AudioStreamer inside user gesture
        if (!streamerRef.current) {
          const outCtx = await audioContext({ id: 'audio-out', sampleRate: 24000 });
          const streamer = new AudioStreamer(outCtx);
          await streamer.addWorklet('vumeter-out', VolMeterWorklet, (ev: MessageEvent) => {
            if (typeof ev.data?.volume === 'number') {
              setSpeakerVolume(ev.data.volume);
            }
          });
          streamer.onComplete = () => {
            setSpeakerVolume(0);
            if (!manualCloseRef.current && statusRef.current === 'speaking') {
              setSyncedStatus('listening');
            }
          };
          streamerRef.current = streamer;
        } else {
          await streamerRef.current.resume();
        }

        // 2. Mint short-lived ephemeral token on the Next.js server (never leaks GEMINI_API_KEY)
        const tokenRes = await fetch('/api/voice/live-token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            state: selectedState,
            boardCategory,
            classGrade,
            activeSubject,
            preferredLanguage: preferredLanguage || 'English',
            voiceName,
            chapterTitle: lessonContextRef.current.chapterTitle,
            pdfExcerpt: lessonContextRef.current.pdfExcerpt,
          }),
        });
        const tokenJson = await tokenRes.json().catch(() => ({}));
        if (!tokenRes.ok || !tokenJson.success || !tokenJson.token) {
          throw new Error(tokenJson.error || `Ephemeral token request failed (HTTP ${tokenRes.status})`);
        }

        // 3. Connect GenAILiveClient using v1alpha ephemeral token
        const client = new GenAILiveClient({
          apiKey: tokenJson.token,
          httpOptions: { apiVersion: 'v1alpha' },
        });
        clientRef.current = client;

        client.on('open', () => {
          reconnectCountRef.current = 0;
          setConnected(true);
          setSyncedStatus('listening');
        });

        client.on('audio', (buf: ArrayBuffer) => {
          setSyncedStatus('speaking');
          streamerRef.current?.addPCM16(new Uint8Array(buf));
        });

        client.on('inputtranscription', (text: string) => {
          userBufRef.current += text;
          setLiveUserDraft(userBufRef.current.trim());
        });

        client.on('outputtranscription', (text: string) => {
          assistantBufRef.current += text;
          setLiveAssistantDraft(assistantBufRef.current.trim());
        });

        client.on('interrupted', () => {
          streamerRef.current?.stop();
          flushTranscriptBuffers();
          setSyncedStatus('interrupted');
          setTimeout(() => {
            if (!manualCloseRef.current && statusRef.current === 'interrupted') {
              setSyncedStatus('listening');
            }
          }, 350);
        });

        client.on('turncomplete', () => {
          streamerRef.current?.complete();
          flushTranscriptBuffers();
          if (!manualCloseRef.current && statusRef.current !== 'speaking') {
            setSyncedStatus('listening');
          }
        });

        client.on('toolcall', (toolCall: LiveServerToolCall) => {
          void handleToolCalls(client, toolCall);
        });

        client.on('error', (errEvent: ErrorEvent) => {
          if (!manualCloseRef.current) {
            setErrorMessage(errEvent?.message || 'Gemini Live WebSocket error.');
          }
        });

        client.on('close', (closeEvent: CloseEvent) => {
          setConnected(false);
          if (manualCloseRef.current) {
            setSyncedStatus('idle');
            return;
          }
          if (reconnectCountRef.current < 1) {
            reconnectCountRef.current += 1;
            void connectInternal(true);
          } else {
            cleanupMediaAndClient();
            setErrorMessage(
              closeEvent?.reason
                ? `Live session closed: ${closeEvent.reason}`
                : 'Connection lost. Click Retry Connection to resume.'
            );
            setSyncedStatus('error');
          }
        });

        await client.connect(tokenJson.model);

        // 4. Start 16kHz PCM16 AudioRecorder from official console engine
        const recorder = new AudioRecorder(16000);
        recorder.on('data', (base64Pcm16: string) => {
          if (!manualCloseRef.current && !isMutedRef.current) {
            client.sendRealtimeAudio(base64Pcm16, 16000);
          }
        });
        recorder.on('volume', (vol: number) => {
          setMicVolume(isMutedRef.current ? 0 : Math.min(1, vol * 4));
        });
        recorderRef.current = recorder;
        await recorder.start();
      } catch (err: any) {
        cleanupMediaAndClient();
        setErrorMessage(formatMicError(err));
        setSyncedStatus('error');
      }
    },
    [
      activeSubject,
      boardCategory,
      classGrade,
      cleanupMediaAndClient,
      flushTranscriptBuffers,
      handleToolCalls,
      preferredLanguage,
      selectedState,
      setSyncedStatus,
      voiceName,
    ]
  );

  const connect = useCallback(
    async (lessonCtx?: VoiceLessonContext) => {
      if (lessonCtx) {
        lessonContextRef.current = lessonCtx;
      }
      reconnectCountRef.current = 0;
      await connectInternal(false);
    },
    [connectInternal]
  );

  const disconnect = useCallback(() => {
    manualCloseRef.current = true;
    flushTranscriptBuffers();
    cleanupMediaAndClient();
    setErrorMessage('');
    setSyncedStatus('idle');
  }, [cleanupMediaAndClient, flushTranscriptBuffers, setSyncedStatus]);

  const interrupt = useCallback(() => {
    streamerRef.current?.stop();
    if (statusRef.current === 'speaking') {
      setSyncedStatus('interrupted');
      setTimeout(() => {
        if (!manualCloseRef.current && statusRef.current === 'interrupted') {
          setSyncedStatus('listening');
        }
      }, 300);
    }
  }, [setSyncedStatus]);

  const sendText = useCallback(
    (text: string): boolean => {
      const clean = text.trim();
      if (!clean || !clientRef.current || clientRef.current.status !== 'connected') {
        return false;
      }
      streamerRef.current?.stop();
      setSyncedStatus('thinking');
      setTurns((prev) => [
        ...prev,
        { id: `u_${Date.now()}`, sender: 'student', text: clean, time: nowStr() },
      ]);
      clientRef.current.send({ text: clean }, true);
      return true;
    },
    [setSyncedStatus]
  );

  useEffect(() => {
    return () => {
      manualCloseRef.current = true;
      cleanupMediaAndClient();
    };
  }, [cleanupMediaAndClient]);

  return (
    <VoiceAgentContext.Provider
      value={{
        status,
        connected,
        micVolume,
        speakerVolume,
        isMuted,
        setIsMuted,
        voiceName,
        setVoiceName,
        turns,
        liveUserDraft,
        liveAssistantDraft,
        activeToolName,
        errorMessage,
        connect,
        disconnect,
        interrupt,
        sendText,
      }}
    >
      {children}
    </VoiceAgentContext.Provider>
  );
};

export function useVoiceAgentContext(): VoiceAgentContextValue {
  const ctx = useContext(VoiceAgentContext);
  if (!ctx) {
    throw new Error('useVoiceAgentContext must be used inside a VoiceAgentProvider');
  }
  return ctx;
}
