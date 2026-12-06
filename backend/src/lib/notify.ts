import type { NotificationChannel, NotificationType } from "../generated/prisma/client.js";
import { getMessenger } from "./messaging.js";
import { getPrisma } from "./prisma.js";

interface NotifyInput {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  channels: NotificationChannel[];
}

/**
 * Logs a notification per channel in the `notifications` table and sends it.
 * Delivery failures are logged and leave `sent = false`; they never fail the caller.
 */
export async function notify({ userId, type, title, message, channels }: NotifyInput): Promise<void> {
  const prisma = getPrisma();
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, phone: true } });
  if (!user) return;

  for (const channel of channels) {
    const row = await prisma.notification.create({ data: { userId, type, title, message, channel } });
    try {
      if (channel === "email") {
        await getMessenger().sendEmail({ to: user.email, subject: title, text: message });
      } else if (channel === "sms") {
        await getMessenger().sendSms({ to: user.phone, body: `QistTech: ${message}` });
      }
      // in_app: the row itself is the notification.
      await prisma.notification.update({ where: { id: row.id }, data: { sent: true, sentAt: new Date() } });
    } catch (err) {
      console.error(`Notification ${row.id} (${channel}) failed:`, err);
    }
  }
}
