import { createClient } from '@/lib/supabase/client'

export async function logAuditEvent(
  action: string,
  description: string,
  userId: string,
  ipAddress?: string
) {
  try {
    const supabase = createClient()
    
    await supabase.from('audit_logs').insert({
      user_id: userId,
      action,
      description,
      ip_address: ipAddress || null,
    })
  } catch (error) {
    console.error('Failed to log audit event:', error)
  }
}

export function getClientIp(): string | undefined {
  if (typeof window === 'undefined') return undefined
  return undefined
}