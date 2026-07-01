# GEXMAN Backend

Expenditure Management Platform backend. Express + Apollo Server 5 + Prisma + PostgreSQL (NeonDB). All API is GraphQL except one REST upload endpoint.

## Commands

```bash
npm run dev          # start dev server with hot reload (ts-node-dev)
npm run build        # compile TypeScript → dist/
npm run start        # run compiled dist/index.js (production)
npm run prisma:generate   # regenerate Prisma client after schema changes
npm run prisma:migrate    # apply new migrations (dev)
npm run prisma:studio     # open Prisma Studio at localhost:5555
npm run prisma:seed       # populate DB with demo data
```

## Architecture

```
src/
├── index.ts                        # Express + Apollo Server bootstrap
├── config/
│   ├── env.ts                      # Zod-validated env vars — import from here, never process.env directly
│   └── database.ts                 # Singleton PrismaClient
├── middleware/
│   └── auth.ts                     # JWT bearer token extraction → sets req.user
├── routes/
│   └── upload.ts                   # POST /api/upload/bill-document (Multer + S3)
├── graphql/
│   ├── schema/index.ts             # Full SDL schema (types, queries, mutations)
│   └── resolvers/
│       ├── index.ts                # Merges all resolvers
│       ├── auth/index.ts           # login, refreshToken
│       ├── users/index.ts          # me, categories, approvers (org-scoped)
│       ├── bills/index.ts          # myBills, pendingBills, billHistory, billDetail, submitBill, getUploadUrl, approveBill, rejectBill, redirectBill
│       └── notifications/index.ts  # myNotifications, markNotificationRead
├── services/
│   ├── jwt.service.ts              # signAccessToken, signRefreshToken, verifyToken
│   ├── s3.service.ts               # getPresignedPutUrl → { uploadUrl, objectUrl, key }
│   └── fcm.service.ts              # sendPushNotification (Firebase Admin)
└── types/
    └── context.ts                  # Context { prisma, user: AuthUser | null }
```

## Key Rules

**Auth**: Every resolver calls `requireAuth(context)` or `requireRole(context, Role.X)` at the top. These throw `UNAUTHENTICATED` / `FORBIDDEN` GraphQL errors. Never skip these calls.

**Multi-tenancy**: Every DB query must include `organisationId: context.user.organisationId`. Never query across orgs.

**Schema changes**: Always update `src/graphql/schema/index.ts` SDL + the matching resolver + run `prisma:migrate` + `prisma:generate` together.

**Env vars**: Add new vars to `src/config/env.ts` (Zod schema) AND `.env.example`. Never access `process.env` directly outside `env.ts`.

**S3 uploads**: Use `getPresignedPutUrl()` from `s3.service.ts`. Returns a 5-minute presigned PUT URL and a permanent `objectUrl`. The client uploads directly to S3; the backend only stores `objectUrl`.

**Bill status flow**: `PENDING → UNDER_REVIEW → APPROVED | REJECTED | REDIRECTED`. Viewing a bill auto-transitions PENDING → UNDER_REVIEW. Redirected bills set `assignedApproverId`.

## Data Model (summary)

| Model | Notes |
|---|---|
| Organisation | Root tenant — all data scoped to this |
| User | Roles: SUPER_ADMIN, CLUSTER_MANAGER, APPROVER. Auth via phone + PIN (bcrypt) |
| Kitchen | Belongs to org; assigned to CMs via ClusterManagerKitchen join table |
| ExpenseCategory | Org-scoped (e.g. Urgent, Normal) |
| ApprovalMatrix | Links category → approver(s). Determines who sees a bill |
| Bill | Core entity. Has status, documentUrl, assignedApproverId (for REDIRECTED) |
| BillAction | Immutable audit trail: SUBMITTED / VIEWED / APPROVED / REJECTED / REDIRECTED |
| Notification | Per-user, per-bill, per-event. `isRead` flag |

## Demo Accounts (seeded)

| Role | Name | Phone | PIN |
|---|---|---|---|
| CM | Ravi Kumar | 1011110001 | 1111 |
| CM | Priya Sharma | 1011110002 | 1111 |
| CM | Arjun Nair | 1011110003 | 1111 |
| Approver | Suresh Iyer | 5111110001 | 2222 |
| Approver | Lakshmi Devi | 5111110002 | 2222 |
| Approver | Vinod Patil | 5111110003 | 2222 |

Approval routing: **Urgent** → Suresh + Lakshmi. **Normal** → Lakshmi + Vinod.

## Environment Variables

See `.env.example`. Required keys:
- `DATABASE_URL` — NeonDB PostgreSQL connection string
- `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` — min 32 chars
- `JWT_ACCESS_EXPIRES_IN` / `JWT_REFRESH_EXPIRES_IN` — e.g. `15m` / `7d`
- `AWS_REGION` / `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` / `AWS_S3_BUCKET`
- `FIREBASE_PROJECT_ID` / `FIREBASE_PRIVATE_KEY` / `FIREBASE_CLIENT_EMAIL`

## Tech Stack

- **Runtime**: Node 20, TypeScript 5.5
- **Server**: Express 4, Apollo Server 5, GraphQL 16
- **ORM**: Prisma 5 → PostgreSQL (NeonDB)
- **Auth**: jsonwebtoken 9, bcryptjs
- **Storage**: AWS SDK v3 (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`)
- **Push**: Firebase Admin 12 (FCM)
- **Dev**: ts-node-dev (hot reload)
