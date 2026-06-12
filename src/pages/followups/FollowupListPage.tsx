/**
 * pages/followups/FollowupListPage.tsx — Route: /followups
 *
 * Global Follow-up Management Page for Salespeople.
 *
 * Features:
 *  - Assignee selection dropdown (defaults to "Gokul").
 *  - Tabs layout: Today, Upcoming, Overdue, All.
 *  - Grouped status sections within tabs (Overdue, Today, Upcoming, Done/Cancelled).
 *  - Rich cards representing follow-ups:
 *    - Status dots/colors (red for overdue, green for completed, gray for cancelled, indigo for pending).
 *    - Channel/Type icon (CALL, EMAIL, MEETING, DEMO, VISIT, OTHER).
 *    - Subject and Customer Link (navigates to customer details).
 *    - Due Date & Relative Time (highlighted in red if overdue).
 *    - Quick Actions: Complete (instant status change), Cancel (Popconfirm prompt), Reschedule (opens Modal), and Delete.
 *  - Integrated FollowupFormModal for scheduling new tasks or rescheduling existing ones.
 */
import React, { useState } from 'react'
import {
  Card, Button, Tabs, Space, Select, Popconfirm,
  message, Spin, Row, Col, Result, Typography, Tooltip, Badge, Pagination, Tag
} from 'antd'
import {
  PlusOutlined, CheckCircleOutlined, CloseCircleOutlined,
  ExclamationCircleOutlined, ClockCircleOutlined, CalendarOutlined,
  PhoneOutlined, MailOutlined, TeamOutlined,
  DesktopOutlined, HomeOutlined, DeleteOutlined, SyncOutlined
} from '@ant-design/icons'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'

import PageHeader from '../../components/PageHeader'
import FollowupFormModal from '../customers/FollowupFormModal'
import {
  listTodayFollowups, listUpcomingFollowups, listOverdueFollowups,
  listMyFollowups, createFollowup, updateFollowup, completeFollowup,
  cancelFollowup, deleteFollowup
} from '../../api/followupApi'
import type { Followup, FollowupRequest } from '../../types'

dayjs.extend(relativeTime)

const { Text, Title } = Typography

const ASSIGNEE_OPTIONS = [
  { label: 'Gokul (Default)', value: 'Gokul' },
  { label: 'Admin User', value: 'Admin User' },
  { label: 'Alice Smith', value: 'Alice Smith' },
  { label: 'Bob Jones', value: 'Bob Jones' },
]

const getChannelIcon = (type: string) => {
  switch (type) {
    case 'CALL': return <PhoneOutlined style={{ color: '#4f46e5' }} />
    case 'EMAIL': return <MailOutlined style={{ color: '#06b6d4' }} />
    case 'MEETING': return <TeamOutlined style={{ color: '#7c3aed' }} />
    case 'DEMO': return <DesktopOutlined style={{ color: '#f59e0b' }} />
    case 'VISIT': return <HomeOutlined style={{ color: '#10b981' }} />
    default: return <CalendarOutlined style={{ color: '#64748b' }} />
  }
}

const FollowupListPage: React.FC = () => {
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const urlTab = searchParams.get('tab')
  const [assignedTo, setAssignedTo] = useState<string>('Gokul')
  const [activeTab, setActiveTab] = useState<string>(urlTab || 'today')
  const [page, setPage] = useState<number>(0)
  const pageSize = 10

  React.useEffect(() => {
    if (urlTab && urlTab !== activeTab) {
      setActiveTab(urlTab)
      setPage(0)
    }
  }, [urlTab])

  // Modal Control
  const [modalOpen, setModalOpen] = useState(false)
  const [editingFollowup, setEditingFollowup] = useState<Followup | null>(null)

  // ── Queries ──
  const { data: todayList = [], isLoading: loadingToday } = useQuery({
    queryKey: ['followups-today', assignedTo],
    queryFn: () => listTodayFollowups(assignedTo),
    enabled: activeTab === 'today',
  })

  const { data: upcomingList = [], isLoading: loadingUpcoming } = useQuery({
    queryKey: ['followups-upcoming', assignedTo],
    queryFn: () => listUpcomingFollowups(assignedTo, 7),
    enabled: activeTab === 'upcoming',
  })

  const { data: overdueList = [], isLoading: loadingOverdue } = useQuery({
    queryKey: ['followups-overdue', assignedTo],
    queryFn: () => listOverdueFollowups(assignedTo),
    enabled: activeTab === 'overdue',
  })

  const { data: myFollowupsData, isLoading: loadingAll } = useQuery({
    queryKey: ['followups-all', assignedTo, page],
    queryFn: () => listMyFollowups(assignedTo, { page, size: pageSize }),
    enabled: activeTab === 'all',
  })

  const isLoading = loadingToday || loadingUpcoming || loadingOverdue || loadingAll

  // ── Mutations ──
  const createFollowupMutation = useMutation({
    mutationFn: ({ customerId, body }: { customerId: string; body: FollowupRequest }) =>
      createFollowup(customerId, body),
    onSuccess: () => {
      message.success('Follow-up scheduled successfully')
      invalidateAllQueries()
      setModalOpen(false)
    },
    onError: (err: any) => {
      message.error(err.response?.data?.message || 'Failed to schedule follow-up')
    },
  })

  const updateFollowupMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: FollowupRequest }) =>
      updateFollowup(id, body),
    onSuccess: () => {
      message.success('Follow-up rescheduled successfully')
      invalidateAllQueries()
      setModalOpen(false)
      setEditingFollowup(null)
    },
    onError: (err: any) => {
      message.error(err.response?.data?.message || 'Failed to reschedule follow-up')
    },
  })

  const completeMutation = useMutation({
    mutationFn: (id: string) => completeFollowup(id),
    onSuccess: () => {
      message.success('Follow-up marked as completed ✅')
      invalidateAllQueries()
    },
    onError: (err: any) => {
      message.error(err.response?.data?.message || 'Failed to complete follow-up')
    },
  })

  const cancelMutation = useMutation({
    mutationFn: (id: string) => cancelFollowup(id),
    onSuccess: () => {
      message.success('Follow-up cancelled')
      invalidateAllQueries()
    },
    onError: (err: any) => {
      message.error(err.response?.data?.message || 'Failed to cancel follow-up')
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteFollowup(id),
    onSuccess: () => {
      message.success('Follow-up deleted successfully')
      invalidateAllQueries()
    },
    onError: (err: any) => {
      message.error(err.response?.data?.message || 'Failed to delete follow-up')
    },
  })

  const invalidateAllQueries = () => {
    queryClient.invalidateQueries({ queryKey: ['followups-today'] })
    queryClient.invalidateQueries({ queryKey: ['followups-upcoming'] })
    queryClient.invalidateQueries({ queryKey: ['followups-overdue'] })
    queryClient.invalidateQueries({ queryKey: ['followups-all'] })
    queryClient.invalidateQueries({ queryKey: ['dashboard'] })
  }

  const handleOpenCreate = () => {
    setEditingFollowup(null)
    setModalOpen(true)
  }

  const handleOpenReschedule = (f: Followup) => {
    setEditingFollowup(f)
    setModalOpen(true)
  }

  const handleModalSubmit = async (customerId: string, values: FollowupRequest) => {
    if (editingFollowup) {
      await updateFollowupMutation.mutateAsync({ id: editingFollowup.id, body: values })
    } else {
      await createFollowupMutation.mutateAsync({ customerId, body: values })
    }
  }

  // ── Helper to group list items ──
  const getGroupedSections = (list: Followup[]) => {
    const now = dayjs()
    const overdue: Followup[] = []
    const today: Followup[] = []
    const upcoming: Followup[] = []
    const done: Followup[] = []

    list.forEach((f) => {
      if (f.status === 'COMPLETED' || f.status === 'CANCELLED') {
        done.push(f)
      } else {
        const scheduledDate = dayjs(f.scheduledAt)
        const isOverdue = scheduledDate.isBefore(now)
        const isToday = scheduledDate.isSame(now, 'day')

        if (isOverdue) {
          overdue.push(f)
        } else if (isToday) {
          today.push(f)
        } else {
          upcoming.push(f)
        }
      }
    })

    return { overdue, today, upcoming, done }
  }

  // ── Render Card for a Follow-up ──
  const renderFollowupCard = (f: Followup) => {
    const scheduledDate = dayjs(f.scheduledAt)
    const isOverdue = f.status === 'PENDING' && scheduledDate.isBefore(dayjs())

    // Determine borders and background markers
    let borderStyle = '1px solid #e2e8f0'
    let statusText = 'Pending'
    let statusIcon = <ClockCircleOutlined />

    if (f.status === 'COMPLETED') {
      borderStyle = '1px solid #10b981'
      statusText = 'Completed'
      statusIcon = <CheckCircleOutlined />
    } else if (f.status === 'CANCELLED') {
      borderStyle = '1px solid #94a3b8'
      statusText = 'Cancelled'
      statusIcon = <CloseCircleOutlined />
    } else if (isOverdue) {
      borderStyle = '1px solid #ef4444'
      statusText = 'Overdue'
      statusIcon = <ExclamationCircleOutlined />
    }

    return (
      <Col xs={24} md={12} key={f.id}>
        <Card
          size="small"
          style={{
            borderRadius: 12,
            border: borderStyle,
            boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05), 0 2px 4px -1px rgba(0,0,0,0.03)',
            transition: 'all 0.2s',
            background: f.status === 'COMPLETED' ? '#f0fdf4' : f.status === 'CANCELLED' ? '#f8fafc' : '#fff'
          }}
          bodyStyle={{ padding: 16 }}
          className="card-hover"
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 10 }}>
            <Space size={8}>
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 8,
                  background: 'rgba(79, 70, 229, 0.08)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 16,
                }}
              >
                {getChannelIcon(f.type)}
              </div>
              <div>
                <Title level={5} style={{ margin: 0, fontSize: 14, fontWeight: 700, color: '#1e293b' }}>
                  {f.subject}
                </Title>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                  <TeamOutlined style={{ color: '#94a3b8', fontSize: 11 }} />
                  <Link
                    to={`/customers/${f.customerId}`}
                    style={{ fontSize: 12, color: '#4f46e5', fontWeight: 600 }}
                  >
                    {f.customerName || 'View Customer'}
                  </Link>
                </div>
              </div>
            </Space>

            <Tooltip title={`Status: ${statusText}`}>
              <Tag
                color={f.status === 'COMPLETED' ? 'success' : f.status === 'CANCELLED' ? 'default' : isOverdue ? 'error' : 'processing'}
                icon={statusIcon}
                style={{ borderRadius: 10, padding: '0 8px', fontWeight: 600 }}
              >
                {statusText}
              </Tag>
            </Tooltip>
          </div>

          {f.notes && (
            <div style={{ fontSize: 13, color: '#475569', marginBottom: 12, paddingLeft: 40 }}>
              {f.notes}
            </div>
          )}

          <div
            style={{
              paddingLeft: 40,
              fontSize: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
              color: '#64748b',
              marginBottom: 12,
            }}
          >
            <div>
              <strong>Due:</strong>{' '}
              <span style={{ color: isOverdue ? '#ef4444' : '#1e293b', fontWeight: isOverdue ? 700 : 600 }}>
                {scheduledDate.format('DD MMM YYYY, HH:mm')}
              </span>
              <Text type="secondary" style={{ fontSize: 11, marginLeft: 6 }}>
                ({scheduledDate.fromNow()})
              </Text>
            </div>
            {f.contactName && (
              <div>
                <strong>Contact:</strong> {f.contactName}
              </div>
            )}
            <div>
              <strong>Assignee:</strong> {f.assignedTo}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderTop: '1px solid #f1f5f9',
              paddingTop: 12,
              marginTop: 4,
            }}
          >
            <Space size={8}>
              {f.status === 'PENDING' && (
                <>
                  <Button
                    id={`btn-complete-${f.id}`}
                    size="small"
                    type="primary"
                    style={{ background: '#10b981', borderColor: '#10b981', borderRadius: 6 }}
                    icon={<CheckCircleOutlined />}
                    onClick={() => completeMutation.mutate(f.id)}
                    loading={completeMutation.isPending}
                  >
                    Complete
                  </Button>

                  <Button
                    id={`btn-reschedule-${f.id}`}
                    size="small"
                    type="default"
                    style={{ borderRadius: 6 }}
                    icon={<SyncOutlined />}
                    onClick={() => handleOpenReschedule(f)}
                  >
                    Reschedule
                  </Button>

                  <Popconfirm
                    title="Cancel this follow-up?"
                    description="This will mark the task as cancelled."
                    onConfirm={() => cancelMutation.mutate(f.id)}
                    okText="Yes, Cancel"
                    cancelText="Keep Pending"
                    okButtonProps={{ danger: true }}
                  >
                    <Button
                      id={`btn-cancel-${f.id}`}
                      size="small"
                      type="dashed"
                      danger
                      style={{ borderRadius: 6 }}
                      icon={<CloseCircleOutlined />}
                    />
                  </Popconfirm>
                </>
              )}
            </Space>

            <Popconfirm
              title="Delete this follow-up permanently?"
              description="This cannot be undone."
              onConfirm={() => deleteMutation.mutate(f.id)}
              okText="Delete"
              cancelText="Cancel"
              okButtonProps={{ danger: true }}
            >
              <Button
                id={`btn-delete-${f.id}`}
                size="small"
                type="text"
                danger
                icon={<DeleteOutlined />}
              />
            </Popconfirm>
          </div>
        </Card>
      </Col>
    )
  }

  // ── Render Grouped Sections ──
  const renderGroupedList = (list: Followup[]) => {
    if (list.length === 0) {
      return (
        <Result
          status="info"
          title="No Follow-ups Found"
          subTitle="No follow-up tasks scheduled match this view."
          style={{ padding: 40 }}
        />
      )
    }

    const { overdue, today, upcoming, done } = getGroupedSections(list)

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        {/* Overdue Section */}
        {overdue.length > 0 && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, borderBottom: '2px solid #fee2e2', paddingBottom: 6 }}>
              <ExclamationCircleOutlined style={{ color: '#ef4444', fontSize: 16 }} />
              <Title level={5} style={{ margin: 0, color: '#b91c1c', fontWeight: 800 }}>
                🚨 Overdue Tasks ({overdue.length})
              </Title>
            </div>
            <Row gutter={[16, 16]}>
              {overdue.map(renderFollowupCard)}
            </Row>
          </div>
        )}

        {/* Today Section */}
        {today.length > 0 && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, borderBottom: '2px solid #e0e7ff', paddingBottom: 6 }}>
              <ClockCircleOutlined style={{ color: '#4f46e5', fontSize: 16 }} />
              <Title level={5} style={{ margin: 0, color: '#3730a3', fontWeight: 800 }}>
                📅 Today's Tasks ({today.length})
              </Title>
            </div>
            <Row gutter={[16, 16]}>
              {today.map(renderFollowupCard)}
            </Row>
          </div>
        )}

        {/* Upcoming Section */}
        {upcoming.length > 0 && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, borderBottom: '2px solid #fef3c7', paddingBottom: 6 }}>
              <CalendarOutlined style={{ color: '#d97706', fontSize: 16 }} />
              <Title level={5} style={{ margin: 0, color: '#b45309', fontWeight: 800 }}>
                🔮 Upcoming Tasks ({upcoming.length})
              </Title>
            </div>
            <Row gutter={[16, 16]}>
              {upcoming.map(renderFollowupCard)}
            </Row>
          </div>
        )}

        {/* Completed/Cancelled Section */}
        {done.length > 0 && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, borderBottom: '2px solid #f1f5f9', paddingBottom: 6 }}>
              <CheckCircleOutlined style={{ color: '#10b981', fontSize: 16 }} />
              <Title level={5} style={{ margin: 0, color: '#475569', fontWeight: 800 }}>
                ✅ Completed & Cancelled ({done.length})
              </Title>
            </div>
            <Row gutter={[16, 16]}>
              {done.map(renderFollowupCard)}
            </Row>
          </div>
        )}
      </div>
    )
  }

  // ── Tab items configuration ──
  const tabItems = [
    {
      key: 'today',
      label: (
        <span style={{ fontWeight: 600 }}>
          📅 Today
          {todayList.filter(f => f.status === 'PENDING').length > 0 && (
            <Badge
              count={todayList.filter(f => f.status === 'PENDING').length}
              style={{ marginLeft: 6, backgroundColor: '#4f46e5' }}
            />
          )}
        </span>
      ),
      children: (
        <div style={{ minHeight: 300, position: 'relative' }}>
          {isLoading ? (
            <div style={{ textAlign: 'center', padding: 80 }}><Spin size="large" /></div>
          ) : (
            renderGroupedList(todayList)
          )}
        </div>
      ),
    },
    {
      key: 'upcoming',
      label: (
        <span style={{ fontWeight: 600 }}>
          🔮 Upcoming (7 Days)
          {upcomingList.length > 0 && (
            <Badge
              count={upcomingList.length}
              style={{ marginLeft: 6, backgroundColor: '#f59e0b' }}
            />
          )}
        </span>
      ),
      children: (
        <div style={{ minHeight: 300, position: 'relative' }}>
          {isLoading ? (
            <div style={{ textAlign: 'center', padding: 80 }}><Spin size="large" /></div>
          ) : (
            renderGroupedList(upcomingList)
          )}
        </div>
      ),
    },
    {
      key: 'overdue',
      label: (
        <span style={{ fontWeight: 600 }}>
          🚨 Overdue
          {overdueList.length > 0 && (
            <Badge
              count={overdueList.length}
              style={{ marginLeft: 6, backgroundColor: '#ef4444' }}
            />
          )}
        </span>
      ),
      children: (
        <div style={{ minHeight: 300, position: 'relative' }}>
          {isLoading ? (
            <div style={{ textAlign: 'center', padding: 80 }}><Spin size="large" /></div>
          ) : (
            renderGroupedList(overdueList)
          )}
        </div>
      ),
    },
    {
      key: 'all',
      label: <span style={{ fontWeight: 600 }}>🗂️ All My Tasks</span>,
      children: (
        <div style={{ minHeight: 300, position: 'relative' }}>
          {isLoading ? (
            <div style={{ textAlign: 'center', padding: 80 }}><Spin size="large" /></div>
          ) : !myFollowupsData || myFollowupsData.content.length === 0 ? (
            <Result
              status="info"
              title="No Follow-ups Found"
              subTitle="You haven't scheduled any follow-up tasks."
              style={{ padding: 40 }}
            />
          ) : (
            <>
              <Row gutter={[16, 16]}>
                {myFollowupsData.content.map(renderFollowupCard)}
              </Row>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 24 }}>
                <Pagination
                  current={page + 1}
                  pageSize={pageSize}
                  total={myFollowupsData.totalElements}
                  onChange={(p) => setPage(p - 1)}
                  showSizeChanger={false}
                />
              </div>
            </>
          )}
        </div>
      ),
    },
  ]

  return (
    <div style={{ padding: '0 8px 40px' }}>
      <PageHeader
        title="Follow-up Management"
        subtitle="Manage and schedule your client calls, emails, and meetings."
        extra={
          <Button
            id="btn-global-schedule-followup"
            type="primary"
            icon={<PlusOutlined />}
            style={{ borderRadius: 8, height: 40, fontWeight: 600 }}
            onClick={handleOpenCreate}
          >
            Schedule Follow-up
          </Button>
        }
      />

      {/* Filter Card */}
      <Card
        size="small"
        style={{
          marginBottom: 20,
          borderRadius: 12,
          border: '1px solid #e2e8f0',
          boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <Space>
            <span style={{ fontWeight: 600, color: '#475569' }}>Filter by Assignee:</span>
            <Select
              id="select-filter-assignee"
              value={assignedTo}
              onChange={(v) => {
                setAssignedTo(v)
                setPage(0)
              }}
              style={{ width: 180 }}
              options={ASSIGNEE_OPTIONS}
            />
          </Space>

          <Button
            type="text"
            icon={<SyncOutlined />}
            onClick={() => invalidateAllQueries()}
            style={{ marginLeft: 'auto', color: '#64748b' }}
          >
            Refresh Lists
          </Button>
        </div>
      </Card>

      {/* Tabs Layout */}
      <Tabs
        activeKey={activeTab}
        onChange={(key) => {
          setActiveTab(key)
          setSearchParams({ tab: key })
          setPage(0)
        }}
        items={tabItems}
        type="card"
        style={{ marginTop: 8 }}
      />

      {/* Shared scheduling modal */}
      <FollowupFormModal
        open={modalOpen}
        initialData={editingFollowup}
        onClose={() => {
          setModalOpen(false)
          setEditingFollowup(null)
        }}
        onSubmit={handleModalSubmit}
        loading={createFollowupMutation.isPending || updateFollowupMutation.isPending}
      />
    </div>
  )
}

export default FollowupListPage
