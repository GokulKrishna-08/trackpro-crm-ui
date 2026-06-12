/**
 * api/dashboardApi.ts — HTTP client functions for the Dashboard REST API.
 *
 * Base URL: /v1/api/crm/dashboard
 *
 * The dashboard API exposes two read-only endpoints:
 *  1. Summary metrics  — a single object aggregating KPIs across all entities
 *  2. Activity feed    — a paginated chronological log of CRM events
 *
 * Both are used by {@link DashboardPage} and refreshed automatically by
 * React Query on mount (staleTime = 2 minutes).
 *
 * Corresponding backend controller: com.trackpro.crm.controller.DashboardController
 * Corresponding backend services:
 *   com.trackpro.crm.service.DashboardService         (TRAC-119)
 *   com.trackpro.crm.service.DashboardActivityService (TRAC-120)
 */

import axiosInstance from './axiosInstance'
import type {
  ApiResponse,
  PagedResponse,
  DashboardData,
  ActivityFeedEntry,
} from '../types'

/**
 * Fetch the unified CRM dashboard summary metrics.
 *
 * Maps to: GET /v1/api/crm/dashboard
 *
 * Returns a single {@link DashboardData} object composed of four sub-sections:
 *  - customers   → total count and breakdown by status
 *  - deals       → open count, open value, won-this-month count and value
 *  - followups   → pending, completed, overdue counts
 *  - conversations → total count and breakdown by type
 *
 * This is a cheap read — the backend pre-aggregates these counts with JPQL
 * queries rather than loading full entity lists.
 *
 * @returns DashboardData aggregated KPI object
 */
export const getDashboardSummary = async (): Promise<DashboardData> => {
  const { data } = await axiosInstance.get<ApiResponse<DashboardData>>(
    '/v1/api/crm/dashboard'
  )
  return data.data
}

/**
 * Fetch a paginated list of global CRM activity events.
 *
 * Maps to: GET /v1/api/crm/dashboard/activity
 *
 * The feed is a chronological (newest first) log of all significant CRM events:
 *  - Customer status transitions
 *  - Deal stage transitions (including WON / LOST)
 *  - New conversations logged
 *  - Follow-ups created / completed / cancelled
 *
 * Used by the Live Activity Feed on the Dashboard page.
 *
 * @param params.performedBy - Optional filter: only show events by this username
 * @param params.page        - Zero-based page index (default 0)
 * @param params.size        - Records per page (default 20, max 100)
 * @returns PagedResponse<ActivityFeedEntry> with the event list and pagination info
 */
export const getDashboardActivity = async (params?: {
  performedBy?: string
  page?: number
  size?: number
}): Promise<PagedResponse<ActivityFeedEntry>> => {
  const { data } = await axiosInstance.get<PagedResponse<ActivityFeedEntry>>(
    '/v1/api/crm/dashboard/activity',
    { params }
  )
  return data
}
