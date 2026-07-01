import bcrypt from 'bcryptjs';
import { GraphQLError } from 'graphql';
import { Context } from '../../../types/context';
import { requireAuth } from '../../../middleware/auth';
import { generateAccessToken, generateRefreshToken, verifyRefreshToken } from '../../../services/jwt.service';

export const authResolvers = {
  Query: {
    me: async (_: unknown, __: unknown, context: Context) => {
      requireAuth(context);
      const user = await context.prisma.user.findUnique({
        where: { id: context.user.id },
        include: {
          assignedKitchens: { include: { kitchen: true } },
        },
      });
      if (!user) throw new GraphQLError('User not found', { extensions: { code: 'NOT_FOUND' } });
      return user;
    },
  },

  Mutation: {
    login: async (_: unknown, { phone, pin }: { phone: string; pin: string }, { prisma }: Context) => {
      const user = await prisma.user.findUnique({ where: { phone } });

      if (!user || !user.isActive) {
        throw new GraphQLError('Invalid credentials', { extensions: { code: 'UNAUTHENTICATED' } });
      }

      const valid = await bcrypt.compare(pin, user.pin);
      if (!valid) {
        throw new GraphQLError('Invalid credentials', { extensions: { code: 'UNAUTHENTICATED' } });
      }

      const payload = { id: user.id, organisationId: user.organisationId, role: user.role };
      return {
        accessToken: generateAccessToken(payload),
        refreshToken: generateRefreshToken(payload),
        user,
      };
    },

    logout: async (_: unknown, __: unknown, context: Context) => {
      if (!context.user) return true;
      await context.prisma.user.update({
        where: { id: context.user.id },
        data: { fcmToken: null },
      });
      return true;
    },

    refreshToken: async (_: unknown, { token }: { token: string }, { prisma }: Context) => {
      try {
        const payload = verifyRefreshToken(token);
        const user = await prisma.user.findUnique({ where: { id: payload.id } });

        if (!user || !user.isActive) {
          throw new GraphQLError('Invalid token', { extensions: { code: 'UNAUTHENTICATED' } });
        }

        const newPayload = { id: user.id, organisationId: user.organisationId, role: user.role };
        return {
          accessToken: generateAccessToken(newPayload),
          refreshToken: generateRefreshToken(newPayload),
          user,
        };
      } catch {
        throw new GraphQLError('Invalid or expired refresh token', { extensions: { code: 'UNAUTHENTICATED' } });
      }
    },

    updateFcmToken: async (_: unknown, { token }: { token: string }, context: Context) => {
      requireAuth(context);
      await context.prisma.user.update({
        where: { id: context.user.id },
        data: { fcmToken: token },
      });
      return true;
    },
  },
};
