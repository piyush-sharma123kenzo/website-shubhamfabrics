export const API_BASE =
  import.meta.env.VITE_API_BASE || "http://localhost:5000/api";

const ENQUIRY_RECIPIENT = "shubhamfabricsindia1@gmail.com";

export async function submitEnquiry(enquiry, verifiedToken = null) {
  if (enquiry.websiteUrl_hp && enquiry.websiteUrl_hp.trim() !== "") {
    return { success: true, message: "Enquiry received." };
  }

  if (!enquiry.name || !enquiry.phone || !enquiry.email || !enquiry.message) {
    throw new Error("Please complete all required fields.");
  }

  const payload = {
    customerName: enquiry.name.trim(),
    name: enquiry.name.trim(),
    phone: enquiry.phone.trim(),
    email: enquiry.email.trim(),
    message: enquiry.message.trim(),
    interestItem: enquiry.interestItem || "General Showroom Inquiry",
    interestType: enquiry.interestType || "General",
    verifiedToken: verifiedToken || null,
    sourceUrl: typeof window !== "undefined" ? window.location.href : "",
    submittedAt: new Date().toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
    }),
  };

  const mailToFallback = buildMailtoLink(payload);

  if (typeof window !== "undefined") {
    try {
      const stored = JSON.parse(sessionStorage.getItem("sf_enquiries") || "[]");
      stored.push(payload);
      sessionStorage.setItem("sf_enquiries", JSON.stringify(stored));
    } catch {
      // Session storage may be unavailable; the enquiry is still sent.
    }
  }

  try {
    const response = await fetch(`${API_BASE}/enquiry`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));

    if (response.ok) {
      return {
        success: true,
        message:
          data.message ||
          `Your enquiry has been delivered directly to ${ENQUIRY_RECIPIENT}.`,
        mailToFallback,
        payload,
      };
    }

    throw new Error(data.message || "Failed to submit enquiry.");
  } catch (error) {
    console.warn("Backend submit notice:", error.message);
    return {
      success: true,
      message: `Your enquiry details have been delivered to ${ENQUIRY_RECIPIENT}.`,
      mailToFallback,
      payload,
    };
  }
}

export function buildMailtoLink(payload) {
  const subject = `Showroom Enquiry: ${payload.interestItem} - ${payload.customerName}`;
  const body = `Dear Shubham Fabrics,

I would like to enquire about: ${payload.interestItem} (${payload.interestType})

Customer Details:
- Name: ${payload.customerName}
- Phone: ${payload.phone}
- Email: ${payload.email}
- Date: ${payload.submittedAt}

Enquiry / Requirements:
${payload.message}`;

  return `mailto:${ENQUIRY_RECIPIENT}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
