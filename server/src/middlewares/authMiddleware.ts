import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

// Extend Express Request to include user payload
declare global {
  namespace Express {
    interface Request {
      user?: {
        userId: number;
        role: string;
      };
    }
  }
}

export const isStaffPortalEnabled = (): boolean => process.env.ENABLE_STAFF_PORTAL === 'true';
export const isStaffRole = (role?: string | null): boolean => (role ?? '').trim().toLowerCase() === 'staff';
export const STAFF_PORTAL_DISABLED_CODE = 'STAFF_PORTAL_UNAVAILABLE';
export const STAFF_PORTAL_DISABLED_MESSAGE =
  'Staff portal access is planned for a future update. Please contact the Scholarship Office administrator if you need assistance.';

export const authenticateToken = (req: Request, res: Response, next: NextFunction) => {
  // Read token from HttpOnly cookie or Authorization header
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : undefined;
  const token = req.cookies?.accessToken || bearerToken;

  if (!token) {
    return res.status(401).json({ success: false, message: 'Access denied. No token provided.' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret') as { userId: number; role: string };

    // Temporarily block staff tokens until the Staff Portal is enabled in a future release
    if (isStaffRole(decoded.role) && !isStaffPortalEnabled()) {
      res.clearCookie('accessToken');
      res.clearCookie('refreshToken', { path: '/api/auth/refresh' });
      return res.status(403).json({
        success: false,
        code: STAFF_PORTAL_DISABLED_CODE,
        message: STAFF_PORTAL_DISABLED_MESSAGE,
      });
    }

    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Invalid or expired token.' });
  }
};

export const requireRole = (roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(403).json({ success: false, message: 'Forbidden. No user found.' });
    }
    
    const userRole = req.user.role.toLowerCase();
    const allowedRoles = roles.map(r => r.toLowerCase());
    
    if (!allowedRoles.includes(userRole)) {
      return res.status(403).json({ success: false, message: `Forbidden. Insufficient permissions for role ${req.user.role}.` });
    }
    next();
  };
};
