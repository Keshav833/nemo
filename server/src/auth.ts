// Shared Supabase-JWT auth middleware for the API routes.
import type { Request, Response, NextFunction } from 'express';
import { authClient } from './supabase';

export interface AuthedRequest extends Request {
  userId?: string;
  accessToken?: string;
}

// Verifies the Supabase access token and stamps req.userId / req.accessToken.
// Data queries must use userClient(req.accessToken) so RLS applies.
export async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    res.status(401).json({ error: 'Missing Authorization bearer token' });
    return;
  }
  try {
    const { data, error } = await authClient.auth.getUser(token);
    if (error || !data.user) {
      res.status(401).json({ error: 'Invalid or expired session' });
      return;
    }
    req.userId = data.user.id;
    req.accessToken = token;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired session' });
  }
}
