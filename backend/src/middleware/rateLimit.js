import rateLimit from "express-rate-limit";

const common = {
  standardHeaders: "draft-7",
  legacyHeaders: false,
  handler: (req, res, _next, options) => {
    res.status(options.statusCode).json({ success: false, message: options.message.message });
  },
};

export const loginLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.LOGIN_RATE_LIMIT) || 10,
  message: { message: "Too many sign-in attempts from this network. Please wait 15 minutes and try again." },
});

export const passwordResetLimiter = rateLimit({
  ...common,
  windowMs: 60 * 60 * 1000,
  limit: Number(process.env.PASSWORD_RESET_RATE_LIMIT) || 5,
  message: { message: "Too many password reset requests. Please try again later." },
});

export const adminApiLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 600,
  message: { message: "Too many requests. Please slow down." },
});
