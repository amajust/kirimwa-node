export interface KirimwaOptions {
  /** API key from the console (`kirimwa_…`). */
  apiKey: string;
  /** Defaults to https://kirimwa.cloud. */
  baseUrl?: string;
  /** Per-request timeout in ms (default 30000). */
  timeout?: number;
  /** Injectable fetch, mainly for tests. */
  fetch?: typeof fetch;
}

export interface SendParams {
  /** Destination number, 6–15 digits, no `+` (e.g. "6281234567890"). */
  phone: string;
  /** The code, or any reference value; required by the API even for notifications. */
  otp: string | number;
  /** Custom text. Omitted → the default OTP message. */
  message?: string;
}

export interface Quota {
  plan: string;
  limit: number;
  used: number;
  remaining: number;
  period: string;
}

export interface SendResult {
  success: boolean;
  message: string;
  data: {
    id: string;
    phone: string;
    status: 'queued' | string;
    queueSize: number;
    quota: Quota;
  };
}

export interface StatusResult {
  success: boolean;
  data: {
    state: 'CONNECTED' | 'UNPAIRED' | 'CONNECTING' | string;
    uptime: number | null;
    user?: { id: string; name: string };
  };
}

export interface MessagesResult {
  success: boolean;
  data: {
    messages: Array<{
      id: string;
      phone: string;
      otp: string;
      text: string;
      status: 'QUEUED' | 'SENT' | 'DELIVERED' | 'READ' | 'FAILED' | string;
      error: string | null;
      createdAt: string;
      sentAt: string | null;
      updatedAt: string;
    }>;
  };
}

export class KirimwaError extends Error {
  status: number;
  code?: string;
  details?: unknown;
}

export class Kirimwa {
  constructor(options: KirimwaOptions);
  apiKey: string;
  baseUrl: string;
  timeout: number;
  send(params: SendParams): Promise<SendResult>;
  sendOtp(phone: string, otp: string | number, message?: string): Promise<SendResult>;
  status(): Promise<StatusResult>;
  messages(): Promise<MessagesResult>;
}

export default Kirimwa;
