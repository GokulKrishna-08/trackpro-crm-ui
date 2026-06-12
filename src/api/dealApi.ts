/**
 * api/dealApi.ts — HTTP client functions for the Deal REST API.
 *
 * Base URL: /v1/api/crm/deals  (and /v1/api/crm/customers/:id/deals for creation)
 *
 * All functions use the shared {@link axiosInstance} and unwrap the
 * {@link ApiResponse} / {@link PagedResponse} envelope so callers receive
 * domain objects directly.
 *
 * Corresponding backend controller: com.trackpro.crm.controller.DealController
 *
 * Key design decisions:
 *  - Deals are CREATED under a customer (/customers/:customerId/deals)
 *  - Deals are READ/UPDATED/DELETED at the top-level (/deals/:id)
 *  - Stage transitions are a dedicated PATCH endpoint (not part of a normal PUT)
 *  - Pipeline and stats are read-only analytics endpoints
 */

import axiosInstance from './axiosInstance'
import type {
  ApiResponse,
  PagedResponse,
  Deal,
  DealRequest,
  TransitionStageRequest,
  DealPipelineStage,
  DealStats,
  DealStageHistory,
  Followup,
} from '../types'

/**
 * Fetch a paginated list of deals with optional filters.
 *
 * Maps to: GET /v1/api/crm/deals
 * Results are sorted by createdAt descending by default.
 *
 * @param params.stage      - Filter by DealStage string (e.g. "NEW", "WON")
 * @param params.assignedTo - Filter by salesperson name
 * @param params.page       - Zero-based page index (default 0)
 * @param params.size       - Records per page (default 20, max 100)
 * @returns Paginated list of Deal records
 */
export const listDeals = async (params: {
  stage?: string
  assignedTo?: string
  page?: number
  size?: number
}): Promise<PagedResponse<Deal>> => {
  const { data } = await axiosInstance.get('/v1/api/crm/deals', { params })
  return data
}

/**
 * Fetch a single deal by UUID.
 *
 * Maps to: GET /v1/api/crm/deals/:id
 *
 * @param id - UUID of the deal
 * @returns The full Deal record
 * @throws 404 if the deal does not exist
 */
export const getDealById = async (id: string): Promise<Deal> => {
  const { data } = await axiosInstance.get<ApiResponse<Deal>>(
    `/v1/api/crm/deals/${id}`
  )
  return data.data
}

/**
 * Create a new deal under a specific customer.
 *
 * Maps to: POST /v1/api/crm/customers/:customerId/deals
 * Returns HTTP 201 Created on the backend.
 *
 * @param customerId - UUID of the parent Customer; the deal is linked to them
 * @param body       - Deal creation payload (title + dealValue required)
 * @returns The newly created Deal record (stage defaults to NEW)
 * @throws 404 if the customer does not exist
 * @throws 400 if validation fails (e.g. negative dealValue)
 */
export const createDeal = async (
  customerId: string,
  body: DealRequest
): Promise<Deal> => {
  const { data } = await axiosInstance.post<ApiResponse<Deal>>(
    `/v1/api/crm/customers/${customerId}/deals`,
    body
  )
  return data.data
}

/**
 * Update a deal's editable fields.
 *
 * Maps to: PUT /v1/api/crm/deals/:id
 * Note: stage transitions should use {@link transitionDealStage} instead of
 * this endpoint, because stage changes trigger business rules (e.g. WON
 * upgrades the customer status, LOST requires a lostReason).
 *
 * @param id   - UUID of the deal
 * @param body - Fields to update
 * @returns The updated Deal record
 * @throws 404 if the deal does not exist
 */
export const updateDeal = async (
  id: string,
  body: DealRequest
): Promise<Deal> => {
  const { data } = await axiosInstance.put<ApiResponse<Deal>>(
    `/v1/api/crm/deals/${id}`,
    body
  )
  return data.data
}

/**
 * Transition a deal to the next pipeline stage.
 *
 * Maps to: PATCH /v1/api/crm/deals/:id/stage
 *
 * Business rules enforced by the backend:
 *  - `lostReason` is REQUIRED when newStage === 'LOST'
 *  - Moving to 'WON' automatically upgrades the parent customer's status to CUSTOMER
 *  - Stage changes are logged in the DealStageHistory audit table
 *
 * @param id   - UUID of the deal
 * @param body - { newStage, lostReason? }
 * @returns The updated Deal record (stage + actualCloseDate are updated)
 * @throws 400 if lostReason is missing when transitioning to LOST
 * @throws 404 if the deal does not exist
 */
export const transitionDealStage = async (
  id: string,
  body: TransitionStageRequest
): Promise<Deal> => {
  const { data } = await axiosInstance.patch<ApiResponse<Deal>>(
    `/v1/api/crm/deals/${id}/stage`,
    body
  )
  return data.data
}

/**
 * Fetch the Kanban board payload grouped by pipeline stage.
 *
 * Maps to: GET /v1/api/crm/deals/pipeline
 *
 * Returns one {@link DealPipelineStage} object per stage, each containing
 * all matching deals plus aggregated totals (count, totalValue).
 *
 * @param params.assignedTo - Optional filter — only include deals for this salesperson
 * @param params.customerId - Optional filter — only include deals for this customer
 * @returns Array of DealPipelineStage (one per stage, including empty stages)
 */
export const getDealPipeline = async (params?: {
  assignedTo?: string
  customerId?: string
}): Promise<DealPipelineStage[]> => {
  const { data } = await axiosInstance.get<ApiResponse<DealPipelineStage[]>>(
    '/v1/api/crm/deals/pipeline',
    { params }
  )
  return data.data
}

/**
 * Fetch aggregated sales statistics and performance metrics.
 *
 * Maps to: GET /v1/api/crm/deals/stats
 *
 * Includes: total/open/won/lost counts, revenue figures, win rate,
 * average deal value, and an optional month-keyed revenue breakdown.
 *
 * @param params.assignedTo - Optional filter by salesperson
 * @param params.fromDate   - Optional start date filter (YYYY-MM-DD)
 * @param params.toDate     - Optional end date filter (YYYY-MM-DD)
 * @returns DealStats aggregate object
 */
export const getDealStats = async (params?: {
  assignedTo?: string
  fromDate?: string
  toDate?: string
}): Promise<DealStats> => {
  const { data } = await axiosInstance.get<ApiResponse<DealStats>>(
    '/v1/api/crm/deals/stats',
    { params }
  )
  return data.data
}

/**
 * Fetch stage history timeline for a specific deal.
 * Maps to: GET /v1/api/crm/deals/:id/stage-history
 */
export const getDealStageHistory = async (id: string): Promise<DealStageHistory[]> => {
  const { data } = await axiosInstance.get<ApiResponse<DealStageHistory[]>>(
    `/v1/api/crm/deals/${id}/stage-history`
  )
  return data.data
}

/**
 * Fetch related followups for a specific deal.
 * Maps to: GET /v1/api/crm/deals/:id/followups
 */
export const getDealFollowups = async (id: string): Promise<Followup[]> => {
  const { data } = await axiosInstance.get<ApiResponse<Followup[]>>(
    `/v1/api/crm/deals/${id}/followups`
  )
  return data.data
}

/**
 * Delete a deal by UUID.
 * Maps to: DELETE /v1/api/crm/deals/:id
 */
export const deleteDeal = async (id: string): Promise<void> => {
  await axiosInstance.delete(`/v1/api/crm/deals/${id}`)
}
