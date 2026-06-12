/**
 * pages/customers/CustomerListPage.tsx — Route: /customers
 *
 * Paginated data table listing all non-deleted customers with real-time
 * search, status/source filtering, sorting, and full CRUD controls.
 *
 * Features:
 *  - Server-side search by name / email / company (debounced via state)
 *  - Status and Source filter dropdowns
 *  - Ant Design Table with sortable columns and page-size controls
 *  - Row actions: View, Edit, Delete (soft-delete)
 *  - Clicking a row navigates to customer detail page (/customers/:id)
 *  - Actions column controls have event propagation stopped to prevent triggering row clicks
 *  - Custom empty state rendering with illustration when no filters match
 *
 * Data fetching:
 *  - useQuery(['customers', ...filters]) — refetches when any filter changes
 *  - createMutation / updateMutation / deleteMutation each invalidate the list
 *    and the dashboard cache so KPI numbers stay current
 */
import React, { useState, useEffect } from 'react'
import {
  Table, Input, Select, Button, Space, Tooltip,
  Popconfirm, message, Row, Col, Typography,
} from 'antd'
import {
  PlusOutlined, SearchOutlined, EyeOutlined,
  EditOutlined, DeleteOutlined, ReloadOutlined,
} from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import {
  listCustomers, createCustomer, updateCustomer, deleteCustomer,
} from '../../api/customerApi'
import PageHeader from '../../components/PageHeader'
import StatusTag from '../../components/StatusTag'
import EmptyState from '../../components/EmptyState'
import CustomerFormDrawer from './CustomerFormDrawer'
import type { Customer, CreateCustomerRequest, UpdateCustomerRequest } from '../../types'

const { Text } = Typography

/**
 * CustomerListPage — Main workspace/route container for listing and managing customers.
 * Incorporates multi-filtering (search, status, source), sorting, pagination, and full CRUD drawer actions.
 */
const CustomerListPage: React.FC = () => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  // ── Filter, pagination & sorting state ──────────────────────────────────────
  // searchVal holds the immediate text typed by the user in the search box
  const [searchVal, setSearchVal] = useState('')
  // search is the debounced value used as the active query parameter for API calls
  const [search, setSearch]       = useState('')
  // status holds the currently selected filter value for CustomerStatus enum (LEAD, CUSTOMER, etc.)
  const [status, setStatus]       = useState<string | undefined>()
  // source holds the currently selected filter value for lead source (WEBSITE, REFERRAL, etc.)
  const [source, setSource]       = useState<string | undefined>()
  // page tracks the active 0-based page index (passed to backend Spring pagination)
  const [page, setPage]           = useState(0)
  // pageSize tracks the number of items loaded per table view page
  const [pageSize, setPageSize]   = useState(20)
  // sort holds the backend sort format parameter string, e.g. "createdAt,desc" or "companyName,asc"
  const [sort, setSort]           = useState<string | undefined>('createdAt,desc')

  // ── Drawer state ───────────────────────────────────────────────────────────
  // Controls the display status of the slide-out create/edit form drawer
  const [drawerOpen, setDrawerOpen]       = useState(false)
  // Determines if the drawer performs a 'create' or 'edit' operation
  const [drawerMode, setDrawerMode]       = useState<'create' | 'edit'>('create')
  // Holds the active customer object to pre-populate form fields when in 'edit' mode
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null)

  /**
   * Debounce effect for search input.
   * Delays updating the active 'search' state parameter by 300ms.
   * Prevents spamming HTTP requests to the backend during typing.
   */
  useEffect(() => {
    const handler = setTimeout(() => {
      setSearch(searchVal)
      // Reset page index back to first page upon conducting a new search
      setPage(0)
    }, 300)
    
    // Clear timeout on component unmount or search text changes
    return () => clearTimeout(handler)
  }, [searchVal])

  // ── Data fetch ─────────────────────────────────────────────────────────────
  // Fetches customers list via react-query; refetches automatically when any dependency filter changes
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['customers', search, status, source, page, pageSize, sort],
    queryFn: () => listCustomers({ search, status, source, page, size: pageSize, sort }),
  })

  // Destructures customers collection and total elements metadata returned by API envelope
  const customers   = data?.data ?? []
  const totalCount  = data?.totalElements ?? 0

  // ── Mutations ──────────────────────────────────────────────────────────────
  
  /**
   * createMutation - Handles the creation of a new customer record.
   * Invalidates caches on success so list and KPIs reflect changes.
   */
  const createMutation = useMutation({
    mutationFn: (body: CreateCustomerRequest) => createCustomer(body),
    onSuccess: () => {
      message.success('Customer created successfully')
      queryClient.invalidateQueries({ queryKey: ['customers'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      setDrawerOpen(false)
    },
    onError: () => message.error('Failed to create customer'),
  })

  /**
   * updateMutation - Handles updating editable fields for an existing customer.
   * Refreshes the customer list queries upon success.
   */
  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateCustomerRequest }) =>
      updateCustomer(id, body),
    onSuccess: () => {
      message.success('Customer updated')
      queryClient.invalidateQueries({ queryKey: ['customers'] })
      setDrawerOpen(false)
    },
    onError: () => message.error('Failed to update customer'),
  })

  /**
   * deleteMutation - Initiates soft-delete for a customer (sets deleted=true on backend).
   * Refreshes the customer list and dashboard statistic counters.
   */
  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteCustomer(id),
    onSuccess: () => {
      message.success('Customer deleted')
      queryClient.invalidateQueries({ queryKey: ['customers'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
    onError: () => message.error('Failed to delete customer'),
  })

  // ── Handlers ───────────────────────────────────────────────────────────────
  
  /**
   * openCreate - Displays form drawer in create mode (starts blank)
   */
  const openCreate = () => {
    setDrawerMode('create')
    setEditingCustomer(null)
    setDrawerOpen(true)
  }

  /**
   * openEdit - Displays form drawer in edit mode (populated with row data)
   */
  const openEdit = (c: Customer) => {
    setDrawerMode('edit')
    setEditingCustomer(c)
    setDrawerOpen(true)
  }

  /**
   * handleSubmit - Dispatches update or create mutation depending on drawer mode
   */
  const handleSubmit = async (values: CreateCustomerRequest | UpdateCustomerRequest) => {
    if (drawerMode === 'create') {
      await createMutation.mutateAsync(values as CreateCustomerRequest)
    } else if (editingCustomer) {
      await updateMutation.mutateAsync({ id: editingCustomer.id, body: values as UpdateCustomerRequest })
    }
  }

  /**
   * handleTableChange - Callback event handler triggered on Ant Design Table changes.
   * Captures sorting and pagination adjustments to trigger data refetches.
   */
  const handleTableChange = (
    pagination: any,
    _filters: any,
    sorter: any
  ) => {
    // Map Ant Design pagination (1-based) back to backend index (0-based)
    setPage(pagination.current - 1)
    setPageSize(pagination.pageSize)

    // Translate Ant Design sorter model to backend sort query parameters string
    if (sorter && sorter.field && sorter.order) {
      const direction = sorter.order === 'ascend' ? 'asc' : 'desc'
      setSort(`${sorter.field},${direction}`)
    } else {
      setSort(undefined)
    }
  }

  /**
   * getSortOrder - Inspects active sorting state to highlight active column header sorting icons.
   * Maps backend format ('asc' / 'desc') to Ant Design SortOrder values.
   */
  const getSortOrder = (columnKey: string) => {
    if (!sort) return undefined
    const [field, order] = sort.split(',')
    if (field === columnKey) {
      return order === 'asc' ? 'ascend' : 'descend'
    }
    return undefined
  }

  // ── Table columns ──────────────────────────────────────────────────────────
  const columns: ColumnsType<Customer> = [
    {
      title: 'Company Name',
      dataIndex: 'companyName',
      key: 'companyName',
      sorter: true,
      sortOrder: getSortOrder('companyName'),
      render: (_, record) => {
        // Show company name as the main link
        const displayName = record.companyName || 'Unnamed Customer'
        return (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <a
              id={`lnk-customer-${record.id}`}
              onClick={(e) => {
                // Prevent row navigation click event from firing twice
                e.stopPropagation()
                navigate(`/customers/${record.id}`)
              }}
              style={{ fontWeight: 600, color: '#4f46e5', textDecoration: 'none' }}
            >
              {displayName}
            </a>
            {record.email && (
              <Text style={{ fontSize: 11, color: '#64748b' }}>
                {record.email}
              </Text>
            )}
          </div>
        )
      },
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      sorter: true,
      sortOrder: getSortOrder('status'),
      render: (v: string) => <StatusTag type="customer" value={v} />,
    },
    {
      title: 'Source',
      dataIndex: 'source',
      key: 'source',
      render: (v: string) => v ? v.replace('_', ' ') : <Text type="secondary">—</Text>,
    },
    {
      title: 'Phone',
      dataIndex: 'phone',
      key: 'phone',
      render: (v: string) => v || <Text type="secondary">—</Text>,
    },
    {
      title: 'Assigned To',
      dataIndex: 'assignedTo',
      key: 'assignedTo',
      render: (v: string) => v || <Text type="secondary">—</Text>,
    },
    {
      title: 'Created Date',
      dataIndex: 'createdAt',
      key: 'createdAt',
      sorter: true,
      sortOrder: getSortOrder('createdAt'),
      render: (v: string) => (
        <Tooltip title={dayjs(v).format('DD MMM YYYY, HH:mm')}>
          <Text style={{ fontSize: 13, color: '#475569' }}>{dayjs(v).format('DD MMM')}</Text>
        </Tooltip>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      fixed: 'right',
      width: 140,
      render: (_, record) => (
        <Space size={4}>
          <Tooltip title="View Details">
            <Button
              id={`btn-view-${record.id}`}
              icon={<EyeOutlined />}
              size="small"
              type="text"
              style={{ color: '#4f46e5' }}
              onClick={(e) => {
                // Prevent bubbling to table row click (which navigates to the same page)
                e.stopPropagation()
                navigate(`/customers/${record.id}`)
              }}
            />
          </Tooltip>
          <Tooltip title="Edit">
            <Button
              id={`btn-edit-${record.id}`}
              icon={<EditOutlined />}
              size="small"
              type="text"
              style={{ color: '#f59e0b' }}
              onClick={(e) => {
                // Prevent row navigation click from firing
                e.stopPropagation()
                openEdit(record)
              }}
            />
          </Tooltip>
          <Tooltip title="Delete">
            <Popconfirm
              title="Delete this customer?"
              description="This action cannot be undone."
              okText="Delete"
              okButtonProps={{ danger: true }}
              onConfirm={(e) => {
                // Prevent triggering row click on confirm click
                e?.stopPropagation()
                deleteMutation.mutate(record.id)
              }}
              onCancel={(e) => {
                e?.stopPropagation()
              }}
            >
              <Button
                id={`btn-delete-${record.id}`}
                icon={<DeleteOutlined />}
                size="small"
                type="text"
                danger
                onClick={(e) => e.stopPropagation()} // Prevent triggering row click on delete button click
              />
            </Popconfirm>
          </Tooltip>
        </Space>
      ),
    },
  ]

  return (
    <div className="animate-fade-in-up">
      <PageHeader
        title="Customers"
        subtitle={`${totalCount} customers total`}
        extra={
          <Button
            id="btn-add-customer"
            type="primary"
            icon={<PlusOutlined />}
            onClick={openCreate}
            size="large"
          >
            Add Customer
          </Button>
        }
      />

      {/* ── Filters Bar ── */}
      <Row gutter={[12, 12]} style={{ marginBottom: 16 }} align="middle">
        {/* Name / Email / Company search box (instant state updates with debounced execution) */}
        <Col xs={24} sm={10} md={8}>
          <Input
            id="input-search-customers"
            placeholder="Search by name, email, company…"
            prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
            value={searchVal}
            onChange={(e) => setSearchVal(e.target.value)}
            allowClear
          />
        </Col>
        {/* Status selection dropdown */}
        <Col xs={12} sm={6} md={5}>
          <Select
            id="select-filter-status"
            placeholder="Status: All"
            allowClear
            style={{ width: '100%' }}
            value={status}
            onChange={(v) => { setStatus(v); setPage(0) }}
            options={[
              { label: 'All Statuses', value: undefined },
              { label: 'Lead', value: 'LEAD' },
              { label: 'Prospect', value: 'PROSPECT' },
              { label: 'Customer', value: 'CUSTOMER' },
              { label: 'Churned', value: 'CHURNED' },
            ]}
          />
        </Col>
        {/* Source selection dropdown */}
        <Col xs={12} sm={6} md={5}>
          <Select
            id="select-filter-source"
            placeholder="Source: All"
            allowClear
            style={{ width: '100%' }}
            value={source}
            onChange={(v) => { setSource(v); setPage(0) }}
            options={[
              { label: 'All Sources', value: undefined },
              { label: 'Website', value: 'WEBSITE' },
              { label: 'Referral', value: 'REFERRAL' },
              { label: 'Cold Call', value: 'COLD_CALL' },
              { label: 'Social Media', value: 'SOCIAL_MEDIA' },
              { label: 'Trade Show', value: 'TRADE_SHOW' },
              { label: 'Other', value: 'OTHER' },
            ]}
          />
        </Col>
        {/* Manual query list refresh button */}
        <Col xs={24} sm={2} md={6} style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <Button icon={<ReloadOutlined />} onClick={() => refetch()}>Refresh</Button>
        </Col>
      </Row>

      {/* ── Table view list ── */}
      <Table<Customer>
        id="table-customers"
        columns={columns}
        dataSource={customers}
        rowKey="id"
        loading={isLoading}
        scroll={{ x: 900 }}
        onChange={handleTableChange}
        locale={{
          emptyText: (
            <EmptyState
              title="No customers found"
              description="We couldn't find any customers matching your search filters. Try adjusting them or add a new customer."
              actionText="Clear Filters"
              onAction={() => {
                setSearchVal('')
                setStatus(undefined)
                setSource(undefined)
                setPage(0)
              }}
            />
          ),
        }}
        pagination={{
          current: page + 1,
          pageSize,
          total: totalCount,
          showSizeChanger: true,
          showTotal: (t) => `Showing ${Math.min((page * pageSize) + 1, t)}-${Math.min((page + 1) * pageSize, t)} of ${t}`,
        }}
        style={{ borderRadius: 12, overflow: 'hidden' }}
        onRow={(record) => ({
          onClick: () => navigate(`/customers/${record.id}`),
          style: { cursor: 'pointer', transition: 'background 0.15s' },
        })}
      />

      {/* ── Create / Edit Drawer ── */}
      <CustomerFormDrawer
        open={drawerOpen}
        mode={drawerMode}
        initialData={editingCustomer}
        onClose={() => setDrawerOpen(false)}
        onSubmit={handleSubmit}
        loading={createMutation.isPending || updateMutation.isPending}
      />
    </div>
  )
}

export default CustomerListPage
