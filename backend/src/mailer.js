// Email is sent through Resend (https://resend.com) using its HTTP API.
// Sending never blocks or fails a customer's enquiry: the caller records the outcome.

const RESEND_BASE_URL = (process.env.RESEND_BASE_URL || "https://api.resend.com").replace(/\/$/, "");

export function emailConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

async function sendViaResend({ to, subject, text, replyTo }) {
  const response = await fetch(`${RESEND_BASE_URL}/emails`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM,
      to: [to],
      subject,
      text,
      ...(replyTo ? { reply_to: replyTo } : {}),
    }),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Resend responded ${response.status}: ${detail.slice(0, 200)}`);
  }
  return response.json();
}

// Returns { status, error } where status is SENT, FAILED or NOT_CONFIGURED.
export async function sendEnquiryNotification(enquiry) {
  if (!emailConfigured()) return { status: "NOT_CONFIGURED", error: null };

  const to = process.env.ENQUIRY_TO || "shubhamfabricsindia1@gmail.com";
  const text = `New enquiry from the Shubham Fabrics website

Name: ${enquiry.name}
Company: ${enquiry.company || "-"}
Phone: ${enquiry.phone}
Email: ${enquiry.email}
Interest: ${enquiry.interestItem} (${enquiry.interestType})
Submitted: ${enquiry.submittedAt.toISOString()}
Page: ${enquiry.sourceUrl || "-"}

Message:
${enquiry.message}`;

  try {
    await sendViaResend({
      to,
      subject: `Website enquiry: ${enquiry.interestItem} - ${enquiry.name}`,
      text,
      replyTo: enquiry.email,
    });
    return { status: "SENT", error: null };
  } catch (error) {
    console.error("Enquiry email failed:", error.message);
    return { status: "FAILED", error: error.message.slice(0, 500) };
  }
}

// The reset link is single-use and expires in 30 minutes. The link itself is never logged.
export async function sendPasswordResetEmail({ to, name, resetUrl }) {
  if (!emailConfigured()) {
    console.warn("Password reset email not sent: Resend is not configured.");
    return false;
  }
  try {
    await sendViaResend({
      to,
      subject: "Reset your Shubham Fabrics admin password",
      text: `Hello ${name || "there"},

We received a request to reset your admin password. Open this link within 30 minutes to choose a new password:

${resetUrl}

If you did not request this, you can ignore this email. Your password will not change.`,
    });
    return true;
  } catch (error) {
    console.error("Password reset email failed:", error.message);
    return false;
  }
}
