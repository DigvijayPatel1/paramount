import bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import { env } from '../config/env';
import { prisma } from '../config/db';
import type { Profile, Role, User } from '../generated/prisma';
import type { AuthResult, GoogleLoginInput, LoginInput, RegisterInput, SafeUser, TokenPair } from '../types';
import { AppError } from '../utils/AppError';
import { hashToken, randomToken } from '../utils/hash';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/jwt';
import { EmailService } from './email.service';

const BCRYPT_ROUNDS = 12; // for heavy login traffic, swap bcryptjs for native `bcrypt` (runs on the libuv threadpool)
const REFRESH_TTL_MS = env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000;
const VERIFY_TTL_MS = 24 * 60 * 60 * 1000;

// Compared against when the email doesn't exist, so response time doesn't reveal which emails are registered.
const DUMMY_HASH = bcrypt.hashSync('timing-protection-dummy', BCRYPT_ROUNDS);

const googleClient = env.GOOGLE_CLIENT_ID ? new OAuth2Client(env.GOOGLE_CLIENT_ID) : null;

const toSafeUser = (user: User & { profile?: Profile | null }): SafeUser => ({
  id: user.id,
  email: user.email,
  role: user.role,
  isVerified: user.isVerified,
  ...(user.profile !== undefined ? { profile: user.profile } : {}),
});

export class AuthService {
  private static async issueTokens(userId: string, role: Role): Promise<TokenPair> {
    const accessToken = signAccessToken({ id: userId, role });
    const refreshToken = signRefreshToken({ id: userId, role });

    await prisma.refreshToken.create({
      data: {
        userId,
        tokenHash: hashToken(refreshToken),
        expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
      },
    });

    return { accessToken, refreshToken };
  }

  static async register({ email, password, fullName }: RegisterInput): Promise<AuthResult> {
    const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) throw new AppError('An account with this email already exists', 409);

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const rawVerifyToken = randomToken();

    // A concurrent duplicate hits the unique constraint -> P2002 -> 409 in errorHandler
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        authProvider: 'LOCAL',
        verifyToken: hashToken(rawVerifyToken),
        verifyTokenExp: new Date(Date.now() + VERIFY_TTL_MS),
      },
    });

    // Non-blocking: never delay signup on the email provider
    EmailService.sendVerificationEmail(user.email, fullName, rawVerifyToken).catch((err) =>
      console.error('Resend verification error:', err)
    );

    const tokens = await AuthService.issueTokens(user.id, user.role);
    return { user: toSafeUser(user), ...tokens };
  }

  static async login({ email, password }: LoginInput): Promise<AuthResult> {
    const user = await prisma.user.findUnique({ where: { email }, include: { profile: true } });

    const hashToCompare = user?.passwordHash ?? DUMMY_HASH;
    const isMatch = await bcrypt.compare(password, hashToCompare);

    if (!user || !user.passwordHash || !isMatch) {
      throw new AppError('Invalid email or password', 401);
    }

    const tokens = await AuthService.issueTokens(user.id, user.role);
    return { user: toSafeUser(user), ...tokens };
  }

  /** Direct Google OAuth 2.0: $0 at any user count. */
  static async loginWithGoogle({ idToken }: GoogleLoginInput): Promise<AuthResult> {
    if (!googleClient) throw new AppError('Google Sign-In is not enabled on this server', 503);

    let payload;
    try {
      const ticket = await googleClient.verifyIdToken({ idToken, audience: env.GOOGLE_CLIENT_ID });
      payload = ticket.getPayload();
    } catch {
      throw new AppError('Invalid Google token', 401);
    }

    if (!payload?.email || !payload.email_verified || !payload.sub) {
      throw new AppError('Invalid or unverified Google account', 401);
    }

    const email = payload.email.toLowerCase().trim();

    let user = await prisma.user.findFirst({
      where: { OR: [{ googleId: payload.sub }, { email }] },
      include: { profile: true },
    });

    if (!user) {
      user = await prisma.user.create({
        data: { email, googleId: payload.sub, authProvider: 'GOOGLE', isVerified: true },
        include: { profile: true },
      });
    } else if (!user.googleId) {
      // Linking to an existing local account. If that account was never email-verified, someone
      // else may have registered it with their own password, so drop that password on link.
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          googleId: payload.sub,
          isVerified: true,
          ...(user.isVerified ? {} : { passwordHash: null, verifyToken: null, verifyTokenExp: null }),
        },
        include: { profile: true },
      });
    } else if (user.googleId !== payload.sub) {
      throw new AppError('This email is linked to a different Google account', 401);
    }

    const tokens = await AuthService.issueTokens(user.id, user.role);
    return { user: toSafeUser(user), ...tokens };
  }

  static async verifyEmail(rawToken: string): Promise<{ message: string }> {
    if (!rawToken) throw new AppError('Verification token is required', 400);

    const user = await prisma.user.findFirst({
      where: { verifyToken: hashToken(rawToken), verifyTokenExp: { gt: new Date() } },
      select: { id: true },
    });
    if (!user) throw new AppError('Verification link is invalid or expired', 400);

    await prisma.user.update({
      where: { id: user.id },
      data: { isVerified: true, verifyToken: null, verifyTokenExp: null },
    });

    return { message: 'Email verified successfully' };
  }

  /** Atomic rotation: the single deleteMany means a token can be redeemed exactly once, even under races. */
  static async refresh(incomingRefreshToken: string): Promise<TokenPair> {
    let decoded;
    try {
      decoded = verifyRefreshToken(incomingRefreshToken);
    } catch {
      throw new AppError('Invalid or expired refresh token', 401);
    }

    const { count } = await prisma.refreshToken.deleteMany({
      where: { tokenHash: hashToken(incomingRefreshToken), expiresAt: { gt: new Date() } },
    });
    if (count !== 1) throw new AppError('Refresh token revoked or expired', 401);

    // Re-read the role so demotions/deletions take effect on the next refresh
    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: { id: true, role: true },
    });
    if (!user) throw new AppError('Account no longer exists', 401);

    return AuthService.issueTokens(user.id, user.role);
  }

  static async logout(incomingRefreshToken?: string): Promise<void> {
    if (!incomingRefreshToken) return;
    await prisma.refreshToken.deleteMany({ where: { tokenHash: hashToken(incomingRefreshToken) } });
  }

  static async getMe(userId: string): Promise<SafeUser> {
    const user = await prisma.user.findUnique({ where: { id: userId }, include: { profile: true } });
    if (!user) throw new AppError('User not found', 404);
    return toSafeUser(user);
  }

  /** Called hourly from server.ts so the RefreshToken table doesn't grow forever. */
  static async purgeExpiredTokens(): Promise<number> {
    const { count } = await prisma.refreshToken.deleteMany({ where: { expiresAt: { lt: new Date() } } });
    return count;
  }
}