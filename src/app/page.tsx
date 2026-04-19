import { redirect } from 'next/navigation'
import { clearSessionIfStale } from '@/lib/supabase/session'
import { createServerSupabaseClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export default async function Home() {
  const supabase = await createServerSupabaseClient()
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  await clearSessionIfStale(supabase, error)

  redirect(user ? '/services' : '/login')
}
