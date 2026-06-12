/**
 * api/customerApi.ts — HTTP client functions for the Customer REST API.
 *
 * Base URL: /v1/api/crm/customers
 *
 * All functions use the shared {@link axiosInstance} which provides:
 *  - Base URL from the VITE_API_BASE_URL env variable (default: http://localhost:8095)
 *  - Global error toast notifications via the response interceptor
 *  - A 10-second request timeout
 *
 * Return types unwrap the {@link ApiResponse} / {@link PagedResponse} envelope
 * so callers receive the domain object directly (no need to access `.data.data`).
 *
 * Corresponding backend controller: com.trackpro.crm.controller.CustomerController
 */

import axiosInstance from './axiosInstance'
import type {
  ApiResponse,
  PagedResponse,
  Customer,
  CreateCustomerRequest,
  UpdateCustomerRequest,
  TransitionStatusRequest,
  CustomerStatusHistory,
  TimelineEntry,
} from '../types'

/**
 * Fetch a paginated, optionally filtered list of customers.
 *
 * Maps to: GET /v1/api/crm/customers
 *
 * @param params.search     - Free-text search across name, email, company
 * @param params.status     - Filter by CustomerStatus (LEAD, PROSPECT, …)
 * @param params.source     - Filter by lead source (WEBSITE, REFERRAL, …)
 * @param params.assignedTo - Filter by salesperson name
 * @param params.industry   - Filter by industry string
 * @param params.page       - Zero-based page index (default 0)
 * @param params.size       - Records per page (default 20, max 100 on backend)
 * @param params.sort       - Sort field and direction, e.g. "createdAt,desc"
 * @returns PagedResponse containing the matching customers and pagination metadata
 */
export const listCustomers = async (params: {
  search?: string
  status?: string
  source?: string
  assignedTo?: string
  industry?: string
  page?: number
  size?: number
  sort?: string
}): Promise<PagedResponse<Customer>> => {
  const { data } = await axiosInstance.get('/v1/api/crm/customers', { params })
  return data
}

/**
 * Fetch a single customer by UUID.
 *
 * Maps to: GET /v1/api/crm/customers/:id
 *
 * @param id - UUID of the customer
 * @returns The customer record
 * @throws 404 NotFoundException if the customer does not exist or is soft-deleted
 */
export const getCustomerById = async (id: string): Promise<Customer> => {
  const { data } = await axiosInstance.get<ApiResponse<Customer>>(
    `/v1/api/crm/customers/${id}`
  )
  return data.data
}

/**
 * Create a new customer.
 *
 * Maps to: POST /v1/api/crm/customers
 * Returns HTTP 201 on the backend; axios unwraps to the response body.
 *
 * @param body - Customer creation payload (fullName + email required)
 * @returns The newly created Customer record
 * @throws 400 if validation fails (duplicate email, missing required fields, etc.)
 */
export const createCustomer = async (
  body: CreateCustomerRequest
): Promise<Customer> => {
  const { data } = await axiosInstance.post<ApiResponse<Customer>>(
    '/v1/api/crm/customers',
    body
  )
  return data.data
}

/**
 * Update an existing customer's editable fields (patch semantics).
 *
 * Maps to: PUT /v1/api/crm/customers/:id
 * Only supplied fields are changed; omitted fields retain their current value.
 *
 * @param id   - UUID of the customer to update
 * @param body - Fields to update (all optional in UpdateCustomerRequest)
 * @returns The updated Customer record
 * @throws 404 if the customer is not found
 */
export const updateCustomer = async (
  id: string,
  body: UpdateCustomerRequest
): Promise<Customer> => {
  const { data } = await axiosInstance.put<ApiResponse<Customer>>(
    `/v1/api/crm/customers/${id}`,
    body
  )
  return data.data
}

/**
 * Soft-delete a customer (sets deleted=true; row is NOT removed from the DB).
 *
 * Maps to: DELETE /v1/api/crm/customers/:id
 * Returns HTTP 204 No Content on the backend.
 *
 * @param id - UUID of the customer to soft-delete
 * @throws 404 if the customer is not found
 */
export const deleteCustomer = async (id: string): Promise<void> => {
  await axiosInstance.delete(`/v1/api/crm/customers/${id}`)
}

/**
 * Transition a customer's lifecycle status and record the change in the audit log.
 *
 * Maps to: PATCH /v1/api/crm/customers/:id/status
 *
 * @param id   - UUID of the customer
 * @param body - { newStatus, reason? }
 * @returns The updated Customer record (status field reflects the new value)
 * @throws 404 if the customer is not found
 */
export const transitionCustomerStatus = async (
  id: string,
  body: TransitionStatusRequest
): Promise<Customer> => {
  const { data } = await axiosInstance.patch<ApiResponse<Customer>>(
    `/v1/api/crm/customers/${id}/status`,
    body
  )
  return data.data
}

/**
 * Retrieve the full status-transition audit trail for a customer.
 *
 * Maps to: GET /v1/api/crm/customers/:id/status-history
 * Results are ordered chronologically (oldest first) by the backend.
 *
 * @param id - UUID of the customer
 * @returns Array of CustomerStatusHistory entries (may be empty if never transitioned)
 * @throws 404 if the customer is not found
 */
export const getCustomerStatusHistory = async (
  id: string
): Promise<CustomerStatusHistory[]> => {
  const { data } = await axiosInstance.get<ApiResponse<CustomerStatusHistory[]>>(
    `/v1/api/crm/customers/${id}/status-history`
  )
  return data.data
}

/**
 * Fetch a paginated list of unified timeline activities for a specific customer.
 *
 * Maps to: GET /v1/api/crm/customers/{customerId}/timeline
 */
export const listCustomerTimeline = async (
  customerId: string,
  params?: { page?: number; size?: number }
): Promise<{ content: TimelineEntry[]; totalElements: number }> => {
  const { data } = await axiosInstance.get<ApiResponse<{ content: TimelineEntry[]; totalElements: number }>>(
    `/v1/api/crm/customers/${customerId}/timeline`,
    { params }
  )
  return data.data
}
