import nodemailer from "nodemailer";

let transporter;

function getTransporter() {
  if (!process.env.SMTP_HOST) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    });
  }
  return transporter;
}

async function send(message) {
  const mailer = getTransporter();
  if (!mailer) return false;
  try {
    await mailer.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      ...message,
    });
    return true;
  } catch (error) {
    console.error("Email delivery failed:", error.message);
    return false;
  }
}

// Returns true when an enquiry email was sent, false when SMTP is not configured or sending failed.
export async function sendEnquiryEmail(enquiry) {
  const to = process.env.ENQUIRY_TO || "shubhamfabricsindia1@gmail.com";
  const text = `Dear Shubham Fabrics,

I would like to enquire about: ${enquiry.interestItem} (${enquiry.interestType})

Customer Details:
- Name: ${enquiry.name}
- Phone: ${enquiry.phone}
- Email: ${enquiry.email}
- Date: ${enquiry.submittedAt || enquiry.receivedAt}

Enquiry / Requirements:
${enquiry.message}`;

  return send({
    to,
    replyTo: enquiry.email,
    subject: `Showroom Enquiry: ${enquiry.interestItem} - ${enquiry.name}`,
    text,
  });
}

// The reset link is single-use and expires in 30 minutes. Never log the link itself.
export async function sendPasswordResetEmail({ to, name, resetUrl }) {
  const sent = await send({
    to,
    subject: "Reset your Shubham Fabrics admin password",
    text: `Hello ${name || "there"},

We received a request to reset your admin password. Open this link within 30 minutes to choose a new password:

${resetUrl}

If you did not request this, you can ignore this email. Your password will not change.`,
  });
  if (!sent) console.warn("Password reset email was not sent (SMTP not configured or delivery failed).");
  return sent;
}
