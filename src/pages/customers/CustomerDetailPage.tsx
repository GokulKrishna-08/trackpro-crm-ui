/**
 * pages/customers/CustomerDetailPage.tsx — Route: /customers/:id
 *
 * Rich detail view for a single customer. Displays a profile card at the top
 * and a five-tab panel below for all related sub-entities.
 *
 * Features:
 *  - Customer avatar (initial letter), company name, status tag, "Change Status" button,
 *    "Edit" button (opens CustomerFormDrawer), and "Delete" button (soft-deletes and redirects).
 *  - Detail tabs (lazy-loaded when activated, caching query results):
 *    1. Timeline — Paginated unified activity timeline (conversations, status changes, follow-ups, deals).
 *    2. Contacts — Table listing contacts. Supports add/edit contact modals, delete, and set primary contact actions.
 *    3. Conversations — Card list of logged conversations with Log Conversation modal and filter by type.
 *    4. Follow-ups — Card list of follow-ups showing overdue tasks in red, Complete/Cancel task actions, and Add Follow-up modal.
 *    5. Deals — Card grid of deals showing value, stage, device counts, expected close, and inline Deal creation drawer.
 */
import React, { useState } from 'react'
import {
  Card, Button, Tag, Typography, Space, Tabs,
  Timeline, message, Popconfirm, Modal, Select, Input,
  Spin, Result, Avatar, Row, Col, Tooltip, Empty
} from 'antd'
import {
  ArrowLeftOutlined, PlusOutlined, DeleteOutlined, SwapOutlined, UserOutlined,
  PhoneOutlined, MailOutlined, CalendarOutlined, EditOutlined, StarFilled, StarOutlined
} from '@ant-design/icons'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'

// ── API Imports ──────────────────────────────────────────────────────────────
import {
  getCustomerById, transitionCustomerStatus, deleteCustomer, updateCustomer
} from '../../api/customerApi'
import {
  listContacts, createContact, updateContact, deleteContact, setPrimaryContact
} from '../../api/contactApi'
import {
  listConversations, createConversation, updateConversation, deleteConversation
} from '../../api/conversationApi'
import {
  listFollowups, createFollowup, completeFollowup, cancelFollowup, deleteFollowup
} from '../../api/followupApi'
import {
  createDeal, getDealPipeline
} from '../../api/dealApi'

// ── Custom Component Imports ──────────────────────────────────────────────────
import StatusTag from '../../components/StatusTag'
import CustomerFormDrawer from './CustomerFormDrawer'
import ConversationFormModal from './ConversationFormModal'
import FollowupFormModal from './FollowupFormModal'
import ContactFormModal from './ContactFormModal'
import DealFormDrawer from '../deals/DealFormDrawer'

// ── Type Imports ─────────────────────────────────────────────────────────────
import type {
  CustomerStatus, Conversation, ConversationRequest,
  FollowupRequest, UpdateCustomerRequest, Contact,
  ContactRequest, DealRequest, TimelineEntry
} from '../../types'

dayjs.extend(relativeTime)

const { Title, Text } = Typography

// ─────────────────────────────────────────────────────────────────────────────
// Child Components for Lazy-Loading Tab Content
// Each handles its own useQuery and mutations, enabling clean API lazy-loading.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * TimelineTabContent - Unified chronological timeline of customer events.
 */
const TimelineTabContent: React.FC<{ customerId: string }> = ({ customerId }) => {
  const [page, setPage] = useState(0)
  const pageSize = 20

  const { data, isLoading } = useQuery({
    queryKey: ['customer-timeline', customerId, page],
    queryFn: () => listCustomerTimeline(customerId, { page, size: pageSize }),
  })

  const entries = data?.content ?? []
  const total = data?.totalElements ?? 0

  if (isLoading) return <div style={{ textAlign: 'center', padding: 40 }}><Spin /></div>
  if (entries.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: 40, color: '#94a3b8' }}>
        No activity history recorded for this customer.
      </div>
    )
  }

  const getEntryIcon = (type: string, subType?: string) => {
    switch (type) {
      case 'CONVERSATION':
        if (subType === 'PHONE_CALL') return '📞'
        if (subType === 'EMAIL') return '✉️'
        if (subType === 'MEETING') return '🤝'
        if (subType === 'WHATSAPP') return '💬'
        return '📝'
      case 'STATUS_CHANGE': return '🔄'
      case 'FOLLOW_UP':     return '⏰'
      case 'DEAL_UPDATE':   return '💼'
      default:              return '📌'
    }
  }

  return (
    <div style={{ padding: '16px 0 24px' }}>
      <Timeline
        items={entries.map((h) => ({
          key: h.id,
          color: h.type === 'STATUS_CHANGE' ? '#7c3aed' : '#4f46e5',
          children: (
            <div style={{ marginBottom: 4 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 16 }}>{getEntryIcon(h.type, h.subType)}</span>
                <Text strong style={{ fontSize: 13 }}>{h.title}</Text>
                {h.performedBy && (
                  <Text type="secondary" style={{ fontSize: 11 }}>
                    by {h.performedBy}
                  </Text>
                )}
              </div>
              {h.description && (
                <div style={{ marginTop: 4, color: '#64748b', fontSize: 12 }}>
                  {h.description}
                </div>
              )}
              <Text style={{ fontSize: 11, color: '#94a3b8', display: 'block', marginTop: 2 }}>
                {dayjs(h.occurredAt).format('DD MMM YYYY, HH:mm')}
              </Text>
            </div>
          ),
        }))}
      />
      {total > pageSize && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
          <Space>
            <Button size="small" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Previous</Button>
            <Text style={{ fontSize: 12 }}>Page {page + 1} of {Math.ceil(total / pageSize)}</Text>
            <Button size="small" disabled={(page + 1) * pageSize >= total} onClick={() => setPage(p => p + 1)}>Next</Button>
          </Space>
        </div>
      )}
    </div>
  )
}

/**
 * ContactsTabContent - Tables list of contacts with add/edit modals.
 */
const ContactsTabContent: React.FC<{ customerId: string }> = ({ customerId }) => {
  const queryClient = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create')
  const [editingContact, setEditingContact] = useState<Contact | null>(null)

  // Copy Feedback States
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null)
  const [copiedPhone, setCopiedPhone] = useState<string | null>(null)

  // Expandable Notes State
  const [expandedNotes, setExpandedNotes] = useState<Record<string, boolean>>({})

  const { data: contacts = [], isLoading } = useQuery({
    queryKey: ['customer-contacts', customerId],
    queryFn: () => listContacts(customerId),
  })

  const createContactMutation = useMutation({
    mutationFn: (body: ContactRequest) => createContact(customerId, body),
    onSuccess: () => {
      message.success('Contact added successfully')
      queryClient.invalidateQueries({ queryKey: ['customer-contacts', customerId] })
      queryClient.invalidateQueries({ queryKey: ['customer-timeline', customerId] })
      setModalOpen(false)
    },
    onError: () => message.error('Failed to add contact'),
  })

  const updateContactMutation = useMutation({
    mutationFn: (body: ContactRequest) => updateContact(customerId, editingContact!.id, body),
    onSuccess: () => {
      message.success('Contact updated')
      queryClient.invalidateQueries({ queryKey: ['customer-contacts', customerId] })
      queryClient.invalidateQueries({ queryKey: ['customer-timeline', customerId] })
      setModalOpen(false)
    },
    onError: () => message.error('Failed to update contact'),
  })

  const deleteContactMutation = useMutation({
    mutationFn: (contactId: string) => deleteContact(customerId, contactId),
    onSuccess: () => {
      message.success('Contact removed')
      queryClient.invalidateQueries({ queryKey: ['customer-contacts', customerId] })
      queryClient.invalidateQueries({ queryKey: ['customer-timeline', customerId] })
    },
    onError: () => message.error('Failed to remove contact'),
  })

  const setPrimaryMutation = useMutation({
    mutationFn: (contactId: string) => setPrimaryContact(customerId, contactId),
    onSuccess: () => {
      message.success('Primary contact updated')
      queryClient.invalidateQueries({ queryKey: ['customer-contacts', customerId] })
      queryClient.invalidateQueries({ queryKey: ['customer-timeline', customerId] })
    },
  })

  const handleOpenCreate = () => {
    setModalMode('create')
    setEditingContact(null)
    setModalOpen(true)
  }

  const handleOpenEdit = (c: Contact) => {
    setModalMode('edit')
    setEditingContact(c)
    setModalOpen(true)
  }

  const handleFormSubmit = async (values: ContactRequest) => {
    if (modalMode === 'create') {
      await createContactMutation.mutateAsync(values)
    } else {
      await updateContactMutation.mutateAsync(values)
    }
  }

  const handleCopy = (text: string, id: string, type: 'email' | 'phone') => {
    navigator.clipboard.writeText(text)
    if (type === 'email') {
      setCopiedEmail(id)
      setTimeout(() => setCopiedEmail(null), 2000)
    } else {
      setCopiedPhone(id)
      setTimeout(() => setCopiedPhone(null), 2000)
    }
    message.success(`${type === 'email' ? 'Email' : 'Phone'} copied to clipboard`)
  }

  const toggleNotes = (id: string) => {
    setExpandedNotes(prev => ({ ...prev, [id]: !prev[id] }))
  }

  return (
    <div style={{ padding: '16px 0 24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Title level={4} style={{ margin: 0, color: '#334155' }}>
          Contacts ({contacts.length})
        </Title>
        <Button
          id="btn-add-contact"
          type="primary"
          icon={<PlusOutlined />}
          onClick={handleOpenCreate}
        >
          Add Contact
        </Button>
      </div>

      {isLoading ? (
        <div style={{ textAlign: 'center', padding: '40px 0' }}>
          <Spin />
        </div>
      ) : contacts.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px 20px', background: '#f8fafc', borderRadius: 12, border: '1px dashed #cbd5e1' }}>
          <Empty description="No contacts yet. Add the first contact." />
        </div>
      ) : (
        <Space direction="vertical" style={{ width: '100%' }} size={16}>
          {contacts.map((contact) => (
            <Card
              key={contact.id}
              style={{
                borderRadius: 12,
                border: contact.isPrimary ? '1px solid #fde047' : '1px solid #e2e8f0',
                background: contact.isPrimary ? '#fefce8' : '#ffffff',
                boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
              }}
              bodyStyle={{ padding: 16 }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    {contact.isPrimary && <StarFilled style={{ color: '#eab308', fontSize: 16 }} />}
                    <span style={{ fontWeight: 700, fontSize: 16, color: '#1e293b' }}>
                      {`${contact.firstName} ${contact.lastName || ''}`.trim()}
                    </span>
                    {contact.designation && (
                      <span style={{ color: '#64748b', fontSize: 14 }}>
                        — {contact.designation}
                      </span>
                    )}
                    {contact.isPrimary && (
                      <Tag color="gold" style={{ borderRadius: 10, fontWeight: 600 }}>
                        Primary Contact
                      </Tag>
                    )}
                  </div>

                  <Space size={16} style={{ color: '#475569', fontSize: 13, marginTop: 6 }} wrap>
                    {contact.email && (
                      <Tooltip title={copiedEmail === contact.id ? 'Copied!' : 'Click to copy email'}>
                        <span
                          style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', color: '#4f46e5', fontWeight: 500 }}
                          onClick={() => handleCopy(contact.email!, contact.id, 'email')}
                        >
                          <MailOutlined />
                          {contact.email}
                        </span>
                      </Tooltip>
                    )}
                    {contact.email && contact.phone && <span style={{ color: '#cbd5e1' }}>|</span>}
                    {contact.phone && (
                      <Tooltip title={copiedPhone === contact.id ? 'Copied!' : 'Click to copy phone'}>
                        <span
                          style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', color: '#10b981', fontWeight: 500 }}
                          onClick={() => handleCopy(contact.phone!, contact.id, 'phone')}
                        >
                          <PhoneOutlined />
                          {contact.phone}
                        </span>
                      </Tooltip>
                    )}
                  </Space>

                  {contact.notes && (
                    <div style={{ marginTop: 10, fontSize: 13, color: '#64748b' }}>
                      <span style={{ fontWeight: 600, color: '#475569', marginRight: 4 }}>Notes:</span>
                      <span>
                        {expandedNotes[contact.id] || contact.notes.length <= 120 ? (
                          contact.notes
                        ) : (
                          `${contact.notes.substring(0, 120)}...`
                        )}
                        {contact.notes.length > 120 && (
                          <Button
                            type="link"
                            size="small"
                            onClick={() => toggleNotes(contact.id)}
                            style={{ padding: '0 4px', height: 'auto', fontSize: 12, verticalAlign: 'baseline' }}
                          >
                            {expandedNotes[contact.id] ? 'Show Less' : 'Show More'}
                          </Button>
                        )}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 12, marginTop: 12, borderTop: '1px solid #f1f5f9', paddingTop: 12 }}>
                <Button
                  type="text"
                  size="small"
                  icon={<EditOutlined />}
                  style={{ color: '#4f46e5', fontWeight: 600 }}
                  onClick={() => handleOpenEdit(contact)}
                >
                  Edit
                </Button>

                {!contact.isPrimary && (
                  <Button
                    type="text"
                    size="small"
                    icon={<StarOutlined />}
                    style={{ color: '#eab308', fontWeight: 600 }}
                    onClick={() => setPrimaryMutation.mutate(contact.id)}
                  >
                    Set Primary
                  </Button>
                )}

                <Popconfirm
                  title={contact.isPrimary ? 'This is the primary contact. Are you sure?' : 'Are you sure you want to delete this contact?'}
                  onConfirm={() => deleteContactMutation.mutate(contact.id)}
                  okText="Delete"
                  okButtonProps={{ danger: true }}
                >
                  <Button
                    type="text"
                    size="small"
                    danger
                    icon={<DeleteOutlined />}
                    style={{ fontWeight: 600, marginLeft: 'auto' }}
                  >
                    Delete
                  </Button>
                </Popconfirm>
              </div>
            </Card>
          ))}
        </Space>
      )}

      <ContactFormModal
        open={modalOpen}
        mode={modalMode}
        initialData={editingContact}
        onClose={() => setModalOpen(false)}
        onSubmit={handleFormSubmit}
        loading={createContactMutation.isPending || updateContactMutation.isPending}
      />
    </div>
  )
}

/**
 * ConversationsTabContent - Customer conversation log with add modal and type filters.
 */
const ConversationsTabContent: React.FC<{ customerId: string }> = ({ customerId }) => {
  const queryClient = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [editingConv, setEditingConv] = useState<Conversation | null>(null)
  const [filterType, setFilterType] = useState<string | undefined>()

  const { data: convsData, isLoading } = useQuery({
    queryKey: ['conversations', customerId, filterType],
    queryFn: () => listConversations(customerId, { type: filterType, page: 0, size: 100 }),
  })
  const conversations = convsData?.content ?? []

  const createConvMutation = useMutation({
    mutationFn: (body: ConversationRequest) => createConversation(customerId, body),
    onSuccess: () => {
      message.success('Conversation logged')
      queryClient.invalidateQueries({ queryKey: ['conversations', customerId] })
      queryClient.invalidateQueries({ queryKey: ['customer-timeline', customerId] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-activity'] })
      setModalOpen(false)
    },
    onError: () => message.error('Failed to log conversation'),
  })

  const updateConvMutation = useMutation({
    mutationFn: (body: ConversationRequest) =>
      updateConversation(customerId, editingConv!.id, body),
    onSuccess: () => {
      message.success('Conversation updated')
      queryClient.invalidateQueries({ queryKey: ['conversations', customerId] })
      queryClient.invalidateQueries({ queryKey: ['customer-timeline', customerId] })
      setModalOpen(false)
    },
    onError: () => message.error('Failed to update conversation'),
  })

  const deleteConvMutation = useMutation({
    mutationFn: (convId: string) => deleteConversation(customerId, convId),
    onSuccess: () => {
      message.success('Conversation deleted')
      queryClient.invalidateQueries({ queryKey: ['conversations', customerId] })
      queryClient.invalidateQueries({ queryKey: ['customer-timeline', customerId] })
    },
  })

  const handleOpenCreate = () => {
    setEditingConv(null)
    setModalOpen(true)
  }

  const handleOpenEdit = (c: Conversation) => {
    setEditingConv(c)
    setModalOpen(true)
  }

  const handleFormSubmit = async (values: ConversationRequest) => {
    if (editingConv) {
      await updateConvMutation.mutateAsync(values)
    } else {
      await createConvMutation.mutateAsync(values)
    }
  }

  const getConvTypeDetails = (type: string) => {
    switch (type) {
      case 'PHONE_CALL': return { icon: '📞', label: 'Call' }
      case 'EMAIL':      return { icon: '✉️', label: 'Email' }
      case 'MEETING':    return { icon: '🤝', label: 'Meeting' }
      case 'WHATSAPP':   return { icon: '💬', label: 'WhatsApp' }
      case 'NOTE':       return { icon: '📝', label: 'Note' }
      default:           return { icon: '📌', label: type }
    }
  }

  return (
    <div style={{ padding: '16px 0 24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Select
          id="select-filter-conv-type"
          placeholder="Filter by type"
          allowClear
          style={{ width: 160 }}
          value={filterType}
          onChange={(v) => setFilterType(v)}
          options={[
            { label: 'Phone Call', value: 'PHONE_CALL' },
            { label: 'Email', value: 'EMAIL' },
            { label: 'Meeting', value: 'MEETING' },
            { label: 'WhatsApp', value: 'WHATSAPP' },
            { label: 'Note', value: 'NOTE' },
          ]}
        />
        <Button
          id="btn-add-conversation"
          type="primary"
          icon={<PlusOutlined />}
          onClick={handleOpenCreate}
        >
          Log Conversation
        </Button>
      </div>

      {isLoading ? (
        <div style={{ textAlign: 'center', padding: 40 }}><Spin /></div>
      ) : conversations.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 40, color: '#94a3b8' }}>
          No conversations logged. Click "Log Conversation" to add one.
        </div>
      ) : (
        <Row gutter={[12, 12]}>
          {conversations.map((c) => {
            const { icon, label } = getConvTypeDetails(c.type)
            return (
              <Col xs={24} sm={12} key={c.id}>
                <Card
                  size="small"
                  title={
                    <Space>
                      <span>{icon}</span>
                      <span style={{ fontWeight: 600 }}>
                        {`${label}${c.contactName ? ' with ' + c.contactName : ''}`}
                      </span>
                    </Space>
                  }
                  extra={
                    <Space size={12} onClick={(e) => e.stopPropagation()}>
                      {c.durationMins && (
                        <span style={{ fontSize: 12, color: '#64748b', fontWeight: 500 }}>
                          ⏱️ {c.durationMins} mins
                        </span>
                      )}
                      <Popconfirm
                        title="Delete this conversation log?"
                        onConfirm={() => deleteConvMutation.mutate(c.id)}
                        okText="Delete"
                        okButtonProps={{ danger: true }}
                      >
                        <Button size="small" type="text" danger icon={<DeleteOutlined />} />
                      </Popconfirm>
                    </Space>
                  }
                  onClick={() => handleOpenEdit(c)}
                  style={{ borderRadius: 8, height: '100%', cursor: 'pointer' }}
                >
                  {c.subject && (
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#1e293b', marginBottom: 4 }}>
                      {c.subject}
                    </div>
                  )}
                  <div style={{ fontSize: 12, color: '#475569', marginBottom: 8, minHeight: 36 }}>
                    {c.notes}
                  </div>
                  <div style={{ fontSize: 11, color: '#94a3b8', borderTop: '1px solid #f1f5f9', paddingTop: 6 }}>
                    Logged by {c.loggedBy || 'System'} | {dayjs(c.conversationAt).format('D MMM YYYY, h:mm A')}
                  </div>
                </Card>
              </Col>
            )
          })}
        </Row>
      )}

      <ConversationFormModal
        open={modalOpen}
        customerId={customerId}
        initialData={editingConv}
        onClose={() => setModalOpen(false)}
        onSubmit={handleFormSubmit}
        loading={createConvMutation.isPending || updateConvMutation.isPending}
      />
    </div>
  )
}

/**
 * FollowupsTabContent - Follow-up scheduling card list displaying overdue in red.
 */
const FollowupsTabContent: React.FC<{ customerId: string }> = ({ customerId }) => {
  const queryClient = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)

  const { data: followupsData, isLoading } = useQuery({
    queryKey: ['followups', customerId],
    queryFn: () => listFollowups(customerId, { page: 0, size: 100 }),
  })
  const followups = followupsData?.content ?? []

  const createFollowupMutation = useMutation({
    mutationFn: (body: FollowupRequest) => createFollowup(customerId, body),
    onSuccess: () => {
      message.success('Follow-up scheduled')
      queryClient.invalidateQueries({ queryKey: ['followups', customerId] })
      queryClient.invalidateQueries({ queryKey: ['customer-timeline', customerId] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      setModalOpen(false)
    },
    onError: () => message.error('Failed to schedule follow-up'),
  })

  const completeFollowupMutation = useMutation({
    mutationFn: (fid: string) => completeFollowup(fid),
    onSuccess: () => {
      message.success('Follow-up completed ✅')
      queryClient.invalidateQueries({ queryKey: ['followups', customerId] })
      queryClient.invalidateQueries({ queryKey: ['customer-timeline', customerId] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  const cancelFollowupMutation = useMutation({
    mutationFn: (fid: string) => cancelFollowup(fid),
    onSuccess: () => {
      message.success('Follow-up cancelled')
      queryClient.invalidateQueries({ queryKey: ['followups', customerId] })
      queryClient.invalidateQueries({ queryKey: ['customer-timeline', customerId] })
    },
  })

  const deleteFollowupMutation = useMutation({
    mutationFn: (fid: string) => deleteFollowup(fid),
    onSuccess: () => {
      message.success('Follow-up deleted')
      queryClient.invalidateQueries({ queryKey: ['followups', customerId] })
      queryClient.invalidateQueries({ queryKey: ['customer-timeline', customerId] })
    },
  })

  return (
    <div style={{ padding: '16px 0 24px' }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
        <Button
          id="btn-add-followup"
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => setModalOpen(true)}
        >
          Add Follow-up
        </Button>
      </div>

      {isLoading ? (
        <div style={{ textAlign: 'center', padding: 40 }}><Spin /></div>
      ) : followups.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 40, color: '#94a3b8' }}>
          No follow-ups scheduled. Click "Add Follow-up" to schedule one.
        </div>
      ) : (
        <Row gutter={[12, 12]}>
          {followups.map((f) => {
            const scheduledDate = dayjs(f.scheduledAt)
            const isOverdue = f.status === 'PENDING' && scheduledDate.isBefore(dayjs())
            return (
              <Col xs={24} sm={12} key={f.id}>
                <Card
                  size="small"
                  title={
                    <Space>
                      <span>⏰</span>
                      <span style={{ fontWeight: 600 }}>{f.subject}</span>
                    </Space>
                  }
                  extra={
                    <Space size={4}>
                      <StatusTag type="followup" value={f.status} />
                      <Popconfirm
                        title="Delete this follow-up?"
                        onConfirm={() => deleteFollowupMutation.mutate(f.id)}
                        okText="Delete"
                        okButtonProps={{ danger: true }}
                      >
                        <Button size="small" type="text" danger icon={<DeleteOutlined />} />
                      </Popconfirm>
                    </Space>
                  }
                  style={{
                    borderRadius: 8,
                    height: '100%',
                    borderLeft: isOverdue ? '4px solid #ef4444' : '1px solid #e2e8f0'
                  }}
                >
                  {f.notes && (
                    <div style={{ fontSize: 13, color: '#475569', marginBottom: 6 }}>
                      {f.notes}
                    </div>
                  )}
                  <div style={{ fontSize: 12, marginBottom: 8 }}>
                    <strong>Due:</strong>{' '}
                    <span style={{ color: isOverdue ? '#ef4444' : '#64748b', fontWeight: isOverdue ? 600 : 400 }}>
                      {scheduledDate.format('DD MMM YYYY, HH:mm')} ({scheduledDate.fromNow()})
                    </span>
                  </div>
                  {f.assignedTo && (
                    <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 8 }}>
                      Assigned: {f.assignedTo}
                    </div>
                  )}

                  {f.status === 'PENDING' && (
                    <Space size={6} style={{ marginTop: 4 }}>
                      <Button
                        size="small"
                        type="primary"
                        onClick={() => completeFollowupMutation.mutate(f.id)}
                      >
                        Complete
                      </Button>
                      <Button
                        size="small"
                        onClick={() => cancelFollowupMutation.mutate(f.id)}
                      >
                        Cancel
                      </Button>
                    </Space>
                  )}
                </Card>
              </Col>
            )
          })}
        </Row>
      )}

      <FollowupFormModal
        open={modalOpen}
        customerId={customerId}
        onClose={() => setModalOpen(false)}
        onSubmit={async (_cid, values) => { await createFollowupMutation.mutateAsync(values) }}
        loading={createFollowupMutation.isPending}
      />
    </div>
  )
}

/**
 * DealsTabContent - Deal cards list displaying Stage, value, expected close and device count.
 */
const DealsTabContent: React.FC<{ customerId: string }> = ({ customerId }) => {
  const queryClient = useQueryClient()
  const [drawerOpen, setDrawerOpen] = useState(false)

  const { data: pipelineData, isLoading } = useQuery({
    queryKey: ['customer-deals', customerId],
    queryFn: () => getDealPipeline({ customerId }),
  })
  const deals = pipelineData?.flatMap((stage) => stage.deals) ?? []

  const createDealMutation = useMutation({
    mutationFn: (body: DealRequest) => createDeal(customerId, body),
    onSuccess: () => {
      message.success('Deal created successfully')
      queryClient.invalidateQueries({ queryKey: ['customer-deals', customerId] })
      queryClient.invalidateQueries({ queryKey: ['customer-timeline', customerId] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      setDrawerOpen(false)
    },
    onError: () => message.error('Failed to create deal'),
  })

  return (
    <div style={{ padding: '16px 0 24px' }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
        <Button
          id="btn-add-deal"
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => setDrawerOpen(true)}
        >
          Add Deal
        </Button>
      </div>

      {isLoading ? (
        <div style={{ textAlign: 'center', padding: 40 }}><Spin /></div>
      ) : deals.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 40, color: '#94a3b8' }}>
          No deals created for this customer. Click "Add Deal" to create one.
        </div>
      ) : (
        <Row gutter={[12, 12]}>
          {deals.map((deal) => (
            <Col xs={24} sm={12} md={8} key={deal.id}>
              <Card
                size="small"
                title={<span style={{ fontWeight: 600 }}>{deal.title}</span>}
                extra={<StatusTag type="deal" value={deal.stage} />}
                style={{ borderRadius: 8, height: '100%' }}
              >
                <div style={{ fontSize: 13 }}>
                  <div style={{ marginBottom: 4 }}>
                    <strong>Value:</strong> {deal.currency || '₹'} {deal.dealValue.toLocaleString()}
                  </div>
                  {deal.deviceCount !== undefined && deal.deviceCount !== null && (
                    <div style={{ marginBottom: 4 }}>
                      <strong>Device Count:</strong> {deal.deviceCount}
                    </div>
                  )}
                  {deal.expectedCloseDate && (
                    <div style={{ marginBottom: 4 }}>
                      <strong>Expected Close:</strong> {dayjs(deal.expectedCloseDate).format('DD MMM YYYY')}
                    </div>
                  )}
                  {deal.assignedTo && (
                    <div style={{ color: '#94a3b8', fontSize: 11, marginTop: 6 }}>
                      Assigned: {deal.assignedTo}
                    </div>
                  )}
                </div>
              </Card>
            </Col>
          ))}
        </Row>
      )}

      <DealFormDrawer
        open={drawerOpen}
        mode="create"
        preselectedCustomerId={customerId}
        onClose={() => setDrawerOpen(false)}
        onSubmit={async (_, values) => {
          await createDealMutation.mutateAsync(values)
        }}
        loading={createDealMutation.isPending}
      />
    </div>
  )
}

// ── Customer Timeline API Helper ──────────────────────────────────────────────
const listCustomerTimeline = async (
  customerId: string,
  params?: { page?: number; size?: number }
): Promise<{ content: TimelineEntry[]; totalElements: number }> => {
  const { listCustomerTimeline } = await import('../../api/customerApi')
  return listCustomerTimeline(customerId, params)
}

// ─────────────────────────────────────────────────────────────────────────────
// CustomerDetailPage Container Component
// ─────────────────────────────────────────────────────────────────────────────
const CustomerDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  // ── State variables ────────────────────────────────────────────────────────
  const [statusModalOpen, setStatusModalOpen] = useState(false)
  const [drawerOpen, setDrawerOpen]           = useState(false)
  const [newStatus, setNewStatus]             = useState<CustomerStatus>('LEAD')
  const [statusReason, setStatusReason]       = useState('')

  // ── Customer details data fetch ──
  const { data: customer, isLoading: loadingCustomer, isError } = useQuery({
    queryKey: ['customer', id],
    queryFn: () => getCustomerById(id!),
    enabled: !!id,
  })

  // ── Mutations ──
  const transitionMutation = useMutation({
    mutationFn: () =>
      transitionCustomerStatus(id!, { newStatus, reason: statusReason }),
    onSuccess: () => {
      message.success(`Status changed to ${newStatus}`)
      queryClient.invalidateQueries({ queryKey: ['customer', id] })
      queryClient.invalidateQueries({ queryKey: ['customer-timeline', id] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      setStatusModalOpen(false)
    },
    onError: () => message.error('Failed to transition status'),
  })

  const updateMutation = useMutation({
    mutationFn: (body: UpdateCustomerRequest) => updateCustomer(id!, body),
    onSuccess: () => {
      message.success('Customer details updated successfully')
      queryClient.invalidateQueries({ queryKey: ['customer', id] })
      queryClient.invalidateQueries({ queryKey: ['customers'] })
      setDrawerOpen(false)
    },
    onError: () => message.error('Failed to update customer'),
  })

  const deleteCustomerMutation = useMutation({
    mutationFn: () => deleteCustomer(id!),
    onSuccess: () => {
      message.success('Customer deleted successfully')
      queryClient.invalidateQueries({ queryKey: ['customers'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      navigate('/customers')
    },
    onError: () => message.error('Failed to delete customer'),
  })

  if (loadingCustomer) {
    return (
      <div style={{ textAlign: 'center', padding: '80px 0' }}>
        <Spin size="large" />
      </div>
    )
  }

  // Render a clean, premium 404 Result block when customer is not found
  if (isError || !customer) {
    return (
      <Result
        status="404"
        title="Customer Not Found"
        subTitle="Sorry, the customer record does not exist or has been deleted."
        extra={
          <Button type="primary" onClick={() => navigate('/customers')}>
            Back to Customers
          </Button>
        }
      />
    )
  }

  return (
    <div className="animate-fade-in-up">
      {/* ── Back button row ── */}
      <Space style={{ marginBottom: 20 }}>
        <Button
          id="btn-back-customers"
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate('/customers')}
        >
          Back to Customers
        </Button>
      </Space>

      {/* ── Customer Profile Card ── */}
      <Card
        style={{
          marginBottom: 24,
          borderRadius: 14,
          border: '1px solid #e2e8f0',
          background: 'linear-gradient(135deg, #f8faff 0%, #faf8ff 100%)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 20, flexWrap: 'wrap' }}>
          <Avatar
            size={72}
            style={{
              background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
              fontSize: 28,
              fontWeight: 700,
              flexShrink: 0,
            }}
          >
            {customer.companyName?.charAt(0)?.toUpperCase()}
          </Avatar>

          <div style={{ flex: 1, minWidth: 200 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <Title level={4} style={{ margin: 0 }}>{customer.companyName}</Title>
              <StatusTag type="customer" value={customer.status} />
              
              <Button
                id="btn-transition-status"
                icon={<SwapOutlined />}
                size="small"
                type="dashed"
                onClick={() => { setNewStatus(customer.status); setStatusModalOpen(true) }}
              >
                Change Status
              </Button>
              <Button
                id="btn-edit-customer"
                icon={<EditOutlined />}
                size="small"
                onClick={() => setDrawerOpen(true)}
              >
                Edit
              </Button>
              <Popconfirm
                title="Delete this customer?"
                description="This will soft-delete the customer and redirect to the customer list."
                okText="Delete"
                okButtonProps={{ danger: true }}
                onConfirm={() => deleteCustomerMutation.mutate()}
              >
                <Button
                  id="btn-delete-customer"
                  icon={<DeleteOutlined />}
                  size="small"
                  danger
                >
                  Delete
                </Button>
              </Popconfirm>
            </div>
            
            <Space wrap style={{ marginTop: 8 }} size={16}>
              {customer.email && (
                <Space size={4}>
                  <MailOutlined style={{ color: '#94a3b8', fontSize: 12 }} />
                  <Text style={{ fontSize: 13, color: '#64748b' }}>{customer.email}</Text>
                </Space>
              )}
              {customer.phone && (
                <Space size={4}>
                  <PhoneOutlined style={{ color: '#94a3b8', fontSize: 12 }} />
                  <Text style={{ fontSize: 13, color: '#64748b' }}>{customer.phone}</Text>
                </Space>
              )}
              {customer.assignedTo && (
                <Space size={4}>
                  <UserOutlined style={{ color: '#94a3b8', fontSize: 12 }} />
                  <Text style={{ fontSize: 13, color: '#64748b' }}>{customer.assignedTo}</Text>
                </Space>
              )}
            </Space>
            {(customer.address || customer.city || customer.state || customer.country) && (
              <div style={{ marginTop: 8, fontSize: 12, color: '#64748b' }}>
                📍 {customer.address ? `${customer.address}, ` : ''}
                {customer.city ? `${customer.city}, ` : ''}
                {customer.state ? `${customer.state}, ` : ''}
                {customer.country || 'India'}
              </div>
            )}
          </div>

          <div style={{ textAlign: 'right' }}>
            <Space size={4}>
              <CalendarOutlined style={{ color: '#94a3b8', fontSize: 11 }} />
              <Text style={{ fontSize: 11, color: '#94a3b8' }}>
                Created {dayjs(customer.createdAt).fromNow()}
              </Text>
            </Space>
            {customer.source && (
              <div style={{ marginTop: 4 }}>
                <Tag color="geekblue" style={{ fontSize: 10 }}>Source: {customer.source}</Tag>
              </div>
            )}
            {customer.industry && (
              <div style={{ marginTop: 4 }}>
                <Tag color="purple" style={{ fontSize: 10 }}>Industry: {customer.industry}</Tag>
              </div>
            )}
          </div>
        </div>

        {customer.notes && (
          <div
            style={{
              marginTop: 16,
              padding: '10px 14px',
              background: 'rgba(79,70,229,0.04)',
              borderRadius: 8,
              borderLeft: '3px solid #4f46e5',
            }}
          >
            <Text style={{ fontSize: 12, color: '#64748b' }}>📝 {customer.notes}</Text>
          </div>
        )}
      </Card>

      {/* ── Tabs Layout with Lazy-Loading children ── */}
      <Card
        style={{ borderRadius: 14, border: '1px solid #e2e8f0' }}
        bodyStyle={{ padding: '0 24px 24px' }}
      >
        <Tabs
          defaultActiveKey="timeline"
          destroyInactiveTabPane={false} // cache tabs state to ensure fast switching
          items={[
            {
              key: 'timeline',
              label: (
                <Space>
                  <CalendarOutlined />
                  Timeline
                </Space>
              ),
              children: <TimelineTabContent customerId={id!} />,
            },
            {
              key: 'contacts',
              label: (
                <Space>
                  <UserOutlined />
                  Contacts
                </Space>
              ),
              children: <ContactsTabContent customerId={id!} />,
            },
            {
              key: 'conversations',
              label: (
                <Space>
                  <MailOutlined />
                  Conversations
                </Space>
              ),
              children: <ConversationsTabContent customerId={id!} />,
            },
            {
              key: 'followups',
              label: (
                <Space>
                  <CalendarOutlined />
                  Follow-ups
                </Space>
              ),
              children: <FollowupsTabContent customerId={id!} />,
            },
            {
              key: 'deals',
              label: (
                <Space>
                  <CalendarOutlined />
                  Deals
                </Space>
              ),
              children: <DealsTabContent customerId={id!} />,
            },
          ]}
        />
      </Card>

      {/* ── Status Transition Modal ── */}
      <Modal
        title="Change Customer Status"
        open={statusModalOpen}
        onCancel={() => setStatusModalOpen(false)}
        onOk={() => transitionMutation.mutate()}
        okText="Change Status"
        confirmLoading={transitionMutation.isPending}
        okButtonProps={{ id: 'btn-confirm-status-change' }}
      >
        <Space direction="vertical" style={{ width: '100%', marginTop: 16 }}>
          <Text strong>New Status:</Text>
          <Select
            id="select-new-status"
            style={{ width: '100%' }}
            value={newStatus}
            onChange={(v) => setNewStatus(v as CustomerStatus)}
            options={[
              { label: 'Lead', value: 'LEAD' },
              { label: 'Prospect', value: 'PROSPECT' },
              { label: 'Customer', value: 'CUSTOMER' },
              { label: 'Churned', value: 'CHURNED' },
            ]}
          />
          <Text strong>Reason (optional):</Text>
          <Input
            id="input-status-reason"
            placeholder="Why is this status changing?"
            value={statusReason}
            onChange={(e) => setStatusReason(e.target.value)}
          />
        </Space>
      </Modal>

      {/* ── Customer Details Drawer ── */}
      <CustomerFormDrawer
        open={drawerOpen}
        mode="edit"
        initialData={customer}
        onClose={() => setDrawerOpen(false)}
        onSubmit={async (values) => {
          await updateMutation.mutateAsync(values)
        }}
        loading={updateMutation.isPending}
      />
    </div>
  )
}

export default CustomerDetailPage
