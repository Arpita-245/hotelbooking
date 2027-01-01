import type { AsyncRequestHandler } from '../../middleware/validate';
import type { Response } from 'express';
import {
  getClearRefreshCookieOptions,
  getClearSessionCookieOptions,
  getClearSessionHintCookieOptions,
  getRefreshCookieOptions,
  getSessionCookieOptions,
  getSessionHintCookieOptions,
  REFRESH_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  SESSION_HINT_COOKIE_NAME,
} from '../../middleware/auth';
import { HttpError } from '../../utils/httpError';
import * as authService from './auth.service';

function setAuthCookies(res: Response, token: string, refreshToken: string): void {
  res.cookie(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());
  res.cookie(SESSION_HINT_COOKIE_NAME, '1', getSessionHintCookieOptions());
}

function clearAuthCookies(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, getClearSessionCookieOptions());
  res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());
  res.clearCookie(SESSION_HINT_COOKIE_NAME, getClearSessionHintCookieOptions());
}

export const register: AsyncRequestHandler = async (req, res) => {
  const { user, token, refreshToken } = await authService.registerGuest(req.body, {
    userAgent: req.get('user-agent'),
    ipAddress: req.ip,
    requestId: req.requestId,
  });
  setAuthCookies(res, token, refreshToken);
  res.status(201).json({
    data: { id: user.id, fullName: user.fullName, email: user.email, phone: user.phone, role: user.role },
    meta: { token },
  });
};

export const login: AsyncRequestHandler = async (req, res) => {
  const { user, token, refreshToken } = await authService.login(req.body, {
    userAgent: req.get('user-agent'),
    ipAddress: req.ip,
    requestId: req.requestId,
  });
  setAuthCookies(res, token, refreshToken);
  res.status(200).json({
    data: { id: user.id, fullName: user.fullName, email: user.email, phone: user.phone, role: user.role },
    meta: { token },
  });
};

export const refresh: AsyncRequestHandler = async (req, res) => {
  const cookieToken =
    typeof req.cookies?.[REFRESH_COOKIE_NAME] === 'string'
      ? req.cookies[REFRESH_COOKIE_NAME]
      : undefined;
  const bodyToken =
    typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : undefined;
  const { user, token, refreshToken } = await authService.refreshSession(cookieToken ?? bodyToken);
  setAuthCookies(res, token, refreshToken);
  res.status(200).json({
    data: { id: user.id, fullName: user.fullName, email: user.email, phone: user.phone, role: user.role },
    meta: { token },
  });
};

export const logout: AsyncRequestHandler = async (req, res) => {
  const cookieToken =
    typeof req.cookies?.[REFRESH_COOKIE_NAME] === 'string'
      ? req.cookies[REFRESH_COOKIE_NAME]
      : undefined;
  await authService.logoutSession(cookieToken, req.user, req.requestId);
  clearAuthCookies(res);
  res.status(200).json({ data: { ok: true } });
};

export const logoutAll: AsyncRequestHandler = async (req, res) => {
  if (!req.user) {
    throw new HttpError(401, 'UNAUTHORIZED', 'Authentication is required to access this resource.');
  }
  const revokedSessions = await authService.logoutAllSessions(req.user, req.requestId);
  clearAuthCookies(res);
  res.status(200).json({ data: { ok: true, revokedSessions } });
};

export const me: AsyncRequestHandler = async (req, res) => {
  if (!req.user) {
    throw new HttpError(401, 'UNAUTHORIZED', 'Authentication is required to access this resource.');
  }
  const user = await authService.getCurrentUser(req.user.id);
  res.status(200).json({ data: user });
};

export const updateProfile: AsyncRequestHandler = async (req, res) => {
  if (!req.user) {
    throw new HttpError(401, 'UNAUTHORIZED', 'Authentication is required to access this resource.');
  }
  const user = await authService.updateProfile(req.user, req.body, req.requestId);
  res.status(200).json({ data: user });
};

export const changePassword: AsyncRequestHandler = async (req, res) => {
  if (!req.user) {
    throw new HttpError(401, 'UNAUTHORIZED', 'Authentication is required to access this resource.');
  }
  const { user, token, refreshToken } = await authService.changePassword(req.user, req.body, {
    userAgent: req.get('user-agent'),
    ipAddress: req.ip,
    requestId: req.requestId,
  });
  setAuthCookies(res, token, refreshToken);
  res.status(200).json({
    data: { id: user.id, fullName: user.fullName, email: user.email, phone: user.phone, role: user.role },
    meta: { token },
  });
};
