import React, { useEffect } from 'react'
import { Modal, Form, Input, Checkbox, Row, Col } from 'antd'
import type { Contact, ContactRequest } from '../../types'

interface ContactFormModalProps {
  open: boolean
  mode: 'create' | 'edit'
  initialData?: Contact | null
  onClose: () => void
  onSubmit: (values: ContactRequest) => Promise<void>
  loading?: boolean
}

/**
 * ContactFormModal — Modal form for creating / editing a customer contact.
 * Labeled fields targetable by tests: input-firstName, input-lastName, etc.
 */
const ContactFormModal: React.FC<ContactFormModalProps> = ({
  open,
  mode,
  initialData,
  onClose,
  onSubmit,
  loading,
}) => {
  const [form] = Form.useForm()

  // Reset or pre-fill form fields when modal visibility or input changes
  useEffect(() => {
    if (open && mode === 'edit' && initialData) {
      form.setFieldsValue({
        firstName:   initialData.firstName,
        lastName:    initialData.lastName,
        email:       initialData.email,
        phone:       initialData.phone,
        designation: initialData.designation,
        isPrimary:   initialData.isPrimary,
        notes:       initialData.notes,
      })
    } else if (open && mode === 'create') {
      form.resetFields()
      form.setFieldsValue({ isPrimary: false })
    }
  }, [open, mode, initialData, form])

  /**
   * handleCancel - Unsaved changes guard.
   * Checks if the user modified any form inputs using isFieldsTouched().
   * If yes, prompts with a confirmation Modal before discarding changes.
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

  const handleOk = () => {
    form.submit()
  }

  const handleFinish = async (values: any) => {
    await onSubmit(values)
  }

  return (
    <Modal
      title={mode === 'create' ? '👤 Add Contact' : '✏️ Edit Contact'}
      open={open}
      onCancel={handleCancel}
      onOk={handleOk}
      confirmLoading={loading}
      okText={mode === 'create' ? 'Add Contact' : 'Save Changes'}
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleFinish}
        requiredMark={false}
        style={{ marginTop: 16 }}
      >
        <Row gutter={12}>
          <Col span={12}>
            <Form.Item
              label="First Name"
              name="firstName"
              rules={[
                { required: true, message: 'First name is required' },
                { max: 100, message: 'Must not exceed 100 characters' }
              ]}
            >
              <Input id="input-contact-firstName" placeholder="First name" />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              label="Last Name"
              name="lastName"
              rules={[{ max: 100, message: 'Must not exceed 100 characters' }]}
            >
              <Input id="input-contact-lastName" placeholder="Last name" />
            </Form.Item>
          </Col>
        </Row>

        <Form.Item
          label="Email"
          name="email"
          rules={[
            { type: 'email', message: 'Enter a valid email' },
            { max: 255, message: 'Must not exceed 255 characters' }
          ]}
        >
          <Input id="input-contact-email" placeholder="email@example.com" />
        </Form.Item>

        <Form.Item
          label="Phone"
          name="phone"
          rules={[{ max: 50, message: 'Must not exceed 50 characters' }]}
        >
          <Input id="input-contact-phone" placeholder="Phone number" />
        </Form.Item>

        <Form.Item
          label="Designation"
          name="designation"
          rules={[{ max: 100, message: 'Must not exceed 100 characters' }]}
        >
          <Input id="input-contact-designation" placeholder="e.g. CTO, Purchasing Manager" />
        </Form.Item>

        <Form.Item name="isPrimary" valuePropName="checked">
          <Checkbox id="chk-contact-isPrimary">Set as primary contact</Checkbox>
        </Form.Item>

        <Form.Item label="Notes" name="notes">
          <Input.TextArea id="input-contact-notes" placeholder="Notes about this contact..." rows={3} />
        </Form.Item>
      </Form>
    </Modal>
  )
}

export default ContactFormModal
