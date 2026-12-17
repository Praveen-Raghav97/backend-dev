import type { Request, Response } from "express";
import { env } from "../../config/env.js";
import { parseDurationToMs } from "../../lib/jwt.js";
import { getRequestMeta } from "../../utils/request-meta.js";
import { authService } from "./auth.service.js";
import type {
  ChangePasswordInput,
  LoginInput,
  RegisterInput,
  UpdateProfileInput,
} from "./auth.types.js";

const REFRESH_COOKIE_NAME = "refreshToken";

function setRefreshCookie(res: Response, refreshToken: string): void {
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: "lax",
    path: "/api/auth",
    maxAge: parseDurationToMs(env.JWT_REFRESH_EXPIRES_IN),
  });
}

function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: "lax",
    path: "/api/auth",
  });
}

export const register = async (req: Request, res: Response): Promise<void> => {
  const input = req.body as RegisterInput;
  const result = await authService.register(input, getRequestMeta(req));

  setRefreshCookie(res, result.tokens.refreshToken);

  res.status(201).json({
    success: true,
    data: result,
  });
};

export const login = async (req: Request, res: Response): Promise<void> => {
  const input = req.body as LoginInput;
  const result = await authService.login(input, getRequestMeta(req));

  setRefreshCookie(res, result.tokens.refreshToken);

  res.status(200).json({
    success: true,
    data: result,
  });
};

export const refresh = async (req: Request, res: Response): Promise<void> => {
  const rawToken =
    (req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined) ??
    (req.body?.refreshToken as string | undefined) ??
    "";

  const result = await authService.refresh(rawToken, getRequestMeta(req));

  setRefreshCookie(res, result.tokens.refreshToken);

  res.status(200).json({
    success: true,
    data: result,
  });
};

export const logout = async (req: Request, res: Response): Promise<void> => {
  const rawToken =
    (req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined) ??
    (req.body?.refreshToken as string | undefined);

  await authService.logout(rawToken);
  clearRefreshCookie(res);

  res.status(200).json({
    success: true,
    message: "Logged out successfully",
  });
};

export const getMe = async (req: Request, res: Response): Promise<void> => {
  const result = await authService.getMe(req.auth!.userId);

  res.status(200).json({
    success: true,
    data: result,
  });
};

export const updateProfile = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const input = req.body as UpdateProfileInput;
  const user = await authService.updateProfile(req.auth!.userId, input);

  res.status(200).json({
    success: true,
    data: { user },
  });
};

export const changePassword = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const input = req.body as ChangePasswordInput;
  const result = await authService.changePassword(
    req.auth!.userId,
    input,
    getRequestMeta(req),
  );

  setRefreshCookie(res, result.tokens.refreshToken);

  res.status(200).json({
    success: true,
    data: result,
  });
};
