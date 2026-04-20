'use client'

import { useEffect, useState } from 'react'
import { useRole } from '@/hooks/use-role'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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
  Search,
  Download,
  RefreshCw,
  Shield,
} from 'lucide-react'
import { toast } from 'sonner'
import Papa from 'papaparse'

interface AuditLog {
  id: string
  user_id: string
  user_name: string
  user_email: string
  user_phone: string | null
  user_role: string
  dept_name: string | null
  action: string
  description: string
  ip_address: string | null
  created_at: string
  metadata: Record<string, unknown> | null
}

interface Department {
  id: string
  name: string
}

const actionTypes = [
  'member_created',
  'member_updated',
  'member_deleted',
  'attendance_marked',
  'department_created',
  'department_updated',
  'department_deleted',
  'service_created',
  'service_updated',
  'service_deleted',
  'user_created',
  'user_updated',
  'user_deleted',
  'profile_updated',
  'login',
  'logout',
]

const roleColors: Record<string, string> = {
  admin: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
  hod: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200',
  worker: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
  member: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200',
}

const actionColors: Record<string, string> = {
  member_created: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
  member_updated: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
  member_deleted: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
  attendance_marked: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
  department_created: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200',
  department_updated: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200',
  department_deleted: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
  service_created: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
  service_updated: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
  service_deleted: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
  user_created: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900 dark:text-cyan-200',
  user_updated: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900 dark:text-cyan-200',
  user_deleted: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
  profile_updated: 'bg-pink-100 text-pink-800 dark:bg-pink-900 dark:text-pink-200',
  login: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200',
  logout: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200',
}

export default function AuditLogPage() {
  const { profile, loading: roleLoading, isAdmin } = useRole()

  const [logs, setLogs] = useState<AuditLog[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [deptFilter, setDeptFilter] = useState('')
  const [actionFilter, setActionFilter] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  useEffect(() => {
    if (!roleLoading && !isAdmin) {
      setLoading(false)
      return
    }

    const fetchData = async () => {
      try {
        const res = await fetch('/api/audit-logs')
        const data = await res.json()

        if (data.success) {
          setLogs(data.data)
        }

        const deptRes = await fetch('/api/departments')
        const deptData = await deptRes.json()
        if (deptData.success) {
          setDepartments(deptData.data)
        }
      } catch (error) {
        console.error('Error fetching audit logs:', error)
        toast.error('Failed to load audit logs')
      } finally {
        setLoading(false)
      }
    }

    if (isAdmin) {
      fetchData()
    }
  }, [roleLoading, isAdmin])

  const filteredLogs = logs.filter((log) => {
    const fullText = `${log.user_name} ${log.user_email} ${log.description} ${log.action}`.toLowerCase()
    if (!fullText.includes(searchQuery.toLowerCase())) return false
    if (roleFilter && log.user_role !== roleFilter) return false
    if (deptFilter && !log.dept_name) return false
    if (deptFilter && log.dept_name !== departments.find(d => d.id === deptFilter)?.name) return false
    if (actionFilter && log.action !== actionFilter) return false
    if (dateFrom && new Date(log.created_at) < new Date(dateFrom)) return false
    if (dateTo && new Date(log.created_at) > new Date(dateTo + 'T23:59:59')) return false
    return true
  })

  const totalPages = Math.ceil(filteredLogs.length / pageSize)
  const paginatedLogs = filteredLogs.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  )

  const exportCSV = () => {
    const headers = ['Name', 'Email', 'Phone', 'Role', 'Department', 'Action', 'Description', 'IP Address', 'Time']
    const dataToExport = filteredLogs.map((log) => [
      log.user_name,
      log.user_email,
      log.user_phone || '-',
      log.user_role,
      log.dept_name || '-',
      log.action,
      log.description,
      log.ip_address || '-',
      new Date(log.created_at).toLocaleString(),
    ])
    const csv = Papa.unparse({ fields: headers, data: dataToExport })
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `audit_log_${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    URL.revokeObjectURL(url)
    toast.success(`Exported ${filteredLogs.length} records`)
  }

  const clearFilters = () => {
    setSearchQuery('')
    setRoleFilter('')
    setDeptFilter('')
    setActionFilter('')
    setDateFrom('')
    setDateTo('')
    setCurrentPage(1)
  }

  const hasActiveFilters = searchQuery || roleFilter || deptFilter || actionFilter || dateFrom || dateTo

  const formatAction = (action: string) => {
    return action
      .split('_')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ')
  }

  if (roleLoading || loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className="container mx-auto p-6">
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Shield className="h-12 w-12 text-muted-foreground mb-4" />
            <h2 className="text-xl font-semibold">Access Denied</h2>
            <p className="text-muted-foreground mt-2">
              You do not have permission to view audit logs.
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold">Audit Log</h1>
          <p className="text-muted-foreground">
            Track all activities performed by users in the system
          </p>
        </div>

        <Button variant="outline" onClick={exportCSV} disabled={filteredLogs.length === 0}>
          <Download className="mr-2 h-4 w-4" />
          Export CSV
        </Button>
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col gap-4">
            <div className="relative max-w-sm">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search logs..."
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1) }}
                className="pl-9"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Select value={roleFilter} onValueChange={(v) => { setRoleFilter(v || ''); setCurrentPage(1) }}>
                <SelectTrigger className="w-[140px]">
                  <SelectValue placeholder="All Roles" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Roles</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="hod">HOD</SelectItem>
                  <SelectItem value="worker">Worker</SelectItem>
                </SelectContent>
              </Select>

              <Select value={deptFilter} onValueChange={(v) => { setDeptFilter(v || ''); setCurrentPage(1) }}>
                <SelectTrigger className="w-[160px]">
                  <SelectValue placeholder="All Departments" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Departments</SelectItem>
                  {departments.map((dept) => (
                    <SelectItem key={dept.id} value={dept.id}>{dept.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={actionFilter} onValueChange={(v) => { setActionFilter(v || ''); setCurrentPage(1) }}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="All Actions" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Actions</SelectItem>
                  {actionTypes.map((action) => (
                    <SelectItem key={action} value={action}>{formatAction(action)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => { setDateFrom(e.target.value); setCurrentPage(1) }}
                className="w-[150px]"
                placeholder="From"
              />

              <Input
                type="date"
                value={dateTo}
                onChange={(e) => { setDateTo(e.target.value); setCurrentPage(1) }}
                className="w-[150px]"
                placeholder="To"
              />

              {hasActiveFilters && (
                <Button variant="outline" size="sm" onClick={clearFilters} className="border-dashed">
                  Clear Filters
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Role / Department</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>IP Address</TableHead>
                <TableHead>Time</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedLogs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-muted-foreground">
                    No audit logs found
                  </TableCell>
                </TableRow>
              ) : (
                paginatedLogs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell>
                      <div className="font-medium">{log.user_name}</div>
                      <div className="text-sm text-muted-foreground">{log.user_email}</div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {log.user_phone || '-'}
                    </TableCell>
                    <TableCell>
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${roleColors[log.user_role] || roleColors.member}`}>
                        {log.user_role.toUpperCase()}
                      </span>
                      {log.dept_name && (
                        <div className="text-sm text-muted-foreground">{log.dept_name}</div>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${actionColors[log.action] || 'bg-gray-100 text-gray-800'}`}>
                        {formatAction(log.action)}
                      </span>
                    </TableCell>
                    <TableCell className="max-w-xs truncate" title={log.description}>
                      {log.description}
                    </TableCell>
                    <TableCell className="text-muted-foreground font-mono text-sm">
                      {log.ip_address || '-'}
                    </TableCell>
                    <TableCell className="text-muted-foreground whitespace-nowrap">
                      {new Date(log.created_at).toLocaleString()}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {totalPages > 1 && (
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between px-4 py-3 border-t">
            <div className="text-sm text-muted-foreground">
              Showing {(currentPage - 1) * pageSize + 1} to {Math.min(currentPage * pageSize, filteredLogs.length)} of {filteredLogs.length} logs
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
    </div>
  )
}
