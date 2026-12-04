/**
 * Adapted from google-gemini/live-api-web-console (Apache-2.0)
 */
export type GetAudioContextOptions = AudioContextOptions & {
  id?: string;
};

const contextMap: Map<string, AudioContext> = new Map();

export const audioContext = (() => {
  let didInteract: Promise<void> | null = null;

  const ensureInteraction = () => {
    if (!didInteract && typeof window !== "undefined") {
      didInteract = new Promise<void>((res) => {
        const done = () => res();
        window.addEventListener("pointerdown", done, { once: true });
        window.addEventListener("keydown", done, { once: true });
      });
    }
    return didInteract || Promise.resolve();
  };

  return async (options?: GetAudioContextOptions): Promise<AudioContext> => {
    if (options?.id && contextMap.has(options.id)) {
      const existing = contextMap.get(options.id);
      if (existing && existing.state !== "closed") {
        if (existing.state === "suspended") {
          await existing.resume().catch(() => {});
        }
        return existing;
      }
      contextMap.delete(options.id);
    }

    try {
      const a = new Audio();
      a.src =
        "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";
      await a.play();
    } catch {
      await ensureInteraction();
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = new AudioCtx(options);
    if (ctx.state === "suspended") {
      await ctx.resume().catch(() => {});
    }
    if (options?.id) {
      contextMap.set(options.id, ctx);
    }
    return ctx;
  };
})();

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes.buffer;
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.byteLength; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return window.btoa(binary);
}
