/**
 * components/AppLayout.tsx — Application shell layout.
 *
 * Renders the full-page skeleton that every route shares:
 *
 *  ┌──────────────────────────────────────────────────────┐
 *  │  Header  (collapse toggle │ notifications │ user)    │
 *  ├────────────┬─────────────────────────────────────────┤
 *  │  Sidebar   │  <Outlet /> — matched child route page  │
 *  │  (nav)     │                                         │
 *  └────────────┴─────────────────────────────────────────┘
 *
 * Key decisions:
 *  - Sidebar is `position: fixed` so page content scrolls independently
 *  - The main Layout shifts its left margin to match sidebar width so content
 *    is never obscured — animated via CSS transition
 *  - `selectedKeys` uses `activeKey` (derived from pathname) not raw location,
 *    so /customers/:id still highlights the Customers menu item
 *  - Bell button opens a notification dropdown (3 sample items + "view all")
 *  - Settings gear opens a dropdown with Profile / Account / Security / Logout
 *  - Admin User pill opens a user-menu dropdown and is vertically centered
 */
import React, { useState } from 'react'
import {
  Layout, Menu, Typography, Avatar, Space, Badge, Tooltip, Dropdown, message, Modal,
} from 'antd'
import type { MenuProps } from 'antd'
import {
  DashboardOutlined,
  TeamOutlined,
  FundOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  CrownOutlined,
  BellOutlined,
  SettingOutlined,
  LogoutOutlined,
  CalendarOutlined,
  UserOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  ExclamationCircleOutlined,
  LockOutlined,
} from '@ant-design/icons'
import { useNavigate, useLocation, Outlet } from 'react-router-dom'

const { Header, Sider, Content } = Layout
const { Text } = Typography

// ── Sidebar nav items ─────────────────────────────────────────────────────────
const menuItems = [
  { key: '/',          icon: <DashboardOutlined />, label: 'Dashboard'     },
  { key: '/customers', icon: <TeamOutlined />,      label: 'Customers'     },
  { key: '/deals',     icon: <FundOutlined />,      label: 'Deal Pipeline' },
  { key: '/followups', icon: <CalendarOutlined />,  label: 'My Follow-ups' },
]

// ── Notification dropdown items — factory so navigate is available ────────────
const makeNotificationItems = (navigate: (path: string) => void): MenuProps['items'] => [
  {
    key: 'n-header',
    label: (
      <div style={{ padding: '6px 4px 8px', borderBottom: '1px solid #f1f5f9' }}>
        <Text strong style={{ fontSize: 14, color: '#1e293b' }}>Notifications</Text>
        <Text
          style={{ float: 'right', fontSize: 12, color: '#4f46e5', cursor: 'pointer', fontWeight: 500 }}
          onClick={(e) => { e.stopPropagation(); message.success('All notifications marked as read') }}
        >
          Mark all read
        </Text>
      </div>
    ),
    disabled: true,
  },
  {
    key: 'n1',
    label: (
      <div style={{ display: 'flex', gap: 10, padding: '8px 0', minWidth: 290 }}>
        <CheckCircleOutlined style={{ color: '#10b981', fontSize: 16, marginTop: 2, flexShrink: 0 }} />
        <div>
          <Text style={{ fontSize: 13, fontWeight: 600, display: 'block' }}>Deal won — Acme Corp</Text>
          <Text style={{ fontSize: 11, color: '#64748b' }}>₹2,50,000 deal moved to WON</Text>
          <Text style={{ fontSize: 10, color: '#94a3b8', display: 'block', marginTop: 2 }}>2 hours ago</Text>
        </div>
      </div>
    ),
    onClick: () => navigate('/deals'),
  },
  {
    key: 'n2',
    label: (
      <div style={{ display: 'flex', gap: 10, padding: '8px 0', minWidth: 290 }}>
        <ClockCircleOutlined style={{ color: '#f59e0b', fontSize: 16, marginTop: 2, flexShrink: 0 }} />
        <div>
          <Text style={{ fontSize: 13, fontWeight: 600, display: 'block' }}>Follow-up overdue</Text>
          <Text style={{ fontSize: 11, color: '#64748b' }}>Call with Infosys — was due yesterday</Text>
          <Text style={{ fontSize: 10, color: '#94a3b8', display: 'block', marginTop: 2 }}>5 hours ago</Text>
        </div>
      </div>
    ),
    onClick: () => navigate('/followups'),
  },
  {
    key: 'n3',
    label: (
      <div style={{ display: 'flex', gap: 10, padding: '8px 0', minWidth: 290 }}>
        <ExclamationCircleOutlined style={{ color: '#4f46e5', fontSize: 16, marginTop: 2, flexShrink: 0 }} />
        <div>
          <Text style={{ fontSize: 13, fontWeight: 600, display: 'block' }}>New customer added</Text>
          <Text style={{ fontSize: 11, color: '#64748b' }}>TechStar Pvt Ltd added as Lead</Text>
          <Text style={{ fontSize: 10, color: '#94a3b8', display: 'block', marginTop: 2 }}>1 day ago</Text>
        </div>
      </div>
    ),
    onClick: () => navigate('/customers'),
  },
  { type: 'divider' },
  {
    key: 'view-all',
    label: (
      <div style={{ textAlign: 'center', padding: '4px 0' }}>
        <Text style={{ fontSize: 12, color: '#4f46e5', fontWeight: 600 }}>View all notifications →</Text>
      </div>
    ),
    onClick: () => navigate('/'),
  },
]

// ── Settings dropdown — factory so navigate and logout are available ──────────
const makeSettingsItems = (handleLogout: () => void): MenuProps['items'] => [
  {
    key: 'profile',
    icon: <UserOutlined />,
    label: 'My Profile',
    onClick: () => message.info('Profile settings — coming soon'),
  },
  {
    key: 'account',
    icon: <SettingOutlined />,
    label: 'Account Settings',
    onClick: () => message.info('Account settings — coming soon'),
  },
  {
    key: 'security',
    icon: <LockOutlined />,
    label: 'Security',
    onClick: () => message.info('Security settings — coming soon'),
  },
  { type: 'divider' },
  {
    key: 'logout',
    icon: <LogoutOutlined />,
    label: <span style={{ color: '#ef4444' }}>Logout</span>,
    onClick: handleLogout,
  },
]

// ── User pill dropdown — factory so navigate and logout are available ─────────
const makeUserMenuItems = (handleLogout: () => void): MenuProps['items'] => [
  {
    key: 'profile',
    icon: <UserOutlined />,
    label: 'My Profile',
    onClick: () => message.info('Profile — coming soon'),
  },
  {
    key: 'settings',
    icon: <SettingOutlined />,
    label: 'Settings',
    onClick: () => message.info('Settings — coming soon'),
  },
  { type: 'divider' },
  {
    key: 'logout',
    icon: <LogoutOutlined />,
    label: <span style={{ color: '#ef4444' }}>Logout</span>,
    onClick: handleLogout,
  },
]

// ── Shared icon-button style ──────────────────────────────────────────────────
const iconBtnStyle: React.CSSProperties = {
  width: 36,
  height: 36,
  borderRadius: 8,
  background: '#f8fafc',
  border: '1px solid #e2e8f0',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
  color: '#64748b',
  transition: 'all 0.15s',
}

// ─────────────────────────────────────────────────────────────────────────────
// AppLayout — renders the persistent sidebar, sticky header, and page content.
// ─────────────────────────────────────────────────────────────────────────────
const AppLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(() => {
    return localStorage.getItem('sidebar_collapsed') === 'true'
  })
  const navigate = useNavigate()
  const location = useLocation()

  const handleToggleCollapse = (value: boolean) => {
    setCollapsed(value)
    localStorage.setItem('sidebar_collapsed', String(value))
  }

  const handleMenuClick = ({ key }: { key: string }) => navigate(key)

  const handleLogout = () => {
    Modal.confirm({
      title: 'Confirm Logout',
      icon: <ExclamationCircleOutlined style={{ color: '#ef4444' }} />,
      content: 'Are you sure you want to log out of TrackPro CRM?',
      okText: 'Logout',
      cancelText: 'Cancel',
      okButtonProps: { danger: true },
      onOk: () => {
        localStorage.removeItem('trackpro_logged_in')
        message.success('Logged out successfully')
        navigate('/login')
      }
    })
  }

  // Highlight the correct sidebar item for nested routes (e.g. /customers/:id → /customers)
  const activeKey = location.pathname.startsWith('/customers')
    ? '/customers'
    : location.pathname.startsWith('/deals')
    ? '/deals'
    : location.pathname.startsWith('/followups')
    ? '/followups'
    : '/'

  return (
    <Layout style={{ minHeight: '100vh', background: '#f8fafc' }}>

      {/* ── Sidebar ── */}
      <Sider
        trigger={null}
        collapsible
        collapsed={collapsed}
        breakpoint="md"
        onCollapse={(collapsedVal) => {
          handleToggleCollapse(collapsedVal)
        }}
        width={220}
        style={{
          background: '#fff',
          borderRight: '1px solid #e2e8f0',
          boxShadow: '2px 0 12px rgba(0,0,0,0.04)',
          position: 'fixed',
          left: 0,
          top: 0,
          bottom: 0,
          zIndex: 100,
          overflow: 'auto',
        }}
      >
        {/* Logo */}
        <div
          style={{
            height: 64,
            display: 'flex',
            alignItems: 'center',
            justifyContent: collapsed ? 'center' : 'flex-start',
            padding: '0 20px',
            borderBottom: '1px solid rgba(255,255,255,0.15)',
            gap: 10,
            background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
          }}
        >
          <CrownOutlined style={{ fontSize: 22, color: '#fff' }} />
          {!collapsed && (
            <Text strong style={{ fontSize: 16, color: '#fff', letterSpacing: '-0.01em' }}>
              TrackPro
            </Text>
          )}
        </div>

        {/* Navigation */}
        <div style={{ padding: '12px 8px' }}>
          <Menu
            mode="inline"
            selectedKeys={[activeKey]}
            items={menuItems}
            onClick={handleMenuClick}
            style={{ border: 0 }}
          />
        </div>

        {/* Version badge at bottom */}
        {!collapsed && (
          <div style={{ position: 'absolute', bottom: 16, left: 0, right: 0, padding: '0 16px' }}>
            <div
              style={{
                padding: '10px 14px',
                background: 'linear-gradient(135deg, rgba(79,70,229,0.06), rgba(124,58,237,0.04))',
                borderRadius: 10,
                border: '1px solid rgba(79,70,229,0.12)',
              }}
            >
              <Text style={{ fontSize: 11, color: '#64748b', fontWeight: 600, display: 'block' }}>
                TrackPro CRM
              </Text>
              <Text style={{ fontSize: 10, color: '#94a3b8' }}>v1.0.0 Production</Text>
            </div>
          </div>
        )}
      </Sider>

      <Layout style={{ marginLeft: collapsed ? 80 : 220, transition: 'margin-left 0.2s' }}>

        {/* ── Top Header ── */}
        <Header
          style={{
            padding: '0 24px',
            background: '#fff',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            position: 'sticky',
            top: 0,
            zIndex: 99,
            boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
          }}
        >
          {/* Sidebar collapse toggle */}
          <div
            id="sidebar-toggle"
            onClick={() => handleToggleCollapse(!collapsed)}
            style={{
              cursor: 'pointer',
              fontSize: 18,
              color: '#64748b',
              padding: '4px 8px',
              borderRadius: 8,
              transition: 'all 0.15s',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            {collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
          </div>

          {/* Right side — notifications + settings + user pill */}
          <Space size={8} align="center">

            {/* 🔔 Notifications — click opens dropdown panel */}
            <Tooltip title="Notifications">
              <Dropdown
                menu={{ items: makeNotificationItems(navigate) }}
                trigger={['click']}
                placement="bottomRight"
                overlayStyle={{ minWidth: 320 }}
              >
                <div style={{ cursor: 'pointer' }}>
                  <Badge count={3} size="small">
                    <div style={iconBtnStyle} id="notification-btn">
                      <BellOutlined style={{ fontSize: 15 }} />
                    </div>
                  </Badge>
                </div>
              </Dropdown>
            </Tooltip>

            {/* ⚙️ Settings — click opens dropdown with options */}
            <Tooltip title="Settings">
              <Dropdown
                menu={{ items: makeSettingsItems(handleLogout) }}
                trigger={['click']}
                placement="bottomRight"
              >
                <div style={iconBtnStyle} id="settings-btn">
                  <SettingOutlined style={{ fontSize: 15 }} />
                </div>
              </Dropdown>
            </Tooltip>

            {/* 👤 Admin User pill — properly vertically centred */}
            <Dropdown
              menu={{ items: makeUserMenuItems(handleLogout) }}
              trigger={['click']}
              placement="bottomRight"
            >
              <div
                id="user-menu-btn"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '0 10px',
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: 10,
                  cursor: 'pointer',
                  height: 40,
                  minWidth: 0,
                }}
              >
                <Avatar
                  size={28}
                  style={{
                    background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
                    fontSize: 12,
                    fontWeight: 700,
                    flexShrink: 0,
                    lineHeight: '28px',
                  }}
                >
                  A
                </Avatar>
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    gap: 0,
                  }}
                >
                  <span style={{ fontSize: 13, fontWeight: 600, color: '#1e293b', lineHeight: '17px', display: 'block' }}>
                    Admin User
                  </span>
                  <span style={{ fontSize: 11, color: '#94a3b8', lineHeight: '14px', display: 'block' }}>
                    Super Admin
                  </span>
                </div>
                <LogoutOutlined style={{ fontSize: 12, color: '#94a3b8', marginLeft: 2, flexShrink: 0 }} />
              </div>
            </Dropdown>

          </Space>
        </Header>

        {/* ── Page Content ── */}
        <Content style={{ margin: 24, minHeight: 'calc(100vh - 112px)' }}>
          <div className="page-wrapper">
            <Outlet />
          </div>
        </Content>

      </Layout>
    </Layout>
  )
}

export default AppLayout
