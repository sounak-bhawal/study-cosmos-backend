import { BrevoClient } from "@getbrevo/brevo";

const brevoApiKey = process.env.BREVO_API_KEY;

if (!brevoApiKey) {
  throw new Error("BREVO_API_KEY is not defined in environment variables.");
}

const brevo = new BrevoClient({
  apiKey: brevoApiKey,
  maxRetries: 3,
});

export async function sendPasswordResetCodeEmail(to: string, code: string) {
  try {
    console.log(`Sending password reset code email to ${to} with code: ${code}`);
    const response = await brevo.transactionalEmails.sendTransacEmail({
      sender: { name: "Admin", email: "chaitalibhawal801@gmail.com" },
      to: [{ email: to }],
      subject: "Your Study Cosmos password reset code",
      htmlContent: `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #111827;">
          <h2 style="margin: 0 0 12px;">Password reset code</h2>
          <p style="margin: 0 0 12px;">Use this code to verify your password reset request. It expires in 5 minutes.</p>
          <div style="font-size: 28px; font-weight: 700; letter-spacing: 6px; padding: 16px 20px; background: #f3f4f6; border-radius: 12px; display: inline-block;">${code}</div>
          <p style="margin: 12px 0 0; color: #6b7280;">If you did not request this, you can ignore this email.</p>
        </div>
      `,
    });
    console.log("Email sent successfully:", response);
  } catch (error) {
    console.error("Error sending email:", error);
    throw error;
  }
}
