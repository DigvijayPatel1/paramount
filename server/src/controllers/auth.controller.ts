import { AuthService } from '../services/auth.service';
import { googleLoginSchema, loginSchema, registerSchema } from '../validators/auth.validator';
import { asyncHandler } from '../utils/asyncHandler';
import { clearAuthCookies, setAuthCookies } from '../utils/cookies';

export const AuthController = {
  register: asyncHandler(async (req, res) => {
    const { user, accessToken, refreshToken } = await AuthService.register(registerSchema.parse(req.body));
    setAuthCookies(res, { accessToken, refreshToken });
    res.status(201).json({ success: true, user });
  }),

  login: asyncHandler(async (req, res) => {
    const { user, accessToken, refreshToken } = await AuthService.login(loginSchema.parse(req.body));
    setAuthCookies(res, { accessToken, refreshToken });
    res.json({ success: true, user });
  }),

  googleLogin: asyncHandler(async (req, res) => {
    const { user, accessToken, refreshToken } = await AuthService.loginWithGoogle(
      googleLoginSchema.parse(req.body)
    );
    setAuthCookies(res, { accessToken, refreshToken });
    res.json({ success: true, user });
  }),

  verifyEmail: asyncHandler(async (req, res) => {
    const result = await AuthService.verifyEmail(String(req.query.token ?? ''));
    res.json({ success: true, ...result });
  }),

  refresh: asyncHandler(async (req, res) => {
    const token = req.cookies?.refreshToken as string | undefined;
    if (!token) return res.status(401).json({ success: false, message: 'No refresh token' });

    const tokens = await AuthService.refresh(token);
    setAuthCookies(res, tokens);
    res.json({ success: true });
  }),

  logout: asyncHandler(async (req, res) => {
    await AuthService.logout(req.cookies?.refreshToken);
    clearAuthCookies(res);
    res.json({ success: true, message: 'Logged out' });
  }),

  me: asyncHandler(async (req, res) => {
    const user = await AuthService.getMe(req.user!.id);
    res.json({ success: true, user });
  }),
};