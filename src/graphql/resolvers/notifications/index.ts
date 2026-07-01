import { Context } from '../../../types/context';
import { requireAuth } from '../../../middleware/auth';

export const notificationResolvers = {
  Query: {
    myNotifications: async (_: unknown, __: unknown, context: Context) => {
      requireAuth(context);
      return context.prisma.notification.findMany({
        where: { userId: context.user.id },
        include: {
          bill: {
            include: { kitchen: true, categoryGroup: true, expenseType: true, clusterManager: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });
    },

    unreadNotificationCount: async (_: unknown, __: unknown, context: Context) => {
      requireAuth(context);
      return context.prisma.notification.count({
        where: { userId: context.user.id, isRead: false },
      });
    },
  },

  Mutation: {
    markNotificationRead: async (_: unknown, { id }: { id: string }, context: Context) => {
      requireAuth(context);
      await context.prisma.notification.updateMany({
        where: { id, userId: context.user.id },
        data: { isRead: true },
      });
      return true;
    },

    markAllNotificationsRead: async (_: unknown, __: unknown, context: Context) => {
      requireAuth(context);
      await context.prisma.notification.updateMany({
        where: { userId: context.user.id, isRead: false },
        data: { isRead: true },
      });
      return true;
    },
  },
};
