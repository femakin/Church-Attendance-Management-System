'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRole } from '@/hooks/use-role'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  CalendarCheck,
  Users,
  BarChart3,
  Building2,
  ArrowRight,
  RefreshCw,
} from 'lucide-react'

interface DashboardStats {
  totalMembers: number
  totalStaff: number
  totalDepartments: number
  attendanceToday: number
}

export default function DashboardPage() {
  const { profile, loading: roleLoading, isAdmin, isWorker } = useRole()
  const supabase = createClient()
  const [stats, setStats] = useState<DashboardStats>({
    totalMembers: 0,
    totalStaff: 0,
    totalDepartments: 0,
    attendanceToday: 0,
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchStats = async () => {
      const today = new Date().toISOString().split('T')[0]

      const [membersRes, profilesRes, deptsRes, attendanceRes] = await Promise.all([
        supabase.from('members').select('id', { count: 'exact', head: true }),
        supabase.from('profiles').select('id', { count: 'exact', head: true }).neq('role', 'member'),
        supabase.from('departments').select('id', { count: 'exact', head: true }),
        supabase.from('attendance_logs')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'present')
          .gte('created_at', `${today}T00:00:00`)
          .lt('created_at', `${today}T23:59:59`),
      ])

      setStats({
        totalMembers: membersRes.count || 0,
        totalStaff: profilesRes.count || 0,
        totalDepartments: deptsRes.count || 0,
        attendanceToday: attendanceRes.count || 0,
      })
      setLoading(false)
    }

    if (!roleLoading) {
      fetchStats()
    }
  }, [roleLoading, supabase])

  if (roleLoading || loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  const greeting = () => {
    const hour = new Date().getHours()
    if (hour < 12) return 'Good morning'
    if (hour < 17) return 'Good afternoon'
    return 'Good evening'
  }

  return (
    <div className="container mx-auto p-6 space-y-8">
      <div>
        <h1 className="text-3xl font-bold">
          {greeting()}, {profile?.full_name?.split(' ')[0] || 'User'}
        </h1>
        <p className="text-muted-foreground">
          Welcome to the Church Management System
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {isWorker && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Attendance Today</CardTitle>
              <CalendarCheck className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.attendanceToday}</div>
              <p className="text-xs text-muted-foreground">Members present</p>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Members</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalMembers}</div>
            <p className="text-xs text-muted-foreground">Registered members</p>
          </CardContent>
        </Card>

        {isAdmin && (
          <>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Staff</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.totalStaff}</div>
                <p className="text-xs text-muted-foreground">Admin, HOD, Workers</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Departments</CardTitle>
                <Building2 className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.totalDepartments}</div>
                <p className="text-xs text-muted-foreground">Active units</p>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {isWorker && (
          <Card className="hover:bg-accent/50 transition-colors">
            <Link href="/attendance">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CalendarCheck className="h-8 w-8 text-primary" />
                  <ArrowRight className="h-5 w-5 text-muted-foreground" />
                </div>
                <CardTitle className="mt-4">Mark Attendance</CardTitle>
                <CardDescription>
                  Record attendance for church services with time-lock protection
                </CardDescription>
              </CardHeader>
            </Link>
          </Card>
        )}

        <Card className="hover:bg-accent/50 transition-colors">
          <Link href="/members">
            <CardHeader>
              <div className="flex items-center justify-between">
                <Users className="h-8 w-8 text-primary" />
                <ArrowRight className="h-5 w-5 text-muted-foreground" />
              </div>
              <CardTitle className="mt-4">Members</CardTitle>
              <CardDescription>
                View and manage church member profiles
              </CardDescription>
            </CardHeader>
          </Link>
        </Card>

        {isAdmin && (
          <Card className="hover:bg-accent/50 transition-colors">
            <Link href="/analytics">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <BarChart3 className="h-8 w-8 text-primary" />
                  <ArrowRight className="h-5 w-5 text-muted-foreground" />
                </div>
                <CardTitle className="mt-4">Analytics</CardTitle>
                <CardDescription>
                  View attendance trends and statistics
                </CardDescription>
              </CardHeader>
            </Link>
          </Card>
        )}

        {isAdmin && (
          <Card className="hover:bg-accent/50 transition-colors">
            <Link href="/departments">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <Building2 className="h-8 w-8 text-primary" />
                  <ArrowRight className="h-5 w-5 text-muted-foreground" />
                </div>
                <CardTitle className="mt-4">Departments</CardTitle>
                <CardDescription>
                  Manage church departments and units
                </CardDescription>
              </CardHeader>
            </Link>
          </Card>
        )}
      </div>
    </div>
  )
}
