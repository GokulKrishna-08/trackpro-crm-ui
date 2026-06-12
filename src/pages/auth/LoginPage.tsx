import React, { useState } from 'react'
import { Form, Input, Button, Checkbox, Typography, Card, message } from 'antd'
import { UserOutlined, LockOutlined, CrownOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'

const { Title, Text } = Typography

const LoginPage: React.FC = () => {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)

  const onFinish = (values: any) => {
    setLoading(true)
    
    // Simulate API request delay
    setTimeout(() => {
      setLoading(false)
      const { email, password } = values
      
      // Simple mock credentials check
      if (email === 'admin@trackpro.com' && password === 'admin123') {
        localStorage.setItem('trackpro_logged_in', 'true')
        message.success('Welcome back, Admin!')
        navigate('/')
      } else {
        message.error('Invalid email or password. Use: admin@trackpro.com / admin123')
      }
    }, 800)
  }

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '100vh',
        background: 'radial-gradient(circle at 10% 20%, rgb(87, 108, 217) 0%, rgb(104, 84, 199) 90.2%)',
        position: 'relative',
        overflow: 'hidden',
        fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
      }}
    >
      {/* Decorative background shapes */}
      <div
        style={{
          position: 'absolute',
          top: '-10%',
          right: '-10%',
          width: '400px',
          height: '400px',
          borderRadius: '50%',
          background: 'rgba(255, 255, 255, 0.08)',
          filter: 'blur(50px)'
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: '-10%',
          left: '-10%',
          width: '350px',
          height: '350px',
          borderRadius: '50%',
          background: 'rgba(255, 255, 255, 0.05)',
          filter: 'blur(40px)'
        }}
      />

      <Card
        style={{
          width: 420,
          background: 'rgba(255, 255, 255, 0.95)',
          border: '1px solid rgba(255, 255, 255, 0.3)',
          boxShadow: '0 20px 40px rgba(0, 0, 0, 0.15)',
          borderRadius: 20,
          backdropFilter: 'blur(10px)',
          padding: '20px 10px'
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div
            style={{
              width: 56,
              height: 56,
              margin: '0 auto 16px',
              background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
              borderRadius: 16,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 8px 16px rgba(79, 70, 229, 0.25)'
            }}
          >
            <CrownOutlined style={{ fontSize: 26, color: '#fff' }} />
          </div>
          <Title level={3} style={{ margin: 0, fontWeight: 700, color: '#1e293b' }}>
            Welcome to TrackPro
          </Title>
          <Text style={{ color: '#64748b', fontSize: 13, marginTop: 4, display: 'block' }}>
            Please sign in to access your dashboard
          </Text>
        </div>

        <Form
          name="login_form"
          initialValues={{
            email: 'admin@trackpro.com',
            password: 'admin123',
            remember: true
          }}
          onFinish={onFinish}
          layout="vertical"
          size="large"
          requiredMark={false}
        >
          <Form.Item
            name="email"
            label={<Text style={{ fontSize: 12, fontWeight: 600, color: '#475569' }}>Email Address</Text>}
            rules={[
              { required: true, message: 'Please enter your email!' },
              { type: 'email', message: 'Please enter a valid email!' }
            ]}
          >
            <Input 
              prefix={<UserOutlined style={{ color: '#94a3b8' }} />} 
              placeholder="admin@trackpro.com" 
              style={{ borderRadius: 10 }}
            />
          </Form.Item>

          <Form.Item
            name="password"
            label={<Text style={{ fontSize: 12, fontWeight: 600, color: '#475569' }}>Password</Text>}
            rules={[{ required: true, message: 'Please enter your password!' }]}
          >
            <Input.Password
              prefix={<LockOutlined style={{ color: '#94a3b8' }} />}
              placeholder="admin123"
              style={{ borderRadius: 10 }}
            />
          </Form.Item>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
            <Form.Item name="remember" valuePropName="checked" noStyle>
              <Checkbox style={{ fontSize: 13, color: '#64748b' }}>Remember me</Checkbox>
            </Form.Item>
            <a 
              style={{ fontSize: 13, color: '#4f46e5', fontWeight: 500 }} 
              onClick={() => message.info('Please contact your administrator to reset password')}
            >
              Forgot password?
            </a>
          </div>

          <Form.Item style={{ marginBottom: 0 }}>
            <Button
              type="primary"
              htmlType="submit"
              loading={loading}
              style={{
                width: '100%',
                borderRadius: 10,
                background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
                border: 'none',
                height: 46,
                fontWeight: 600,
                boxShadow: '0 4px 12px rgba(79, 70, 229, 0.2)'
              }}
            >
              Sign In
            </Button>
          </Form.Item>
        </Form>
      </Card>
    </div>
  )
}

export default LoginPage
