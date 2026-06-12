/**
 * pages/customers/CustomerFormDrawer.tsx — Slide-in drawer for creating / editing a Customer.
 *
 * Renders an Ant Design `<Drawer>` with a validated Form covering all
 * editable Customer fields. Supports two modes:
 *
 *  - 'create' — form starts blank with default country "India" and status "LEAD", submits to createCustomer()
 *  - 'edit'   — form is pre-filled with `initialData`, submits to updateCustomer()
 *
 * It contains client-side validations (e.g. required company name, email formatting)
 * and maps backend server validation errors (400) or duplicate errors (409) to individual form fields.
 */
import React, { useEffect, useState } from 'react'
import {
  Drawer,
  Form,
  Input,
  Select,
  Button,
  Space,
  Row,
  Col,
  Typography,
  Modal,
  message,
} from 'antd'
import type { Customer, CreateCustomerRequest, UpdateCustomerRequest } from '../../types'

const { Text } = Typography

interface CustomerFormDrawerProps {
  open: boolean
  mode: 'create' | 'edit'
  initialData?: Customer | null
  onClose: () => void
  onSubmit: (values: CreateCustomerRequest | UpdateCustomerRequest) => Promise<void>
  loading?: boolean
}

const CustomerFormDrawer: React.FC<CustomerFormDrawerProps> = ({
  open,
  mode,
  initialData,
  onClose,
  onSubmit,
  loading,
}) => {
  const [form] = Form.useForm()
  const [submitting, setSubmitting] = useState(false)

  // Populate form fields based on mode (create or edit) and initial data
  useEffect(() => {
    if (open && mode === 'edit' && initialData) {
      form.setFieldsValue({
        companyName: initialData.companyName,
        email:       initialData.email,
        phone:       initialData.phone,
        address:     initialData.address,
        city:        initialData.city,
        state:       initialData.state,
        country:     initialData.country || 'India',
        status:      initialData.status,
        source:      initialData.source,
        industry:    initialData.industry,
        assignedTo:  initialData.assignedTo,
        notes:       initialData.notes,
      })
    } else if (open && mode === 'create') {
      form.resetFields()
      form.setFieldsValue({
        country: 'India',
        status: 'LEAD',
      })
    }
  }, [open, mode, initialData, form])

  /**
   * handleFinish - Dispatches the form submission to parent container's onSubmit handler.
   * Intercepts backend HTTP 400 validation and HTTP 409 conflict errors,
   * mapping them to the specific form input fields.
   */
  const handleFinish = async (values: any) => {
    setSubmitting(true)
    try {
      await onSubmit(values)
      form.resetFields()
    } catch (err: any) {
      const responseData = err?.response?.data
      
      if (responseData && responseData.errors && Array.isArray(responseData.errors)) {
        // Map 400 validation error list: [{ field: "email", message: "must be valid" }]
        const formFields = responseData.errors.map((errItem: any) => ({
          name: errItem.field,
          errors: [errItem.message]
        }))
        form.setFields(formFields)
      } else if (responseData && responseData.status === 409) {
        // Conflict error (e.g. duplicate email or phone)
        const errorMsg = responseData.message || 'A conflict occurred.'
        if (errorMsg.toLowerCase().includes('email')) {
          form.setFields([{ name: 'email', errors: [errorMsg] }])
        } else if (errorMsg.toLowerCase().includes('phone') || errorMsg.toLowerCase().includes('number')) {
          form.setFields([{ name: 'phone', errors: [errorMsg] }])
        } else {
          message.error(errorMsg)
        }
      } else {
        const errorMsg = responseData?.message || 'An error occurred. Please try again.'
        message.error(errorMsg)
      }
    } finally {
      setSubmitting(false)
    }
  }

  /**
   * handleCancel - Verifies if the form is dirty (contains unsaved changes).
   * Prompts the user before discarding any unsaved work.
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

  const isSpinnerLoading = loading || submitting

  return (
    <Drawer
      title={
        <Space direction="vertical" size={0}>
          <Text strong style={{ fontSize: 16 }}>
            {mode === 'create' ? '➕ Add New Customer' : '✏️ Edit Customer'}
          </Text>
          <Text style={{ fontSize: 12, color: '#94a3b8', fontWeight: 400 }}>
            {mode === 'create'
              ? 'Fill in the details to add a new customer'
              : `Editing: ${initialData?.companyName}`}
          </Text>
        </Space>
      }
      open={open}
      onClose={handleCancel}
      width={540}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Button onClick={handleCancel}>Cancel</Button>
          <Button
            type="primary"
            loading={isSpinnerLoading}
            disabled={isSpinnerLoading}
            onClick={() => form.submit()}
            id={mode === 'create' ? 'btn-create-customer' : 'btn-update-customer'}
          >
            {mode === 'create' ? 'Create Customer' : 'Save Changes'}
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
        <Row gutter={16}>
          {/* Company Name */}
          <Col span={24}>
            <Form.Item
              label="Company Name"
              name="companyName"
              rules={[
                { required: true, message: 'Company name is required' },
                { max: 255, message: 'Company name must not exceed 255 characters' }
              ]}
            >
              <Input id="input-companyName" placeholder="e.g. Acme Corp" />
            </Form.Item>
          </Col>

          {/* Email */}
          <Col span={12}>
            <Form.Item
              label="Email"
              name="email"
              rules={[
                { type: 'email', message: 'Enter a valid email address' },
                { max: 255, message: 'Email must not exceed 255 characters' }
              ]}
            >
              <Input id="input-email" placeholder="e.g. contact@company.com" />
            </Form.Item>
          </Col>

          {/* Phone */}
          <Col span={12}>
            <Form.Item
              label="Phone"
              name="phone"
              rules={[{ max: 50, message: 'Phone must not exceed 50 characters' }]}
            >
              <Input id="input-phone" placeholder="e.g. +91 9876543210" />
            </Form.Item>
          </Col>

          {/* Address */}
          <Col span={24}>
            <Form.Item label="Address" name="address">
              <Input.TextArea id="input-address" placeholder="Billing or physical address..." rows={2} />
            </Form.Item>
          </Col>

          {/* City */}
          <Col span={8}>
            <Form.Item
              label="City"
              name="city"
              rules={[{ max: 100, message: 'City must not exceed 100 characters' }]}
            >
              <Input id="input-city" placeholder="e.g. Mumbai" />
            </Form.Item>
          </Col>

          {/* State */}
          <Col span={8}>
            <Form.Item
              label="State"
              name="state"
              rules={[{ max: 100, message: 'State must not exceed 100 characters' }]}
            >
              <Input id="input-state" placeholder="e.g. Maharashtra" />
            </Form.Item>
          </Col>

          {/* Country */}
          <Col span={8}>
            <Form.Item
              label="Country"
              name="country"
              rules={[{ max: 100, message: 'Country must not exceed 100 characters' }]}
            >
              <Input id="input-country" placeholder="e.g. India" />
            </Form.Item>
          </Col>

          {/* Status */}
          <Col span={12}>
            <Form.Item
              label="Status"
              name="status"
            >
              <Select
                id="select-status"
                options={[
                  { label: 'Lead', value: 'LEAD' },
                  { label: 'Prospect', value: 'PROSPECT' },
                  { label: 'Customer', value: 'CUSTOMER' },
                  { label: 'Churned', value: 'CHURNED' },
                ]}
              />
            </Form.Item>
          </Col>

          {/* Lead Source */}
          <Col span={12}>
            <Form.Item label="Lead Source" name="source">
              <Select
                id="select-source"
                placeholder="How did they find you?"
                allowClear
                options={[
                  { label: 'Website', value: 'WEBSITE' },
                  { label: 'Referral', value: 'REFERRAL' },
                  { label: 'Cold Call', value: 'COLD_CALL' },
                  { label: 'Social Media', value: 'SOCIAL_MEDIA' },
                  { label: 'Trade Show', value: 'TRADE_SHOW' },
                  { label: 'Other', value: 'OTHER' },
                ]}
              />
            </Form.Item>
          </Col>

          {/* Industry */}
          <Col span={12}>
            <Form.Item
              label="Industry"
              name="industry"
              rules={[{ max: 100, message: 'Industry must not exceed 100 characters' }]}
            >
              <Input id="input-industry" placeholder="e.g. Technology" />
            </Form.Item>
          </Col>

          {/* Assigned To */}
          <Col span={12}>
            <Form.Item
              label="Assigned To"
              name="assignedTo"
              rules={[{ max: 255, message: 'Assigned to must not exceed 255 characters' }]}
            >
              <Input id="input-assignedTo" placeholder="Salesperson name" />
            </Form.Item>
          </Col>

          {/* Notes */}
          <Col span={24}>
            <Form.Item label="Notes" name="notes">
              <Input.TextArea
                id="input-notes"
                placeholder="Any additional notes..."
                rows={3}
              />
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </Drawer>
  )
}

export default CustomerFormDrawer
