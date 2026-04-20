import { NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase/server'

export async function GET() {
  try {
    const supabase = await createServerSupabaseClient()
    
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()

    if (!profile || profile.role !== 'admin') {
      return NextResponse.json({ success: false, error: 'Admin access required' }, { status: 403 })
    }

    const { data: logs, error } = await supabase
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(500)

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 400 })
    }

    const userIds = [...new Set(logs?.map(l => l.user_id).filter(Boolean) || [])]
    
    let userMap: Record<string, { full_name: string; email: string; role: string; dept_id: string | null }> = {}
    
    if (userIds.length > 0) {
      const { data: profiles, error: profileError } = await supabase
        .from('profiles')
        .select('id, full_name, role, dept_id')
        .in('id', userIds)
      
      console.log('Profiles error:', profileError)
      console.log('Profiles data:', profiles)
      
      if (profiles) {
        profiles.forEach(p => {
          userMap[p.id] = {
            full_name: p.full_name,
            email: '',
            role: p.role,
            dept_id: p.dept_id
          }
        })
      }

      const { data: authUsers } = await supabase.auth.admin.listUsers()
      if (authUsers?.users) {
        authUsers.users.forEach(u => {
          if (userMap[u.id]) {
            userMap[u.id].email = u.email || ''
          }
        })
      }
    }

    const deptIds = [...new Set(Object.values(userMap).map(u => u.dept_id).filter(Boolean) as string[])]
    let deptMap: Record<string, string> = {}
    
    if (deptIds.length > 0) {
      const { data: depts } = await supabase
        .from('departments')
        .select('id, name')
        .in('id', deptIds)
      
      if (depts) {
        depts.forEach(d => {
          deptMap[d.id] = d.name
        })
      }
    }

    const enrichedLogs = logs?.map(log => ({
      ...log,
      user_name: userMap[log.user_id]?.full_name || 'Unknown',
      user_email: userMap[log.user_id]?.email || 'Unknown',
      user_role: userMap[log.user_id]?.role || 'Unknown',
      user_phone: null,
      dept_name: userMap[log.user_id]?.dept_id ? deptMap[userMap[log.user_id].dept_id!] : null,
    })) || []

    return NextResponse.json({ success: true, data: enrichedLogs })
  } catch (error) {
    console.error('Error fetching audit logs:', error)
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
  }
}
