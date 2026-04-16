import { NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase/server'

export async function GET() {
  try {
    const supabase = await createServerSupabaseClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json(
        { success: false, error: 'Not authenticated' },
        { status: 401 }
      )
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()

    const isAdmin = profile?.role === 'admin'

    return NextResponse.json({
      success: true,
      isAdmin,
      role: profile?.role || 'member',
    })
  } catch (error) {
    console.error('Error checking admin status:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to check admin status' },
      { status: 500 }
    )
  }
}
