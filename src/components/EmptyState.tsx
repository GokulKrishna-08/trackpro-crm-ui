import React from 'react'
import { Empty, Button } from 'antd'
import { InboxOutlined } from '@ant-design/icons'

interface EmptyStateProps {
  title?: string
  description?: string
  actionText?: string
  onAction?: () => void
  icon?: React.ReactNode
}

/**
 * EmptyState component to render beautiful empty states with titles,
 * descriptions, custom illustrations/icons, and call-to-actions.
 */
const EmptyState: React.FC<EmptyStateProps> = ({
  title = 'No results found',
  description = 'Try adjusting your search or filters to find what you are looking for.',
  actionText,
  onAction,
  icon,
}) => {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '48px 24px',
        textAlign: 'center',
      }}
    >
      <Empty
        image={icon || <InboxOutlined style={{ fontSize: 48, color: '#94a3b8' }} />}
        imageStyle={{ height: 60, marginBottom: 16 }}
        description={
          <div style={{ maxWidth: 360, margin: '0 auto' }}>
            <h3 style={{ fontSize: 16, fontWeight: 600, color: '#1e293b', marginBottom: 6 }}>
              {title}
            </h3>
            <p style={{ fontSize: 13, color: '#64748b', lineHeight: 1.5, margin: 0 }}>
              {description}
            </p>
          </div>
        }
      >
        {actionText && onAction && (
          <Button
            type="primary"
            onClick={onAction}
            style={{ marginTop: 12 }}
          >
            {actionText}
          </Button>
        )}
      </Empty>
    </div>
  )
}

export default EmptyState
