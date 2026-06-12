/**
 * pages/customers/FollowupFormModal.tsx — Modal for scheduling / editing a Follow-up task.
 *
 * Renders an Ant Design `<Modal>` with a form for creating or editing a
 * follow-up reminder.
 *
 * Can be used in two contexts:
 *  1. Scoped to a Customer (customerId is preselected/passed as a prop)
 *  2. Global context (customerId is not passed, shows a searchable Customer selector dropdown)
 */
import React, { useEffect, useState } from 'react'
import { Modal, Form, Input, DatePicker, Button, Select, Row, Col } from 'antd'
import { useQuery } from '@tanstack/react-query'
import dayjs from 'dayjs'
import { listCustomers } from '../../api/customerApi'
import { listContacts } from '../../api/contactApi'
import type { Followup, FollowupRequest } from '../../types'

interface FollowupFormModalProps {
  open: boolean
  customerId?: string
  initialData?: Followup | null
  onClose: () => void
  onSubmit: (customerId: string, values: FollowupRequest) => Promise<void>
  loading?: boolean
}

const TYPE_OPTIONS = [
  { label: '📞 Call', value: 'CALL' },
  { label: '✉️ Email', value: 'EMAIL' },
  { label: '🤝 Meeting', value: 'MEETING' },
  { label: '💻 Demo', value: 'DEMO' },
  { label: '🚶 Visit', value: 'VISIT' },
  { label: '📌 Other', value: 'OTHER' },
]

const FollowupFormModal: React.FC<FollowupFormModalProps> = ({
  open,
  customerId,
  initialData,
  onClose,
  onSubmit,
  loading,
}) => {
  const [form] = Form.useForm()
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('')

  // Fetch customer list for dropdown (only when customerId is NOT pre-defined)
  const { data: customersData } = useQuery({
    queryKey: ['customers-dropdown'],
    queryFn: () => listCustomers({ size: 100, page: 0 }),
    enabled: open && !customerId,
  })
  const customerOptions = (customersData?.data ?? []).map((c) => ({
    label: c.companyName,
    value: c.id,
  }))

  // Fetch contacts list dynamically based on active customer selection
  const activeCustomerId = customerId || selectedCustomerId
  const { data: contacts = [] } = useQuery({
    queryKey: ['customer-contacts', activeCustomerId],
    queryFn: () => listContacts(activeCustomerId),
    enabled: open && !!activeCustomerId,
  })
  const contactOptions = [
    { label: 'General (no specific contact)', value: '' },
    ...contacts.map((c) => ({
      label: `${c.firstName} ${c.lastName || ''}`.trim(),
      value: c.id,
    })),
  ]

  useEffect(() => {
    if (open && initialData) {
      form.setFieldsValue({
        contactId: initialData.contactId || '',
        dealId: initialData.dealId || undefined,
        type: initialData.type,
        subject: initialData.subject,
        notes: initialData.notes,
        assignedTo: initialData.assignedTo,
        scheduledAt: initialData.scheduledAt ? dayjs(initialData.scheduledAt) : null,
      })
      if (!customerId) {
        setSelectedCustomerId(initialData.customerId)
      }
    } else if (open) {
      form.resetFields()
      form.setFieldsValue({
        type: 'CALL',
        contactId: '',
        assignedTo: 'Gokul',
      })
      if (customerId) {
        setSelectedCustomerId(customerId)
      } else {
        setSelectedCustomerId('')
      }
    }
  }, [open, initialData, customerId, form])

  /**
   * handleCancel - Unsaved changes guard.
   * Prompts the user before discarding unsaved edits in the follow-up scheduling form.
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

  const handleFinish = async (values: any) => {
    const finalCustomerId = activeCustomerId
    if (!finalCustomerId) {
      // This shouldn't happen since the submit button is disabled, but guard anyway
      return
    }
    const payload: FollowupRequest = {
      type: values.type,
      contactId: values.contactId || undefined,
      dealId: values.dealId || undefined,
      subject: values.subject,
      notes: values.notes || undefined,
      assignedTo: values.assignedTo,
      // Send as a full ISO-8601 string with explicit UTC offset so the backend
      // OffsetDateTime parser always succeeds regardless of local timezone
      scheduledAt: values.scheduledAt
        ? values.scheduledAt.toISOString()
        : '',
    }
    await onSubmit(finalCustomerId, payload)
  }

  return (
    <Modal
      title={initialData ? '✏️ Edit Follow-up' : '📅 Schedule Follow-up'}
      open={open}
      onCancel={handleCancel}
      footer={[
        <Button key="cancel" onClick={handleCancel}>Cancel</Button>,
        <Button
          key="submit"
          type="primary"
          loading={loading}
          id="btn-save-followup"
          onClick={() => form.submit()}
          disabled={!activeCustomerId}
        >
          {initialData ? 'Save Changes' : 'Schedule Follow-up'}
        </Button>,
      ]}
      width={520}
      destroyOnClose
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleFinish}
        requiredMark={false}
        style={{ marginTop: 16 }}
      >
        {/* Customer searchable selector (visible when not pre-scoped) */}
        {!customerId && (
          <Form.Item
            label="Customer"
            required
            rules={[{ required: true, message: 'Please select a customer' }]}
          >
            <Select
              id="select-followup-customer"
              placeholder="Search customer by name"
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

        <Row gutter={12}>
          <Col span={12}>
            <Form.Item label="Contact" name="contactId">
              <Select
                id="select-followup-contact"
                placeholder="Select contact"
                disabled={!activeCustomerId}
                options={contactOptions}
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              label="Type"
              name="type"
              rules={[{ required: true, message: 'Type is required' }]}
            >
              <Select id="select-followup-type" options={TYPE_OPTIONS} />
            </Form.Item>
          </Col>
        </Row>

        <Form.Item
          label="Subject"
          name="subject"
          rules={[{ required: true, message: 'Subject is required' }]}
        >
          <Input id="input-followup-subject" placeholder="What is this follow-up about?" />
        </Form.Item>

        <Form.Item
          label="Scheduled Date & Time"
          name="scheduledAt"
          rules={[{ required: true, message: 'Scheduled date & time is required' }]}
        >
          <DatePicker
            id="input-followup-date"
            style={{ width: '100%' }}
            showTime
            format="YYYY-MM-DD HH:mm"
            disabledDate={(d) => {
              if (initialData) return false
              return d.isBefore(dayjs(), 'day')
            }}
          />
        </Form.Item>

        <Form.Item
          label="Assigned To"
          name="assignedTo"
          rules={[{ required: true, message: 'Assignee is required' }]}
        >
          <Input id="input-followup-assignedTo" placeholder="Salesperson name" />
        </Form.Item>

        <Form.Item label="Notes" name="notes">
          <Input.TextArea
            id="input-followup-notes"
            placeholder="Additional context/notes..."
            rows={3}
          />
        </Form.Item>
      </Form>
    </Modal>
  )
}

export default FollowupFormModal
