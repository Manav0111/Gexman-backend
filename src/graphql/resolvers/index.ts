import { GraphQLScalarType, Kind } from 'graphql';
import { authResolvers } from './auth';
import { billResolvers } from './bills';
import { userResolvers } from './users';
import { notificationResolvers } from './notifications';
import { Context } from '../../types/context';
import prisma from '../../config/database';

const DateTimeScalar = new GraphQLScalarType({
  name: 'DateTime',
  serialize: (value: unknown) => {
    if (value instanceof Date) return value.toISOString();
    if (typeof value === 'string') return value;
    throw new Error('DateTime can only serialize Date objects or strings');
  },
  parseValue: (value: unknown) => {
    if (typeof value === 'string') return new Date(value);
    throw new Error('DateTime can only parse strings');
  },
  parseLiteral: (ast) => {
    if (ast.kind === Kind.STRING) return new Date(ast.value);
    throw new Error('DateTime can only parse string literals');
  },
});

export const resolvers = {
  DateTime: DateTimeScalar,

  Query: {
    ...authResolvers.Query,
    ...billResolvers.Query,
    ...userResolvers.Query,
    ...notificationResolvers.Query,
  },

  Mutation: {
    ...authResolvers.Mutation,
    ...billResolvers.Mutation,
    ...notificationResolvers.Mutation,
  },

  User: {
    assignedKitchens: async (parent: { id: string; assignedKitchens?: unknown[] }) => {
      if (parent.assignedKitchens !== undefined) {
        return (parent.assignedKitchens as Array<{ kitchen: unknown }>).map((cmk) => cmk.kitchen);
      }
      const assignments = await prisma.clusterManagerKitchen.findMany({
        where: { clusterManagerId: parent.id },
        include: { kitchen: true },
      });
      return assignments.map((a) => a.kitchen);
    },
  },

  Bill: {
    // Prisma stores Decimal fields as a special Decimal.js object, not a plain JS number.
    // GraphQL's Float type needs a plain JS number, so we convert here.
    // This runs every time any query asks for these fields on a Bill.
    taxableValue:    (parent: { taxableValue: unknown })    => Number(parent.taxableValue),
    gstAmount:       (parent: { gstAmount: unknown })       => Number(parent.gstAmount),
    adjustmentAmount:(parent: { adjustmentAmount: unknown }) =>
      parent.adjustmentAmount != null ? Number(parent.adjustmentAmount) : null,
    total:           (parent: { total: unknown })           => Number(parent.total),
  },

  Notification: {
    bill: async (parent: { billId: string; bill?: unknown }, _: unknown, { prisma: db }: Context) => {
      if (parent.bill) return parent.bill;
      return db.bill.findUnique({
        where: { id: parent.billId },
        include: { kitchen: true, categoryGroup: true, expenseType: true, clusterManager: true },
      });
    },
  },
};
