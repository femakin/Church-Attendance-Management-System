'use client'

import { useEffect, useState } from 'react'
import { useRole } from '@/hooks/use-role'
import { logAuditEvent } from '@/lib/audit'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Plus, Edit, Trash2, MoreHorizontal, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

type UserRole = 'admin' | 'hod' | 'worker' | 'member'

interface User {
  id: string
  email: string
  full_name: string
  role: UserRole
  dept_id: string | null
  created_at: string
}

interface Department {
  id: string
  name: string
}

interface InvitationFormData {
  email: string
  password: string
  full_name: string
  role: UserRole
  dept_id: string
}

const initialFormData: InvitationFormData = {
  email: '',
  password: '',
  full_name: '',
  role: 'member',
  dept_id: '',
}

const roleColors: Record<UserRole, string> = {
  admin: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
  hod: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200',
  worker: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
  member: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200',
}

export default function StaffPage() {
  const { loading: roleLoading, isAdmin, user: currentUser } = useRole()

  const [users, setUsers] = useState<User[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [loading, setLoading] = useState(true)
  const [isSheetOpen, setIsSheetOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [formData, setFormData] = useState<InvitationFormData>(initialFormData)
  const [saving, setSaving] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [userToDelete, setUserToDelete] = useState<User | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const fetchUsers = async () => {
    try {
      const res = await fetch('/api/users')
      const data = await res.json()

      if (!data.success) {
        toast.error(data.error || 'Failed to fetch users')
        return
      }

      setUsers(data.data)
    } catch (error) {
      toast.error('Failed to fetch users')
      console.error(error)
    }
  }

  const fetchDepartments = async () => {
    try {
      const res = await fetch('/api/departments')
      const data = await res.json()

      if (data.success && data.data) {
        setDepartments(data.data)
      }
    } catch (error) {
      console.error('Failed to fetch departments:', error)
    }
  }

  useEffect(() => {
    if (!roleLoading && isAdmin) {
      Promise.all([fetchUsers(), fetchDepartments()]).finally(() => setLoading(false))
    } else if (!roleLoading && !isAdmin) {
      setLoading(false)
    }
  }, [roleLoading, isAdmin])

  const resetForm = () => {
    setFormData(initialFormData)
    setEditingUser(null)
  }

  const openEditSheet = (user: User) => {
    setEditingUser(user)
    setFormData({
      email: '',
      password: '',
      full_name: user.full_name,
      role: user.role,
      dept_id: user.dept_id || '',
    })
    setIsSheetOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.email && !editingUser) {
      toast.error('Email is required')
      return
    }
    if (!formData.full_name.trim()) {
      toast.error('Full name is required')
      return
    }

    setSaving(true)

    try {
      if (editingUser) {
        const res = await fetch(`/api/users/${editingUser.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            full_name: formData.full_name,
            role: formData.role,
            dept_id: formData.dept_id,
          }),
        })

        const data = await res.json()

        if (!data.success) {
          toast.error(data.error || 'Failed to update user')
          return
        }

        toast.success('User updated successfully')
        setUsers(users.map(u =>
          u.id === editingUser.id
            ? { ...u, full_name: formData.full_name, role: formData.role, dept_id: formData.dept_id || null }
            : u
        ))
      } else {
        if (!formData.email.trim()) {
          toast.error('Email is required')
          setSaving(false)
          return
        }
        if (!formData.password || formData.password.length < 6) {
          toast.error('Password must be at least 6 characters')
          setSaving(false)
          return
        }

        

        const payload = {
          email: formData.email,
          password: formData.password,
          full_name: formData.full_name,
          role: formData.role,
          dept_id: formData.dept_id || null,
        }
        
        // Check for duplicate HOD before creating
        if (formData.role === 'hod' && formData.dept_id) {
          const existingHod = users.find(u => u.role === 'hod' && u.dept_id === formData.dept_id)
          if (existingHod) {
            toast.error(`An HOD already exists for ${departments.find(d => d.id === formData.dept_id)?.name} department. Please select a different department.`)
            setSaving(false)
            return
          }
        }
        
        const res = await fetch('/api/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })

        const data = await res.json()

        if (!data.success) {
          toast.error(data.error || 'Failed to create user')
          return
        }

        toast.success('User created successfully')
        setUsers([data.data, ...users])
        
        await logAuditEvent(
          'user_created',
          `Created user: ${formData.full_name} with role: ${formData.role}`,
          currentUser?.id || ''
        )
      }

      setIsSheetOpen(false)
      resetForm()
    } catch (error) {
      toast.error('An unexpected error occurred')
      console.error(error)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!userToDelete) return

    setDeleting(true)
    try {
      const res = await fetch(`/api/users/${userToDelete.id}`, {
        method: 'DELETE',
      })

      const data = await res.json()

      if (!data.success) {
        toast.error(data.error || 'Failed to delete user')
        return
      }

      toast.success('User deleted successfully')
      setUsers(users.filter(u => u.id !== userToDelete.id))
      
      await logAuditEvent(
        'user_deleted',
        `Deleted user: ${userToDelete.full_name} (${userToDelete.email})`,
        currentUser?.id || ''
      )
      
      setIsDeleteDialogOpen(false)
      setUserToDelete(null)
    } catch (error) {
      toast.error('An unexpected error occurred')
      console.error(error)
    } finally {
      setDeleting(false)
    }
  }

  if (roleLoading || loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className="container mx-auto p-6 space-y-6">
        <Card>
          <CardContent className="pt-6">
            <p className="text-center text-muted-foreground">
              You do not have permission to view this page.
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
          <h1 className="text-3xl font-bold">User Management</h1>
          <p className="text-muted-foreground">
            Manage users and their roles ({users.length} users)
          </p>
        </div>

        <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
          <SheetTrigger
            render={
              <Button onClick={resetForm}>
                <Plus className="mr-2 h-4 w-4" />
                Add User
              </Button>
            }
          />
        <SheetContent className="w-[95vw] max-w-4xl overflow-y-auto px-6">
            <SheetHeader>
              <SheetTitle>{editingUser ? 'Edit User' : 'Add New User'}</SheetTitle>
              <SheetDescription>
                {editingUser
                  ? 'Update user role and information'
                  : 'Create a new user account with a specific role'
                }
              </SheetDescription>
            </SheetHeader>

            <form onSubmit={handleSubmit} className="space-y-4 mt-6">
              <div className="space-y-2">
                <Label htmlFor="full_name">Full Name *</Label>
                <Input
                  id="full_name"
                  value={formData.full_name}
                  onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                  required
                />
              </div>

              {!editingUser && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email *</Label>
                    <Input
                      id="email"
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="password">Password *</Label>
                    <Input
                      id="password"
                      type="password"
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      required
                      minLength={6}
                    />
                  </div>
                </>
              )}

              <div className="space-y-2">
                <Label htmlFor="role">Role *</Label>
                <Select value={formData.role} onValueChange={(v) => setFormData({ ...formData, role: v as UserRole })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="hod">Head of Department (HOD)</SelectItem>
                    <SelectItem value="worker">Worker</SelectItem>
                    <SelectItem value="member">Member</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="dept_id">Department</Label>
                <Select 
                  value={formData.dept_id || ''} 
                  onValueChange={(v) => {
                    setFormData(prev => ({ ...prev, dept_id: v || '' }))
                  }}
                >
              <SelectTrigger>
                      {formData.dept_id 
                        ? departments.find(d => d.id === formData.dept_id)?.name || 'Select department (optional)'
                        : 'Select department (optional)'
                      }
                    </SelectTrigger>
                  <SelectContent>
                    {departments.map((dept) => (
                      <SelectItem key={dept.id} value={dept.id}>
                        {dept.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <SheetFooter>
                <Button type="button" variant="outline" onClick={() => setIsSheetOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : editingUser ? (
                    'Update User'
                  ) : (
                    'Create User'
                  )}
                </Button>
              </SheetFooter>
            </form>
          </SheetContent>
        </Sheet>
      </div>

      {(() => {
        const totalPages = Math.ceil(users.length / pageSize)
        const paginatedUsers = users.slice(
          (currentPage - 1) * pageSize,
          currentPage * pageSize
        )

        return (
          <Card>
            <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead className="w-12">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedUsers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground">
                      No users found
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedUsers.map((u) => {
                    const dept = departments.find((d) => d.id === u.dept_id)
                    return (
                      <TableRow key={u.id}>
                        <TableCell className="font-medium">{u.full_name}</TableCell>
                        <TableCell className="text-muted-foreground">{u.email}</TableCell>
                        <TableCell>
                          <Badge className={roleColors[u.role]}>
                            {u.role.toUpperCase()}
                          </Badge>
                        </TableCell>
                        <TableCell>{dept?.name || '-'}</TableCell>
                        <TableCell className="text-muted-foreground">
                          {new Date(u.created_at).toLocaleDateString()}
                        </TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger className="flex h-10 w-10 md:h-8 md:w-8 items-center justify-center rounded-md hover:bg-accent">
                              <MoreHorizontal className="h-4 w-4" />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => openEditSheet(u)}>
                                <Edit className="mr-2 h-4 w-4" />
                                Edit
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() => {
                                  setUserToDelete(u)
                                  setIsDeleteDialogOpen(true)
                                }}
                                className="text-red-600"
                              >
                                <Trash2 className="mr-2 h-4 w-4" />
                                Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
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
                  Showing {(currentPage - 1) * pageSize + 1} to {Math.min(currentPage * pageSize, users.length)} of {users.length} users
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
        )
      })()}

      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete User</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete {userToDelete?.full_name}? This will permanently remove their account and all associated data. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
              {deleting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                'Delete User'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
