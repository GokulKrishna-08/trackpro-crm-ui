/**
 * pages/customers/ConversationFormModal.tsx — Modal for logging / editing a Conversation.
 *
 * Renders an Ant Design `<Modal>` with a form for capturing the details of a
 * customer interaction (call, email, meeting, WhatsApp message, or note).
 *
 * Supported modes:
 *  - Create (initialData is null/undefined) — form starts with type=PHONE_CALL
 *  - Edit   (initialData provided)          — form is pre-filled from the record
 *
 * Used by: CustomerDetailPage (Conversations tab — "Log Conversation" button)
 */
import React, { useEffect } from 'react'
import { Modal, Form, Input, Select, DatePicker, Button, Radio, InputNumber } from 'antd'
import { PhoneOutlined, MailOutlined, TeamOutlined, MessageOutlined, FileTextOutlined } from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import dayjs from 'dayjs'
import { listContacts } from '../../api/contactApi'
import type { Conversation, ConversationRequest } from '../../types'

interface ConversationFormModalProps {
  open: boolean
  customerId: string
  initialData?: Conversation | null
  onClose: () => void
  onSubmit: (values: ConversationRequest) => Promise<void>
  loading?: boolean
}

const ConversationFormModal: React.FC<ConversationFormModalProps> = ({
  open,
  customerId,
  initialData,
  onClose,
  onSubmit,
  loading,
}) => {
  const [form] = Form.useForm()
  const typeValue = Form.useWatch('type', form)

  // Fetch contacts for the customer to populate the dropdown
  const { data: contacts = [] } = useQuery({
    queryKey: ['customer-contacts', customerId],
    queryFn: () => listContacts(customerId),
    enabled: open && !!customerId,
  })

  useEffect(() => {
    if (open && initialData) {
      form.setFieldsValue({
        type: initialData.type,
        contactId: initialData.contactId || '',
        subject: initialData.subject,
        notes: initialData.notes,
        loggedBy: initialData.loggedBy,
        durationMins: initialData.durationMins,
        conversationAt: initialData.conversationAt
          ? dayjs(initialData.conversationAt)
          : null,
      })
    } else if (open) {
      form.resetFields()
      form.setFieldsValue({
        type: 'PHONE_CALL',
        contactId: '',
        conversationAt: dayjs(),
        loggedBy: 'Gokul',
      })
    }
  }, [open, initialData, form])

  /**
   * handleCancel - Unsaved changes guard.
   * Prompts the user before discarding unsaved edits in the conversation log form.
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
    const payload: ConversationRequest = {
      type: values.type,
      contactId: values.contactId || undefined,
      subject: values.subject || undefined,
      notes: values.notes,
      loggedBy: values.loggedBy,
      durationMins: (values.type === 'PHONE_CALL' || values.type === 'MEETING') ? values.durationMins : undefined,
      conversationAt: values.conversationAt
        ? values.conversationAt.toISOString()
        : undefined,
    }
    await onSubmit(payload)
  }

  const showDuration = typeValue === 'PHONE_CALL' || typeValue === 'MEETING'

  return (
    <Modal
      title={initialData ? '✏️ Edit Conversation' : '📋 Log New Conversation'}
      open={open}
      onCancel={handleCancel}
      footer={[
        <Button key="cancel" onClick={handleCancel}>Cancel</Button>,
        <Button
          key="submit"
          type="primary"
          loading={loading}
          id="btn-save-conversation"
          onClick={() => form.submit()}
        >
          {initialData ? 'Save Changes' : 'Log Conversation'}
        </Button>,
      ]}
      width={540}
      destroyOnClose
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleFinish}
        requiredMark={false}
        style={{ marginTop: 16 }}
      >
        <Form.Item
          label="Type"
          name="type"
          rules={[{ required: true, message: 'Type is required' }]}
        >
          <Radio.Group id="radio-conv-type" buttonStyle="solid">
            <Radio.Button value="PHONE_CALL"><PhoneOutlined /> Call</Radio.Button>
            <Radio.Button value="EMAIL"><MailOutlined /> Email</Radio.Button>
            <Radio.Button value="MEETING"><TeamOutlined /> Meeting</Radio.Button>
            <Radio.Button value="WHATSAPP"><MessageOutlined /> WhatsApp</Radio.Button>
            <Radio.Button value="NOTE"><FileTextOutlined /> Note</Radio.Button>
          </Radio.Group>
        </Form.Item>

        <Form.Item
          label="Contact"
          name="contactId"
        >
          <Select
            id="select-conv-contact"
            options={[
              { label: 'General (no specific contact)', value: '' },
              ...contacts.map((c) => ({
                label: `${c.firstName} ${c.lastName || ''}`.trim(),
                value: c.id,
              })),
            ]}
          />
        </Form.Item>

        <Form.Item
          label="Subject"
          name="subject"
          rules={[{ max: 255, message: 'Subject must not exceed 255 characters' }]}
        >
          <Input
            id="input-conv-subject"
            placeholder="Brief subject of the conversation"
          />
        </Form.Item>

        <Form.Item
          label="Notes"
          name="notes"
          rules={[{ required: true, message: 'Notes are required' }]}
        >
          <Input.TextArea
            id="input-conv-notes"
            placeholder="What was discussed? Key points, decisions, action items..."
            rows={3}
          />
        </Form.Item>

        <Form.Item
          label="Logged By"
          name="loggedBy"
          rules={[{ required: true, message: 'Logged by is required' }]}
        >
          <Input id="input-conv-loggedBy" placeholder="Salesperson name" />
        </Form.Item>

        <Form.Item label="When did this happen?" name="conversationAt">
          <DatePicker
            id="input-conv-date"
            style={{ width: '100%' }}
            showTime
            format="YYYY-MM-DD HH:mm"
          />
        </Form.Item>

        {showDuration && (
          <Form.Item
            label="Duration (minutes)"
            name="durationMins"
            rules={[
              { type: 'number', min: 1, message: 'Duration must be at least 1 minute' }
            ]}
          >
            <InputNumber
              id="input-conv-duration"
              style={{ width: '100%' }}
              min={1}
              placeholder="e.g. 30"
            />
          </Form.Item>
        )}
      </Form>
    </Modal>
  )
}

export default ConversationFormModal
