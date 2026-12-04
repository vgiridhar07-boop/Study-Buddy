'use client';

import { sanitizeForSpeech, splitIntoSpeechChunks } from '@/lib/voice/sanitizeForSpeech';

export type SpeechPlaybackStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'stopped';

export interface SpeakOptions {
  voice?: string;
  rate?: number;
  language?: string;
}

export interface SpeechQueueCallbacks {
  onStatusChange?: (status: SpeechPlaybackStatus) => void;
  onLevelChange?: (level: number) => void;
  onChunkStart?: (chunkText: string) => void;
  onError?: (message: string) => void;
}

/**
 * Sentence-chunked neural TTS playback queue with prefetching,
 * AudioContext/AnalyserNode lip-sync metering, instant barge-in,
 * and browser speechSynthesis fallback ONLY on network failure.
 */
export class SpeechQueue {
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private currentSource: AudioBufferSourceNode | null = null;
  private rafId: number | null = null;
  private abortController: AbortController | null = null;
  private runId = 0;
  private status: SpeechPlaybackStatus = 'idle';
  private callbacks: SpeechQueueCallbacks;

  constructor(callbacks: SpeechQueueCallbacks = {}) {
    this.callbacks = callbacks;
  }

  public getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx || this.audioCtx.state === 'closed') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.audioCtx = new AudioCtx();
      }
    }
    return this.audioCtx;
  }

  public unlockAudio(): void {
    const ctx = this.getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  private setStatus(next: SpeechPlaybackStatus) {
    this.status = next;
    this.callbacks.onStatusChange?.(next);
  }

  private stopMetering() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.callbacks.onLevelChange?.(0);
  }

  private startMetering() {
    this.stopMetering();
    if (!this.analyser) return;
    const data = new Uint8Array(this.analyser.frequencyBinCount);
    const tick = () => {
      if (!this.analyser || this.status !== 'playing') {
        this.callbacks.onLevelChange?.(0);
        return;
      }
      this.analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        const v = (data[i] - 128) / 128;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / data.length);
      this.callbacks.onLevelChange?.(Math.min(1, rms * 4));
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stopCurrentSource() {
    if (this.currentSource) {
      try {
        this.currentSource.onended = null;
        this.currentSource.stop();
        this.currentSource.disconnect();
      } catch {
        // Already stopped
      }
      this.currentSource = null;
    }
  }

  public stopSpeaking(): void {
    this.runId++;
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    this.stopCurrentSource();
    this.stopMetering();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.setStatus('idle');
  }

  public pause(): void {
    if (this.status !== 'playing') return;
    if (this.audioCtx && this.audioCtx.state === 'running') {
      this.audioCtx.suspend().catch(() => {});
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.speaking) {
      window.speechSynthesis.pause();
    }
    this.stopMetering();
    this.setStatus('paused');
  }

  public resume(): void {
    if (this.status !== 'paused') return;
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }
    this.setStatus('playing');
    this.startMetering();
  }

  private async fetchChunkAudio(
    text: string,
    options: SpeakOptions,
    signal: AbortSignal
  ): Promise<ArrayBuffer> {
    const res = await fetch('/api/voice/speak', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        voice: options.voice,
        rate: options.rate,
        language: options.language,
      }),
      signal,
    });
    if (!res.ok) {
      throw new Error(`TTS HTTP ${res.status}`);
    }
    return res.arrayBuffer();
  }

  private fallbackBrowserSpeech(text: string, options: SpeakOptions, activeRunId: number): Promise<void> {
    return new Promise((resolve) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window) || this.runId !== activeRunId) {
        resolve();
        return;
      }
      const cleaned = sanitizeForSpeech(text);
      if (!cleaned) {
        resolve();
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(cleaned);
      utterance.rate = Math.max(0.75, Math.min(1.4, options.rate ?? 1.0));
      utterance.pitch = 0.95;
      utterance.onstart = () => {
        if (this.runId === activeRunId) {
          this.setStatus('playing');
          this.callbacks.onChunkStart?.(cleaned);
        }
      };
      utterance.onend = () => resolve();
      utterance.onerror = () => resolve();
      window.speechSynthesis.speak(utterance);
    });
  }

  public async speak(rawText: string, options: SpeakOptions = {}): Promise<void> {
    const chunks = splitIntoSpeechChunks(rawText);
    if (chunks.length === 0) return;

    this.stopSpeaking();
    const activeRunId = this.runId;
    const controller = new AbortController();
    this.abortController = controller;

    this.setStatus('loading');
    this.unlockAudio();

    const ctx = this.getAudioContext();
    if (!ctx) {
      await this.fallbackBrowserSpeech(chunks.join(' '), options, activeRunId);
      if (this.runId === activeRunId) this.setStatus('idle');
      return;
    }

    if (!this.analyser) {
      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.connect(ctx.destination);
    }

    try {
      // Prefetch first chunk, then pipeline next chunk while playing current
      let nextAudioPromise: Promise<ArrayBuffer> | null = this.fetchChunkAudio(
        chunks[0],
        options,
        controller.signal
      );

      for (let i = 0; i < chunks.length; i++) {
        if (this.runId !== activeRunId || controller.signal.aborted) return;

        const currentAudioBufferRaw = await nextAudioPromise!;
        if (this.runId !== activeRunId || controller.signal.aborted) return;

        // Prefetch next chunk in parallel while decoding & playing this chunk
        if (i + 1 < chunks.length) {
          nextAudioPromise = this.fetchChunkAudio(chunks[i + 1], options, controller.signal);
        } else {
          nextAudioPromise = null;
        }

        const decoded = await ctx.decodeAudioData(currentAudioBufferRaw.slice(0));
        if (this.runId !== activeRunId || controller.signal.aborted) return;

        await new Promise<void>((resolve) => {
          if (this.runId !== activeRunId || controller.signal.aborted) {
            resolve();
            return;
          }
          const source = ctx.createBufferSource();
          source.buffer = decoded;
          source.connect(this.analyser!);
          this.currentSource = source;

          this.setStatus('playing');
          this.callbacks.onChunkStart?.(chunks[i]);
          this.startMetering();

          source.onended = () => {
            if (this.currentSource === source) {
              this.currentSource = null;
            }
            this.stopMetering();
            resolve();
          };
          source.start(0);
        });
      }

      if (this.runId === activeRunId) {
        this.setStatus('idle');
      }
    } catch (err: any) {
      if (err?.name === 'AbortError' || this.runId !== activeRunId) {
        return;
      }
      // Network/TTS failure fallback ONLY
      console.warn('[SpeechQueue] Neural TTS network fallback triggered:', err?.message || err);
      await this.fallbackBrowserSpeech(chunks.join(' '), options, activeRunId);
      if (this.runId === activeRunId) {
        this.setStatus('idle');
      }
    }
  }

  public dispose(): void {
    this.stopSpeaking();
    if (this.audioCtx && this.audioCtx.state !== 'closed') {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    this.analyser = null;
  }
}
