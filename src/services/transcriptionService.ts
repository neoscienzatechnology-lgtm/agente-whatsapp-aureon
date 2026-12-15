import { env } from "../lib/env";
import { logger } from "../lib/logger";

// Transcricao de audio via API compativel com OpenAI Whisper, usando fetch nativo
// (Node 20+). Opcional: sem TRANSCRIPTION_API_KEY, o agente pede texto.
export class TranscriptionService {
  isEnabled(): boolean {
    return Boolean(env.TRANSCRIPTION_API_KEY && env.TRANSCRIPTION_API_KEY.trim());
  }

  async transcribe(audio: Buffer, mimeType: string): Promise<string | null> {
    if (!this.isEnabled() || env.TRANSCRIPTION_PROVIDER !== "openai") {
      return null;
    }

    const extension =
      mimeType.includes("mp4") || mimeType.includes("m4a")
        ? "m4a"
        : mimeType.includes("mpeg") || mimeType.includes("mp3")
          ? "mp3"
          : "ogg";

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30_000);

    try {
      const form = new FormData();
      form.append("file", new Blob([new Uint8Array(audio)], { type: mimeType }), `audio.${extension}`);
      form.append("model", env.TRANSCRIPTION_MODEL);
      form.append("language", "pt");

      const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
        method: "POST",
        headers: { Authorization: `Bearer ${env.TRANSCRIPTION_API_KEY}` },
        body: form,
        signal: controller.signal
      });

      if (!response.ok) {
        logger.error({ status: response.status }, "Transcription API returned error");
        return null;
      }

      const data = (await response.json()) as { text?: string };
      return data.text?.trim() || null;
    } catch (error) {
      logger.error({ error }, "Audio transcription failed");
      return null;
    } finally {
      clearTimeout(timeout);
    }
  }
}

export const transcriptionService = new TranscriptionService();
