import React, { useState } from 'react'
import {
  Drawer, Descriptions, Button, Space, Typography, Tag,
  Input, Divider, message, Timeline, List, Popconfirm, Spin
} from 'antd'
import {
  TrophyOutlined, CloseCircleOutlined, RightCircleOutlined,
  EditOutlined, PlusOutlined, CheckCircleOutlined, CloseOutlined
} from '@ant-design/icons'
import dayjs from 'dayjs'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { transitionDealStage, getDealStageHistory, getDealFollowups } from '../../api/dealApi'
import { completeFollowup, cancelFollowup, createFollowup } from '../../api/followupApi'
import FollowupFormModal from '../customers/FollowupFormModal'
import StatusTag from '../../components/StatusTag'
import type { Deal, DealStage, FollowupRequest } from '../../types'

const { Text, Title } = Typography

interface DealDetailDrawerProps {
  deal: Deal | null
  open: boolean
  onClose: () => void
  onEdit?: (deal: Deal) => void
}

const NEXT_STAGES: Record<DealStage, DealStage[]> = {
  NEW:           ['QUALIFIED', 'LOST'],
  QUALIFIED:     ['PROPOSAL_SENT', 'LOST'],
  PROPOSAL_SENT: ['NEGOTIATION', 'LOST'],
  NEGOTIATION:   ['WON', 'LOST'],
  WON:           [],
  LOST:          [],
}

const DealDetailModal: React.FC<DealDetailDrawerProps> = ({
  deal,
  open,
  onClose,
  onEdit,
}) => {
  const queryClient = useQueryClient()
  const [targetStage, setTargetStage] = useState<DealStage | ''>('')
  const [lostReason, setLostReason]   = useState('')
  const [followupModalOpen, setFollowupModalOpen] = useState(false)

  // ── Queries ──
  const { data: history = [], isLoading: loadingHistory } = useQuery({
    queryKey: ['deal-stage-history', deal?.id],
    queryFn: () => getDealStageHistory(deal!.id),
    enabled: open && !!deal?.id,
  })

  const { data: followups = [], isLoading: loadingFollowups } = useQuery({
    queryKey: ['deal-followups', deal?.id],
    queryFn: () => getDealFollowups(deal!.id),
    enabled: open && !!deal?.id,
  })

  // ── Mutations ──
  const transitionMutation = useMutation({
    mutationFn: () =>
      transitionDealStage(deal!.id, {
        stage: targetStage as DealStage,
        reason: targetStage === 'LOST' ? lostReason : undefined,
      }),
    onSuccess: () => {
      message.success(`Deal moved to ${targetStage}`)
      queryClient.invalidateQueries({ queryKey: ['deal-pipeline'] })
      queryClient.invalidateQueries({ queryKey: ['deal-stage-history', deal?.id] })
      queryClient.invalidateQueries({ queryKey: ['deals'] })
      queryClient.invalidateQueries({ queryKey: ['deal-stats'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      setTargetStage('')
      setLostReason('')
      onClose()
    },
    onError: (err: any) => {
      message.error(err.response?.data?.message || 'Failed to transition deal stage')
    },
  })

  const completeFollowupMutation = useMutation({
    mutationFn: (fid: string) => completeFollowup(fid),
    onSuccess: () => {
      message.success('Follow-up completed ✅')
      queryClient.invalidateQueries({ queryKey: ['deal-followups', deal?.id] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  const cancelFollowupMutation = useMutation({
    mutationFn: (fid: string) => cancelFollowup(fid),
    onSuccess: () => {
      message.success('Follow-up cancelled')
      queryClient.invalidateQueries({ queryKey: ['deal-followups', deal?.id] })
    },
  })

  const scheduleFollowupMutation = useMutation({
    mutationFn: (body: FollowupRequest) => createFollowup(deal!.customerId, body),
    onSuccess: () => {
      message.success('Follow-up scheduled!')
      queryClient.invalidateQueries({ queryKey: ['deal-followups', deal?.id] })
      setFollowupModalOpen(false)
    },
    onError: (err: any) => {
      message.error(err.response?.data?.message || 'Failed to schedule follow-up')
    },
  })

  if (!deal) return null

  const formatCurrency = (v: number) =>
    `₹${v?.toLocaleString('en-IN') ?? 0}`

  const nextStages = NEXT_STAGES[deal.stage] ?? []

  const handleScheduleFollowup = async (_cid: string, values: FollowupRequest) => {
    // Inject dealId context automatically
    await scheduleFollowupMutation.mutateAsync({
      ...values,
      dealId: deal.id,
    })
  }

  return (
    <Drawer
      title={
        <Space size={12}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 10,
              background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <TrophyOutlined style={{ color: '#fff', fontSize: 20 }} />
          </div>
          <div>
            <Title level={5} style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>
              {deal.title}
            </Title>
            <StatusTag type="deal" value={deal.stage} />
          </div>
        </Space>
      }
      open={open}
      onClose={onClose}
      width={600}
      extra={
        onEdit && (
          <Button
            id="btn-edit-deal"
            type="primary"
            icon={<EditOutlined />}
            onClick={() => {
              onEdit(deal)
              onClose()
            }}
            style={{ borderRadius: 8 }}
          >
            Edit Deal
          </Button>
        )
      }
    >
      {/* ── Deal Attributes ── */}
      <Descriptions title="📋 Deal Information" column={2} bordered size="small" style={{ marginBottom: 24 }}>
        <Descriptions.Item label="Value" span={1}>
          <Text strong style={{ color: '#4f46e5', fontSize: 15 }}>
            {formatCurrency(deal.dealValue)}
          </Text>
        </Descriptions.Item>
        <Descriptions.Item label="Currency">{deal.currency ?? 'INR'}</Descriptions.Item>

        <Descriptions.Item label="Customer" span={1}>
          {deal.customerName || <span style={{ color: '#94a3b8' }}>—</span>}
        </Descriptions.Item>
        <Descriptions.Item label="Contact">
          {deal.contactName || <span style={{ color: '#94a3b8' }}>General Customer</span>}
        </Descriptions.Item>

        <Descriptions.Item label="Plan Type" span={1}>
          {deal.planType ? <Tag color="blue">{deal.planType}</Tag> : <span style={{ color: '#94a3b8' }}>—</span>}
        </Descriptions.Item>
        <Descriptions.Item label="Device Count">
          {deal.deviceCount != null ? `${deal.deviceCount} devices` : <span style={{ color: '#94a3b8' }}>—</span>}
        </Descriptions.Item>

        <Descriptions.Item label="Assigned To" span={1}>
          {deal.assignedTo ?? '—'}
        </Descriptions.Item>
        <Descriptions.Item label="Close Date">
          {deal.expectedCloseDate
            ? dayjs(deal.expectedCloseDate).format('DD MMM YYYY')
            : <span style={{ color: '#94a3b8' }}>—</span>}
        </Descriptions.Item>

        <Descriptions.Item label="Created" span={2}>
          {dayjs(deal.createdAt).format('DD MMM YYYY, HH:mm')}
        </Descriptions.Item>

        {deal.notes && (
          <Descriptions.Item label="Notes" span={2}>
            {deal.notes}
          </Descriptions.Item>
        )}
        {deal.lostReason && (
          <Descriptions.Item label="Lost Reason" span={2}>
            <Tag color="red" style={{ fontWeight: 600 }}>{deal.lostReason}</Tag>
          </Descriptions.Item>
        )}
      </Descriptions>

      {/* ── Stage History Timeline ── */}
      <div style={{ marginBottom: 24 }}>
        <Title level={5} style={{ fontSize: 14, fontWeight: 700, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
          ⏱️ Stage Transition History
        </Title>

        {loadingHistory ? (
          <Spin style={{ display: 'block', margin: '20px auto', textAlign: 'center' }} />
        ) : history.length === 0 ? (
          <Text type="secondary" style={{ fontStyle: 'italic' }}>No stage updates recorded.</Text>
        ) : (
          <div style={{ padding: '10px 4px' }}>
            <Timeline
              items={history.map((h) => ({
                key: h.id,
                color: h.newStage === 'WON' ? '#10b981' : h.newStage === 'LOST' ? '#ef4444' : '#4f46e5',
                children: (
                  <div>
                    <Space size={4} wrap>
                      <Text strong style={{ fontSize: 13 }}>{h.newStage}</Text>
                      {h.oldStage && (
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          (from {h.oldStage})
                        </Text>
                      )}
                      {h.changedBy && (
                        <Text type="secondary" style={{ fontSize: 11, fontStyle: 'italic' }}>
                          by {h.changedBy}
                        </Text>
                      )}
                    </Space>
                    {h.reason && (
                      <div style={{ marginTop: 4, padding: '4px 8px', background: '#f8fafc', borderRadius: 6, border: '1px solid #f1f5f9', fontSize: 12, color: '#475569' }}>
                        {h.reason}
                      </div>
                    )}
                    <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
                      {dayjs(h.changedAt).format('DD MMM YYYY, HH:mm')} ({dayjs(h.changedAt).fromNow()})
                    </div>
                  </div>
                ),
              }))}
            />
          </div>
        )}
      </div>

      {/* ── Related Follow-ups ── */}
      <div style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <Title level={5} style={{ fontSize: 14, fontWeight: 700, margin: 0 }}>
            ⏰ Linked Follow-ups
          </Title>
          <Button
            size="small"
            type="link"
            icon={<PlusOutlined />}
            onClick={() => setFollowupModalOpen(true)}
            style={{ fontWeight: 600 }}
          >
            Add Follow-up
          </Button>
        </div>

        {loadingFollowups ? (
          <Spin style={{ display: 'block', margin: '20px auto', textAlign: 'center' }} />
        ) : followups.length === 0 ? (
          <div style={{ padding: '12px', border: '1px dashed #e2e8f0', borderRadius: 8, textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>
            No follow-ups linked to this deal.
          </div>
        ) : (
          <List
            size="small"
            bordered
            dataSource={followups}
            renderItem={(f) => {
              const sDate = dayjs(f.scheduledAt)
              const isOverdue = f.status === 'PENDING' && sDate.isBefore(dayjs())
              return (
                <List.Item
                  key={f.id}
                  style={{
                    background: f.status === 'COMPLETED' ? '#f0fdf4' : f.status === 'CANCELLED' ? '#f8fafc' : '#fff'
                  }}
                  actions={[
                    f.status === 'PENDING' && (
                      <Button
                        key="complete"
                        size="small"
                        type="text"
                        style={{ color: '#10b981' }}
                        icon={<CheckCircleOutlined />}
                        onClick={() => completeFollowupMutation.mutate(f.id)}
                      />
                    ),
                    f.status === 'PENDING' && (
                      <Popconfirm
                        key="cancel"
                        title="Cancel this follow-up?"
                        onConfirm={() => cancelFollowupMutation.mutate(f.id)}
                        okText="Yes"
                        cancelText="No"
                      >
                        <Button size="small" type="text" danger icon={<CloseOutlined />} />
                      </Popconfirm>
                    ),
                  ].filter(Boolean)}
                >
                  <List.Item.Meta
                    title={
                      <Space>
                        <Text strong style={{ fontSize: 13 }}>{f.subject}</Text>
                        <Tag color={f.status === 'COMPLETED' ? 'success' : f.status === 'CANCELLED' ? 'default' : isOverdue ? 'error' : 'processing'} style={{ fontSize: 10, borderRadius: 8 }}>
                          {f.status === 'PENDING' && isOverdue ? 'Overdue' : f.status}
                        </Tag>
                      </Space>
                    }
                    description={
                      <div style={{ fontSize: 12 }}>
                        <div>Due: <span style={{ color: isOverdue ? '#ef4444' : '#64748b', fontWeight: isOverdue ? 600 : 400 }}>{sDate.format('DD MMM, HH:mm')}</span> ({sDate.fromNow()})</div>
                        {f.notes && <div style={{ color: '#475569', fontStyle: 'italic', marginTop: 2 }}>{f.notes}</div>}
                      </div>
                    }
                  />
                </List.Item>
              )
            }}
          />
        )}
      </div>

      {/* ── Stage Transition Controls ── */}
      {nextStages.length > 0 && (
        <>
          <Divider style={{ margin: '16px 0' }} />
          <div
            style={{
              background: 'linear-gradient(135deg, rgba(79,70,229,0.04), rgba(124,58,237,0.04))',
              borderRadius: 12,
              padding: '16px',
              border: '1px solid rgba(79,70,229,0.12)',
            }}
          >
            <Text strong style={{ fontSize: 13, color: '#3730a3' }}>Move Deal to Next Stage</Text>
            <div style={{ marginTop: 12 }}>
              <Space wrap>
                {nextStages.map((stage) => {
                  const isWon  = stage === 'WON'
                  const isLost = stage === 'LOST'
                  return (
                    <Button
                      key={stage}
                      id={`drawer-btn-stage-${stage}`}
                      type={targetStage === stage ? 'primary' : 'default'}
                      icon={isWon ? <TrophyOutlined /> : isLost ? <CloseCircleOutlined /> : <RightCircleOutlined />}
                      style={{
                        borderColor: isWon ? '#10b981' : isLost ? '#ef4444' : '#4f46e5',
                        color: targetStage === stage
                          ? '#fff'
                          : isWon ? '#10b981' : isLost ? '#ef4444' : '#4f46e5',
                        background: targetStage === stage
                          ? isWon ? '#10b981' : isLost ? '#ef4444' : '#4f46e5'
                          : 'transparent',
                        borderRadius: 8
                      }}
                      onClick={() => setTargetStage(stage)}
                    >
                      {stage.replace('_', ' ')}
                    </Button>
                  )
                })}
              </Space>

              {targetStage === 'LOST' && (
                <Input
                  id="drawer-input-lost-reason"
                  placeholder="Reason for losing this deal..."
                  style={{ marginTop: 10, borderRadius: 6 }}
                  value={lostReason}
                  onChange={(e) => setLostReason(e.target.value)}
                />
              )}

              {targetStage && (
                <div style={{ marginTop: 10 }}>
                  <Button
                    id="drawer-btn-confirm-stage-transition"
                    type="primary"
                    loading={transitionMutation.isPending}
                    onClick={() => transitionMutation.mutate()}
                    disabled={targetStage === 'LOST' && !lostReason.trim()}
                    style={{ borderRadius: 6 }}
                  >
                    Confirm Move to {targetStage.replace('_', ' ')}
                  </Button>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {(deal.stage === 'WON' || deal.stage === 'LOST') && (
        <div
          style={{
            marginTop: 16,
            padding: '12px 16px',
            background: deal.stage === 'WON' ? 'rgba(16,185,129,0.08)' : 'rgba(239,68,68,0.08)',
            borderRadius: 10,
            border: `1px solid ${deal.stage === 'WON' ? 'rgba(16,185,129,0.2)' : 'rgba(239,68,68,0.2)'}`,
            textAlign: 'center',
          }}
        >
          {deal.stage === 'WON' ? (
            <Text style={{ color: '#10b981', fontWeight: 600 }}>
              🏆 This deal was WON {deal.actualCloseDate && `on ${dayjs(deal.actualCloseDate).format('DD MMM YYYY')}`}
            </Text>
          ) : (
            <Text style={{ color: '#ef4444', fontWeight: 600 }}>
              ❌ This deal was LOST {deal.lostReason && `— ${deal.lostReason}`}
            </Text>
          )}
        </div>
      )}

      {/* Linked Followup scheduling modal */}
      <FollowupFormModal
        open={followupModalOpen}
        customerId={deal.customerId}
        onClose={() => setFollowupModalOpen(false)}
        onSubmit={handleScheduleFollowup}
        loading={scheduleFollowupMutation.isPending}
      />
    </Drawer>
  )
}

export default DealDetailModal
