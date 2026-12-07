import { useEffect, useState } from "react";
import confetti from "canvas-confetti";
import {
  CircleAlert,
  CircleCheckBig,
  LoaderCircle,
  Mail,
  Phone,
  Send,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { useEnquiry } from "../../context/EnquiryContext";
import { submitEnquiry } from "../../lib/api";

export default function EnquiryModal() {
  const { isEnquiryOpen, closeEnquiry, enquiryContext } = useEnquiry();
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
    message: "",
    websiteUrl_hp: "",
  });
  const [step, setStep] = useState("form");
  const [status, setStatus] = useState("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (isEnquiryOpen) {
      setFormData((prev) => ({
        ...prev,
        message:
          enquiryContext.initialMessage ||
          (enquiryContext.item
            ? `Hello, I am interested in "${enquiryContext.item}". Please provide more details on fabric swatches, showroom availability, and craftsmanship.`
            : ""),
      }));
      setStep("form");
      setStatus("idle");
      setErrorMessage("");
      setResult(null);
    }
  }, [isEnquiryOpen, enquiryContext]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && isEnquiryOpen) {
        closeEnquiry();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isEnquiryOpen, closeEnquiry]);

  if (!isEnquiryOpen) return null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setStatus("loading");
    setErrorMessage("");

    try {
      if (
        !formData.name.trim() ||
        !formData.phone.trim() ||
        !formData.email.trim() ||
        !formData.message.trim()
      ) {
        throw new Error("Please complete all required fields.");
      }

      const response = await submitEnquiry({
        ...formData,
        interestItem: enquiryContext.item,
        interestType: enquiryContext.type,
      });

      setResult(response);
      setStep("success");
      setStatus("idle");

      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.7 },
        colors: ["#C5A880", "#1F1E1D", "#F4EFE6", "#A65D4E"],
      });
    } catch (error) {
      setStatus("error");
      setErrorMessage(
        error.message || "Failed to submit enquiry. Please try again.",
      );
    }
  };

  const handleReturn = () => {
    setFormData({
      name: "",
      phone: "",
      email: "",
      message: "",
      websiteUrl_hp: "",
    });
    setStep("form");
    setStatus("idle");
    setResult(null);
    closeEnquiry();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-brand-dark/80 backdrop-blur-sm animate-fade-in">
      <div
        className="relative w-full max-w-lg bg-brand-ivory rounded-sm shadow-2xl border border-brand-sand overflow-hidden animate-scale-in"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="bg-brand-charcoal text-brand-ivory px-6 py-4 flex items-center justify-between border-b border-brand-gold/30">
          <div>
            <span className="text-[10px] tracking-[0.25em] uppercase text-brand-gold-light font-semibold block">
              Digital Showroom Enquiry
            </span>
            <h3 className="font-serif text-lg md:text-xl font-medium text-brand-ivory mt-0.5">
              SHUBHAM FABRICS
            </h3>
          </div>
          <button
            type="button"
            onClick={closeEnquiry}
            className="text-brand-ivory/70 hover:text-white p-1 rounded-full transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 sm:p-8">
          {step === "success" && (
            <div className="text-center py-6 space-y-4">
              <div className="w-16 h-16 bg-brand-gold/15 text-brand-gold-dark rounded-full flex items-center justify-center mx-auto">
                <CircleCheckBig className="w-10 h-10 stroke-[1.5]" />
              </div>
              <span className="px-3 py-1 bg-emerald-100 text-emerald-800 text-[10px] uppercase tracking-widest font-semibold rounded-full inline-block">
                Delivered Directly to Showroom
              </span>
              <h4 className="font-serif text-2xl text-brand-charcoal font-medium">
                Enquiry Sent Successfully
              </h4>
              <p className="text-sm text-brand-charcoal/80 max-w-sm mx-auto leading-relaxed">
                Thank you,{" "}
                <strong className="font-medium">{formData.name}</strong>. Your
                enquiry regarding{" "}
                <strong className="font-medium">
                  {enquiryContext.item || "our showroom collection"}
                </strong>{" "}
                has been sent directly to our team at{" "}
                <span className="text-brand-gold-dark font-medium">
                  shubhamfabricsindia1@gmail.com
                </span>
                .
              </p>
              <p className="text-xs text-brand-muted">
                Our showroom team will connect with you on your contact details
                within 24 business hours.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-3">
                {result?.mailToFallback && (
                  <a
                    href={result.mailToFallback}
                    className="w-full sm:w-auto px-5 py-2.5 bg-brand-gold-dark text-white text-xs uppercase tracking-[0.18em] font-medium rounded-sm hover:bg-brand-charcoal transition-colors flex items-center justify-center gap-2"
                  >
                    <Mail className="w-4 h-4" />
                    <span>Open in Gmail / Mail App</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={handleReturn}
                  className="w-full sm:w-auto px-5 py-2.5 bg-brand-charcoal text-brand-ivory text-xs uppercase tracking-[0.18em] font-medium rounded-sm hover:bg-brand-sand hover:text-brand-charcoal transition-colors"
                >
                  Return to Showroom
                </button>
              </div>
            </div>
          )}

          {step === "form" && (
            <form onSubmit={handleSubmit} className="space-y-4">
              {enquiryContext.item && (
                <div className="bg-brand-cream border border-brand-sand px-3.5 py-2.5 rounded-sm flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 text-brand-charcoal">
                    <span className="text-[10px] tracking-widest uppercase font-semibold text-brand-gold-dark">
                      Regarding:
                    </span>
                    <span className="font-serif font-medium truncate max-w-[240px]">
                      {enquiryContext.item}
                    </span>
                  </div>
                  <span className="text-[10px] uppercase tracking-wider text-brand-muted">
                    {enquiryContext.type || "Showroom Piece"}
                  </span>
                </div>
              )}

              <input
                type="text"
                name="websiteUrl_hp"
                value={formData.websiteUrl_hp}
                onChange={(event) =>
                  setFormData({
                    ...formData,
                    websiteUrl_hp: event.target.value,
                  })
                }
                className="hidden"
                tabIndex={-1}
                autoComplete="off"
              />

              {status === "error" && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-sm flex items-center gap-2">
                  <CircleAlert className="w-4 h-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div>
                <label className="block text-[11px] uppercase tracking-[0.18em] font-semibold text-brand-charcoal/80 mb-1">
                  Your Full Name{" "}
                  <span className="text-brand-terracotta">*</span>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-brand-muted absolute left-3 top-3" />
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(event) =>
                      setFormData({ ...formData, name: event.target.value })
                    }
                    className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-brand-sand rounded-sm focus:outline-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold transition-colors text-brand-charcoal"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.18em] font-semibold text-brand-charcoal/80 mb-1">
                    Phone Number{" "}
                    <span className="text-brand-terracotta">*</span>
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-brand-muted absolute left-3 top-3" />
                    <input
                      type="tel"
                      required
                      value={formData.phone}
                      onChange={(event) =>
                        setFormData({ ...formData, phone: event.target.value })
                      }
                      className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-brand-sand rounded-sm focus:outline-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold transition-colors text-brand-charcoal"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.18em] font-semibold text-brand-charcoal/80 mb-1">
                    Email Address{" "}
                    <span className="text-brand-terracotta">*</span>
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-brand-muted absolute left-3 top-3" />
                    <input
                      type="email"
                      required
                      value={formData.email}
                      onChange={(event) =>
                        setFormData({ ...formData, email: event.target.value })
                      }
                      className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-brand-sand rounded-sm focus:outline-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold transition-colors text-brand-charcoal"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-[0.18em] font-semibold text-brand-charcoal/80 mb-1">
                  Your Enquiry / Requirements{" "}
                  <span className="text-brand-terracotta">*</span>
                </label>
                <div className="relative">
                  <textarea
                    required
                    rows={3}
                    placeholder="Tell us what fabrics, patterns, or showroom services you are interested in..."
                    value={formData.message}
                    onChange={(event) =>
                      setFormData({ ...formData, message: event.target.value })
                    }
                    className="w-full p-3 text-sm bg-white border border-brand-sand rounded-sm focus:outline-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold transition-colors text-brand-charcoal resize-none"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 text-[11px] text-brand-muted">
                <ShieldCheck className="w-4 h-4 text-brand-gold shrink-0" />
                <span>
                  Enquiry will be sent directly to shubhamfabricsindia1@gmail.com
                </span>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={status === "loading"}
                  className="w-full py-3.5 bg-brand-charcoal hover:bg-brand-gold-dark text-brand-ivory text-xs uppercase tracking-[0.2em] font-semibold rounded-sm transition-all duration-300 flex items-center justify-center gap-2 shadow-sm disabled:opacity-70 cursor-pointer"
                >
                  {status === "loading" ? (
                    <>
                      <LoaderCircle className="w-4 h-4 animate-spin" />
                      <span>Sending Enquiry to Showroom...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Submit Enquiry</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
