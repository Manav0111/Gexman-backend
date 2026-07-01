import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AuthUser } from '../types/context';

export function generateAccessToken(user: AuthUser): string {
  return jwt.sign(user, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

export function generateRefreshToken(user: AuthUser): string {
  return jwt.sign(user, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

export function verifyAccessToken(token: string): AuthUser {
  return jwt.verify(token, env.JWT_ACCESS_SECRET) as AuthUser;
}

export function verifyRefreshToken(token: string): AuthUser {
  return jwt.verify(token, env.JWT_REFRESH_SECRET) as AuthUser;
}
