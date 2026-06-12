/**
 * types/index.ts — Shared TypeScript interfaces for all backend DTOs
 *
 * Every interface in this file mirrors a Java DTO / entity from the
 * trackpro-crm-service backend. Keeping them in one place ensures a single
 * source of truth for the entire frontend; if the backend DTO changes, only
 * this file needs to be updated.
 *
 * Organisation:
 *  1. Generic API wrappers  — ApiResponse, PagedResponse
 *  2. Enum string-literal types — CustomerStatus, DealStage, etc.
 *  3. Domain interfaces grouped by entity — Customer, Deal, Conversation, Followup
 *  4. Dashboard aggregates  — DashboardData and its sub-interfaces
 */

// ─────────────────────────────────────────────────────────────────────────────
// 1. Generic API Wrappers
//    All backend endpoints return one of these two shapes.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Standard single-object API response wrapper.
 *
 * @template T - the type of the payload in `data`
 *
 * @example
 * // GET /v1/api/crm/customers/:id  →  ApiResponse<Customer>
 * const { data: customer } = await axios.get<ApiResponse<Customer>>(...)
 */
export interface ApiResponse<T> {
  /** Whether the request succeeded on the backend */
  success: boolean
  /** Human-readable status message (e.g. "Customer created successfully") */
  message: string
  /** The actual payload */
  data: T
  /** ISO-8601 timestamp of when the response was generated */
  timestamp?: string
}

/**
 * Pagination metadata included in every list response.
 * Mirrors Spring's {@code PageImpl} fields.
 */
export interface PageMeta {
  /** Zero-based current page index */
  page: number
  /** Number of records per page */
  size: number
  /** Total number of matching records across all pages */
  totalElements: number
  /** Total number of pages */
  totalPages: number
  /** True if this is the last page */
  last: boolean
}

/**
 * Paginated list API response wrapper.
 * Returned by all list endpoints (customers, deals, activity feed, etc.).
 *
 * @template T - the element type in the `data` array
 */
export interface PagedResponse<T> {
  success: boolean
  message: string
  /** The records for the current page */
  data: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
  last: boolean
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. Enum String-Literal Types
//    TypeScript unions that mirror the Java enums in the backend.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Customer lifecycle stage.
 * Transitions: LEAD → PROSPECT → CUSTOMER  (can also CHURN at any point).
 * Defined in: com.trackpro.crm.enums.CustomerStatus
 */
export type CustomerStatus = 'LEAD' | 'PROSPECT' | 'CUSTOMER' | 'CHURNED'

/**
 * Sales pipeline stage for a Deal.
 * Linear progression: NEW → QUALIFIED → PROPOSAL_SENT → NEGOTIATION → WON/LOST
 * Defined in: com.trackpro.crm.enums.DealStage
 */
export type DealStage =
  | 'NEW'
  | 'QUALIFIED'
  | 'PROPOSAL_SENT'
  | 'NEGOTIATION'
  | 'WON'
  | 'LOST'

/**
 * Channel / medium of a logged conversation.
 * Defined in: com.trackpro.crm.enums.ConversationType
 */
export type ConversationType =
  | 'PHONE_CALL'
  | 'EMAIL'
  | 'MEETING'
  | 'WHATSAPP'
  | 'NOTE'

/**
 * Lifecycle status of a follow-up task.
 * PENDING → COMPLETED (via PATCH .../complete)
 * PENDING → CANCELLED (via PATCH .../cancel)
 * PENDING → MISSED    (set automatically by backend scheduler)
 * Defined in: com.trackpro.crm.enums.FollowupStatus
 */
export type FollowupStatus = 'PENDING' | 'COMPLETED' | 'MISSED' | 'CANCELLED'

// ─────────────────────────────────────────────────────────────────────────────
// 3. Domain Interfaces — Customer
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Full customer record returned by the backend.
 * Mirrors: com.trackpro.crm.dto.response.CustomerResponse
 */
export interface Customer {
  /** UUID primary key */
  id: string
  companyName: string
  email?: string
  phone?: string
  address?: string
  city?: string
  state?: string
  country?: string
  /** Lead source, e.g. WEBSITE, REFERRAL, COLD_CALL */
  source?: string
  /** Current lifecycle status */
  status: CustomerStatus
  industry?: string
  notes?: string
  /** Username or display name of the assigned salesperson */
  assignedTo?: string
  /** ISO-8601 creation timestamp */
  createdAt: string
  /** ISO-8601 last-update timestamp */
  updatedAt: string
  /** Soft-delete flag — true means the record is hidden from normal queries */
  deleted: boolean
}

/**
 * Request body for POST /v1/api/crm/customers (create).
 * Mirrors: com.trackpro.crm.dto.request.CreateCustomerRequest
 * `companyName` is required; all other fields are optional.
 */
export interface CreateCustomerRequest {
  companyName: string
  email?: string
  phone?: string
  address?: string
  city?: string
  state?: string
  country?: string
  /** Defaults to LEAD if not provided */
  status?: CustomerStatus
  source?: string
  industry?: string
  notes?: string
  assignedTo?: string
}

/**
 * Request body for PUT /v1/api/crm/customers/:id (update).
 * All fields are optional — only supplied fields are changed (patch semantics).
 * Mirrors: com.trackpro.crm.dto.request.UpdateCustomerRequest
 */
export interface UpdateCustomerRequest {
  companyName?: string
  email?: string
  phone?: string
  address?: string
  city?: string
  state?: string
  country?: string
  status?: CustomerStatus
  source?: string
  industry?: string
  notes?: string
  assignedTo?: string
}

/**
 * Request body for PATCH /v1/api/crm/customers/:id/status (status transition).
 * Mirrors: com.trackpro.crm.dto.request.TransitionStatusRequest
 */
export interface TransitionStatusRequest {
  /** The target status to move the customer to */
  newStatus: CustomerStatus
  /** Optional human-readable reason recorded in the audit log */
  reason?: string
}

/**
 * Single entry in a customer's status transition audit log.
 * Mirrors: com.trackpro.crm.dto.response.CustomerStatusHistoryResponse
 * Returned by GET /v1/api/crm/customers/:id/status-history
 */
export interface CustomerStatusHistory {
  id: string
  customerId: string
  /** Status before the transition */
  fromStatus: CustomerStatus
  /** Status after the transition */
  toStatus: CustomerStatus
  reason?: string
  /** Name of the user who triggered the transition */
  performedBy?: string
  createdAt: string
}

// ─────────────────────────────────────────────────────────────────────────────
// Domain Interfaces — Deal
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Full deal record returned by the backend.
 * Mirrors: com.trackpro.crm.dto.response.DealResponse
 */
export interface Deal {
  id: string
  /** UUID of the parent customer */
  customerId: string
  /** Denormalised display name of the parent customer (backend-joined) */
  customerName?: string
  contactId?: string
  contactName?: string
  /** Short descriptive title for the deal */
  title: string
  description?: string
  /** Monetary value of the deal */
  dealValue: number
  /** ISO 4217 currency code, default INR */
  currency?: string
  /** Current pipeline stage */
  stage: DealStage
  deviceCount?: number
  planType?: string
  assignedTo?: string
  /** Target close date (YYYY-MM-DD) */
  expectedCloseDate?: string
  /** Actual close date set when stage is transitioned to WON */
  actualCloseDate?: string
  /** Mandatory when stage is LOST */
  lostReason?: string
  notes?: string
  createdAt: string
  updatedAt: string
}

/**
 * Request body for creating or updating a deal.
 * Used by both POST /customers/:id/deals  and  PUT /deals/:id
 * Mirrors: com.trackpro.crm.dto.request.DealRequest
 */
export interface DealRequest {
  title: string
  dealValue: number
  currency?: string
  /** Defaults to NEW if omitted on creation */
  stage?: DealStage
  assignedTo?: string
  /** YYYY-MM-DD format */
  expectedCloseDate?: string
  notes?: string
  contactId?: string
  deviceCount?: number
  planType?: string
}

/**
 * Request body for PATCH /v1/api/crm/deals/:id/stage (stage transition).
 * Mirrors: com.trackpro.crm.dto.request.TransitionStageRequest
 * Note: reason is required when stage === 'LOST'.
 */
export interface TransitionStageRequest {
  stage: DealStage
  reason?: string
  changedBy?: string
}

/**
 * Deal stage change log entry.
 * Mirrors: com.trackpro.crm.dto.response.DealStageHistoryResponse
 */
export interface DealStageHistory {
  id: string
  dealId: string
  oldStage: string
  newStage: string
  reason?: string
  changedBy?: string
  changedAt: string
}

/**
 * One column of the Kanban board, returned by GET /v1/api/crm/deals/pipeline.
 * Contains all deals belonging to a single pipeline stage.
 */
export interface DealPipelineStage {
  stage: DealStage
  /** All deals in this stage */
  deals: Deal[]
  /** Sum of dealValue across all deals in this stage */
  totalValue: number
  /** Number of deals in this stage */
  count: number
}

/**
 * Aggregated sales statistics from GET /v1/api/crm/deals/stats.
 * Mirrors: com.trackpro.crm.dto.response.DealStatsResponse
 */
export interface DealStats {
  totalDeals: number
  openDeals: number
  wonDeals: number
  lostDeals: number
  totalPipelineValue: number
  wonRevenue: number
  winRate: number
  avgDealValue: number
  avgDealCycleDays?: number
  totalDevicesSold?: number
  monthlySales?: Record<string, number>
}

// ─────────────────────────────────────────────────────────────────────────────
// Domain Interfaces — Conversation
// ─────────────────────────────────────────────────────────────────────────────

/**
 * A logged interaction with a customer (call, email, meeting, etc.).
 * Mirrors: com.trackpro.crm.dto.response.ConversationResponse
 */
export interface Conversation {
  id: string
  customerId: string
  customerName?: string
  contactId?: string
  contactName?: string
  /** Channel / medium of the interaction */
  type: ConversationType
  /** Brief subject of the conversation */
  subject?: string
  /** What was discussed? Key points, decisions, action items... */
  notes: string
  /** Name of the person who had the conversation */
  loggedBy: string
  /** ISO-8601 date-time when the conversation actually happened (defaults to now) */
  conversationAt: string
  /** Duration in minutes (only applicable for PHONE_CALL and MEETING) */
  durationMins?: number
  createdAt: string
  updatedAt: string
}

/**
 * Request body for creating or updating a conversation.
 * Mirrors: com.trackpro.crm.dto.request.ConversationRequest
 */
export interface ConversationRequest {
  contactId?: string
  type: ConversationType
  subject?: string
  notes: string
  loggedBy: string
  /** ISO-8601 date-time; defaults to now() on the backend if omitted */
  conversationAt?: string
  durationMins?: number
}

// ─────────────────────────────────────────────────────────────────────────────
// Domain Interfaces — Follow-up
// ─────────────────────────────────────────────────────────────────────────────

export type FollowupType = 'CALL' | 'EMAIL' | 'MEETING' | 'DEMO' | 'VISIT' | 'OTHER'

/**
 * A scheduled follow-up task linked to a customer.
 * Mirrors: com.trackpro.crm.dto.response.FollowupResponse
 */
export interface Followup {
  id: string
  customerId: string
  customerName?: string
  contactId?: string
  contactName?: string
  dealId?: string
  type: FollowupType
  subject: string
  notes?: string
  assignedTo: string
  status: FollowupStatus
  scheduledAt: string
  completedAt?: string
  createdAt: string
  updatedAt: string
  isOverdue: boolean
}

/**
 * Request body for creating or updating a follow-up.
 * Mirrors: com.trackpro.crm.dto.request.FollowupRequest
 */
export interface FollowupRequest {
  contactId?: string
  dealId?: string
  type: FollowupType
  subject: string
  notes?: string
  assignedTo: string
  scheduledAt: string
}

// ─────────────────────────────────────────────────────────────────────────────
// Dashboard Aggregate Interfaces
//    Returned by GET /v1/api/crm/dashboard
//    Mirrors: com.trackpro.crm.dto.response.DashboardDataResponse
// ─────────────────────────────────────────────────────────────────────────────

/** Customer KPI section of the dashboard */
export interface CustomerDashboard {
  /** Total non-deleted customers */
  total: number
  /** Count of customers for each status (LEAD, PROSPECT, CUSTOMER, CHURNED) */
  byStatus: Record<CustomerStatus, number>
  newThisMonth: number
}

/** Conversation KPI section of the dashboard */
export interface ConversationDashboard {
  totalThisMonth: number
  /** Count of conversations for each type (PHONE_CALL, EMAIL, etc.) */
  byType: Record<ConversationType, number>
}

/** Follow-up KPI section of the dashboard */
export interface FollowupDashboard {
  pendingTotal: number
  overdueCount: number
  todayCount: number
  upcomingWeek: number
}

/** Deal KPI section of the dashboard */
export interface DealDashboard {
  openCount: number
  openValue: number
  wonThisMonth: number
  wonValueThisMonth: number
  lostThisMonth: number
}

/**
 * Root dashboard response combining all four KPI sections.
 * Mirrors: com.trackpro.crm.dto.response.DashboardDataResponse
 */
export interface DashboardData {
  customers: CustomerDashboard
  conversations: ConversationDashboard
  followups: FollowupDashboard
  deals: DealDashboard
}

/**
 * A single event entry in the global activity feed.
 * Returned (paginated) by GET /v1/api/crm/dashboard/activity
 * Mirrors: com.trackpro.crm.dto.response.ActivityFeedEntry
 */
export interface ActivityFeedEntry {
  /** UUID of this activity record */
  id: string
  /** Source entity type: CUSTOMER, DEAL, CONVERSATION, FOLLOWUP, etc. */
  entityType: string
  /** UUID of the entity that changed */
  entityId: string
  /** Action label: CREATED, UPDATED, COMPLETED, WON, LOST, etc. */
  action: string
  /** Human-readable description of the event */
  description: string
  /** Name of the user who triggered the event */
  performedBy?: string
  /** UUID of the related customer (for cross-entity linking) */
  customerId?: string
  /** Display name of the related customer */
  customerName?: string
  /** ISO-8601 timestamp when the event occurred */
  occurredAt: string
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. Domain Interfaces — Contact
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Standard customer contact record returned by the backend.
 * Mirrors: com.trackpro.crm.dto.response.ContactResponse
 */
export interface Contact {
  id: string
  customerId: string
  firstName: string
  lastName?: string
  email?: string
  phone?: string
  designation?: string
  isPrimary: boolean
  notes?: string
  createdAt: string
  updatedAt: string
}

/**
 * Request body for creating or updating a customer contact.
 * Mirrors: com.trackpro.crm.dto.request.ContactRequest
 */
export interface ContactRequest {
  firstName: string
  lastName?: string
  email?: string
  phone?: string
  designation?: string
  isPrimary?: boolean
  notes?: string
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. Unified Customer Timeline Entry
// ─────────────────────────────────────────────────────────────────────────────

/**
 * View DTO representing a single activity event in a customer's unified timeline.
 * Mirrors: com.trackpro.crm.dto.response.TimelineEntry
 */
export interface TimelineEntry {
  id: string
  /** category of the event: CONVERSATION, STATUS_CHANGE, FOLLOW_UP, DEAL_UPDATE */
  type: 'CONVERSATION' | 'STATUS_CHANGE' | 'FOLLOW_UP' | 'DEAL_UPDATE'
  /** specific subtype (e.g. PHONE_CALL, EMAIL, deal stage, status name) */
  subType?: string
  title: string
  description?: string
  performedBy?: string
  occurredAt: string
}
