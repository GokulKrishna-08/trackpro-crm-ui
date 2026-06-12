import axios from 'axios'
import { message } from 'antd'

// ─────────────────────────────────────────────────────────────────────────────
// axiosInstance — Global HTTP Client
//
// Base URL comes from VITE_API_BASE_URL env var (default: http://localhost:8095)
// In local dev, Vite proxy forwards /api requests → so we don't hit CORS.
// In production Docker, VITE_API_BASE_URL is set to the backend container URL.
// ─────────────────────────────────────────────────────────────────────────────

const axiosInstance = axios.create({
  // In local dev: empty baseURL so /v1/... calls go through Vite proxy → localhost:8095
  // In production: set VITE_API_BASE_URL env var to the backend host (e.g. http://api.trackpro.com)
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '',
  timeout: 10_000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
})

// ── Request Interceptor ──────────────────────────────────────────────────────
// Attach auth token here in future TRAC tasks (JWT / Bearer)
axiosInstance.interceptors.request.use(
  (config) => {
    // TODO (TRAC-1xx): attach Authorization header when auth is implemented
    return config
  },
  (error) => Promise.reject(error)
)

// ── Response Interceptor — Global Error Handling ────────────────────────────
axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    const status: number = error?.response?.status

    if (status === 400) {
      message.error('Bad request. Please check your input.')
    } else if (status === 401) {
      message.error('Unauthorized. Please log in.')
    } else if (status === 403) {
      message.error('Forbidden. You do not have permission.')
    } else if (status === 404) {
      message.error('Resource not found.')
    } else if (status >= 500) {
      message.error('Server error. Please try again later.')
    } else if (!status) {
      message.error('Network error. Check your connection.')
    }

    return Promise.reject(error)
  }
)

export default axiosInstance
