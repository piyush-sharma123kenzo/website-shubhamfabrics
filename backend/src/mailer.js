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

// Returns true when an email was sent, false when SMTP is not configured or sending failed.
export async function sendEnquiryEmail(enquiry) {
  const mailer = getTransporter();
  if (!mailer) return false;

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

  try {
    await mailer.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to,
      replyTo: enquiry.email,
      subject: `Showroom Enquiry: ${enquiry.interestItem} - ${enquiry.name}`,
      text,
    });
    return true;
  } catch (error) {
    console.error("Email delivery failed:", error.message);
    return false;
  }
}
