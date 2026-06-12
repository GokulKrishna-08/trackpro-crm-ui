import React from 'react'
import ReactDOM from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ConfigProvider } from 'antd'
import App from './App'
import './index.css'

// ─────────────────────────────────────────────────────────────────────────────
// React Query Client — server state management
// staleTime: 2 min — data considered fresh for 2 minutes
// retry: 1         — retry failed requests once before showing error
// ─────────────────────────────────────────────────────────────────────────────
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 2,
      retry: 1,
    },
  },
})

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {/* React Query provider — wraps the entire app */}
    <QueryClientProvider client={queryClient}>
      {/* Ant Design theme — premium indigo/violet palette */}
      <ConfigProvider
        theme={{
          token: {
            colorPrimary:        '#4f46e5',
            colorSuccess:        '#10b981',
            colorWarning:        '#f59e0b',
            colorError:          '#ef4444',
            colorInfo:           '#06b6d4',
            borderRadius:        8,
            borderRadiusLG:      12,
            fontFamily:          "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
            colorBgContainer:    '#ffffff',
            colorBgLayout:       '#f8fafc',
            boxShadow:           '0 4px 16px rgba(79,70,229,0.10)',
          },
          components: {
            Layout: {
              siderBg: '#ffffff',
              headerBg: '#ffffff',
            },
            Menu: {
              itemSelectedBg: 'rgba(79,70,229,0.08)',
              itemSelectedColor: '#4f46e5',
              itemHoverBg: 'rgba(79,70,229,0.04)',
            },
            Card: {
              borderRadius: 10,
            },
            Button: {
              borderRadius: 8,
              controlHeight: 36,
            },
            Table: {
              borderRadius: 10,
              headerBg: '#f8fafc',
            },
            Input: {
              borderRadius: 8,
            },
            Select: {
              borderRadius: 8,
            },
          },
        }}
      >
        <App />
      </ConfigProvider>
    </QueryClientProvider>
  </React.StrictMode>
)
