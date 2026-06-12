/**
 * components/StatusTag.tsx — Colour-coded Ant Design Tag for CRM enum values.
 *
 * Centralises all status/type-to-colour mappings so that every page that
 * needs to display a CustomerStatus, DealStage, FollowupStatus, or
 * ConversationType tag uses identical colours and labels.
 *
 * Usage:
 *   <StatusTag type="customer" value={customer.status} />
 *   <StatusTag type="deal"     value={deal.stage} />
 *   <StatusTag type="followup" value={followup.status} />
 *   <StatusTag type="conversation" value={conversation.type} />
 *
 * Also exports the individual config maps (CUSTOMER_STATUS_CONFIG, etc.)
 * so other components can derive colour information without rendering a Tag.
 */
import React from 'react'
import { Tag } from 'antd'
import type { CustomerStatus, DealStage, FollowupStatus, ConversationType } from '../types'

// ─────────────────────────────────────────────────────────────────────────────
// StatusTag — Styled tag for all entity status / type enums
// Supports: CustomerStatus, DealStage, FollowupStatus, ConversationType
// ─────────────────────────────────────────────────────────────────────────────

const CUSTOMER_STATUS_CONFIG: Record<CustomerStatus, { color: string; label: string }> = {
  LEAD:     { color: 'blue',   label: 'Lead'     },
  PROSPECT: { color: 'orange', label: 'Prospect' },
  CUSTOMER: { color: 'green',  label: 'Customer' },
  CHURNED:  { color: 'red',    label: 'Churned'  },
}

const DEAL_STAGE_CONFIG: Record<DealStage, { color: string; label: string }> = {
  NEW:            { color: 'blue',    label: 'New'           },
  QUALIFIED:      { color: 'cyan',    label: 'Qualified'     },
  PROPOSAL_SENT:  { color: 'purple',  label: 'Proposal Sent' },
  NEGOTIATION:    { color: 'orange',  label: 'Negotiation'   },
  WON:            { color: 'green',   label: 'Won'           },
  LOST:           { color: 'red',     label: 'Lost'          },
}

const FOLLOWUP_STATUS_CONFIG: Record<FollowupStatus, { color: string; label: string }> = {
  PENDING:   { color: 'gold',    label: 'Pending'   },
  COMPLETED: { color: 'green',   label: 'Completed' },
  MISSED:    { color: 'red',     label: 'Missed'    },
  CANCELLED: { color: 'default', label: 'Cancelled' },
}

const CONVERSATION_TYPE_CONFIG: Record<ConversationType, { color: string; label: string }> = {
  PHONE_CALL: { color: 'blue',    label: 'Phone Call' },
  EMAIL:      { color: 'cyan',    label: 'Email'      },
  MEETING:    { color: 'purple',  label: 'Meeting'    },
  WHATSAPP:   { color: 'green',   label: 'WhatsApp'   },
  NOTE:       { color: 'default', label: 'Note'       },
}

interface StatusTagProps {
  type: 'customer' | 'deal' | 'followup' | 'conversation'
  value: string
}

const StatusTag: React.FC<StatusTagProps> = ({ type, value }) => {
  let color = 'default'
  let label = value

  if (type === 'customer' && value in CUSTOMER_STATUS_CONFIG) {
    const cfg = CUSTOMER_STATUS_CONFIG[value as CustomerStatus]
    color = cfg.color; label = cfg.label
  } else if (type === 'deal' && value in DEAL_STAGE_CONFIG) {
    const cfg = DEAL_STAGE_CONFIG[value as DealStage]
    color = cfg.color; label = cfg.label
  } else if (type === 'followup' && value in FOLLOWUP_STATUS_CONFIG) {
    const cfg = FOLLOWUP_STATUS_CONFIG[value as FollowupStatus]
    color = cfg.color; label = cfg.label
  } else if (type === 'conversation' && value in CONVERSATION_TYPE_CONFIG) {
    const cfg = CONVERSATION_TYPE_CONFIG[value as ConversationType]
    color = cfg.color; label = cfg.label
  }

  return <Tag color={color}>{label}</Tag>
}

export default StatusTag
export { CUSTOMER_STATUS_CONFIG, DEAL_STAGE_CONFIG, FOLLOWUP_STATUS_CONFIG }
