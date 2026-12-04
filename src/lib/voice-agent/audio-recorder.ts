/**
 * Adapted from google-gemini/live-api-web-console (Apache-2.0)
 * Captures 16kHz PCM16 audio via AudioWorklet and emits base64 frames + VU volume.
 */
import EventEmitter from "eventemitter3";
import { arrayBufferToBase64, audioContext } from "./utils";
import AudioRecordingWorklet from "./worklets/audio-processing";
import VolMeterWorklet from "./worklets/vol-meter";
import { createWorkletFromSrc } from "./audioworklet-registry";

export interface AudioRecorderEvents {
  data: (base64Pcm16: string) => void;
  volume: (volume: number) => void;
}

export class AudioRecorder extends EventEmitter<AudioRecorderEvents> {
  stream: MediaStream | undefined;
  audioContext: AudioContext | undefined;
  source: MediaStreamAudioSourceNode | undefined;
  recording: boolean = false;
  recordingWorklet: AudioWorkletNode | undefined;
  vuWorklet: AudioWorkletNode | undefined;

  private starting: Promise<void> | null = null;
  private workletUrls: string[] = [];

  constructor(public sampleRate = 16000) {
    super();
  }

  async start(): Promise<void> {
    if (this.recording) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error("Microphone capture is not supported in this browser.");
    }

    this.starting = (async () => {
      let stream: MediaStream | undefined;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        this.stream = stream;
        this.audioContext = await audioContext({
          id: "audio-in",
          sampleRate: this.sampleRate,
        });
        this.source = this.audioContext.createMediaStreamSource(this.stream);

        const workletName = "audio-recorder-worklet";
        const recUrl = createWorkletFromSrc(workletName, AudioRecordingWorklet);
        this.workletUrls.push(recUrl);
        try {
          await this.audioContext.audioWorklet.addModule(recUrl);
        } catch {
          // Worklet already registered on this AudioContext
        }

        this.recordingWorklet = new AudioWorkletNode(
          this.audioContext,
          workletName
        );
        this.recordingWorklet.port.onmessage = (ev: MessageEvent) => {
          const arrayBuffer = ev.data?.data?.int16arrayBuffer;
          if (arrayBuffer) {
            this.emit("data", arrayBufferToBase64(arrayBuffer));
          }
        };
        this.source.connect(this.recordingWorklet);

        // Silent gain sink keeps AudioWorklet active without mic feedback
        const silentGain = this.audioContext.createGain();
        silentGain.gain.value = 0;
        this.recordingWorklet.connect(silentGain);
        silentGain.connect(this.audioContext.destination);

        // VU Meter Worklet
        const vuWorkletName = "vu-meter";
        const vuUrl = createWorkletFromSrc(vuWorkletName, VolMeterWorklet);
        this.workletUrls.push(vuUrl);
        try {
          await this.audioContext.audioWorklet.addModule(vuUrl);
        } catch {
          // Worklet already registered on this AudioContext
        }

        this.vuWorklet = new AudioWorkletNode(this.audioContext, vuWorkletName);
        this.vuWorklet.port.onmessage = (ev: MessageEvent) => {
          if (typeof ev.data?.volume === "number") {
            this.emit("volume", ev.data.volume);
          }
        };
        this.source.connect(this.vuWorklet);

        this.recording = true;
      } catch (err) {
        stream?.getTracks().forEach((track) => track.stop());
        this.stream = undefined;
        this.recording = false;
        throw err;
      } finally {
        this.starting = null;
      }
    })();

    return this.starting;
  }

  stop(): void {
    const handleStop = () => {
      this.recording = false;
      try {
        this.source?.disconnect();
      } catch {}
      try {
        this.recordingWorklet?.disconnect();
      } catch {}
      try {
        this.vuWorklet?.disconnect();
      } catch {}
      this.stream?.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {}
      });
      this.workletUrls.forEach((u) => URL.revokeObjectURL(u));
      this.workletUrls = [];
      this.stream = undefined;
      this.source = undefined;
      this.recordingWorklet = undefined;
      this.vuWorklet = undefined;
    };

    if (this.starting) {
      this.starting.then(handleStop, handleStop);
      return;
    }
    handleStop();
  }
}
