export const typeDefs = `#graphql

  # scalar = a custom primitive type. DateTime is not built into GraphQL
  # (only String, Int, Float, Boolean, ID are built-in).
  # We define it here and handle serialization in the resolver (resolvers/index.ts).
  scalar DateTime

  # ─── Enums (unchanged) ──────────────────────────────────────────────────────

  enum Role {
    SUPER_ADMIN
    CLUSTER_MANAGER
    APPROVER
  }

  enum BillStatus {
    PENDING
    UNDER_REVIEW
    APPROVED
    REJECTED
    REDIRECTED
  }

  enum DocumentType {
    IMAGE
    PDF
  }

  enum BillActionType {
    SUBMITTED
    VIEWED
    APPROVED
    REJECTED
    REDIRECTED
  }

  enum NotificationType {
    NEW_BILL
    APPROVED
    REJECTED
    REDIRECTED
  }

  # ─── New enums ───────────────────────────────────────────────────────────────

  # Which company entity this bill belongs to
  enum Company {
    GSG
    GSP
    GSC
  }

  # Priority level — also drives approval routing in the ApprovalMatrix
  enum Urgency {
    NORMAL
    URGENT
  }

  # Whether the bill has been paid or is still pending payment
  enum PaymentStatus {
    PENDING
    COMPLETED
  }

  # Whether the kitchen/location is a GSG-owned site or an external one
  enum LocationType {
    GSG
    EXTERNAL
  }

  # ─── Types ───────────────────────────────────────────────────────────────────

  type User {
    id: ID!
    organisationId: ID!
    name: String!
    phone: String!
    email: String
    role: Role!
    isActive: Boolean!
    createdAt: DateTime!
    assignedKitchens: [Kitchen!]
  }

  # Kitchen now exposes locationType so the frontend can auto-fill it
  # when a CM selects a location on the bill form
  type Kitchen {
    id: ID!
    name: String!
    city: String!
    state: String!
    locationType: LocationType!
    isActive: Boolean!
  }

  # REMOVED: type ExpenseCategory — replaced by the two types below

  # The parent group — e.g. "Facility & Infrastructure", "Employee & HR"
  # A CM first picks a group, which then filters the expense types shown
  type ExpenseCategoryGroup {
    id: ID!
    name: String!
    # The child expense types that belong to this group
    # Lets the frontend do: include: { expenseTypes: true }
    expenseTypes: [ExpenseType!]!
  }

  # The specific expense — e.g. "Diesel", "Electricity Bill", "Salaries & Wages"
  # Always belongs to one ExpenseCategoryGroup via groupId
  type ExpenseType {
    id: ID!
    name: String!
    group: ExpenseCategoryGroup!
  }

  # Bill has the most changes — old 'category' and 'amount' replaced with
  # detailed breakdown fields
  type Bill {
    id: ID!
    clusterManager: User!
    kitchen: Kitchen!

    # Replaces the old single 'category' field
    categoryGroup: ExpenseCategoryGroup!
    expenseType: ExpenseType!

    company: Company!
    invoiceDate: DateTime!
    invoiceNumber: String          # optional — not all invoices have a number
    month: String!                 # "Jun 2026" — which accounting month this belongs to
    vendorName: String!

    # Amount breakdown — replaces the old single 'amount' field
    taxableValue: Float!           # base amount before tax
    gstAmount: Float!              # tax component
    adjustmentAmount: Float        # optional ± correction
    adjustmentReason: String       # required if adjustmentAmount is set
    total: Float!                  # computed server-side: taxable + gst ± adjustment

    urgency: Urgency!
    paymentStatus: PaymentStatus!
    remarks: String

    documentUrl: String!
    documentType: DocumentType!
    status: BillStatus!
    assignedApprover: User         # set when bill is redirected to a specific approver
    approvedBy: User               # auto-filled when an approver approves the bill
    actions: [BillAction!]!
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  # BillAction and Notification unchanged
  type BillAction {
    id: ID!
    action: BillActionType!
    performedBy: User!
    reason: String
    redirectedTo: User
    createdAt: DateTime!
  }

  type Notification {
    id: ID!
    bill: Bill!
    type: NotificationType!
    isRead: Boolean!
    createdAt: DateTime!
  }

  # Auth response — unchanged
  type AuthPayload {
    accessToken: String!
    refreshToken: String!
    user: User!
  }

  # S3 upload URL response — unchanged
  type UploadUrlResult {
    uploadUrl: String!
    objectUrl: String!
  }

  # ─── Queries ─────────────────────────────────────────────────────────────────

  type Query {
    me: User!
    approvers: [User!]!

    # REMOVED: categories — replaced by the two queries below

    # Returns all 7 category groups for the org
    # Frontend uses this to populate the first dropdown on the bill form
    categoryGroups: [ExpenseCategoryGroup!]!

    # Returns expense types filtered by a specific group
    # Frontend calls this after a group is selected to populate the second dropdown
    # groupId argument is required — you always filter by group
    expenseTypes(groupId: ID!): [ExpenseType!]!

    # Bill queries — unchanged
    myBills(status: BillStatus): [Bill!]!
    bill(id: ID!): Bill

    pendingBills: [Bill!]!
    billHistory: [Bill!]!

    myNotifications: [Notification!]!
    unreadNotificationCount: Int!
  }

  # ─── Mutations ───────────────────────────────────────────────────────────────

  type Mutation {
    # Auth — unchanged
    login(phone: String!, pin: String!): AuthPayload!
    logout: Boolean!
    refreshToken(token: String!): AuthPayload!
    updateFcmToken(token: String!): Boolean!

    # S3 upload flow:
    # Step 1 — get a presigned PUT URL + the permanent objectUrl
    getUploadUrl(fileName: String!, contentType: String!): UploadUrlResult!
    # Step 2 — after XHR upload succeeds, call this to make the file publicly viewable
    # This allows the CM to preview the uploaded image/PDF before submitting the bill
    makeDocumentPublic(objectUrl: String!): Boolean!

    # submitBill now takes the expanded input
    submitBill(input: SubmitBillInput!): Bill!

    # Approver actions — unchanged signatures, but approveBill now also
    # sets approvedBy and optionally updates paymentStatus
    approveBill(billId: ID!, remark: String): Bill!
    rejectBill(billId: ID!, reason: String!): Bill!
    redirectBill(billId: ID!, approverId: ID!, reason: String!): Bill!

    markNotificationRead(id: ID!): Boolean!
    markAllNotificationsRead: Boolean!
  }

  # ─── Input types ─────────────────────────────────────────────────────────────

  # input = a complex argument object passed to a mutation.
  # Fields with ! are required. Fields without are optional.
  # total is NOT here — the backend computes it: taxableValue + gstAmount ± adjustmentAmount
  input SubmitBillInput {
    # Location
    kitchenId: ID!

    # Category (both required — group for grouping, type for specific expense)
    categoryGroupId: ID!
    expenseTypeId: ID!

    # Bill identity
    company: Company!
    invoiceDate: DateTime!
    invoiceNumber: String
    month: String!
    vendorName: String!

    # Amount breakdown
    taxableValue: Float!
    gstAmount: Float!
    adjustmentAmount: Float
    adjustmentReason: String

    # Classification
    urgency: Urgency!

    # Document
    documentUrl: String!
    documentType: DocumentType!

    # Optional notes
    remarks: String
  }
`;
