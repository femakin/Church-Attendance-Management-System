'use client'

import { useEffect, useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { clearSessionIfStale } from '@/lib/supabase/session'
import { User } from '@supabase/supabase-js'

export type UserRole = 'admin' | 'hod' | 'worker' | 'member'

export interface Profile {
  id: string
  full_name: string
  role: UserRole
  dept_id: string | null
  department_name?: string | null
}

export function useRole() {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const supabase = useMemo(() => createClient(), [])

  useEffect(() => {
    const getUser = async () => {
      const { data: { user }, error } = await supabase.auth.getUser()
      await clearSessionIfStale(supabase, error)
      setUser(user)

      if (user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('*, departments!profiles_dept_id_fkey(name)')
          .eq('id', user.id)
          .single()

          setProfile({
          ...profile,
          department_name: profile?.departments?.name || null
        })
      }
      setLoading(false)
    }



    getUser()

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => {
      setUser(session?.user ?? null)
    })

    return () => subscription.unsubscribe()
  }, [supabase])

  const isAdmin = profile?.role === 'admin'
  const isHOD = profile?.role === 'hod'
  const isWorker = profile?.role === 'worker'
  const isMember = profile?.role === 'member'

  return {
    user,
    profile,
    loading,
    isAdmin,
    isHOD,
    isWorker,
    isMember,
    role: profile?.role ?? null,
  }
}
