import { GraphQLError } from 'graphql';
import { BillStatus, BillActionType, NotificationType, Role, Prisma } from '@prisma/client';
import { Context } from '../../../types/context';
import { requireAuth, requireRole } from '../../../middleware/auth';
import { sendPushNotification } from '../../../services/fcm.service';
import { getPresignedPutUrl, setObjectPublicRead } from '../../../services/s3.service';

// BILL_INCLUDE defines which related tables Prisma joins when fetching a bill.
// 'category' removed (table dropped). Added: categoryGroup, expenseType, approvedBy.
const BILL_INCLUDE = {
  kitchen: true,
  categoryGroup: true,
  expenseType: true,
  clusterManager: true,
  assignedApprover: true,
  approvedBy: true,
  actions: {
    include: { performedBy: true, redirectedTo: true },
    orderBy: { createdAt: 'asc' as const },
  },
} satisfies Prisma.BillInclude;

type BillWithRelations = Prisma.BillGetPayload<{ include: typeof BILL_INCLUDE }>;

// Checks if this approver is allowed to act on the given bill.
// For REDIRECTED bills: only the specifically assigned approver can act.
// For all others: the approver must be in the ApprovalMatrix for this bill's urgency level.
async function assertApproverAccess(
  approverId: string,
  bill: BillWithRelations,
  prisma: Context['prisma'],
): Promise<void> {
  if (bill.status === BillStatus.REDIRECTED) {
    if (bill.assignedApproverId !== approverId) {
      throw new GraphQLError('This bill is assigned to another approver', { extensions: { code: 'FORBIDDEN' } });
    }
    return;
  }
  // Changed from categoryId to urgency — routing is now based on the bill's urgency level
  const matrixEntry = await prisma.approvalMatrix.findFirst({
    where: { urgency: bill.urgency, approverId },
  });
  if (!matrixEntry) {
    throw new GraphQLError('You are not authorized to act on this bill', { extensions: { code: 'FORBIDDEN' } });
  }
}

export const billResolvers = {
  Query: {
    myBills: async (_: unknown, { status }: { status?: BillStatus }, context: Context) => {
      requireRole(context, Role.CLUSTER_MANAGER);
      return context.prisma.bill.findMany({
        where: {
          clusterManagerId: context.user.id,
          ...(status && { status }),
        },
        include: BILL_INCLUDE,
        orderBy: { createdAt: 'desc' },
      });
    },

    bill: async (_: unknown, { id }: { id: string }, context: Context) => {
      requireAuth(context);

      const bill = await context.prisma.bill.findUnique({
        where: { id },
        include: BILL_INCLUDE,
      });

      if (!bill) throw new GraphQLError('Bill not found', { extensions: { code: 'NOT_FOUND' } });

      if (context.user.role === Role.APPROVER && bill.status === BillStatus.PENDING) {
        await context.prisma.$transaction([
          context.prisma.bill.update({ where: { id }, data: { status: BillStatus.UNDER_REVIEW } }),
          context.prisma.billAction.create({
            data: { billId: id, action: BillActionType.VIEWED, performedById: context.user.id },
          }),
        ]);
        bill.status = BillStatus.UNDER_REVIEW;
      }

      return bill;
    },

    pendingBills: async (_: unknown, __: unknown, context: Context) => {
      requireRole(context, Role.APPROVER);

      // Find which urgency levels this approver handles (NORMAL, URGENT, or both)
      const matrixEntries = await context.prisma.approvalMatrix.findMany({
        where: { approverId: context.user.id },
        select: { urgency: true },
      });
      const urgencies = matrixEntries.map((e) => e.urgency);

      return context.prisma.bill.findMany({
        where: {
          OR: [
            {
              // Bills whose urgency matches this approver's matrix entries
              urgency: { in: urgencies },
              status: { in: [BillStatus.PENDING, BillStatus.UNDER_REVIEW] },
            },
            {
              // Bills specifically redirected to this approver
              assignedApproverId: context.user.id,
              status: BillStatus.REDIRECTED,
            },
          ],
        },
        include: BILL_INCLUDE,
        orderBy: { createdAt: 'asc' },
      });
    },

    billHistory: async (_: unknown, __: unknown, context: Context) => {
      requireRole(context, Role.APPROVER);

      const actioned = await context.prisma.billAction.findMany({
        where: {
          performedById: context.user.id,
          action: { in: [BillActionType.APPROVED, BillActionType.REJECTED, BillActionType.REDIRECTED] },
        },
        select: { billId: true },
        distinct: ['billId'],
      });
      const billIds = actioned.map((a) => a.billId);

      return context.prisma.bill.findMany({
        where: { id: { in: billIds } },
        include: BILL_INCLUDE,
        orderBy: { updatedAt: 'desc' },
      });
    },
  },

  Mutation: {
    getUploadUrl: async (
      _: unknown,
      { fileName, contentType }: { fileName: string; contentType: string },
      context: Context,
    ) => {
      requireRole(context, Role.CLUSTER_MANAGER);
      const { uploadUrl, objectUrl } = await getPresignedPutUrl(fileName, contentType);
      return { uploadUrl, objectUrl };
    },

    // Called immediately after the XHR upload to S3 succeeds.
    // Sets public-read ACL so the CM can preview the file before filling
    // in the rest of the bill form and submitting.
    makeDocumentPublic: async (
      _: unknown,
      { objectUrl }: { objectUrl: string },
      context: Context,
    ) => {
      requireRole(context, Role.CLUSTER_MANAGER);
      await setObjectPublicRead(objectUrl);
      return true;
    },

    submitBill: async (
      _: unknown,
      {
        input,
      }: {
        input: {
          kitchenId: string;
          categoryGroupId: string;
          expenseTypeId: string;
          company: 'GSG' | 'GSP' | 'GSC';
          invoiceDate: string;
          invoiceNumber?: string;
          month: string;
          vendorName: string;
          taxableValue: number;
          gstAmount: number;
          adjustmentAmount?: number;
          adjustmentReason?: string;
          urgency: 'NORMAL' | 'URGENT';
          remarks?: string;
          documentUrl: string;
          documentType: 'IMAGE' | 'PDF';
        };
      },
      context: Context,
    ) => {
      requireRole(context, Role.CLUSTER_MANAGER);

      // Verify this CM is assigned to the selected kitchen
      const assignment = await context.prisma.clusterManagerKitchen.findFirst({
        where: { clusterManagerId: context.user.id, kitchenId: input.kitchenId },
      });
      if (!assignment) {
        throw new GraphQLError('Kitchen not assigned to you', { extensions: { code: 'FORBIDDEN' } });
      }

      // Find approvers for this bill's urgency level — used for notifications
      const matrixEntries = await context.prisma.approvalMatrix.findMany({
        where: { urgency: input.urgency },
        include: { approver: true },
      });

      // Compute total server-side — never trust the client to send it
      const total = input.taxableValue + input.gstAmount + (input.adjustmentAmount ?? 0);

      const bill = await context.prisma.$transaction(async (tx) => {
        const newBill = await tx.bill.create({
          data: {
            organisationId: context.user.organisationId,
            clusterManagerId: context.user.id,
            kitchenId: input.kitchenId,
            categoryGroupId: input.categoryGroupId,
            expenseTypeId: input.expenseTypeId,
            company: input.company,
            invoiceDate: new Date(input.invoiceDate),
            invoiceNumber: input.invoiceNumber,
            month: input.month,
            vendorName: input.vendorName,
            taxableValue: input.taxableValue,
            gstAmount: input.gstAmount,
            adjustmentAmount: input.adjustmentAmount,
            adjustmentReason: input.adjustmentReason,
            total,
            urgency: input.urgency,
            remarks: input.remarks,
            documentUrl: input.documentUrl,
            documentType: input.documentType,
            status: BillStatus.PENDING,
          },
          include: BILL_INCLUDE,
        });

        await tx.billAction.create({
          data: { billId: newBill.id, action: BillActionType.SUBMITTED, performedById: context.user.id },
        });

        if (matrixEntries.length > 0) {
          await tx.notification.createMany({
            data: matrixEntries.map((entry) => ({
              organisationId: context.user.organisationId,
              userId: entry.approverId,
              billId: newBill.id,
              type: NotificationType.NEW_BILL,
            })),
          });
        }

        return newBill;
      });

      for (const entry of matrixEntries) {
        if (entry.approver.fcmToken) {
          sendPushNotification(entry.approver.fcmToken, {
            title: 'New Bill Submitted',
            body: `A new ${bill.expenseType.name} bill of ₹${Number(bill.total)} requires your review`,
          }).catch(() => {});
        }
      }

      return bill;
    },

    approveBill: async (_: unknown, { billId, remark }: { billId: string; remark?: string }, context: Context) => {
      requireRole(context, Role.APPROVER);

      const bill = await context.prisma.bill.findUnique({
        where: { id: billId },
        include: BILL_INCLUDE,
      });

      if (!bill) throw new GraphQLError('Bill not found', { extensions: { code: 'NOT_FOUND' } });
      if (bill.status === BillStatus.APPROVED || bill.status === BillStatus.REJECTED) {
        throw new GraphQLError('Bill is already finalized', { extensions: { code: 'BAD_REQUEST' } });
      }

      await assertApproverAccess(context.user.id, bill, context.prisma);

      const updatedBill = await context.prisma.$transaction(async (tx) => {
        const updated = await tx.bill.update({
          where: { id: billId },
          // approvedById records who approved — used in the Bill detail screen
          data: { status: BillStatus.APPROVED, assignedApproverId: null, approvedById: context.user.id },
          include: BILL_INCLUDE,
        });
        await tx.billAction.create({
          data: { billId, action: BillActionType.APPROVED, performedById: context.user.id, reason: remark },
        });
        await tx.notification.create({
          data: {
            organisationId: bill.organisationId,
            userId: bill.clusterManagerId,
            billId,
            type: NotificationType.APPROVED,
          },
        });
        return updated;
      });

      if (bill.clusterManager.fcmToken) {
        sendPushNotification(bill.clusterManager.fcmToken, {
          title: 'Bill Approved',
          body: `Your ${bill.expenseType.name} bill of ₹${Number(bill.total)} has been approved`,
        }).catch(() => {});
      }

      return updatedBill;
    },

    rejectBill: async (_: unknown, { billId, reason }: { billId: string; reason: string }, context: Context) => {
      requireRole(context, Role.APPROVER);

      const bill = await context.prisma.bill.findUnique({
        where: { id: billId },
        include: BILL_INCLUDE,
      });

      if (!bill) throw new GraphQLError('Bill not found', { extensions: { code: 'NOT_FOUND' } });
      if (bill.status === BillStatus.APPROVED || bill.status === BillStatus.REJECTED) {
        throw new GraphQLError('Bill is already finalized', { extensions: { code: 'BAD_REQUEST' } });
      }

      await assertApproverAccess(context.user.id, bill, context.prisma);

      const updatedBill = await context.prisma.$transaction(async (tx) => {
        const updated = await tx.bill.update({
          where: { id: billId },
          data: { status: BillStatus.REJECTED, assignedApproverId: null },
          include: BILL_INCLUDE,
        });
        await tx.billAction.create({
          data: { billId, action: BillActionType.REJECTED, performedById: context.user.id, reason },
        });
        await tx.notification.create({
          data: {
            organisationId: bill.organisationId,
            userId: bill.clusterManagerId,
            billId,
            type: NotificationType.REJECTED,
          },
        });
        return updated;
      });

      if (bill.clusterManager.fcmToken) {
        sendPushNotification(bill.clusterManager.fcmToken, {
          title: 'Bill Rejected',
          body: `Your ${bill.expenseType.name} bill of ₹${Number(bill.total)} has been rejected`,
        }).catch(() => {});
      }

      return updatedBill;
    },

    redirectBill: async (
      _: unknown,
      { billId, approverId, reason }: { billId: string; approverId: string; reason: string },
      context: Context,
    ) => {
      requireRole(context, Role.APPROVER);

      if (approverId === context.user.id) {
        throw new GraphQLError('Cannot redirect to yourself', { extensions: { code: 'BAD_REQUEST' } });
      }

      const [bill, targetApprover] = await Promise.all([
        context.prisma.bill.findUnique({ where: { id: billId }, include: BILL_INCLUDE }),
        context.prisma.user.findUnique({ where: { id: approverId } }),
      ]);

      if (!bill) throw new GraphQLError('Bill not found', { extensions: { code: 'NOT_FOUND' } });
      if (!targetApprover || targetApprover.role !== Role.APPROVER || !targetApprover.isActive) {
        throw new GraphQLError('Invalid target approver', { extensions: { code: 'BAD_REQUEST' } });
      }
      if (bill.status === BillStatus.APPROVED || bill.status === BillStatus.REJECTED) {
        throw new GraphQLError('Bill is already finalized', { extensions: { code: 'BAD_REQUEST' } });
      }

      await assertApproverAccess(context.user.id, bill, context.prisma);

      const updatedBill = await context.prisma.$transaction(async (tx) => {
        const updated = await tx.bill.update({
          where: { id: billId },
          data: { status: BillStatus.REDIRECTED, assignedApproverId: approverId },
          include: BILL_INCLUDE,
        });
        await tx.billAction.create({
          data: {
            billId,
            action: BillActionType.REDIRECTED,
            performedById: context.user.id,
            reason,
            redirectedToId: approverId,
          },
        });
        await tx.notification.createMany({
          data: [
            {
              organisationId: bill.organisationId,
              userId: bill.clusterManagerId,
              billId,
              type: NotificationType.REDIRECTED,
            },
            {
              organisationId: bill.organisationId,
              userId: approverId,
              billId,
              type: NotificationType.REDIRECTED,
            },
          ],
        });
        return updated;
      });

      if (targetApprover.fcmToken) {
        sendPushNotification(targetApprover.fcmToken, {
          title: 'Bill Redirected to You',
          body: `A ${bill.expenseType.name} bill of ₹${Number(bill.total)} has been redirected to you for review`,
        }).catch(() => {});
      }

      if (bill.clusterManager.fcmToken) {
        sendPushNotification(bill.clusterManager.fcmToken, {
          title: 'Bill Redirected',
          body: `Your ${bill.expenseType.name} bill of ₹${Number(bill.total)} has been redirected to another approver`,
        }).catch(() => {});
      }

      return updatedBill;
    },
  },
};
