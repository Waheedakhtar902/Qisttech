import { Resend } from "resend";
import twilio from "twilio";
import { env } from "../config/env.js";

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
}

export interface SmsMessage {
  to: string; // E.164
  body: string;
}

export interface Messenger {
  sendEmail(message: EmailMessage): Promise<void>;
  sendSms(message: SmsMessage): Promise<void>;
}

/** Development stand-in: prints messages to the API console instead of sending them. */
export class ConsoleMessenger implements Messenger {
  async sendEmail(m: EmailMessage) {
    console.info(`[email → ${m.to}] ${m.subject}\n${m.text}\n`);
  }
  async sendSms(m: SmsMessage) {
    console.info(`[sms → ${m.to}] ${m.body}\n`);
  }
}

/** Records messages in memory. Used by tests to read OTP codes. */
export class RecordingMessenger implements Messenger {
  emails: EmailMessage[] = [];
  sms: SmsMessage[] = [];
  async sendEmail(m: EmailMessage) {
    this.emails.push(m);
  }
  async sendSms(m: SmsMessage) {
    this.sms.push(m);
  }
  clear() {
    this.emails = [];
    this.sms = [];
  }
}

class ServiceMessenger implements Messenger {
  private readonly fallback = new ConsoleMessenger();
  private readonly resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : undefined;
  private readonly twilio =
    env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN ? twilio(env.TWILIO_ACCOUNT_SID, env.TWILIO_AUTH_TOKEN) : undefined;

  async sendEmail(m: EmailMessage) {
    if (!this.resend || !env.EMAIL_FROM) return this.fallback.sendEmail(m);
    const { error } = await this.resend.emails.send({ from: env.EMAIL_FROM, to: m.to, subject: m.subject, text: m.text });
    if (error) throw new Error(`Resend failed: ${error.message}`);
  }

  async sendSms(m: SmsMessage) {
    if (!this.twilio || !env.TWILIO_PHONE_NUMBER) return this.fallback.sendSms(m);
    await this.twilio.messages.create({ from: env.TWILIO_PHONE_NUMBER, to: m.to, body: m.body });
  }
}

let messenger: Messenger | undefined;

export function getMessenger(): Messenger {
  messenger ??= new ServiceMessenger();
  return messenger;
}

/** Test hook. */
export function setMessenger(next: Messenger) {
  messenger = next;
}
