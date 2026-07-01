import { Role } from '@prisma/client';
import { Context } from '../../../types/context';
import { requireAuth } from '../../../middleware/auth';

export const userResolvers = {
  Query: {
    approvers: async (_: unknown, __: unknown, context: Context) => {
      requireAuth(context);
      return context.prisma.user.findMany({
        where: {
          organisationId: context.user.organisationId,
          role: Role.APPROVER,
          isActive: true,
          NOT: { id: context.user.id },
        },
        orderBy: { name: 'asc' },
      });
    },

    // Returns all 7 category groups for this org.
    // Frontend uses this to populate the first (group) dropdown on the bill form.
    categoryGroups: async (_: unknown, __: unknown, context: Context) => {
      requireAuth(context);
      return context.prisma.expenseCategoryGroup.findMany({
        where: { organisationId: context.user.organisationId },
        orderBy: { name: 'asc' },
      });
    },

    // Returns only the expense types that belong to the given group.
    // groupId is required — you always filter by group, never fetch all 44 types at once.
    // Frontend calls this after a group is selected to populate the second dropdown.
    expenseTypes: async (_: unknown, { groupId }: { groupId: string }, context: Context) => {
      requireAuth(context);
      return context.prisma.expenseType.findMany({
        where: {
          organisationId: context.user.organisationId,
          groupId,
        },
        orderBy: { name: 'asc' },
      });
    },
  },
};
