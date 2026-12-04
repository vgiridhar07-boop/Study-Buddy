'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useStudyStore } from '@/store/useStudyStore';
import { useSpatialStore } from '@/store/useSpatialStore';
import { StorybookCard } from '@/components/ui/StorybookCard';
import { SpeechQueue, SpeechPlaybackStatus } from '@/lib/voice/speechQueue';
import {
  useVoiceAgentContext,
  VoiceAgentStatus,
} from '@/contexts/VoiceAgentContext';
import {
  Mic,
  MicOff,
  Volume2,
  Pause,
  Square,
  Send,
  Loader2,
  PhoneCall,
  PhoneOff,
  RefreshCw,
  AlertCircle,
  Hand,
} from 'lucide-react';

interface VoiceMessage {
  id?: string;
  sender: 'student' | 'companion';
  text: string;
  time: string;
}

const LIVE_VOICE_OPTIONS = [
  { id: 'Aoede', label: 'Aoede (Warm, Natural)' },
  { id: 'Zephyr', label: 'Zephyr (Bright, Clear)' },
  { id: 'Kore', label: 'Kore (Calm Tutor)' },
  { id: 'Puck', label: 'Puck (Upbeat)' },
  { id: 'Charon', label: 'Charon (Deep, Steady)' },
] as const;

const STATE_BADGE_META: Record<
  VoiceAgentStatus,
  { label: string; className: string }
> = {
  idle: {
    label: 'IDLE',
    className: 'bg-cotton text-charcoal-muted border-pewter',
  },
  connecting: {
    label: 'CONNECTING...',
    className: 'bg-amber-50 text-amber-800 border-amber-300 animate-pulse',
  },
  listening: {
    label: 'LISTENING LIVE',
    className: 'bg-emerald-50 text-emerald-800 border-emerald-400',
  },
  thinking: {
    label: 'THINKING / USING STUDY TOOLS',
    className: 'bg-indigo-50 text-indigo-800 border-indigo-300 animate-pulse',
  },
  speaking: {
    label: 'TUTOR SPEAKING',
    className: 'bg-teal-50 text-teal-900 border-teal-400',
  },
  interrupted: {
    label: 'INTERRUPTED — LISTENING',
    className: 'bg-amber-50 text-amber-900 border-amber-400',
  },
  reconnecting: {
    label: 'RECONNECTING...',
    className: 'bg-amber-50 text-amber-800 border-amber-300 animate-pulse',
  },
  error: {
    label: 'CONNECTION ERROR',
    className: 'bg-rose-50 text-rose-800 border-rose-300',
  },
};

export const VoiceTutorFeature: React.FC = () => {
  const { preferredLanguage, boardCategory, classGrade, activeSubject, selectedState } = useStudyStore();
  const { setRobotEmotion } = useSpatialStore();
  const live = useVoiceAgentContext();

  const [speechRate, setSpeechRate] = useState<number>(1.0);
  const [inputText, setInputText] = useState('');
  const [textMessages, setTextMessages] = useState<VoiceMessage[]>([
    {
      id: 'welcome',
      sender: 'companion',
      text: `Hi! I am your Gemini Live Study Buddy for ${selectedState} (${boardCategory}) ${classGrade} ${activeSubject}. Click Start Live Conversation to talk naturally, or type a question below.`,
      time: 'Now',
    },
  ]);
  const [audioState, setAudioState] = useState<SpeechPlaybackStatus>('idle');
  const [fallbackLevel, setFallbackLevel] = useState<number>(0);

  const speechQueueRef = useRef<SpeechQueue | null>(null);

  useEffect(() => {
    const queue = new SpeechQueue({
      onStatusChange: (s) => setAudioState(s),
      onLevelChange: (lvl) => setFallbackLevel(lvl),
    });
    speechQueueRef.current = queue;
    return () => {
      queue.dispose();
      speechQueueRef.current = null;
    };
  }, []);

  const replayText = useCallback(
    (text: string) => {
      if (!text || !speechQueueRef.current) return;
      void speechQueueRef.current.speak(text, {
        rate: speechRate,
        language: preferredLanguage,
      });
    },
    [preferredLanguage, speechRate]
  );

  const handleSendText = useCallback(
    async (e?: React.FormEvent) => {
      e?.preventDefault();
      const query = inputText.trim();
      if (!query) return;

      setInputText('');

      if (live.connected && live.sendText(query)) {
        return;
      }

      speechQueueRef.current?.stopSpeaking();
      const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const assistantId = `a_${Date.now() + 1}`;
      setTextMessages((prev) => [
        ...prev,
        { id: `u_${Date.now()}`, sender: 'student', text: query, time: nowStr },
        { id: assistantId, sender: 'companion', text: 'Thinking...', time: nowStr },
      ]);
      setRobotEmotion('THINKING_GENERATING');

      try {
        const res = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: [{ role: 'user', content: query }],
            mode: 'text',
            stream: false,
            language: preferredLanguage || 'English',
            studentContext: {
              state: selectedState,
              board: boardCategory,
              classLevel: classGrade,
              subject: activeSubject,
            },
          }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'AI chat failed');
        }
        setTextMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, text: json.reply } : m))
        );
        replayText(json.spokenReply || json.reply);
      } catch (err: any) {
        setTextMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? { ...m, text: `AI Tutor notice: ${err?.message || 'Unable to reach AI backend.'}` }
              : m
          )
        );
      } finally {
        setRobotEmotion('IDLE_ALIVE');
      }
    },
    [
      activeSubject,
      boardCategory,
      classGrade,
      inputText,
      live,
      preferredLanguage,
      replayText,
      selectedState,
      setRobotEmotion,
    ]
  );

  const conversation = [...textMessages, ...live.turns];
  const isLiveActive = live.status !== 'idle' && live.status !== 'error';
  const badge = STATE_BADGE_META[live.status];

  const activeVisorMouthPx =
    live.status === 'speaking'
      ? Math.max(4, Math.min(14, 4 + live.speakerVolume * 22))
      : live.status === 'listening'
      ? Math.max(4, Math.min(12, 4 + live.micVolume * 18))
      : audioState === 'playing'
      ? Math.max(4, Math.min(14, 4 + fallbackLevel * 18))
      : 4;

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6 animate-fade-in">
      {/* Top Banner (Matte Teal Pine #3B7A7A) */}
      <div className="rounded-2xl border-2 border-charcoal bg-book-teal p-6 text-white shadow-tactile">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-block rounded-lg border-2 border-charcoal bg-cotton px-3 py-1 text-xs font-bold text-charcoal mb-2">
              Book 6: Gemini Live Native Voice Tutor
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Real-Time Study Buddy Voice Session
            </h1>
            <p className="text-xs sm:text-sm text-alabaster/90 mt-1">
              AudioWorklet 16kHz/24kHz WebSocket speech-to-speech with interruption &amp; Study Buddy tools ({selectedState} • {boardCategory} • {classGrade})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs font-bold text-alabaster" htmlFor="live-voice-select">
              Tutor Voice:
            </label>
            <select
              id="live-voice-select"
              value={live.voiceName}
              disabled={isLiveActive}
              onChange={(e) => live.setVoiceName(e.target.value)}
              className="rounded-lg border-2 border-charcoal bg-cotton px-2.5 py-1 text-xs font-bold text-charcoal focus:outline-none disabled:opacity-60"
            >
              {LIVE_VOICE_OPTIONS.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Main Interactive Robot & Live Voice Controller Card */}
      <StorybookCard className="p-6 space-y-6">
        <div className="flex flex-col sm:flex-row items-center gap-6 rounded-2xl border-2 border-pewter bg-pebble/50 p-6">
          {/* Robot Stylized Head Avatar */}
          <div className="relative flex h-24 w-28 items-center justify-center rounded-2xl border-4 border-charcoal bg-robot-shell shadow-tactile shrink-0">
            <div className="relative flex h-14 w-20 items-center justify-center rounded-xl bg-robot-slate">
              <div
                className={`absolute top-3 left-3 h-2.5 w-2 rounded-full transition-colors ${
                  live.status === 'error'
                    ? 'bg-rose-400'
                    : live.status === 'listening'
                    ? 'bg-emerald-400 animate-pulse'
                    : 'bg-robot-mint'
                }`}
              />
              <div
                className={`absolute top-3 right-3 h-2.5 w-2 rounded-full transition-colors ${
                  live.status === 'error'
                    ? 'bg-rose-400'
                    : live.status === 'listening'
                    ? 'bg-emerald-400 animate-pulse'
                    : 'bg-robot-mint'
                }`}
              />
              <div className="absolute bottom-2.5 left-2 h-1.5 w-2 rounded-full bg-robot-blush" />
              <div className="absolute bottom-2.5 right-2 h-1.5 w-2 rounded-full bg-robot-blush" />
              <div
                style={{ height: `${activeVisorMouthPx}px` }}
                className="absolute bottom-2 left-6 right-6 rounded-full bg-robot-mint transition-all duration-75"
              />
            </div>
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 h-3 w-1 bg-pewter" />
            <div
              className={`absolute -top-5 left-1/2 -translate-x-1/2 h-3 w-3 rounded-full ${
                live.status === 'listening' || live.status === 'speaking'
                  ? 'bg-book-clay animate-ping'
                  : 'bg-book-clay'
              }`}
            />
          </div>

          <div className="space-y-3 text-center sm:text-left flex-1 w-full">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <h3 className="text-base font-extrabold text-charcoal">
                Gemini Live AI Tutor
              </h3>
              <span className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border ${badge.className}`}>
                {badge.label}
              </span>
              {isLiveActive && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border border-pewter bg-cotton text-charcoal">
                  {live.isMuted ? 'MIC MUTED' : 'MIC STREAMING 16kHz'}
                </span>
              )}
            </div>

            <p className="text-xs text-charcoal-muted leading-relaxed">
              Connected to {selectedState} ({boardCategory}) {classGrade} • {activeSubject}. Speak naturally, pause, or interrupt anytime—Gemini Live responds in real time.
            </p>

            {/* Real-Time Audio Activity Meters */}
            {isLiveActive && (
              <div className="grid grid-cols-2 gap-3 max-w-md mx-auto sm:mx-0">
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-bold text-charcoal-muted">
                    <span>Your Mic</span>
                    <span>{live.isMuted ? 'Muted' : `${Math.round(live.micVolume * 100)}%`}</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-pewter/50 overflow-hidden border border-charcoal/20">
                    <div
                      className="h-full bg-emerald-500 transition-all duration-75"
                      style={{ width: `${Math.min(100, Math.round(live.micVolume * 100))}%` }}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-bold text-charcoal-muted">
                    <span>Tutor Audio</span>
                    <span>{Math.round(live.speakerVolume * 100)}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-pewter/50 overflow-hidden border border-charcoal/20">
                    <div
                      className="h-full bg-book-teal transition-all duration-75"
                      style={{ width: `${Math.min(100, Math.round(live.speakerVolume * 100))}%` }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Primary Live Session Controls */}
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
              {!isLiveActive ? (
                <button
                  type="button"
                  onClick={() => void live.connect()}
                  className="tactile-btn bg-book-teal text-white px-4 py-2 text-xs gap-2"
                >
                  <PhoneCall className="h-4 w-4" />
                  <span>Start Live Conversation</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={live.disconnect}
                    className="tactile-btn bg-book-clay text-white px-4 py-2 text-xs gap-2"
                  >
                    <PhoneOff className="h-4 w-4" />
                    <span>Stop Conversation</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => live.setIsMuted(!live.isMuted)}
                    className={`tactile-btn px-3 py-2 text-xs gap-1.5 ${
                      live.isMuted ? 'bg-amber-100 text-amber-900' : 'bg-cotton text-charcoal'
                    }`}
                  >
                    {live.isMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4 text-emerald-700" />}
                    <span>{live.isMuted ? 'Unmute Mic' : 'Mute Mic'}</span>
                  </button>

                  {live.status === 'speaking' && (
                    <button
                      type="button"
                      onClick={live.interrupt}
                      className="tactile-btn bg-amber-50 hover:bg-amber-100 text-amber-900 px-3 py-2 text-xs gap-1.5"
                    >
                      <Hand className="h-3.5 w-3.5" />
                      <span>Interrupt</span>
                    </button>
                  )}
                </>
              )}

              {(live.status === 'connecting' || live.status === 'reconnecting') && (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 px-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>{live.status === 'reconnecting' ? 'Reconnecting...' : 'Connecting...'}</span>
                </span>
              )}

              {audioState === 'playing' && (
                <button
                  type="button"
                  onClick={() => speechQueueRef.current?.stopSpeaking()}
                  className="tactile-btn bg-rose-50 text-rose-800 px-3 py-2 text-xs gap-1"
                >
                  <Square className="h-3.5 w-3.5" />
                  <span>Stop Replay</span>
                </button>
              )}
            </div>

            {live.status === 'error' && live.errorMessage && (
              <div className="rounded-xl border-2 border-rose-400 bg-rose-50 p-3 text-xs text-rose-900 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold">
                  <AlertCircle className="h-4 w-4 text-rose-700 shrink-0" />
                  <span>{live.errorMessage}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void live.connect()}
                  className="tactile-btn bg-rose-700 text-white px-3 py-1 text-[11px] gap-1"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Retry Connection</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Live Streaming Transcription Preview */}
        {(live.liveUserDraft || live.liveAssistantDraft || live.activeToolName) && (
          <div className="rounded-xl border-2 border-dashed border-book-teal/60 bg-cotton p-3 space-y-1.5 text-xs">
            {live.activeToolName && (
              <div className="font-bold text-indigo-800">
                Study Buddy Tool Active: {live.activeToolName}
              </div>
            )}
            {live.liveUserDraft && (
              <div className="text-charcoal">
                <span className="font-extrabold text-emerald-800">You (live): </span>
                {live.liveUserDraft}
              </div>
            )}
            {live.liveAssistantDraft && (
              <div className="text-charcoal">
                <span className="font-extrabold text-book-teal">Tutor (live): </span>
                {live.liveAssistantDraft}
              </div>
            )}
          </div>
        )}

        {/* Conversation Transcript Feed */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-charcoal-muted">
              Voice Session Transcript
            </h4>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold text-charcoal-muted">Replay Rate:</span>
              {[0.85, 1.0, 1.25].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setSpeechRate(r)}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                    speechRate === r
                      ? 'bg-charcoal text-white border-charcoal'
                      : 'bg-cotton text-charcoal border-pewter'
                  }`}
                >
                  {r}x
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 max-h-72 overflow-y-auto pr-2">
            {conversation.map((msg, index) => (
              <div
                key={msg.id || index}
                className={`flex ${msg.sender === 'student' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-md rounded-2xl p-4 text-xs font-medium border-2 ${
                    msg.sender === 'student'
                      ? 'border-charcoal bg-cotton text-charcoal shadow-tactile-sm'
                      : 'border-book-teal bg-alabaster text-charcoal'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-charcoal-muted mb-1 uppercase tracking-wide">
                    <span>
                      {msg.sender === 'student' ? 'Student' : 'Gemini Live Tutor'} • {msg.time}
                    </span>
                    {msg.sender === 'companion' && (
                      <button
                        type="button"
                        onClick={() => replayText(msg.text)}
                        title="Replay this answer"
                        className="inline-flex items-center gap-1 text-book-teal hover:text-charcoal px-1.5 py-0.5 rounded hover:bg-cotton transition-colors"
                      >
                        {audioState === 'playing' ? <Pause className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
                        <span>Replay</span>
                      </button>
                    )}
                  </div>
                  <p className="leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Text Input Row */}
        <form onSubmit={handleSendText} className="flex items-center gap-2 border-t-2 border-pewter pt-4">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={
              live.connected
                ? 'Type a follow-up into the live session, or just speak...'
                : 'Type a study question, or click Start Live Conversation above...'
            }
            className="flex-1 rounded-xl border-2 border-charcoal bg-cotton px-4 py-2.5 text-xs text-charcoal placeholder-charcoal-muted focus:outline-none focus:ring-1 focus:ring-book-teal"
          />
          <button
            type="submit"
            className="tactile-btn bg-book-teal px-4 py-2.5 text-xs text-white gap-1.5"
          >
            <span>Send</span>
            <Send className="h-3.5 w-3.5" />
          </button>
        </form>
      </StorybookCard>
    </div>
  );
};
