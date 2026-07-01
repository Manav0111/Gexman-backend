import { GraphQLError } from 'graphql';
import { Context, AuthUser } from '../types/context';

export function requireAuth(context: Context): asserts context is Context & { user: AuthUser } {
  if (!context.user) {
    throw new GraphQLError('Not authenticated', {
      extensions: { code: 'UNAUTHENTICATED' },
    });
  }
}

export function requireRole(context: Context, ...roles: string[]): asserts context is Context & { user: AuthUser } {
  requireAuth(context);
  if (!roles.includes(context.user.role)) {
    throw new GraphQLError('Not authorized', {
      extensions: { code: 'FORBIDDEN' },
    });
  }
}
