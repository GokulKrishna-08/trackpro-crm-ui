/**
 * api/contactApi.ts — HTTP client functions for the Customer Contact REST API.
 *
 * Base URL: /v1/api/crm/customers/{customerId}/contacts
 */

import axiosInstance from './axiosInstance'
import type { ApiResponse, Contact, ContactRequest } from '../types'

/**
 * Fetch list of all contacts for a specific customer.
 *
 * Maps to: GET /v1/api/crm/customers/{customerId}/contacts
 */
export const listContacts = async (customerId: string): Promise<Contact[]> => {
  const { data } = await axiosInstance.get<ApiResponse<Contact[]>>(
    `/v1/api/crm/customers/${customerId}/contacts`
  )
  return data.data
}

/**
 * Fetch a single contact.
 *
 * Maps to: GET /v1/api/crm/customers/{customerId}/contacts/{contactId}
 */
export const getContactById = async (
  customerId: string,
  contactId: string
): Promise<Contact> => {
  const { data } = await axiosInstance.get<ApiResponse<Contact>>(
    `/v1/api/crm/customers/${customerId}/contacts/${contactId}`
  )
  return data.data
}

/**
 * Add a new contact to a customer.
 *
 * Maps to: POST /v1/api/crm/customers/{customerId}/contacts
 */
export const createContact = async (
  customerId: string,
  body: ContactRequest
): Promise<Contact> => {
  const { data } = await axiosInstance.post<ApiResponse<Contact>>(
    `/v1/api/crm/customers/${customerId}/contacts`,
    body
  )
  return data.data
}

/**
 * Update an existing contact.
 *
 * Maps to: PUT /v1/api/crm/customers/{customerId}/contacts/{contactId}
 */
export const updateContact = async (
  customerId: string,
  contactId: string,
  body: ContactRequest
): Promise<Contact> => {
  const { data } = await axiosInstance.put<ApiResponse<Contact>>(
    `/v1/api/crm/customers/${customerId}/contacts/${contactId}`,
    body
  )
  return data.data
}

/**
 * Remove a contact from a customer.
 *
 * Maps to: DELETE /v1/api/crm/customers/{customerId}/contacts/{contactId}
 */
export const deleteContact = async (
  customerId: string,
  contactId: string
): Promise<void> => {
  await axiosInstance.delete(
    `/v1/api/crm/customers/${customerId}/contacts/${contactId}`
  )
}

/**
 * Mark a contact as primary for the customer (unmarks other contacts).
 *
 * Maps to: PATCH /v1/api/crm/customers/{customerId}/contacts/{contactId}/primary
 */
export const setPrimaryContact = async (
  customerId: string,
  contactId: string
): Promise<Contact> => {
  const { data } = await axiosInstance.patch<ApiResponse<Contact>>(
    `/v1/api/crm/customers/${customerId}/contacts/${contactId}/primary`
  )
  return data.data
}
