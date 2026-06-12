/**
 * components/PageHeader.tsx — Standardised page header bar.
 *
 * Renders a consistent top-of-page section across all route pages:
 *  ┌─────────────────────────────────────────────────────┐
 *  │ Title          │                   [extra actions] │
 *  │ Subtitle       │                                   │
 *  └─────────────────────────────────────────────────────┘
 *
 * The `extra` prop is a free ReactNode slot — typically an "Add" button.
 * Both sections are flex-wrapped, so on mobile the actions stack below the title.
 *
 * Used by: DashboardPage, CustomerListPage, DealPipelinePage
 */
import React from 'react'
import { Typography, Space } from 'antd'
import type { ReactNode } from 'react'

const { Title, Text } = Typography

// ─────────────────────────────────────────────────────────────────────────────
// PageHeader — Standard page header with title, subtitle, actions slot
// ─────────────────────────────────────────────────────────────────────────────

interface PageHeaderProps {
  title: string
  subtitle?: string
  extra?: ReactNode
}

const PageHeader: React.FC<PageHeaderProps> = ({ title, subtitle, extra }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      marginBottom: 24,
      flexWrap: 'wrap',
      gap: 12,
    }}
  >
    <Space direction="vertical" size={2}>
      <Title
        level={3}
        style={{
          margin: 0,
          fontWeight: 800,
          letterSpacing: '-0.02em',
          color: '#0f172a',
        }}
      >
        {title}
      </Title>
      {subtitle && (
        <Text style={{ color: '#64748b', fontSize: 13 }}>{subtitle}</Text>
      )}
    </Space>
    {extra && <div>{extra}</div>}
  </div>
)

export default PageHeader
