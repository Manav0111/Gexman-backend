import { Request } from "express";
import { PrismaClient } from "@prisma/client";
import prisma from "../config/database";
import { verifyAccessToken } from "../services/jwt.service";
import { error } from "console";

export interface AuthUser {
  id: string;
  organisationId: string;
  role: string;
}

export interface Context {
  prisma: PrismaClient;
  user: AuthUser | null;
}

export async function createContext({
  req,
}: {
  req: Request;
}): Promise<Context> {
  const token = req.headers.authorization?.replace("Bearer ", "");
  let user: AuthUser | null = null;

  if (token) {
    try {
      user = verifyAccessToken(token);
    } catch (error) {
      // Invalid or expired token — resolver-level auth guards handle the error
      console.log(error);
    }
  }

  return { prisma, user };
}
