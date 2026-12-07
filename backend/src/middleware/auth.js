import { AppError } from "../lib/errors.js";
import { getAdminBySessionToken } from "../services/auth.js";

// Every admin route runs this on the server. Hiding links in the frontend is not a security control.
export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
    const current = await getAdminBySessionToken(token);
    if (!current) throw new AppError(401, "Your session has expired. Please sign in again.");
    req.admin = current.admin;
    req.session = current.session;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.admin || !allowedRoles.includes(req.admin.role)) {
      return next(new AppError(403, "You do not have permission to perform this action."));
    }
    next();
  };
}
