/**
 * pages/deals/DealFormDrawer.tsx — Slide-in drawer for creating / editing a Deal.
 *
 * Renders an Ant Design `<Drawer>` with a validated form covering all editable
 * deal fields. Supports two modes:
 *
 *  - 'create' — includes a customer selector dropdown (required);
 *               form starts with stage=NEW, currency=INR
 *  - 'edit'   — hides the customer selector (cannot re-link a deal);
 *               pre-fills all fields from `initialData`
 *
 * Design note on the customer selector:
 *   The dropdown loads up to 100 customers from the API (GET /customers?size=100)
 *   when the drawer is open. For very large datasets a server-side search would be
 *   needed; this is acceptable for the current scale.
 *
 * The expectedCloseDate field uses a dayjs DatePicker whose value is formatted
 * to 'YYYY-MM-DD' before being passed to `onSubmit`.
 *
 * `onSubmit` receives both the customerId AND the DealRequest so the parent
 * can call the correct API (createDeal needs customerId; updateDeal does not).
 *
 * Used by: DealPipelinePage ("New Deal" button + Kanban card edit action)
 */
import React, { useEffect, useState } from 'react'
import {
  Drawer, Form, Input, InputNumber, Select, DatePicker,
  Button, Space, Typography, Row, Col, Modal,
} from 'antd'
import { useQuery } from '@tanstack/react-query'
import dayjs from 'dayjs'
import { listCustomers } from '../../api/customerApi'
import { listContacts } from '../../api/contactApi'
import type { Deal, DealRequest, DealStage } from '../../types'

const { Text } = Typography

// ─────────────────────────────────────────────────────────────────────────────
// DealFormDrawer — Slide-in drawer for creating / editing a deal
// ─────────────────────────────────────────────────────────────────────────────

interface DealFormDrawerProps {
  open: boolean
  mode: 'create' | 'edit'
  initialData?: Deal | null
  preselectedCustomerId?: string
  onClose: () => void
  onSubmit: (customerId: string, values: DealRequest) => Promise<void>
  loading?: boolean
}

const STAGE_OPTIONS: { label: string; value: DealStage }[] = [
  { label: '🆕 New',           value: 'NEW' },
  { label: '✅ Qualified',     value: 'QUALIFIED' },
  { label: '📄 Proposal Sent', value: 'PROPOSAL_SENT' },
  { label: '🤝 Negotiation',   value: 'NEGOTIATION' },
  { label: '🏆 Won',           value: 'WON' },
  { label: '❌ Lost',          value: 'LOST' },
]

const DealFormDrawer: React.FC<DealFormDrawerProps> = ({
  open,
  mode,
  initialData,
  preselectedCustomerId,
  onClose,
  onSubmit,
  loading,
}) => {
  const [form] = Form.useForm()
  const [selectedCustomerId, setSelectedCustomerId] = useState(
    preselectedCustomerId ?? ''
  )

  // Load customer list for the dropdown
  const { data: customersData } = useQuery({
    queryKey: ['customers-dropdown'],
    queryFn: () => listCustomers({ size: 100, page: 0 }),
    enabled: open,
  })
  const customerOptions = (customersData?.data ?? []).map((c) => ({
    label: c.companyName,
    value: c.id,
  }))

  // Fetch contacts dynamically based on selected customer
  const { data: contacts = [] } = useQuery({
    queryKey: ['customer-contacts', selectedCustomerId],
    queryFn: () => listContacts(selectedCustomerId),
    enabled: open && !!selectedCustomerId,
  })
  const contactOptions = [
    { label: 'General (no specific contact)', value: '' },
    ...contacts.map((c) => ({
      label: `${c.firstName} ${c.lastName || ''}`.trim(),
      value: c.id,
    })),
  ]

  useEffect(() => {
    if (open && mode === 'edit' && initialData) {
      form.setFieldsValue({
        title:             initialData.title,
        dealValue:         initialData.dealValue,
        currency:          initialData.currency ?? 'INR',
        stage:             initialData.stage,
        assignedTo:        initialData.assignedTo,
        notes:             initialData.notes,
        expectedCloseDate: initialData.expectedCloseDate
          ? dayjs(initialData.expectedCloseDate)
          : null,
        contactId:         initialData.contactId || '',
        deviceCount:       initialData.deviceCount,
        planType:          initialData.planType,
      })
      if (initialData.customerId) {
        setSelectedCustomerId(initialData.customerId)
      }
    } else if (open && mode === 'create') {
      form.resetFields()
      form.setFieldsValue({ stage: 'NEW', currency: 'INR', contactId: '' })
      setSelectedCustomerId(preselectedCustomerId ?? '')
    }
  }, [open, mode, initialData, preselectedCustomerId, form])

  /**
   * handleCancel - Unsaved changes guard.
   * Prompts the user before discarding unsaved edits in the deal pipeline form.
   */
  const handleCancel = () => {
    if (form.isFieldsTouched()) {
      Modal.confirm({
        title: 'Discard changes?',
        content: 'You have unsaved changes. Are you sure you want to discard them?',
        okText: 'Yes, Discard',
        cancelText: 'Keep Editing',
        okButtonProps: { danger: true },
        onOk: () => {
          form.resetFields()
          onClose()
        },
      })
    } else {
      form.resetFields()
      onClose()
    }
  }

  const handleFinish = async (
    values: any
  ) => {
    const payload: DealRequest = {
      title: values.title,
      dealValue: values.dealValue,
      currency: values.currency ?? 'INR',
      assignedTo: values.assignedTo || undefined,
      notes: values.notes || undefined,
      expectedCloseDate: values.expectedCloseDate
        ? values.expectedCloseDate.format('YYYY-MM-DD')
        : undefined,
      contactId: values.contactId || undefined,
      deviceCount: values.deviceCount ?? undefined,
      planType: values.planType || undefined,
      // Note: 'stage' is NOT sent on create — backend defaults to NEW.
      // Use the PATCH /deals/:id/stage endpoint to transition stages.
    }
    await onSubmit(selectedCustomerId, payload)
  }

  return (
    <Drawer
      title={
        <Space direction="vertical" size={0}>
          <Text strong style={{ fontSize: 16 }}>
            {mode === 'create' ? '➕ New Deal' : '✏️ Edit Deal'}
          </Text>
          <Text style={{ fontSize: 12, color: '#94a3b8', fontWeight: 400 }}>
            {mode === 'create'
              ? 'Create a new deal in the sales pipeline'
              : `Editing: ${initialData?.title}`}
          </Text>
        </Space>
      }
      open={open}
      onClose={handleCancel}
      width={500}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Button onClick={handleCancel}>Cancel</Button>
          <Button
            type="primary"
            loading={loading}
            id={mode === 'create' ? 'btn-create-deal' : 'btn-update-deal'}
            onClick={() => form.submit()}
            disabled={!selectedCustomerId}
          >
            {mode === 'create' ? 'Create Deal' : 'Save Changes'}
          </Button>
        </div>
      }
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleFinish}
        requiredMark={false}
      >
        {mode === 'create' && (
          <Form.Item label="Customer" required>
            <Select
              id="select-deal-customer"
              placeholder="Select customer"
              showSearch
              filterOption={(input, option) =>
                (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
              }
              options={customerOptions}
              value={selectedCustomerId || undefined}
              onChange={(v) => {
                setSelectedCustomerId(v)
                form.setFieldValue('contactId', '')
              }}
            />
          </Form.Item>
        )}

        <Form.Item label="Contact" name="contactId">
          <Select
            id="select-deal-contact"
            placeholder="Select contact person"
            disabled={!selectedCustomerId}
            options={contactOptions}
          />
        </Form.Item>

        <Form.Item
          label="Deal Title"
          name="title"
          rules={[{ required: true, message: 'Title is required' }]}
        >
          <Input id="input-deal-title" placeholder="e.g. Enterprise License Q3" />
        </Form.Item>

        <Row gutter={12}>
          <Col span={16}>
            <Form.Item
              label="Deal Value"
              name="dealValue"
              rules={[{ required: true, message: 'Value is required' }]}
            >
              <InputNumber
                id="input-deal-value"
                style={{ width: '100%' }}
                placeholder="50000"
                min={0}
                step={1000}
                formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
              />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item label="Currency" name="currency" initialValue="INR">
              <Select
                id="select-deal-currency"
                options={[
                  { label: '₹ INR', value: 'INR' },
                  { label: '$ USD', value: 'USD' },
                  { label: '€ EUR', value: 'EUR' },
                ]}
              />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={12}>
          <Col span={12}>
            <Form.Item label="Device Count" name="deviceCount">
              <InputNumber
                id="input-deal-deviceCount"
                style={{ width: '100%' }}
                placeholder="e.g. 50"
                min={0}
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item label="Plan Type" name="planType">
              <Select
                id="select-deal-planType"
                placeholder="Select plan"
                allowClear
                options={[
                  { label: 'Basic', value: 'BASIC' },
                  { label: 'Standard', value: 'STANDARD' },
                  { label: 'Premium', value: 'PREMIUM' },
                  { label: 'Enterprise', value: 'ENTERPRISE' },
                ]}
              />
            </Form.Item>
          </Col>
        </Row>

        <Form.Item label="Stage" name="stage" initialValue="NEW">
          <Select id="select-deal-stage" options={STAGE_OPTIONS} />
        </Form.Item>

        <Form.Item label="Expected Close Date" name="expectedCloseDate">
          <DatePicker
            id="input-deal-close-date"
            style={{ width: '100%' }}
            format="YYYY-MM-DD"
          />
        </Form.Item>

        <Form.Item
          label="Assigned To"
          name="assignedTo"
          rules={[{ required: true, message: 'Please enter the salesperson name' }]}
        >
          <Input id="input-deal-assignedTo" placeholder="Salesperson name" />
        </Form.Item>

        <Form.Item label="Notes" name="notes">
          <Input.TextArea
            id="input-deal-notes"
            placeholder="Additional notes about this deal..."
            rows={3}
          />
        </Form.Item>
      </Form>
    </Drawer>
  )
}

export default DealFormDrawer
