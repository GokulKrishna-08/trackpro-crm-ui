/**
 * components/StatCard.tsx — Animated KPI metric card.
 *
 * Displays a single key performance indicator on the Dashboard.
 * Features:
 *  - Coloured accent bar on the left edge (via `.stat-accent` CSS class)
 *  - Ant Design `<Statistic>` for accessible number formatting
 *  - Optional trend indicator showing percentage change vs. prior period
 *  - `loading` skeleton state while data is fetching
 *
 * Used by: DashboardPage (four instances for customers, deals, won, revenue)
 */
import React from 'react'
import { Card, Statistic, Typography } from 'antd'
import type { ReactNode } from 'react'

const { Text } = Typography

// ─────────────────────────────────────────────────────────────────────────────
// StatCard — Animated KPI metric card
// Used on Dashboard for total customers, active deals, etc.
// ─────────────────────────────────────────────────────────────────────────────

interface StatCardProps {
  title: string
  value: number | string
  prefix?: ReactNode
  suffix?: string
  precision?: number
  color?: string
  accentClass?: 'primary' | 'success' | 'warning' | 'secondary'
  trend?: { value: number; label: string }
  loading?: boolean
}

const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  prefix,
  suffix,
  precision,
  color = '#4f46e5',
  accentClass = 'primary',
  trend,
  loading = false,
}) => {
  return (
    <Card
      loading={loading}
      className={`card-hover stat-accent ${accentClass}`}
      style={{
        borderRadius: 12,
        border: '1px solid #e2e8f0',
        boxShadow: '0 2px 8px rgba(79,70,229,0.07)',
      }}
      bodyStyle={{ padding: '20px 24px' }}
    >
      <Statistic
        title={
          <Text style={{ fontSize: 12, fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            {title}
          </Text>
        }
        value={value}
        prefix={prefix}
        suffix={suffix}
        precision={precision}
        valueStyle={{ color, fontWeight: 800, fontSize: 28, letterSpacing: '-0.02em' }}
      />
      {trend && (
        <div style={{ marginTop: 8 }}>
          <Text
            style={{
              fontSize: 12,
              color: trend.value >= 0 ? '#10b981' : '#ef4444',
              fontWeight: 500,
            }}
          >
            {trend.value >= 0 ? '▲' : '▼'} {Math.abs(trend.value)}% {trend.label}
          </Text>
        </div>
      )}
    </Card>
  )
}

export default StatCard
