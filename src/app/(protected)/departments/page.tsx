'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useRole } from '@/hooks/use-role'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Plus, MoreHorizontal, Edit, Trash2, Building2, Search } from 'lucide-react'
import { toast } from 'sonner'

interface Department {
  id: string
  name: string
  description: string | null
  created_at: string
}

interface DepartmentFormData {
  name: string
  description: string
}

export default function DepartmentsPage() {
  const { loading, isAdmin } = useRole()
  const supabase = createClient()
  const [departments, setDepartments] = useState<Department[]>([])
  const [loadingData, setLoadingData] = useState(true)
  const [isSheetOpen, setIsSheetOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [editingDept, setEditingDept] = useState<Department | null>(null)
  const [deptToDelete, setDeptToDelete] = useState<Department | null>(null)
  const [formData, setFormData] = useState<DepartmentFormData>({ name: '', description: '' })
  const [saving, setSaving] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize] = useState(9)

  useEffect(() => {
    const fetchDepartments = async () => {
      const { data } = await supabase
        .from('departments')
        .select('*')
        .order('name')
      if (data) setDepartments(data)
      setLoadingData(false)
    }
    fetchDepartments()
  }, [supabase])

  const resetForm = () => {
    setFormData({ name: '', description: '' })
    setEditingDept(null)
  }

  const openEditSheet = (dept: Department) => {
    setEditingDept(dept)
    setFormData({ name: dept.name, description: dept.description || '' })
    setIsSheetOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.name.trim()) {
      toast.error('Department name is required')
      return
    }

    setSaving(true)

    try {
      if (editingDept) {
        const { error } = await supabase
          .from('departments')
          .update({ name: formData.name, description: formData.description || null })
          .eq('id', editingDept.id)

        if (error) throw error
        toast.success('Department updated successfully')
        setDepartments(departments.map(d =>
          d.id === editingDept.id ? { ...d, ...formData, description: formData.description || null } : d
        ))
      } else {
        const { data, error } = await supabase
          .from('departments')
          .insert({ name: formData.name, description: formData.description || null })
          .select()
          .single()

        if (error) throw error
        toast.success('Department added successfully')
        setDepartments([...departments, data])
      }

      setIsSheetOpen(false)
      resetForm()
    } catch (error: unknown) {
      console.error('Error saving department:', error)
      toast.error('Failed to save department. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deptToDelete) return

    try {
      const { error } = await supabase
        .from('departments')
        .delete()
        .eq('id', deptToDelete.id)

      if (error) {
        if (error.code === '2350003' || error.code === '23503') {
          toast.error('Cannot delete department. Members or users are assigned to this department.')
        } else {
          console.error('Delete error:', error)
          toast.error('Failed to delete department. Please try again.')
        }
        return
      }

      toast.success('Department deleted successfully')
      setDepartments(departments.filter(d => d.id !== deptToDelete.id))
      setIsDeleteDialogOpen(false)
      setDeptToDelete(null)
    } catch (error: unknown) {
      console.error('Unexpected delete error:', error)
      toast.error('Failed to delete department. Please try again.')
    }
  }

  const filteredDepartments = departments.filter(dept =>
      dept.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (dept.description?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false)
    )

    const totalPages = Math.ceil(filteredDepartments.length / pageSize)
    const paginatedDepartments = filteredDepartments.slice(
      (currentPage - 1) * pageSize,
      currentPage * pageSize
    )

    if (loading || loadingData) {
    return <div className="flex h-full items-center justify-center">Loading...</div>
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold">Departments</h1>
          <p className="text-muted-foreground">
            Manage church departments and units ({departments.length} total)
          </p>
        </div>

        {isAdmin && (
          <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
            <SheetTrigger
              render={
                <Button onClick={resetForm}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Department
                </Button>
              }
            />
   <SheetContent className="w-[95vw] max-w-4xl overflow-y-auto px-6">
              <SheetHeader>
                <SheetTitle>{editingDept ? 'Edit Department' : 'Add Department'}</SheetTitle>
                <SheetDescription>
                  {editingDept ? 'Update department details' : 'Enter the department details'}
                </SheetDescription>
              </SheetHeader>

              <form onSubmit={handleSubmit} className="space-y-4 mt-6">
                <div className="space-y-2">
                  <Label htmlFor="name">Department Name *</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g., Welfare, Music, Ushering"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Describe the department's purpose..."
                    rows={4}
                  />
                </div>

                <SheetFooter>
                  <Button type="button" variant="outline" onClick={() => setIsSheetOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={saving}>
                    {saving ? 'Saving...' : editingDept ? 'Update' : 'Add Department'}
                  </Button>
                </SheetFooter>
              </form>
            </SheetContent>
          </Sheet>
        )}
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search departments..."
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1) }}
              className="pl-9"
            />
          </div>
          <span className="text-sm text-muted-foreground">
            {filteredDepartments.length} of {departments.length}
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {paginatedDepartments.map((dept) => (
          <Card key={dept.id}>
            <CardHeader className="flex flex-row items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                  <Building2 className="h-5 w-5 text-primary" />
                </div>
                <CardTitle className="text-lg">{dept.name}</CardTitle>
              </div>
              {isAdmin && (
                <DropdownMenu>
                  <DropdownMenuTrigger className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-accent">
                    <MoreHorizontal className="h-4 w-4" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => openEditSheet(dept)}>
                      <Edit className="mr-2 h-4 w-4" />
                      Edit
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => {
                        setDeptToDelete(dept)
                        setIsDeleteDialogOpen(true)
                      }}
                      className="text-red-600"
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                {dept.description || 'No description provided'}
              </p>
            </CardContent>
          </Card>
        ))}

        {paginatedDepartments.length === 0 && (
          <div className="col-span-full text-center py-12 text-muted-foreground">
            {searchQuery ? 'No departments match your search.' : 'No departments yet. Add your first department to get started.'}
          </div>
        )}
        </div>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t px-4 py-3">
          <div className="text-sm text-muted-foreground">
            Showing {(currentPage - 1) * pageSize + 1} to {Math.min(currentPage * pageSize, filteredDepartments.length)} of {filteredDepartments.length}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}>
              Previous
            </Button>
            <span className="text-sm">Page {currentPage} of {totalPages}</span>
            <Button variant="outline" size="sm" onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages}>
              Next
            </Button>
          </div>
        </div>
      )}

      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Department</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{deptToDelete?.name}"? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
