/**
 * pages/dashboard/DashboardPage.tsx — Route: /
 *
 * The main landing page of TrackPro CRM. Provides a bird's-eye view of the
 * entire CRM with real-time data fetched from the backend.
 *
 * Sections:
 *  1. KPI Stats Row — 4 StatCards (Total Customers, Active Deals, Won This Month,
 *     Revenue Won). Powered by GET /v1/api/crm/dashboard
 *
 *  2. Secondary KPIs — three cards in a row:
 *     a) Customer Breakdown  — progress bars for LEAD/PROSPECT/CUSTOMER/CHURNED
 *     b) Activity Summary    — icon tiles for follow-up counts and conversations
 *     c) Conversations by Type — coloured count chips per channel
 *
 *  3. Live Activity Feed — Ant Design Timeline of the most recent 15 CRM events.
 *     Powered by GET /v1/api/crm/dashboard/activity
 *
 * Data fetching:
 *  - Both queries run in parallel via React Query
 *  - Cards show loading skeletons while data is in flight
 *  - A warning Alert is shown if the backend is unreachable (error state)
 *
 * Helper maps (ENTITY_ICON, ACTION_ICON) translate the string-based
 * entityType / action fields from ActivityFeedEntry into React icons and colours.
 */
import React, { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Row, Col, Card, Typography, Timeline, Tag, Space, Spin, Alert, Avatar, Empty, Drawer, Button } from 'antd'
import {
  TeamOutlined,
  FundOutlined,
  DollarOutlined,
  ScheduleOutlined,
  MessageOutlined,
  SwapOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  PlusCircleOutlined,
  ExclamationCircleOutlined,
  CalendarOutlined,
  HistoryOutlined,
  DoubleRightOutlined,
  ClockCircleOutlined
} from '@ant-design/icons'
import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import {
  PieChart, Pie, Cell, Tooltip as ChartTooltip, ResponsiveContainer, Legend,
  BarChart, Bar, XAxis, YAxis, CartesianGrid
} from 'recharts'
import { getDashboardSummary, getDashboardActivity } from '../../api/dashboardApi'
import { getDealPipeline } from '../../api/dealApi'
import StatCard from '../../components/StatCard'
import PageHeader from '../../components/PageHeader'
import type { ActivityFeedEntry } from '../../types'

dayjs.extend(relativeTime)

const { Text } = Typography

// Helper maps translate entityType/action into React icons and colours
const ENTITY_ICON: Record<string, React.ReactNode> = {
  CONVERSATION:  <MessageOutlined style={{ color: '#06b6d4' }} />,
  FOLLOWUP:      <ScheduleOutlined style={{ color: '#f59e0b' }} />,
  DEAL:          <FundOutlined style={{ color: '#4f46e5' }} />,
  CUSTOMER:      <TeamOutlined style={{ color: '#10b981' }} />,
  STATUS_CHANGE: <SwapOutlined style={{ color: '#7c3aed' }} />,
  STAGE_CHANGE:  <SwapOutlined style={{ color: '#7c3aed' }} />,
}

const ACTION_ICON: Record<string, React.ReactNode> = {
  CREATED:   <PlusCircleOutlined style={{ color: '#10b981' }} />,
  UPDATED:   <SwapOutlined style={{ color: '#f59e0b' }} />,
  COMPLETED: <CheckCircleOutlined style={{ color: '#10b981' }} />,
  CANCELLED: <CloseCircleOutlined style={{ color: '#ef4444' }} />,
  WON:       <CheckCircleOutlined style={{ color: '#10b981' }} />,
  LOST:      <CloseCircleOutlined style={{ color: '#ef4444' }} />,
}

const getActivityIcon = (entry: ActivityFeedEntry) => {
  return ACTION_ICON[entry.action] ?? ENTITY_ICON[entry.entityType] ?? <MessageOutlined />
}

const getActivityColor = (entry: ActivityFeedEntry): string => {
  const map: Record<string, string> = {
    CREATED: '#10b981', COMPLETED: '#10b981', WON: '#10b981',
    CANCELLED: '#ef4444', LOST: '#ef4444',
    UPDATED: '#f59e0b',
  }
  return map[entry.action] ?? '#4f46e5'
}

const formatRevenue = (value: number) => {
  if (value >= 10000000) {
    return `₹${(value / 10000000).toFixed(2)} Cr`
  }
  if (value >= 100000) {
    return `₹${(value / 100000).toFixed(1)} L`
  }
  return `₹${Math.round(value).toLocaleString('en-IN')}`
}

const STAGE_COLORS: Record<string, string> = {
  NEW: '#c7d2fe',
  QUALIFIED: '#a5b4fc',
  PROPOSAL_SENT: '#818cf8',
  NEGOTIATION: '#6366f1',
  WON: '#4f46e5',
  LOST: '#3730a3'
}

const STAGE_LABELS: Record<string, string> = {
  NEW: 'New',
  QUALIFIED: 'Qualified',
  PROPOSAL_SENT: 'Proposal Sent',
  NEGOTIATION: 'Negotiation',
  WON: 'Won',
  LOST: 'Lost'
}

const DashboardPage: React.FC = () => {
  const [activityDrawerOpen, setActivityDrawerOpen] = useState(false)

  // ── Queries with 60-second polling ─────────────────────────────────────────
  const {
    data: dashData,
    isLoading: loadingDash,
    isError: errorDash,
  } = useQuery({
    queryKey: ['dashboard'],
    queryFn: getDashboardSummary,
    refetchInterval: 60000,
  })

  const {
    data: activityData,
    isLoading: loadingActivity,
  } = useQuery({
    queryKey: ['dashboard-activity'],
    queryFn: () => getDashboardActivity({ page: 0, size: 10 }),
    refetchInterval: 60000,
  })

  // Query pipeline stages for the bar chart
  const {
    data: pipelineData,
    isLoading: loadingPipeline,
  } = useQuery({
    queryKey: ['deal-pipeline-summary'],
    queryFn: () => getDealPipeline(),
    refetchInterval: 60000,
  })

  // Full activity feed query (for drawer view)
  const {
    data: fullActivityData,
    isLoading: loadingFullActivity,
  } = useQuery({
    queryKey: ['dashboard-activity-full'],
    queryFn: () => getDashboardActivity({ page: 0, size: 50 }),
    enabled: activityDrawerOpen,
  })

  const activities = activityData?.data ?? []
  const fullActivities = fullActivityData?.data ?? []

  // ── KPI values ─────────────────────────────────────────────────────────────
  const totalCustomers = dashData?.customers?.total ?? 0
  const openDeals      = dashData?.deals?.openCount ?? 0
  const wonValue       = dashData?.deals?.wonValueThisMonth ?? 0
  const pendingFollowups = dashData?.followups?.pendingTotal ?? 0
  
  // Follow-up sub-counts
  const overdueCount = dashData?.followups?.overdueCount ?? 0
  const todayCount   = dashData?.followups?.todayCount ?? 0
  const upcomingWeek = dashData?.followups?.upcomingWeek ?? 0

  // ── Recharts Customer Status Donut Chart Data ──────────────────────────────
  const customerData = [
    { name: 'Lead', value: dashData?.customers?.byStatus?.LEAD ?? 0, color: '#3b82f6' },
    { name: 'Prospect', value: dashData?.customers?.byStatus?.PROSPECT ?? 0, color: '#f59e0b' },
    { name: 'Customer', value: dashData?.customers?.byStatus?.CUSTOMER ?? 0, color: '#10b981' },
    { name: 'Churned', value: dashData?.customers?.byStatus?.CHURNED ?? 0, color: '#ef4444' },
  ].filter(item => item.value > 0)

  const hasCustomerData = customerData.length > 0

  // ── Recharts Deal Stage Bar Chart Data ─────────────────────────────────────
  const stages = ['NEW', 'QUALIFIED', 'PROPOSAL_SENT', 'NEGOTIATION', 'WON', 'LOST']
  const barChartData = stages.map(stage => {
    const matchingStage = pipelineData?.find(p => p.stage === stage)
    return {
      stage: STAGE_LABELS[stage] ?? stage,
      count: matchingStage ? matchingStage.count : 0,
      color: STAGE_COLORS[stage] ?? '#4f46e5'
    }
  })

  const hasPipelineData = barChartData.some(d => d.count > 0)

  return (
    <div className="animate-fade-in-up" style={{ paddingBottom: 24 }}>
      <PageHeader
        title="Dashboard"
        subtitle="Your CRM overview at a glance"
      />

      {errorDash && (
        <Alert
          type="warning"
          message="Could not load dashboard data. Make sure the backend is running on port 8095."
          style={{ marginBottom: 20 }}
          showIcon
        />
      )}

      {/* ── KPI Stats Row ──────────────────────────────────────────────────── */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} xl={6}>
          <Link to="/customers" style={{ display: 'block', textDecoration: 'none' }}>
            <StatCard
              title="Total Customers"
              value={totalCustomers}
              prefix={<TeamOutlined />}
              color="#3b82f6"
              accentClass="primary"
              loading={loadingDash}
            />
          </Link>
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <Link to="/deals" style={{ display: 'block', textDecoration: 'none' }}>
            <StatCard
              title="Active Deals"
              value={openDeals}
              prefix={<FundOutlined />}
              color="#f97316"
              accentClass="secondary"
              loading={loadingDash}
            />
          </Link>
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <Link to="/followups" style={{ display: 'block', textDecoration: 'none' }}>
            <StatCard
              title="Pending Follow-ups"
              value={pendingFollowups}
              prefix={<ScheduleOutlined />}
              color="#f59e0b"
              accentClass="warning"
              loading={loadingDash}
            />
          </Link>
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <Link to="/deals" style={{ display: 'block', textDecoration: 'none' }}>
            <StatCard
              title="Won Revenue (Month)"
              value={formatRevenue(wonValue)}
              prefix={<DollarOutlined />}
              color="#10b981"
              accentClass="success"
              loading={loadingDash}
            />
          </Link>
        </Col>
      </Row>

      {/* ── Charts Row 1: Customer Status & Follow-up Overview ─────────────── */}
      <Row gutter={[20, 20]} style={{ marginBottom: 24 }}>
        {/* Customer Status Donut Chart */}
        <Col xs={24} lg={12}>
          <Card
            title={<Text strong style={{ fontSize: 14, color: '#334155' }}>Customer Status Distribution</Text>}
            loading={loadingDash}
            style={{ borderRadius: 12, border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.02)', height: '100%' }}
          >
            {!hasCustomerData ? (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 260 }}>
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No customer status data available" />
              </div>
            ) : (
              <div style={{ width: '100%', height: 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={customerData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={85}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {customerData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <ChartTooltip
                      formatter={(value: any, name: any) => {
                        const total = customerData.reduce((sum, item) => sum + item.value, 0)
                        const pct = total > 0 ? ((value / total) * 100).toFixed(1) : '0'
                        return [`${value} (${pct}%)`, name]
                      }}
                    />
                    <Legend verticalAlign="bottom" height={36} iconType="circle" />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
        </Col>

        {/* Follow-up Overview List */}
        <Col xs={24} lg={12}>
          <Card
            title={<Text strong style={{ fontSize: 14, color: '#334155' }}>Follow-up Task Overview</Text>}
            loading={loadingDash}
            style={{ borderRadius: 12, border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.02)', height: '100%' }}
          >
            <Space direction="vertical" style={{ width: '100%' }} size={16}>
              {[
                {
                  key: 'overdue',
                  icon: <ExclamationCircleOutlined style={{ fontSize: 20, color: '#ef4444' }} />,
                  label: 'Overdue Follow-ups',
                  value: overdueCount,
                  bg: 'rgba(239,68,68,0.06)',
                  color: '#ef4444',
                  clickable: true,
                  link: '/followups?tab=overdue'
                },
                {
                  key: 'today',
                  icon: <ClockCircleOutlined style={{ fontSize: 20, color: '#3b82f6' }} />,
                  label: 'Scheduled for Today',
                  value: todayCount,
                  bg: 'rgba(59,130,246,0.06)',
                  color: '#3b82f6',
                  clickable: true,
                  link: '/followups?tab=today'
                },
                {
                  key: 'week',
                  icon: <CalendarOutlined style={{ fontSize: 20, color: '#6366f1' }} />,
                  label: 'Upcoming (Next 7 Days)',
                  value: upcomingWeek,
                  bg: 'rgba(99,102,241,0.06)',
                  color: '#6366f1',
                  clickable: false
                }
              ].map((item) => {
                const content = (
                  <div
                    className={item.clickable ? 'card-hover' : ''}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      padding: '16px 20px',
                      background: item.bg,
                      borderRadius: 12,
                      border: item.clickable ? `1px solid ${item.color}20` : '1px solid transparent',
                      cursor: item.clickable ? 'pointer' : 'default',
                      transition: 'all 0.2s',
                    }}
                  >
                    {item.icon}
                    <div style={{ flex: 1 }}>
                      <Text strong style={{ fontSize: 13, color: '#475569' }}>{item.label}</Text>
                    </div>
                    <Text style={{ fontWeight: 800, fontSize: 22, color: item.color || '#1e293b' }}>
                      {item.value}
                    </Text>
                  </div>
                )
                return item.clickable && item.link ? (
                  <Link key={item.key} to={item.link} style={{ display: 'block', textDecoration: 'none' }}>
                    {content}
                  </Link>
                ) : (
                  <div key={item.key}>{content}</div>
                )
              })}
            </Space>
          </Card>
        </Col>
      </Row>

      {/* ── Charts Row 2: Deal Pipeline & Live Activity Feed ──────────────── */}
      <Row gutter={[20, 20]}>
        {/* Deal Pipeline Horizontal Bar Chart */}
        <Col xs={24} lg={12}>
          <Card
            title={<Text strong style={{ fontSize: 14, color: '#334155' }}>Deal Pipeline Stage Counts</Text>}
            loading={loadingPipeline}
            style={{ borderRadius: 12, border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.02)', height: '100%' }}
          >
            {!hasPipelineData ? (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 300 }}>
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No deals in pipeline" />
              </div>
            ) : (
              <div style={{ width: '100%', height: 300 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={barChartData}
                    layout="vertical"
                    margin={{ top: 10, right: 30, left: 10, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                    <XAxis type="number" allowDecimals={false} stroke="#94a3b8" />
                    <YAxis dataKey="stage" type="category" stroke="#94a3b8" width={100} style={{ fontSize: 12, fontWeight: 500 }} />
                    <ChartTooltip formatter={(value) => [`${value} deals`, 'Count']} />
                    <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={18}>
                      {barChartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
        </Col>

        {/* Live Activity Feed */}
        <Col xs={24} lg={12}>
          <Card
            title={
              <Space>
                <div
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: '#10b981',
                    animation: 'pulse-glow 2s infinite',
                  }}
                />
                <Text strong style={{ fontSize: 14, color: '#334155' }}>Live Activity Feed</Text>
              </Space>
            }
            extra={
              <Button
                type="link"
                size="small"
                onClick={() => setActivityDrawerOpen(true)}
                style={{ fontWeight: 600, fontSize: 13, color: '#4f46e5', display: 'flex', alignItems: 'center', gap: 4 }}
              >
                View All <DoubleRightOutlined style={{ fontSize: 10 }} />
              </Button>
            }
            style={{ borderRadius: 12, border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.02)', height: '100%' }}
          >
            {loadingActivity ? (
              <div style={{ textAlign: 'center', padding: '40px 0' }}>
                <Spin size="large" />
              </div>
            ) : activities.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 0', color: '#94a3b8' }}>
                No recent activity. Start by adding customers and deals.
              </div>
            ) : (
              <Timeline
                mode="left"
                style={{ marginTop: 8 }}
                items={activities.map((entry) => ({
                  key: entry.id,
                  dot: (
                    <Avatar
                      size={26}
                      style={{
                        background: `${getActivityColor(entry)}15`,
                        border: `2px solid ${getActivityColor(entry)}30`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {getActivityIcon(entry)}
                    </Avatar>
                  ),
                  label: (
                    <Text style={{ fontSize: 11, color: '#94a3b8' }}>
                      {dayjs(entry.occurredAt).fromNow()}
                    </Text>
                  ),
                  children: (
                    <div style={{ marginLeft: 4 }}>
                      <Space size={6} wrap>
                        <Tag
                          style={{ fontSize: 10, borderRadius: 4, padding: '1px 6px', margin: 0, fontWeight: 600 }}
                          color={
                            entry.entityType === 'DEAL' ? 'purple' :
                            entry.entityType === 'CUSTOMER' ? 'blue' :
                            entry.entityType === 'FOLLOWUP' ? 'gold' : 'cyan'
                          }
                        >
                          {entry.entityType}
                        </Tag>
                        {entry.action && (
                          <Tag
                            style={{ fontSize: 10, borderRadius: 4, padding: '1px 6px', margin: 0, fontWeight: 600 }}
                            color={
                              ['CREATED', 'COMPLETED', 'WON'].includes(entry.action) ? 'green' :
                              ['CANCELLED', 'LOST'].includes(entry.action) ? 'red' : 'orange'
                            }
                          >
                            {entry.action}
                          </Tag>
                        )}
                      </Space>
                      <Text style={{ display: 'block', fontSize: 13, marginTop: 4, fontWeight: 500, color: '#334155' }}>
                        {entry.description}
                      </Text>
                      {(entry.customerName || entry.performedBy) && (
                        <div style={{ marginTop: 2 }}>
                          {entry.customerName && (
                            <Text style={{ fontSize: 11, color: '#94a3b8' }}>
                              Customer: {entry.customerName}
                            </Text>
                          )}
                          {entry.performedBy && (
                            <Text style={{ fontSize: 11, color: '#94a3b8', marginLeft: entry.customerName ? 8 : 0 }}>
                              {entry.customerName ? '· ' : ''}by {entry.performedBy}
                            </Text>
                          )}
                        </div>
                      )}
                    </div>
                  ),
                }))}
              />
            )}
          </Card>
        </Col>
      </Row>

      {/* ── Slide-in Activity Log Drawer ───────────────────────────────────── */}
      <Drawer
        title={
          <Space>
            <HistoryOutlined style={{ color: '#4f46e5' }} />
            <span>Full CRM Activity Log</span>
          </Space>
        }
        placement="right"
        width={500}
        onClose={() => setActivityDrawerOpen(false)}
        open={activityDrawerOpen}
        bodyStyle={{ padding: '24px 32px' }}
      >
        {loadingFullActivity ? (
          <div style={{ textAlign: 'center', padding: '60px 0' }}>
            <Spin size="large" />
          </div>
        ) : fullActivities.length === 0 ? (
          <Empty description="No activities logged yet" />
        ) : (
          <Timeline
            mode="left"
            items={fullActivities.map((entry) => ({
              key: entry.id,
              dot: (
                <Avatar
                  size={26}
                  style={{
                    background: `${getActivityColor(entry)}15`,
                    border: `2px solid ${getActivityColor(entry)}30`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {getActivityIcon(entry)}
                </Avatar>
              ),
              label: (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                  <Text style={{ fontSize: 11, color: '#94a3b8' }}>
                    {dayjs(entry.occurredAt).fromNow()}
                  </Text>
                  <Text style={{ fontSize: 9, color: '#cbd5e1' }}>
                    {dayjs(entry.occurredAt).format('MMM D, HH:mm')}
                  </Text>
                </div>
              ),
              children: (
                <div style={{ marginLeft: 4 }}>
                  <Space size={6} wrap>
                    <Tag
                      style={{ fontSize: 10, borderRadius: 4, padding: '1px 6px', margin: 0, fontWeight: 600 }}
                      color={
                        entry.entityType === 'DEAL' ? 'purple' :
                        entry.entityType === 'CUSTOMER' ? 'blue' :
                        entry.entityType === 'FOLLOWUP' ? 'gold' : 'cyan'
                      }
                    >
                      {entry.entityType}
                    </Tag>
                    {entry.action && (
                      <Tag
                        style={{ fontSize: 10, borderRadius: 4, padding: '1px 6px', margin: 0, fontWeight: 600 }}
                        color={
                          ['CREATED', 'COMPLETED', 'WON'].includes(entry.action) ? 'green' :
                          ['CANCELLED', 'LOST'].includes(entry.action) ? 'red' : 'orange'
                        }
                      >
                        {entry.action}
                      </Tag>
                    )}
                  </Space>
                  <Text style={{ display: 'block', fontSize: 13, marginTop: 4, fontWeight: 500, color: '#334155' }}>
                    {entry.description}
                  </Text>
                  {(entry.customerName || entry.performedBy) && (
                    <div style={{ marginTop: 2 }}>
                      {entry.customerName && (
                        <Text style={{ fontSize: 11, color: '#94a3b8' }}>
                          Customer: {entry.customerName}
                        </Text>
                      )}
                      {entry.performedBy && (
                        <Text style={{ fontSize: 11, color: '#94a3b8', marginLeft: entry.customerName ? 8 : 0 }}>
                          {entry.customerName ? '· ' : ''}by {entry.performedBy}
                        </Text>
                      )}
                    </div>
                  )}
                </div>
              ),
            }))}
          />
        )}
      </Drawer>
    </div>
  )
}

export default DashboardPage
