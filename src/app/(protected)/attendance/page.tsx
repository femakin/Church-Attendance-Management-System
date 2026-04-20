'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRole } from '@/hooks/use-role'
import { logAuditEvent } from '@/lib/audit'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs'
import {
  Clock,
  CheckCircle2,
  XCircle,
  Search,
  Users,
  Calendar,
  RefreshCw,
  Download,
  History,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react'
import { toast } from 'sonner'
import Papa from 'papaparse'

interface Service {
  id: string
  name: string
  day_of_week: number
  start_time: string
  end_time: string
}

interface Member {
  phone: string | null
  id: string
  user_id: string | null
  first_name: string
  last_name: string
  middle_name: string | null
  image_url: string | null
  dept_id: string | null
}

interface AttendanceLog {
  id: string
  member_id: string
  service_id: string
  status: 'present' | 'absent'
  marked_by: string | null
  created_at: string
}

interface AttendanceRecord {
  member_id: string
  service_id: string
  status: 'present' | 'absent'
  marked_at?: string
  created_at?: string
}

interface HistoryEntry {
  id: string
  member: Member
  service: Service
  status: 'present' | 'absent'
  marked_by: string | null
  marked_at: string
}

interface Department {
  id: string
  name: string
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

function getServicesForDate(services: Service[], date: Date): Service[] {
  const dayOfWeek = date.getDay()
  return services.filter(s => s.day_of_week === dayOfWeek)
}

function formatDate(date: Date): string {
  return date.toISOString().split('T')[0]
}

export default function AttendancePage() {
  const { profile, loading: roleLoading, isAdmin, isHOD, isWorker, isMember, user } = useRole()
  const supabase = createClient()

  const [services, setServices] = useState<Service[]>([])
  const [members, setMembers] = useState<Member[]>([])
  const [selectedService, setSelectedService] = useState<Service | null>(null)
  const [attendance, setAttendance] = useState<Map<string, AttendanceRecord>>(new Map())
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedMembers, setSelectedMembers] = useState<Set<string>>(new Set())
  const [selectedDepartment, setSelectedDepartment] = useState<string>("all")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [currentTime, setCurrentTime] = useState(new Date())

  const [activeTab, setActiveTab] = useState<'mark' | 'history'>('mark')
  const [selectedDate, setSelectedDate] = useState(formatDate(new Date()))

  const [historyRecords, setHistoryRecords] = useState<HistoryEntry[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)

  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean
    member: Member | null
    mode: 'single' | 'group'
  }>({ open: false, member: null, mode: 'single' })

  const [departments, setDepartments] = useState<Department[]>([])

  const canMarkAttendance = selectedService && (isAdmin || isHOD)

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    const fetchData = async () => {
      try {
        let membersQuery = supabase.from('members').select('*').order('last_name')

        if (isMember) {
          membersQuery = membersQuery.eq('user_id', user?.id)
        } else if ((isHOD || isWorker) && profile?.dept_id) {
          membersQuery = membersQuery.eq('dept_id', profile.dept_id)
        }

        const [servicesRes, membersRes, deptsRes] = await Promise.all([
          supabase.from('services').select('*').eq('is_active', true),
          membersQuery,
          supabase.from('departments').select('*').order('name'),
        ])

        if (servicesRes.data) setServices(servicesRes.data)
        if (membersRes.data) setMembers(membersRes.data)
        if (deptsRes.data) setDepartments(deptsRes.data)

        const date = new Date(selectedDate)
        const servicesForDate = getServicesForDate(servicesRes.data || [], date)
        if (servicesForDate.length > 0) {
          setSelectedService(servicesForDate[0])
        }
      } catch (error) {
        console.error('Error fetching attendance data:', error)
        toast.error('Failed to load data')
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [supabase, isMember, isHOD, isWorker, user?.id, selectedDate, profile?.dept_id])

  useEffect(() => {
    if (!selectedService) return

    const fetchAttendance = async () => {
      try {
        const { data, error } = await supabase
          .from('attendance_logs')
          .select('*')
          .eq('service_id', selectedService.id)
          .gte('created_at', `${selectedDate}T00:00:00`)
          .lt('created_at', `${selectedDate}T23:59:59`)

        if (error) {
          console.error('Error fetching attendance:', error)
          return
        }

        if (data) {
          const attendanceMap = new Map<string, AttendanceRecord>()
          data.forEach((record: AttendanceRecord) => {
            attendanceMap.set(record.member_id, record)
          })
          setAttendance(attendanceMap)
        }
      } catch (error) {
        console.error('Error in fetchAttendance:', error)
      }
    }
    fetchAttendance()
  }, [selectedService, selectedDate, supabase])

  useEffect(() => {
    if (activeTab === 'history') {
      fetchHistory()
    }
  }, [activeTab, selectedDate, isMember, isHOD, isWorker, user?.id, profile?.id])

  const fetchHistory = async () => {
    setHistoryLoading(true)
    try {
      let membersQuery = supabase.from('members').select('id')

      if (isMember) {
        membersQuery = membersQuery.eq('user_id', user?.id)
      } else if ((isHOD || isWorker) && profile?.dept_id) {
        membersQuery = membersQuery.eq('dept_id', profile.dept_id)
      }

      const { data: allowedMembers } = await membersQuery

      const { data: logs, error } = await supabase
        .from('attendance_logs')
        .select('*')
        .gte('created_at', `${selectedDate}T00:00:00`)
        .lt('created_at', `${selectedDate}T23:59:59`)
        .order('created_at', { ascending: false })

      if (error) throw error

      const filteredLogs = logs?.filter(log => {
        const member = allowedMembers?.find(m => m.id === log.member_id)
        return member !== undefined
      }) || []

      const memberIds = [...new Set(filteredLogs.map(l => l.member_id))]
      const serviceIds = [...new Set(filteredLogs.map(l => l.service_id))]

      const [membersRes, servicesRes] = await Promise.all([
        memberIds.length > 0 ? supabase.from('members').select('*').in('id', memberIds) : Promise.resolve({ data: [] }),
        serviceIds.length > 0 ? supabase.from('services').select('*').in('id', serviceIds) : Promise.resolve({ data: [] }),
      ])

      const membersMap = new Map((membersRes.data || []).map(m => [m.id, m]))
      const servicesMap = new Map((servicesRes.data || []).map(s => [s.id, s]))

      const historyEntries: HistoryEntry[] = filteredLogs.map(log => ({
        id: log.id,
        member: membersMap.get(log.member_id),
        service: servicesMap.get(log.service_id),
        status: log.status,
        marked_by: log.marked_by,
        marked_at: log.created_at,
      })).filter(h => h.member && h.service)

      setHistoryRecords(historyEntries)
    } catch (error) {
      console.error('Error fetching history:', error)
      toast.error('Failed to load history')
    } finally {
      setHistoryLoading(false)
    }
  }


  const filteredMembers = members.filter((member) => {
    const fullName = `${member.first_name} ${member.last_name} ${member.middle_name || ""}`.toLowerCase()
    const matchesSearch = fullName.includes(searchQuery.toLowerCase())
    const matchesDept = selectedDepartment === "all" || member.dept_id === selectedDepartment
    return matchesSearch && matchesDept
  })

  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const totalPages = Math.ceil(filteredMembers.length / pageSize)
  const paginatedMembers = filteredMembers.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  )

  const handleDateChange = (days: number) => {
    const date = new Date(selectedDate)
    date.setDate(date.getDate() + days)
    setSelectedDate(formatDate(date))
    setCurrentPage(1)
  }

  const handleDateSelect = (date: string) => {
    setSelectedDate(date)
    setCurrentPage(1)
  }

  const exportAttendanceCSV = () => {
    const headers = ['First Name', 'Last Name', 'Status', 'Time Marked']
    const dataToExport = filteredMembers.map((member) => {
      const record = attendance.get(member.id)
      return [
        member.first_name,
        member.last_name,
        record?.status || 'Not marked',
        record?.marked_at || '',
      ]
    })
    const csv = Papa.unparse({ fields: headers, data: dataToExport })
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    const serviceName = selectedService?.name.replace(/\s+/g, '_') || 'unknown'
    a.download = `attendance_${serviceName}_${selectedDate}.csv`
    a.click()
    URL.revokeObjectURL(url)
    toast.success(`Exported ${dataToExport.length} records`)
  }

  const handleSingleMark = (member: Member) => {
    if (!canMarkAttendance) return
    setConfirmDialog({ open: true, member, mode: 'single' })
  }

  const handleGroupMark = () => {
    if (!canMarkAttendance || selectedMembers.size === 0) return
    setConfirmDialog({ open: true, member: null, mode: 'group' })
  }

  const toggleMemberSelection = (memberId: string) => {
    const newSelected = new Set(selectedMembers)
    if (newSelected.has(memberId)) {
      newSelected.delete(memberId)
    } else {
      newSelected.add(memberId)
    }
    setSelectedMembers(newSelected)
  }

  const selectAll = () => {
    if (selectedMembers.size === filteredMembers.length) {
      setSelectedMembers(new Set())
    } else {
      setSelectedMembers(new Set(filteredMembers.map((m) => m.id)))
    }
  }

  const submitAttendance = async (memberIds: string[], status: 'present' | 'absent') => {
    if (!selectedService || !profile) return

    setSaving(true)

    const records = memberIds.map((memberId) => ({
      member_id: memberId,
      service_id: selectedService.id,
      status,
      marked_by: profile.id,
      created_at: `${selectedDate}T${new Date().toTimeString().slice(0, 8)}`,
    }))

    try {
      for (const record of records) {
        const { error } = await supabase
          .from('attendance_logs')
          .upsert(record, {
            onConflict: 'member_id,service_id,created_at',
          })

        if (error) throw error
      }

      const newAttendance = new Map(attendance)
      memberIds.forEach((id) => {
        newAttendance.set(id, { member_id: id, service_id: selectedService.id, status })
      })

      setAttendance(newAttendance)
      setSelectedMembers(new Set())
      setConfirmDialog({ open: false, member: null, mode: 'single' })
      toast.success(`${memberIds.length} member(s) marked as ${status}`)
      
      const statusText = status === 'present' ? 'present' : 'absent'
      const memberCount = memberIds.length
      await logAuditEvent(
        'attendance_marked',
        `Marked ${memberCount} member(s) as ${statusText} for ${selectedService.name}`,
        profile.id
      )
    } catch (error) {
      console.error('Error saving attendance:', error)
      toast.error('Failed to save attendance')
    } finally {
      setSaving(false)
    }
  }

  const confirmAttendance = (status: 'present' | 'absent') => {
    if (confirmDialog.mode === 'single' && confirmDialog.member) {
      submitAttendance([confirmDialog.member.id], status)
    } else {
      submitAttendance(Array.from(selectedMembers), status)
    }
  }

  const stats = {
    total: members.length,
    present: Array.from(attendance.values()).filter((a) => a.status === 'present').length,
    absent: Array.from(attendance.values()).filter((a) => a.status === 'absent').length,
  }

  const selectedDateObj = new Date(selectedDate + 'T00:00:00')
  const servicesForSelectedDate = getServicesForDate(services, selectedDateObj)
  const isToday = selectedDate === formatDate(new Date())

  if (roleLoading || loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  const userDepartment = (isHOD || isWorker) && profile?.dept_id ? departments.find(d => d.id === profile.dept_id) : null

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold">Attendance</h1>
          <p className="text-muted-foreground">
            {userDepartment
              ? `${userDepartment.name} Department`
              : activeTab === 'mark' ? 'Mark attendance for church services' : 'View attendance history'
            }
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">
            {currentTime.toLocaleTimeString()} - {DAYS[currentTime.getDay()]}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.location.reload()}
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => handleDateChange(-1)}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <Input
            type="date"
            value={selectedDate}
            onChange={(e) => handleDateSelect(e.target.value)}
            className="w-full sm:w-40"
          />
          <Button variant="outline" size="icon" onClick={() => handleDateChange(1)} disabled={isToday}>
            <ArrowRight className="h-4 w-4" />
          </Button>
          <span className="text-sm text-muted-foreground ml-2">
            {selectedDateObj.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </span>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'mark' | 'history')}>
        <div className="flex flex-col gap-4 md:flex-row md:items-center">
          <TabsList>
            {(isAdmin || isHOD) && (
              <TabsTrigger value="mark">
                <Calendar className="h-4 w-4 mr-2" />
                Mark Attendance
              </TabsTrigger>
            )}
            <TabsTrigger value="history">
              <History className="h-4 w-4 mr-2" />
              View History
            </TabsTrigger>
          </TabsList>
        </div>
        {(isAdmin || isHOD) && (
          <TabsContent value="mark">
          <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Members</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.total}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Present</CardTitle>
              <CheckCircle2 className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.present}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Absent</CardTitle>
              <XCircle className="h-4 w-4 text-red-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-600">{stats.absent}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Service</CardTitle>
              <Calendar className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <Select
                value={selectedService?.id || ''}
                onValueChange={(id) => {
                  const service = services.find((s) => s.id === id)
                  setSelectedService(service || null)
                  setAttendance(new Map())
                }}
              >
                <SelectTrigger className="w-[200px] justify-between">
                  {selectedService?.name || 'Select service'}
                </SelectTrigger>
                <SelectContent>
                  {servicesForSelectedDate.length === 0 ? (
                    <SelectItem value="none" disabled>
                      No services on this day
                    </SelectItem>
                  ) : (
                    servicesForSelectedDate.map((service) => (
                      <SelectItem key={service.id} value={service.id}>
                        {service.name}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>
        </div>

        {servicesForSelectedDate.length === 0 && (
          <Card className="border-amber-200 bg-amber-50 dark:bg-amber-950">
            <CardContent className="flex items-center gap-2 pt-6">
              <Clock className="h-5 w-5 text-amber-600" />
              <span className="text-amber-800 dark:text-amber-200">
                No services scheduled for {DAYS[selectedDateObj.getDay()]}.
              </span>
            </CardContent>
          </Card>
        )}

        {!canMarkAttendance && (
          <Card>
            <CardContent className="pt-6">
              <div className="text-center text-muted-foreground">
                You do not have permission to mark attendance.
              </div>
            </CardContent>
          </Card>
        )}

        {selectedService && (
          <>
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between py-4">
              <div className="flex items-center gap-2">
                <div className="relative flex-1 max-w-sm">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search members..."
                    value={searchQuery}
                    onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1) }}
                    className="pl-9"
                  />
                </div>
                <Select value={selectedDepartment || "all"} onValueChange={(v) => { setSelectedDepartment(v || "all"); setCurrentPage(1) }}>
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="All Departments" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Departments</SelectItem>
                    {departments.map((dept) => (
                      <SelectItem key={dept.id} value={dept.id || ''}>
                        {dept.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button variant="outline" onClick={exportAttendanceCSV}>
                  <Download className="mr-2 h-4 w-4" />
                  Export
                </Button>
              </div>

              {canMarkAttendance && selectedMembers.size > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">
                    {selectedMembers.size} selected
                  </span>
                  <Button onClick={handleGroupMark} disabled={saving}>
                    <CheckCircle2 className="mr-2 h-4 w-4" />
                    Mark Selected Present
                  </Button>
                </div>
              )}
            </div>

            <Card>
              <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    {canMarkAttendance && (
                      <TableHead className="w-12">
                        <Checkbox
                          checked={selectedMembers.size === filteredMembers.length && filteredMembers.length > 0}
                          onCheckedChange={selectAll}
                          disabled={!canMarkAttendance}
                        />
                      </TableHead>
                    )}
                    <TableHead>Member</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Status</TableHead>
                    {canMarkAttendance && <TableHead className="w-24">Action</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedMembers.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground">
                        No members found
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedMembers.map((member) => {
                      const record = attendance.get(member.id)
                      const isPresent = record?.status === 'present'
                      const isAbsent = record?.status === 'absent'
                      const initials = `${member.first_name[0]}${member.last_name[0]}`

                      return (
                        <TableRow key={member.id}>
                          {canMarkAttendance && (
                            <TableCell>
                              <Checkbox
                                checked={selectedMembers.has(member.id)}
                                onCheckedChange={() => toggleMemberSelection(member.id)}
                                disabled={!canMarkAttendance}
                              />
                            </TableCell>
                          )}
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <Avatar className="h-10 w-10">
                                {member.image_url && <AvatarImage src={member.image_url} />}
                                <AvatarFallback>{initials}</AvatarFallback>
                              </Avatar>
                              <div className="text-left">
                                <div className="font-medium">
                                  {member.first_name} {member.middle_name && `${member.middle_name} `}{member.last_name}
                                </div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            {departments.find(d => d.id === member.dept_id)?.name || '-'}
                          </TableCell>
                          <TableCell>{member.phone || '-'}</TableCell>
                          <TableCell>
                            {isPresent ? (
                              <Badge className="bg-green-100 text-green-800 hover:bg-green-100 dark:bg-green-900 dark:text-green-100">
                                <CheckCircle2 className="mr-1 h-3 w-3" />
                                Present
                              </Badge>
                            ) : isAbsent ? (
                              <Badge className="bg-red-100 text-red-800 hover:bg-red-100 dark:bg-red-900 dark:text-red-100">
                                <XCircle className="mr-1 h-3 w-3" />
                                Absent
                              </Badge>
                            ) : (
                              <Badge variant="outline">Not marked</Badge>
                            )}
                          </TableCell>
                          {canMarkAttendance && (
                            <TableCell>
                              <Button
                                size="sm"
                                variant={isPresent ? 'outline' : 'default'}
                                onClick={() => handleSingleMark(member)}
                              >
                                {isPresent ? 'Undo' : 'Mark Present'}
                              </Button>
                            </TableCell>
                          )}
                        </TableRow>
                      )
                    })
                  )}
                </TableBody>
              </Table>
              </div>
              {totalPages > 1 && (
                <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between px-4 py-3 border-t">
                  <div className="text-sm text-muted-foreground">
                    Showing {(currentPage - 1) * pageSize + 1} to {Math.min(currentPage * pageSize, filteredMembers.length)} of {filteredMembers.length} members
                  </div>
                  <div className="flex items-center gap-2">
                    <Select value={pageSize.toString()} onValueChange={(v) => { setPageSize(Number(v)); setCurrentPage(1) }}>
                      <SelectTrigger className="w-20">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="5">5</SelectItem>
                        <SelectItem value="10">10</SelectItem>
                        <SelectItem value="25">25</SelectItem>
                        <SelectItem value="50">50</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                    >
                      Previous
                    </Button>
                    <span className="text-sm">Page {currentPage} of {totalPages}</span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      disabled={currentPage === totalPages}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          </>
        )}
        </TabsContent>
        )}

      <TabsContent value="history">
        <Card>
          <CardHeader>
            <CardTitle>Attendance History - {selectedDateObj.toLocaleDateString()}</CardTitle>
          </CardHeader>
          <CardContent>
            {historyLoading ? (
              <div className="flex items-center justify-center py-8">
                <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : historyRecords.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No attendance records for this date.
              </div>
            ) : (
              <>
                <div className="mb-4 flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                    <span className="text-sm">
                      Present: {historyRecords.filter(r => r.status === 'present').length}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <XCircle className="h-4 w-4 text-red-500" />
                    <span className="text-sm">
                      Absent: {historyRecords.filter(r => r.status === 'absent').length}
                    </span>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const headers = ['Name', 'Service', 'Status', 'Time']
                      const data = historyRecords.map(r => [
                        `${r.member.first_name} ${r.member.last_name}`,
                        r.service.name,
                        r.status,
                        new Date(r.marked_at).toLocaleTimeString(),
                      ])
                      const csv = Papa.unparse({ fields: headers, data })
                      const blob = new Blob([csv], { type: 'text/csv' })
                      const url = URL.createObjectURL(blob)
                      const a = document.createElement('a')
                      a.href = url
                      a.download = `attendance_history_${selectedDate}.csv`
                      a.click()
                      URL.revokeObjectURL(url)
                      toast.success('History exported')
                    }}
                  >
                    <Download className="h-4 w-4 mr-2" />
                    Export History
                  </Button>
                </div>
                <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Member</TableHead>
                      <TableHead>Service</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Time</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {historyRecords.map((record) => {
                      const initials = `${record.member.first_name[0]}${record.member.last_name[0]}`
                      return (
                        <TableRow key={record.id}>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <Avatar className="h-8 w-8">
                                {record.member.image_url && <AvatarImage src={record.member.image_url} />}
                                <AvatarFallback className="text-xs">{initials}</AvatarFallback>
                              </Avatar>
                              <span>
                                {record.member.first_name} {record.member.last_name}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>{record.service.name}</TableCell>
                          <TableCell>
                            {record.status === 'present' ? (
                              <Badge className="bg-green-100 text-green-800 hover:bg-green-100 dark:bg-green-900 dark:text-green-100">
                                Present
                              </Badge>
                            ) : (
                              <Badge className="bg-red-100 text-red-800 hover:bg-red-100 dark:bg-red-900 dark:text-red-100">
                                Absent
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {new Date(record.marked_at).toLocaleTimeString()}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </TabsContent>
      </Tabs>

      <Dialog
        open={confirmDialog.open}
        onOpenChange={(open) => setConfirmDialog({ ...confirmDialog, open })}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {confirmDialog.mode === 'single' && confirmDialog.member
                ? 'Confirm Attendance'
                : 'Confirm Group Attendance'}
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            {confirmDialog.mode === 'single' && confirmDialog.member ? (
              <div className="flex flex-col items-center gap-4">
                <Avatar className="h-20 w-20">
                  {confirmDialog.member.image_url && <AvatarImage src={confirmDialog.member.image_url} />}
                  <AvatarFallback className="text-lg">
                    {confirmDialog.member.first_name[0]}
                    {confirmDialog.member.last_name[0]}
                  </AvatarFallback>
                </Avatar>
                <div className="text-center">
                  <p className="font-medium text-lg">
                    {confirmDialog.member.first_name} {confirmDialog.member.last_name}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Service: {selectedService?.name} | Date: {selectedDateObj.toLocaleDateString()}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-center text-muted-foreground">
                Mark {selectedMembers.size} member{selectedMembers.size !== 1 ? 's' : ''} as present?
              </p>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirmDialog({ open: false, member: null, mode: 'single' })}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => confirmAttendance('absent')}
              disabled={saving}
            >
              Mark Absent
            </Button>
            <Button onClick={() => confirmAttendance('present')} disabled={saving}>
              <CheckCircle2 className="mr-2 h-4 w-4" />
              Mark Present
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
