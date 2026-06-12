/**
 * api/conversationApi.ts — HTTP client functions for the Conversation REST API.
 *
 * Base URL: /v1/api/crm/customers/:customerId/conversations
 *
 * Conversations are always nested under a customer — every endpoint requires
 * the parent customerId in the URL. This mirrors the backend routing convention
 * where conversations have no meaning independent of their owning customer.
 *
 * All functions unwrap the {@link ApiResponse} envelope so callers get the
 * domain object directly.
 *
 * Corresponding backend controller: com.trackpro.crm.controller.ConversationController
 */

import axiosInstance from './axiosInstance'
import type {
  ApiResponse,
  Conversation,
  ConversationRequest,
} from '../types'

/**
 * Fetch a paginated list of conversations for a specific customer.
 *
 * Maps to: GET /v1/api/crm/customers/:customerId/conversations
 * Results are sorted newest-first by the backend.
 *
 * The backend wraps the page in an {@link ApiResponse} whose `data` field is a
 * Spring {@code Page<ConversationResponse>} containing a `content` array.
 * This function returns that inner Page object directly.
 *
 * @param customerId        - UUID of the parent customer
 * @param params.type       - Optional filter by ConversationType (PHONE_CALL, EMAIL, …)
 * @param params.page       - Zero-based page index (default 0)
 * @param params.size       - Records per page (default 20, max 100)
 * @returns Object with `content` (Conversation array) and `totalElements`
 * @throws 404 if the customer does not exist
 */
export const listConversations = async (
  customerId: string,
  params?: { type?: string; page?: number; size?: number }
): Promise<{ content: Conversation[]; totalElements: number }> => {
  const { data } = await axiosInstance.get<ApiResponse<{ content: Conversation[]; totalElements: number }>>(
    `/v1/api/crm/customers/${customerId}/conversations`,
    { params }
  )
  return data.data
}

/**
 * Log a new conversation under a customer.
 *
 * Maps to: POST /v1/api/crm/customers/:customerId/conversations
 * Returns HTTP 201 Created on the backend.
 *
 * @param customerId - UUID of the parent customer
 * @param body       - Conversation data (type + summary required)
 * @returns The newly created Conversation record
 * @throws 404 if the customer does not exist
 * @throws 400 if required fields are missing
 */
export const createConversation = async (
  customerId: string,
  body: ConversationRequest
): Promise<Conversation> => {
  const { data } = await axiosInstance.post<ApiResponse<Conversation>>(
    `/v1/api/crm/customers/${customerId}/conversations`,
    body
  )
  return data.data
}

/**
 * Update an existing conversation record.
 *
 * Maps to: PUT /v1/api/crm/customers/:customerId/conversations/:id
 *
 * @param customerId - UUID of the parent customer (used for ownership validation)
 * @param id         - UUID of the conversation to update
 * @param body       - Updated conversation data (all fields are replaced)
 * @returns The updated Conversation record
 * @throws 404 if the customer or conversation does not exist
 */
export const updateConversation = async (
  customerId: string,
  id: string,
  body: ConversationRequest
): Promise<Conversation> => {
  const { data } = await axiosInstance.put<ApiResponse<Conversation>>(
    `/v1/api/crm/customers/${customerId}/conversations/${id}`,
    body
  )
  return data.data
}

/**
 * Delete a conversation record.
 *
 * Maps to: DELETE /v1/api/crm/customers/:customerId/conversations/:id
 * Note: This is a hard-delete (the record is permanently removed from the DB),
 * unlike Customer which uses soft-delete.
 *
 * @param customerId - UUID of the parent customer
 * @param id         - UUID of the conversation to delete
 * @throws 404 if the customer or conversation does not exist
 */
export const deleteConversation = async (
  customerId: string,
  id: string
): Promise<void> => {
  await axiosInstance.delete(
    `/v1/api/crm/customers/${customerId}/conversations/${id}`
  )
}
