import React, { useState } from 'react'
import {
  Row, Col, Card, Typography, Space, Button,
  Tooltip, Spin, Alert, message, Modal, Input, Select, Tag
} from 'antd'
import {
  PlusOutlined, ReloadOutlined, TeamOutlined, CalendarOutlined, ExclamationCircleOutlined, DeleteOutlined
} from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import dayjs from 'dayjs'
import { getDealPipeline, getDealStats, createDeal, updateDeal, transitionDealStage, deleteDeal } from '../../api/dealApi'
import PageHeader from '../../components/PageHeader'
import DealFormDrawer from './DealFormDrawer'
import DealDetailModal from './DealDetailModal'
import type { Deal, DealRequest, DealStage, DealPipelineStage } from '../../types'

const { Text } = Typography

// ── Stage Styling Configurations ──
const STAGE_CONFIG: Record<DealStage, { label: string; color: string; bg: string; border: string; headerBg: string }> = {
  NEW:           { label: '🆕 New',            color: '#4f46e5', bg: '#f8fafc', border: '#e2e8f0', headerBg: '#eef2ff' },
  QUALIFIED:     { label: '✅ Qualified',       color: '#0891b2', bg: '#f8fafc', border: '#e2e8f0', headerBg: '#ecfeff' },
  PROPOSAL_SENT: { label: '📄 Proposal Sent',  color: '#7c3aed', bg: '#f8fafc', border: '#e2e8f0', headerBg: '#f5f3ff' },
  NEGOTIATION:   { label: '🤝 Negotiation',    color: '#d97706', bg: '#f8fafc', border: '#e2e8f0', headerBg: '#fffbeb' },
  WON:           { label: '🏆 Won',            color: '#059669', bg: '#f0fdf4', border: '#bbf7d0', headerBg: '#dcfce7' },
  LOST:          { label: '❌ Lost',           color: '#dc2626', bg: '#fef2f2', border: '#fecaca', headerBg: '#fee2e2' },
}

const ALL_STAGES: DealStage[] = [
  'NEW', 'QUALIFIED', 'PROPOSAL_SENT', 'NEGOTIATION', 'WON', 'LOST',
]

const DealPipelinePage: React.FC = () => {
  const queryClient = useQueryClient()

  // ── UI States ──
  const [drawerOpen, setDrawerOpen]           = useState(false)
  const [drawerMode, setDrawerMode]           = useState<'create' | 'edit'>('create')
  const [editingDeal, setEditingDeal]         = useState<Deal | null>(null)
  const [selectedDeal, setSelectedDeal]       = useState<Deal | null>(null)
  const [detailModalOpen, setDetailModalOpen] = useState(false)

  // Drag and Drop hover tracking
  const [draggedOverStage, setDraggedOverStage] = useState<string | null>(null)

  // Lost Reason Modal states
  const [lostModalOpen, setLostModalOpen] = useState(false)
  const [lostReason, setLostReason] = useState('')
  const [pendingTransition, setPendingTransition] = useState<{ id: string; stage: DealStage } | null>(null)

  // ── Data Queries ──
  const {
    data: pipeline = [],
    isLoading: loadingPipeline,
    isError: errorPipeline,
    refetch: refetchPipeline,
  } = useQuery({
    queryKey: ['deal-pipeline'],
    queryFn: () => getDealPipeline(),
  })

  const { data: stats, isLoading: loadingStats, refetch: refetchStats } = useQuery({
    queryKey: ['deal-stats'],
    queryFn: () => getDealStats(),
  })

  // ── Mutations ──
  const createMutation = useMutation({
    mutationFn: ({ customerId, body }: { customerId: string; body: DealRequest }) =>
      createDeal(customerId, body),
    onSuccess: () => {
      message.success('Deal created successfully!')
      invalidateQueries()
      setDrawerOpen(false)
    },
    onError: (err: any) => {
      message.error(err.response?.data?.message || 'Failed to create deal')
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: DealRequest }) =>
      updateDeal(id, body),
    onSuccess: () => {
      message.success('Deal updated successfully')
      invalidateQueries()
      setDrawerOpen(false)
    },
    onError: (err: any) => {
      message.error(err.response?.data?.message || 'Failed to update deal')
    },
  })

  const transitionMutation = useMutation({
    mutationFn: ({ id, stage, reason }: { id: string; stage: DealStage; reason?: string }) =>
      transitionDealStage(id, { stage, reason }),
    onSuccess: (_, variables) => {
      message.success(`Deal moved to ${variables.stage}`)
      invalidateQueries()
    },
    onError: (err: any) => {
      message.error(err.response?.data?.message || 'Failed to transition deal stage')
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteDeal(id),
    onSuccess: () => {
      message.success('Deal deleted successfully')
      invalidateQueries()
    },
    onError: (err: any) => {
      message.error(err.response?.data?.message || 'Failed to delete deal')
    },
  })

  const handleDeleteDeal = (deal: Deal) => {
    Modal.confirm({
      title: 'Delete Deal?',
      icon: <ExclamationCircleOutlined style={{ color: '#ef4444' }} />,
      content: `Are you sure you want to delete the deal "${deal.title}"? This action cannot be undone.`,
      okText: 'Yes, Delete',
      cancelText: 'Cancel',
      okButtonProps: { danger: true, loading: deleteMutation.isPending },
      onOk: async () => {
        await deleteMutation.mutateAsync(deal.id)
      }
    })
  }

  const invalidateQueries = () => {
    queryClient.invalidateQueries({ queryKey: ['deal-pipeline'] })
    queryClient.invalidateQueries({ queryKey: ['deal-stats'] })
    queryClient.invalidateQueries({ queryKey: ['dashboard'] })
  }

  const handleRefresh = () => {
    refetchPipeline()
    refetchStats()
  }

  // Build a quick lookup map: stage → deals[]
  const pipelineMap: Record<string, DealPipelineStage> = {}
  pipeline.forEach((s) => { pipelineMap[s.stage] = s })

  const handleDrawerSubmit = async (customerId: string, values: DealRequest) => {
    if (drawerMode === 'create') {
      await createMutation.mutateAsync({ customerId, body: values })
    } else if (editingDeal) {
      await updateMutation.mutateAsync({ id: editingDeal.id, body: values })
    }
  }

  // ── Drag & Drop Handlers ──
  const handleDragStart = (e: React.DragEvent, deal: Deal) => {
    e.dataTransfer.setData('text/plain', deal.id)
    e.dataTransfer.setData('sourceStage', deal.stage)
    e.dataTransfer.effectAllowed = 'move'
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
  }

  const handleDragEnter = (e: React.DragEvent, targetStage: string) => {
    e.preventDefault()
    setDraggedOverStage(targetStage)
  }

  const handleDragLeave = () => {
    setDraggedOverStage(null)
  }

  const handleDrop = (e: React.DragEvent, targetStage: DealStage) => {
    e.preventDefault()
    setDraggedOverStage(null)

    const dealId = e.dataTransfer.getData('text/plain')
    const sourceStage = e.dataTransfer.getData('sourceStage') as DealStage

    if (!dealId || !sourceStage) return
    if (sourceStage === targetStage) return

    // Validate terminal transitions
    if (sourceStage === 'WON' || sourceStage === 'LOST') {
      message.error(`Cannot move deal out of terminal stage: ${sourceStage}`)
      return
    }

    if (targetStage === 'LOST') {
      setPendingTransition({ id: dealId, stage: 'LOST' })
      setLostReason('')
      setLostModalOpen(true)
      return
    }

    transitionMutation.mutate({ id: dealId, stage: targetStage })
  }

  // Confirm Lost Stage Dialog
  const handleConfirmLost = () => {
    if (!pendingTransition) return
    transitionMutation.mutate({
      id: pendingTransition.id,
      stage: 'LOST',
      reason: lostReason.trim(),
    })
    setLostModalOpen(false)
    setPendingTransition(null)
    setLostReason('')
  }

  const openCreate = () => {
    setDrawerMode('create')
    setEditingDeal(null)
    setDrawerOpen(true)
  }

  const openEdit = (deal: Deal) => {
    setDrawerMode('edit')
    setEditingDeal(deal)
    setDrawerOpen(true)
  }

  const openDetail = (deal: Deal) => {
    setSelectedDeal(deal)
    setDetailModalOpen(true)
  }

  const formatCurrency = (v: number) => `₹${v?.toLocaleString('en-IN') ?? 0}`

  if (errorPipeline) {
    return (
      <Alert
        type="warning"
        message="Could not load pipeline data. Make sure the backend is running."
        showIcon
        style={{ marginTop: 20 }}
        action={<Button onClick={handleRefresh}>Retry</Button>}
      />
    )
  }

  return (
    <div className="animate-fade-in-up" style={{ padding: '0 8px 40px' }}>
      <PageHeader
        title="Deal Pipeline"
        subtitle="Visualise, track, and progress your sales deals stage-by-stage."
        extra={
          <Space>
            <Button icon={<ReloadOutlined />} onClick={handleRefresh} style={{ borderRadius: 8, height: 40 }}>
              Refresh
            </Button>
            <Button
              id="btn-add-deal"
              type="primary"
              icon={<PlusOutlined />}
              onClick={openCreate}
              style={{ borderRadius: 8, height: 40, fontWeight: 600 }}
            >
              New Deal
            </Button>
          </Space>
        }
      />

      {/* ── Summary Stats Bar ── */}
      <Card
        size="small"
        loading={loadingStats}
        style={{
          marginBottom: 24,
          borderRadius: 12,
          border: '1px solid #e2e8f0',
          boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
        }}
      >
        <Row gutter={[16, 16]} style={{ textAlign: 'center', padding: '8px 0' }}>
          <Col xs={24} sm={8}>
            <Text type="secondary" style={{ fontSize: 11, textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.05em' }}>
              Total Pipeline Value
            </Text>
            <div style={{ fontSize: 22, fontWeight: 800, color: '#4f46e5', marginTop: 4 }}>
              {formatCurrency(stats?.totalPipelineValue ?? 0)}
            </div>
          </Col>
          <Col xs={24} sm={8} style={{ borderLeft: '1px solid #f1f5f9', borderRight: '1px solid #f1f5f9' }}>
            <Text type="secondary" style={{ fontSize: 11, textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.05em' }}>
              Won Revenue
            </Text>
            <div style={{ fontSize: 22, fontWeight: 800, color: '#059669', marginTop: 4 }}>
              {formatCurrency(stats?.wonRevenue ?? 0)}
            </div>
          </Col>
          <Col xs={24} sm={8}>
            <Text type="secondary" style={{ fontSize: 11, textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.05em' }}>
              Total Deals Count
            </Text>
            <div style={{ fontSize: 22, fontWeight: 800, color: '#1e293b', marginTop: 4 }}>
              {stats?.totalDeals ?? 0} <span style={{ fontSize: 13, fontWeight: 500, color: '#64748b' }}>({stats?.openDeals ?? 0} open)</span>
            </div>
          </Col>
        </Row>
      </Card>

      {/* ── Kanban Board ── */}
      {loadingPipeline ? (
        <div style={{ textAlign: 'center', padding: '120px 0' }}>
          <Spin size="large" />
        </div>
      ) : (
        <div
          style={{
            display: 'flex',
            gap: 14,
            overflowX: 'auto',
            paddingBottom: 20,
            alignItems: 'flex-start',
          }}
        >
          {ALL_STAGES.map((stage) => {
            const cfg         = STAGE_CONFIG[stage]
            const stageData   = pipelineMap[stage]
            const deals       = stageData?.deals ?? []
            const totalValue  = stageData?.totalValue ?? 0
            const isHovered   = draggedOverStage === stage

            return (
              <div
                key={stage}
                onDragOver={handleDragOver}
                onDragEnter={(e) => handleDragEnter(e, stage)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, stage)}
                style={{
                  minWidth: 260,
                  maxWidth: 300,
                  flex: '0 0 260px',
                  background: isHovered ? 'rgba(79,70,229,0.02)' : cfg.bg,
                  border: isHovered ? '2px dashed #4f46e5' : `1px solid ${cfg.border}`,
                  borderRadius: 16,
                  padding: '12px 10px',
                  minHeight: 560,
                  boxShadow: '0 4px 6px -1px rgba(0,0,0,0.03)',
                  transition: 'all 0.2s',
                  borderTop: stage === 'WON' ? '4px solid #059669' : stage === 'LOST' ? '4px solid #dc2626' : `1px solid ${cfg.border}`
                }}
              >
                {/* Column header */}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 12,
                    padding: '8px 10px',
                    background: cfg.headerBg,
                    borderRadius: 10,
                    border: `1px solid ${cfg.border}`
                  }}
                >
                  <div>
                    <Text strong style={{ fontSize: 13, color: cfg.color }}>
                      {cfg.label}
                    </Text>
                    <Text style={{ fontSize: 11, color: '#64748b', display: 'block', fontWeight: 600 }}>
                      {formatCurrency(totalValue)}
                    </Text>
                  </div>
                  <div
                    style={{
                      background: cfg.color,
                      color: '#fff',
                      borderRadius: 10,
                      padding: '2px 8px',
                      fontSize: 11,
                      fontWeight: 700,
                    }}
                  >
                    {deals.length}
                  </div>
                </div>

                {/* Deal cards */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minHeight: 460 }}>
                  {deals.length === 0 ? (
                    <div
                      style={{
                        textAlign: 'center',
                        padding: '40px 10px',
                        color: '#94a3b8',
                        fontSize: 12,
                        border: '1px dashed #e2e8f0',
                        borderRadius: 10,
                      }}
                    >
                      No deals here
                    </div>
                  ) : (
                    deals.map((deal) => {
                      const isDraggable = deal.stage !== 'WON' && deal.stage !== 'LOST'
                      return (
                        <div
                          key={deal.id}
                          className="deal-card"
                          id={`deal-card-${deal.id}`}
                          draggable={isDraggable}
                          onDragStart={(e) => handleDragStart(e, deal)}
                          onClick={() => openDetail(deal)}
                          style={{
                            padding: 14,
                            background: '#fff',
                            border: '1px solid #e2e8f0',
                            borderRadius: 12,
                            boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                            cursor: 'pointer',
                            transition: 'all 0.15s',
                            opacity: isDraggable ? 1 : 0.85,
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 }}>
                            <Text
                              strong
                              style={{
                                display: 'block',
                                fontSize: 13,
                                color: '#1e293b',
                                lineHeight: 1.3,
                                paddingRight: 8,
                                flex: 1,
                              }}
                            >
                              {deal.title}
                            </Text>
                            <Tooltip title="Delete Deal">
                              <Button
                                id={`btn-delete-deal-${deal.id}`}
                                type="text"
                                size="small"
                                danger
                                icon={<DeleteOutlined style={{ fontSize: 12 }} />}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleDeleteDeal(deal)
                                }}
                                style={{
                                  padding: 0,
                                  height: 20,
                                  width: 20,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  marginTop: -2,
                                  marginRight: -4
                                }}
                              />
                            </Tooltip>
                          </div>

                          {deal.customerName && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 8 }}>
                              <TeamOutlined style={{ color: '#94a3b8', fontSize: 11 }} />
                              <Text style={{ fontSize: 11, color: '#64748b', fontWeight: 500 }}>
                                {deal.customerName}
                              </Text>
                            </div>
                          )}

                          {/* Quick Value/Devices display */}
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 8 }}>
                            <Tag color="purple" style={{ fontSize: 10, borderRadius: 6, margin: 0, fontWeight: 600 }}>
                              {formatCurrency(deal.dealValue)}
                            </Tag>
                            {deal.deviceCount != null && (
                              <Tag color="orange" style={{ fontSize: 10, borderRadius: 6, margin: 0 }}>
                                🛰️ {deal.deviceCount}
                              </Tag>
                            )}
                            {deal.planType && (
                              <Tag color="cyan" style={{ fontSize: 10, borderRadius: 6, margin: 0 }}>
                                {deal.planType}
                              </Tag>
                            )}
                          </div>

                          {deal.expectedCloseDate && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 10 }}>
                              <CalendarOutlined style={{ color: '#94a3b8', fontSize: 11 }} />
                              <Text
                                style={{
                                  fontSize: 10,
                                  color: dayjs(deal.expectedCloseDate).isBefore(dayjs(), 'day') && isDraggable
                                    ? '#ef4444'
                                    : '#64748b',
                                  fontWeight: dayjs(deal.expectedCloseDate).isBefore(dayjs(), 'day') && isDraggable ? 600 : 400
                                }}
                              >
                                Close: {dayjs(deal.expectedCloseDate).format('DD MMM YYYY')}
                              </Text>
                            </div>
                          )}

                          {/* Footer with avatar and touchscreen changer */}
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              borderTop: '1px solid #f1f5f9',
                              paddingTop: 8,
                              marginTop: 4,
                            }}
                            onClick={(e) => e.stopPropagation()} // prevent triggering detail click
                          >
                            {/* Mobile / touch changer dropdown */}
                            {isDraggable ? (
                              <Select
                                size="small"
                                style={{ width: 110, fontSize: 11 }}
                                value={deal.stage}
                                onChange={(val) => {
                                  if (val === deal.stage) return
                                  if (val === 'LOST') {
                                    setPendingTransition({ id: deal.id, stage: 'LOST' })
                                    setLostReason('')
                                    setLostModalOpen(true)
                                    return
                                  }
                                  transitionMutation.mutate({ id: deal.id, stage: val })
                                }}
                                options={ALL_STAGES.map((s) => ({
                                  label: s.replace('_', ' '),
                                  value: s,
                                  disabled: s === deal.stage,
                                }))}
                              />
                            ) : (
                              <Tag color={deal.stage === 'WON' ? 'success' : 'error'} style={{ fontSize: 10, borderRadius: 6 }}>
                                {deal.stage}
                              </Tag>
                            )}

                            {deal.assignedTo && (
                              <Tooltip title={`Assignee: ${deal.assignedTo}`}>
                                <div
                                  style={{
                                    width: 22,
                                    height: 22,
                                    borderRadius: '50%',
                                    background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
                                    color: '#fff',
                                    fontSize: 10,
                                    fontWeight: 700,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    border: '1px solid #fff',
                                    boxShadow: '0 0 0 1px #e2e8f0'
                                  }}
                                >
                                  {deal.assignedTo.charAt(0).toUpperCase()}
                                </div>
                              </Tooltip>
                            )}
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* ── Deal Form Drawer ── */}
      <DealFormDrawer
        open={drawerOpen}
        mode={drawerMode}
        initialData={editingDeal}
        onClose={() => setDrawerOpen(false)}
        onSubmit={handleDrawerSubmit}
        loading={createMutation.isPending || updateMutation.isPending}
      />

      {/* ── Deal Detail Drawer ── */}
      <DealDetailModal
        deal={selectedDeal}
        open={detailModalOpen}
        onClose={() => { setDetailModalOpen(false); setSelectedDeal(null) }}
        onEdit={openEdit}
      />

      {/* ── Lost Reason Dialog ── */}
      <Modal
        title="❌ Mark Deal as Lost"
        open={lostModalOpen}
        onCancel={() => {
          setLostModalOpen(false)
          setPendingTransition(null)
          setLostReason('')
        }}
        onOk={handleConfirmLost}
        okText="Confirm Lost"
        okButtonProps={{ danger: true, disabled: !lostReason.trim() }}
        width={400}
        destroyOnClose
      >
        <div style={{ marginTop: 12, marginBottom: 12 }}>
          <Text style={{ display: 'block', marginBottom: 8, color: '#475569' }}>
            Please supply a reason for marking this deal as lost. This is required for sales pipeline audit logging.
          </Text>
          <Input.TextArea
            id="input-lost-reason-confirm"
            placeholder="e.g., Competitor offered lower price"
            rows={3}
            value={lostReason}
            onChange={(e) => setLostReason(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  )
}

export default DealPipelinePage
