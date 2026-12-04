/**
 * Adapted from google-gemini/live-api-web-console (Apache-2.0)
 * Updated for @google/genai ^3.6.1 ephemeral tokens & live input/output transcriptions.
 */
import {
  Content,
  GoogleGenAI,
  LiveCallbacks,
  LiveClientToolResponse,
  LiveConnectConfig,
  LiveServerContent,
  LiveServerMessage,
  LiveServerToolCall,
  LiveServerToolCallCancellation,
  Part,
  Session,
} from "@google/genai";
import EventEmitter from "eventemitter3";
import { LiveClientOptions, StreamingLog } from "./types";
import { base64ToArrayBuffer } from "./utils";

export interface LiveClientEventTypes {
  audio: (data: ArrayBuffer) => void;
  close: (event: CloseEvent) => void;
  content: (data: LiveServerContent) => void;
  error: (error: ErrorEvent) => void;
  inputtranscription: (text: string) => void;
  outputtranscription: (text: string) => void;
  interrupted: () => void;
  log: (log: StreamingLog) => void;
  open: () => void;
  setupcomplete: () => void;
  toolcall: (toolCall: LiveServerToolCall) => void;
  toolcallcancellation: (
    toolcallCancellation: LiveServerToolCallCancellation
  ) => void;
  turncomplete: () => void;
}

export class GenAILiveClient extends EventEmitter<LiveClientEventTypes> {
  protected client: GoogleGenAI;

  private _status: "connected" | "disconnected" | "connecting" = "disconnected";
  public get status() {
    return this._status;
  }

  private _session: Session | null = null;
  public get session() {
    return this._session;
  }

  private _model: string | null = null;
  public get model() {
    return this._model;
  }

  protected config: LiveConnectConfig | null = null;

  public getConfig() {
    return { ...this.config };
  }

  constructor(options: LiveClientOptions) {
    super();
    this.client = new GoogleGenAI(options);
    this.send = this.send.bind(this);
    this.onopen = this.onopen.bind(this);
    this.onerror = this.onerror.bind(this);
    this.onclose = this.onclose.bind(this);
    this.onmessage = this.onmessage.bind(this);
  }

  protected log(type: string, message: StreamingLog["message"]) {
    this.emit("log", {
      date: new Date(),
      type,
      message,
    });
  }

  async connect(model: string, config?: LiveConnectConfig): Promise<boolean> {
    if (this._status === "connected" || this._status === "connecting") {
      return false;
    }

    this._status = "connecting";
    this.config = config || null;
    this._model = model;

    const callbacks: LiveCallbacks = {
      onopen: this.onopen,
      onmessage: this.onmessage,
      onerror: this.onerror,
      onclose: this.onclose,
    };

    try {
      this._session = await this.client.live.connect({
        model,
        config,
        callbacks,
      });
    } catch (e) {
      console.error("[GenAILiveClient] Error connecting:", e);
      this._status = "disconnected";
      throw e;
    }

    this._status = "connected";
    return true;
  }

  public disconnect(): boolean {
    if (!this._session) {
      this._status = "disconnected";
      return false;
    }
    try {
      this._session.close();
    } catch {}
    this._session = null;
    this._status = "disconnected";
    this.log("client.close", "Disconnected");
    return true;
  }

  protected onopen() {
    this.log("client.open", "Connected");
    this.emit("open");
  }

  protected onerror(e: ErrorEvent) {
    this.log("server.error", e.message || "WebSocket error");
    this.emit("error", e);
  }

  protected onclose(e: CloseEvent) {
    this._status = "disconnected";
    this._session = null;
    this.log(
      "server.close",
      `disconnected ${e.reason ? `with reason: ${e.reason}` : ""}`
    );
    this.emit("close", e);
  }

  protected onmessage(message: LiveServerMessage) {
    if (message.setupComplete) {
      this.log("server.send", "setupComplete");
      this.emit("setupcomplete");
      return;
    }
    if (message.toolCall) {
      this.log("server.toolCall", message);
      this.emit("toolcall", message.toolCall);
      return;
    }
    if (message.toolCallCancellation) {
      this.log("server.toolCallCancellation", message);
      this.emit("toolcallcancellation", message.toolCallCancellation);
      return;
    }

    if (message.serverContent) {
      const { serverContent } = message;

      if (serverContent.interrupted) {
        this.log("server.content", "interrupted");
        this.emit("interrupted");
        return;
      }

      if (serverContent.inputTranscription?.text) {
        this.emit("inputtranscription", serverContent.inputTranscription.text);
      }

      if (serverContent.outputTranscription?.text) {
        this.emit("outputtranscription", serverContent.outputTranscription.text);
      }

      if (serverContent.modelTurn?.parts) {
        const parts: Part[] = serverContent.modelTurn.parts;
        const audioParts = parts.filter(
          (p) => p.inlineData && p.inlineData.mimeType?.startsWith("audio/pcm")
        );
        const otherParts = parts.filter(
          (p) => !(p.inlineData && p.inlineData.mimeType?.startsWith("audio/pcm"))
        );

        audioParts.forEach((p) => {
          const b64 = p.inlineData?.data;
          if (b64) {
            const data = base64ToArrayBuffer(b64);
            this.emit("audio", data);
            this.log("server.audio", `buffer (${data.byteLength})`);
          }
        });

        if (otherParts.length > 0) {
          const content: { modelTurn: Content } = {
            modelTurn: { parts: otherParts },
          };
          this.emit("content", content);
        }
      }

      if (serverContent.turnComplete) {
        this.log("server.content", "turnComplete");
        this.emit("turncomplete");
      }
    }
  }

  sendRealtimeAudio(base64Pcm16: string, sampleRate = 16000): void {
    this._session?.sendRealtimeInput({
      audio: {
        data: base64Pcm16,
        mimeType: `audio/pcm;rate=${sampleRate}`,
      },
    });
  }

  sendToolResponse(toolResponse: LiveClientToolResponse): void {
    if (
      toolResponse.functionResponses &&
      toolResponse.functionResponses.length
    ) {
      this._session?.sendToolResponse({
        functionResponses: toolResponse.functionResponses,
      });
      this.log("client.toolResponse", toolResponse);
    }
  }

  send(parts: Part | Part[], turnComplete: boolean = true): void {
    const arr = Array.isArray(parts) ? parts : [parts];
    this._session?.sendClientContent({
      turns: [{ role: "user", parts: arr }],
      turnComplete,
    });
    this.log("client.send", { turns: arr, turnComplete });
  }
}
