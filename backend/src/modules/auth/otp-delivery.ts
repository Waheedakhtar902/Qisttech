import type { OtpChannel } from "@qisttech/shared";
import { getMessenger } from "../../lib/messaging.js";
import { OTP_TTL_SECONDS, createOtp } from "../../lib/otp.js";

/** Creates a code for the target and sends it by SMS (phone) or email (university email). */
export async function sendOtp(channel: OtpChannel, target: string): Promise<void> {
  const code = await createOtp(channel, target);
  const minutes = OTP_TTL_SECONDS / 60;
  if (channel === "phone") {
    await getMessenger().sendSms({
      to: target,
      body: `Your QistTech verification code is ${code}. It expires in ${minutes} minutes.`,
    });
  } else {
    await getMessenger().sendEmail({
      to: target,
      subject: "Verify your university email for QistTech",
      text: `Your QistTech verification code is ${code}.\n\nIt expires in ${minutes} minutes. If you didn't sign up for QistTech, ignore this email.`,
    });
  }
}

/** Like sendOtp, but logs failures instead of throwing — used right after signup, where the account already exists. */
export async function trySendOtp(channel: OtpChannel, target: string): Promise<void> {
  try {
    await sendOtp(channel, target);
  } catch (err) {
    console.error(`Could not send ${channel} code after signup:`, err);
  }
}
