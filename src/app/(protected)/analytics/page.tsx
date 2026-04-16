'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useRole } from '@/hooks/use-role'
import { createClient } from '@/lib/supabase/client'
import { BarChart3, Users, CalendarCheck, TrendingUp, RefreshCw } from 'lucide-react'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'

interface ChartData {
  name: string
  attendance: number
}

interface Stats {
  totalMembers: number
  totalDepartments: number
  avgAttendance: number
  attendanceRate: number
  peakAttendance: number
}

export default function AnalyticsPage() {
  const { loading } = useRole()
  const supabase = createClient()
  const [chartData, setChartData] = useState<ChartData[]>([])
  const [stats, setStats] = useState<Stats>({
    totalMembers: 0,
    totalDepartments: 0,
    avgAttendance: 0,
    attendanceRate: 0,
    peakAttendance: 0,
  })
  const [loadingData, setLoadingData] = useState(true)

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        const today = new Date()
        const thirtyDaysAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000)

        const [
          membersRes,
          deptsRes,
          attendanceRes,
          allAttendanceRes,
        ] = await Promise.all([
          supabase.from('members').select('id', { count: 'exact', head: true }),
          supabase.from('departments').select('id', { count: 'exact', head: true }),
          supabase
            .from('attendance_logs')
            .select('*')
            .eq('status', 'present')
            .gte('created_at', thirtyDaysAgo.toISOString()),
          supabase.from('attendance_logs').select('member_id'),
        ])

        const totalMembers = membersRes.count || 0
        const totalDepartments = deptsRes.count || 0

        const attendanceByDate = new Map<string, number>()
        const presentCount = new Set<string>()

        if (attendanceRes.data) {
          attendanceRes.data.forEach((record: { member_id: string; created_at: string }) => {
            const date = new Date(record.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
            attendanceByDate.set(date, (attendanceByDate.get(date) || 0) + 1)
            presentCount.add(record.member_id)
          })
        }

        const chartDataArray = Array.from(attendanceByDate.entries()).map(([date, count]) => ({
          name: date,
          attendance: count,
        }))

        const allPresentIds = new Set<string>()
        if (allAttendanceRes.data) {
          allAttendanceRes.data.forEach((record: { member_id: string }) => {
            allPresentIds.add(record.member_id)
          })
        }

        const avgAttendance = chartDataArray.length > 0
          ? Math.round(chartDataArray.reduce((sum, d) => sum + d.attendance, 0) / chartDataArray.length)
          : 0

        const peakAttendance = chartDataArray.length > 0
          ? Math.max(...chartDataArray.map(d => d.attendance))
          : 0

        const attendanceRate = totalMembers > 0
          ? Math.round((allPresentIds.size / totalMembers) * 100)
          : 0

        setChartData(chartDataArray)
        setStats({
          totalMembers,
          totalDepartments,
          avgAttendance,
          attendanceRate,
          peakAttendance,
        })
      } catch (error) {
        console.error('Error fetching analytics:', error)
      } finally {
        setLoadingData(false)
      }
    }

    if (!loading) {
      fetchAnalytics()
    }
  }, [loading, supabase])

  if (loading || loadingData) {
    return (
      <div className="flex h-full items-center justify-center">
        <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Analytics</h1>
        <p className="text-muted-foreground">
          View attendance trends and statistics
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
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
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Departments</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalDepartments}</div>
            <p className="text-xs text-muted-foreground">Active units</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg. Attendance</CardTitle>
            <CalendarCheck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.avgAttendance}</div>
            <p className="text-xs text-muted-foreground">Per service (30 days)</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Attendance Rate</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.attendanceRate}%</div>
            <p className="text-xs text-muted-foreground">Of total members</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Attendance Trends (Last 30 Days)</CardTitle>
        </CardHeader>
        <CardContent>
          {chartData.length > 0 ? (
            <div className="h-[400px] w-full">
              <ResponsiveContainer width="100%" height={400}>
                <LineChart data={chartData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="attendance"
                    stroke="hsl(var(--primary))"
                    strokeWidth={2}
                    dot={{ fill: "hsl(var(--primary))" }}
                    name="Attendance"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-[300px] items-center justify-center text-muted-foreground">
              No attendance data available yet. Start marking attendance to see trends.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
