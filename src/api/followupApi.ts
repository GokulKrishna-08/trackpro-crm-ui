/**
 * api/followupApi.ts — HTTP client functions for the Follow-up REST API.
 *
 * Two distinct URL groups are exposed by the backend for follow-ups:
 *
 *   Customer-scoped  → /v1/api/crm/customers/:customerId/followups
 *     · POST  (create a new follow-up under a customer)
 *     · GET   (list follow-ups for a customer)
 *
 *   Follow-up-scoped → /v1/api/crm/followups/:id
 *     · PUT    (update editable fields)
 *     · PATCH  .../complete  (mark PENDING → COMPLETED)
 *     · PATCH  .../cancel    (mark PENDING → CANCELLED)
 *     · DELETE (hard-delete)
 *
 * This split mirrors the backend controller design (FollowupController) and
 * avoids requiring customerId on every call once the follow-up is created.
 *
 * Corresponding backend controller: com.trackpro.crm.controller.FollowupController
 */

import axiosInstance from './axiosInstance'
import type { ApiResponse, Followup, FollowupRequest } from '../types'

/**
 * Fetch a paginated list of follow-ups for a specific customer.
 *
 * Maps to: GET /v1/api/crm/customers/:customerId/followups
 * Results are sorted by scheduledAt descending by default.
 *
 * @param customerId     - UUID of the parent customer
 * @param params.status  - Optional filter by FollowupStatus (PENDING, COMPLETED, …)
 * @param params.page    - Zero-based page index (default 0)
 * @param params.size    - Records per page (default 20, max 100)
 * @returns Object with `content` (Followup array) and `totalElements`
 * @throws 404 if the customer does not exist
 */
export const listFollowups = async (
  customerId: string,
  params?: { status?: string; page?: number; size?: number }
): Promise<{ content: Followup[]; totalElements: number }> => {
  const { data } = await axiosInstance.get<ApiResponse<{ content: Followup[]; totalElements: number }>>(
    `/v1/api/crm/customers/${customerId}/followups`,
    { params }
  )
  return data.data
}

/**
 * Create a new follow-up task linked to a customer.
 *
 * Maps to: POST /v1/api/crm/customers/:customerId/followups
 * Returns HTTP 201 Created on the backend.
 *
 * Business rule: `scheduledAt` must be a future date-time (enforced by backend).
 * The follow-up is created with status PENDING automatically.
 *
 * @param customerId - UUID of the parent customer
 * @param body       - Follow-up data (title + scheduledAt required)
 * @returns The newly created Followup record
 * @throws 404 if the customer does not exist
 * @throws 400 if scheduledAt is in the past or title is missing
 */
export const createFollowup = async (
  customerId: string,
  body: FollowupRequest
): Promise<Followup> => {
  const { data } = await axiosInstance.post<ApiResponse<Followup>>(
    `/v1/api/crm/customers/${customerId}/followups`,
    body
  )
  return data.data
}

/**
 * Update a follow-up's editable fields.
 *
 * Maps to: PUT /v1/api/crm/followups/:id
 *
 * Note: Unlike creation, `scheduledAt` is NOT validated as a future date on
 * update — this allows editing follow-ups that have already passed their
 * scheduled time. Status changes must use the dedicated lifecycle endpoints.
 *
 * @param id   - UUID of the follow-up to update
 * @param body - Updated follow-up data (all editable fields are replaced)
 * @returns The updated Followup record
 * @throws 404 if the follow-up does not exist
 */
export const updateFollowup = async (
  id: string,
  body: FollowupRequest
): Promise<Followup> => {
  const { data } = await axiosInstance.put<ApiResponse<Followup>>(
    `/v1/api/crm/followups/${id}`,
    body
  )
  return data.data
}

/**
 * Mark a PENDING follow-up as COMPLETED.
 *
 * Maps to: PATCH /v1/api/crm/followups/:id/complete
 *
 * The backend sets:
 *  - status → COMPLETED
 *  - completedAt → current server timestamp
 *
 * @param id - UUID of the follow-up to complete
 * @returns The updated Followup record (status === 'COMPLETED', completedAt is set)
 * @throws 400 if the follow-up is not currently PENDING (already COMPLETED or CANCELLED)
 * @throws 404 if the follow-up does not exist
 */
export const completeFollowup = async (id: string): Promise<Followup> => {
  const { data } = await axiosInstance.patch<ApiResponse<Followup>>(
    `/v1/api/crm/followups/${id}/complete`
  )
  return data.data
}

/**
 * Cancel a PENDING follow-up.
 *
 * Maps to: PATCH /v1/api/crm/followups/:id/cancel
 *
 * The backend sets status → CANCELLED. `completedAt` remains null.
 *
 * @param id - UUID of the follow-up to cancel
 * @returns The updated Followup record (status === 'CANCELLED')
 * @throws 400 if the follow-up is not currently PENDING
 * @throws 404 if the follow-up does not exist
 */
export const cancelFollowup = async (id: string): Promise<Followup> => {
  const { data } = await axiosInstance.patch<ApiResponse<Followup>>(
    `/v1/api/crm/followups/${id}/cancel`
  )
  return data.data
}

/**
 * Permanently delete a follow-up record.
 *
 * Maps to: DELETE /v1/api/crm/followups/:id
 * Note: This is a hard-delete (the row is removed from the DB).
 * There is no soft-delete for follow-ups.
 *
 * @param id - UUID of the follow-up to delete
 * @throws 404 if the follow-up does not exist
 */
export const deleteFollowup = async (id: string): Promise<void> => {
  await axiosInstance.delete(`/v1/api/crm/followups/${id}`)
}

/**
 * Fetch today's follow-ups for a specific person.
 * Maps to: GET /v1/api/crm/followups/today
 */
export const listTodayFollowups = async (assignedTo: string): Promise<Followup[]> => {
  const { data } = await axiosInstance.get<ApiResponse<Followup[]>>(
    '/v1/api/crm/followups/today',
    { params: { assignedTo } }
  )
  return data.data
}

/**
 * Fetch upcoming pending follow-ups for a specific person.
 * Maps to: GET /v1/api/crm/followups/upcoming
 */
export const listUpcomingFollowups = async (
  assignedTo: string,
  days = 7
): Promise<Followup[]> => {
  const { data } = await axiosInstance.get<ApiResponse<{ content: Followup[] }>>(
    '/v1/api/crm/followups/upcoming',
    { params: { assignedTo, days } }
  )
  return data.data.content || []
}

/**
 * Fetch overdue pending follow-ups for a specific person.
 * Maps to: GET /v1/api/crm/followups/overdue
 */
export const listOverdueFollowups = async (assignedTo: string): Promise<Followup[]> => {
  const { data } = await axiosInstance.get<ApiResponse<{ content: Followup[] }>>(
    '/v1/api/crm/followups/overdue',
    { params: { assignedTo } }
  )
  return data.data.content || []
}

/**
 * Fetch all follow-ups assigned to a specific person, paginated.
 * Maps to: GET /v1/api/crm/followups/my
 */
export const listMyFollowups = async (
  assignedTo: string,
  params?: { page?: number; size?: number }
): Promise<{ content: Followup[]; totalElements: number }> => {
  const { data } = await axiosInstance.get<ApiResponse<{ content: Followup[]; totalElements: number }>>(
    '/v1/api/crm/followups/my',
    { params: { assignedTo, ...params } }
  )
  return data.data
}
