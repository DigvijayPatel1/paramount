import type { z } from 'zod';
import type { Profile, Role } from '../generated/prisma';
import type {
  googleLoginSchema,
  loginSchema,
  registerSchema,
} from '../validators/auth.validator';

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type GoogleLoginInput = z.infer<typeof googleLoginSchema>;

/** What lives inside the JWT and on req.user */
export interface AuthPayload {
  id: string;
  role: Role;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface SafeUser {
  id: string;
  email: string;
  role: Role;
  isVerified: boolean;
  profile?: Profile | null;
}

export interface AuthResult extends TokenPair {
  user: SafeUser;
}