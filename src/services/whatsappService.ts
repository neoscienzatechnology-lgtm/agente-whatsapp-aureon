import axios from "axios";
import { env, requireEnv } from "../lib/env";

type WhatsAppSendTextResponse = {
  messaging_product: "whatsapp";
  contacts?: Array<{ input: string; wa_id: string }>;
  messages?: Array<{ id: string }>;
};

export class WhatsAppService {
  async sendTextMessage(to: string, body: string): Promise<WhatsAppSendTextResponse> {
    const phoneNumberId = requireEnv("WHATSAPP_PHONE_NUMBER_ID");
    const accessToken = requireEnv("WHATSAPP_ACCESS_TOKEN");
    const url = `https://graph.facebook.com/${env.WHATSAPP_API_VERSION}/${phoneNumberId}/messages`;

    const response = await axios.post<WhatsAppSendTextResponse>(
      url,
      {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to,
        type: "text",
        text: {
          preview_url: false,
          body: body.trim().slice(0, 1600)
        }
      },
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json"
        },
        timeout: 15000
      }
    );

    return response.data;
  }

  // Resolve a URL temporaria de download de uma midia recebida (audio, imagem, etc.).
  async getMediaUrl(mediaId: string): Promise<{ url: string; mimeType: string }> {
    const accessToken = requireEnv("WHATSAPP_ACCESS_TOKEN");
    const url = `https://graph.facebook.com/${env.WHATSAPP_API_VERSION}/${mediaId}`;

    const response = await axios.get<{ url: string; mime_type: string }>(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      timeout: 15000
    });

    return { url: response.data.url, mimeType: response.data.mime_type };
  }

  // Baixa o conteudo binario da midia (exige o token no header).
  async downloadMedia(mediaUrl: string): Promise<Buffer> {
    const accessToken = requireEnv("WHATSAPP_ACCESS_TOKEN");

    const response = await axios.get<ArrayBuffer>(mediaUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
      responseType: "arraybuffer",
      timeout: 20000
    });

    return Buffer.from(response.data);
  }
}
