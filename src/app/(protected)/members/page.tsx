'use client'

import { useEffect, useState, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRole } from '@/hooks/use-role'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Search,
  Plus,
  Upload,
  Edit,
  Trash2,
  Download,
  MoreHorizontal,
} from 'lucide-react'
import { toast } from 'sonner'
import Papa from 'papaparse'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

interface Member {
  id: string
  user_id: string | null
  first_name: string
  last_name: string
  middle_name: string | null
  gender: string | null
  dob: string | null
  phone: string | null
  email: string | null
  address: string | null
  occupation: string | null
  image_url: string | null
  anniversary: string | null
  marital_status: string | null
  children_count: number | null
  dept_id: string | null
  created_at: string
}

interface Department {
  id: string
  name: string
  description: string | null
}

interface MemberFormData {
  first_name: string
  last_name: string
  middle_name: string
  gender: string
  dob: string
  phone: string
  email: string
  address: string
  occupation: string
  anniversary: string
  marital_status: string
  children_count: string
  dept_id: string
  image_url: string
}

const initialFormData: MemberFormData = {
  first_name: '',
  last_name: '',
  middle_name: '',
  gender: '',
  dob: '',
  phone: '',
  email: '',
  address: '',
  occupation: '',
  anniversary: '',
  marital_status: '',
  children_count: '0',
  dept_id: '',
  image_url: '',
}

export default function MembersPage() {
  const { profile, loading: roleLoading, isAdmin, isHOD, isWorker, isMember, user } = useRole()
  const supabase = createClient()

  const [members, setMembers] = useState<Member[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [isSheetOpen, setIsSheetOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [memberToDelete, setMemberToDelete] = useState<Member | null>(null)
  const [editingMember, setEditingMember] = useState<Member | null>(null)
  const [formData, setFormData] = useState<MemberFormData>(initialFormData)
  const [saving, setSaving] = useState(false)
  const [uploadingImage, setUploadingImage] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  useEffect(() => {
    const fetchData = async () => {
      const deptId = profile?.dept_id
      let membersQuery = supabase.from('members').select('*').order('last_name')

      if (isMember) {
        membersQuery = membersQuery.eq('user_id', user?.id)
      } else if ((isHOD || isWorker) && deptId) {
        membersQuery = membersQuery.eq('dept_id', deptId)
      }

      const [membersRes, deptsRes] = await Promise.all([
        membersQuery,
        supabase.from('departments').select('*').order('name'),
      ])

      if (membersRes.data) setMembers(membersRes.data)
      if (deptsRes.data) setDepartments(deptsRes.data)
      setLoading(false)
    }
    fetchData()
  }, [supabase, isMember, isHOD, isWorker, profile?.dept_id, user?.id])

  const filteredMembers = members.filter((member) => {
    const fullName = `${member.first_name} ${member.last_name} ${member.middle_name || ''}`.toLowerCase()
    return fullName.includes(searchQuery.toLowerCase())
  })

  const canEdit = isAdmin || isWorker || isMember

  const resetForm = () => {
    setFormData(initialFormData)
    setEditingMember(null)
  }

  const openEditSheet = (member: Member) => {
    setEditingMember(member)
    setFormData({
      first_name: member.first_name,
      last_name: member.last_name,
      middle_name: member.middle_name || '',
      gender: member.gender || '',
      dob: member.dob || '',
      phone: member.phone || '',
      email: member.email || '',
      address: member.address || '',
      occupation: member.occupation || '',
      anniversary: member.anniversary || '',
      marital_status: member.marital_status || '',
      children_count: member.children_count?.toString() || '0',
      dept_id: member.dept_id || '',
      image_url: member.image_url || '',
    })
    setIsSheetOpen(true)
  }

  const handleInputChange = (field: keyof MemberFormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploadingImage(true)
    const fileExt = file.name.split('.').pop()
    const fileName = `${Date.now()}.${fileExt}`

    const { error: uploadError } = await supabase.storage
      .from('member-photos')
      .upload(fileName, file)

    if (uploadError) {
      toast.error('Failed to upload image')
      setUploadingImage(false)
      return
    }

    const { data: { publicUrl } } = supabase.storage
      .from('member-photos')
      .getPublicUrl(fileName)

    setFormData((prev) => ({ ...prev, image_url: publicUrl }))
    toast.success('Image uploaded successfully')
    setUploadingImage(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.first_name || !formData.last_name) {
      toast.error('First name and last name are required')
      return
    }

    setSaving(true)

    const memberData = {
      first_name: formData.first_name,
      last_name: formData.last_name,
      middle_name: formData.middle_name || null,
      gender: formData.gender || null,
      dob: formData.dob || null,
      phone: formData.phone || null,
      email: formData.email || null,
      address: formData.address || null,
      occupation: formData.occupation || null,
      anniversary: formData.anniversary || null,
      marital_status: formData.marital_status || null,
      children_count: parseInt(formData.children_count) || 0,
      dept_id: formData.dept_id || null,
      image_url: formData.image_url || null,
    }

    try {
      if (editingMember) {
        const { error } = await supabase
          .from('members')
          .update(memberData)
          .eq('id', editingMember.id)

        if (error) throw error
        toast.success('Member updated successfully')

        setMembers(members.map(m =>
          m.id === editingMember.id ? { ...m, ...memberData } : m
        ))
      } else {
        const { data, error } = await supabase
          .from('members')
          .insert(memberData)
          .select()
          .single()

        if (error) throw error
        toast.success('Member added successfully')
        setMembers([...members, data])
      }

      setIsSheetOpen(false)
      resetForm()
    } catch (error: unknown) {
      console.error('Error saving member:', error)
      toast.error('Failed to save member. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!memberToDelete) return

    try {
      const { error } = await supabase
        .from('members')
        .delete()
        .eq('id', memberToDelete.id)

      if (error) {
        if (error.code === '2350003' || error.code === '23503') {
          toast.error('Cannot delete member. They have attendance records.')
        } else {
          console.error('Delete error:', error)
          toast.error('Failed to delete member. Please try again.')
        }
        return
      }

      toast.success('Member deleted successfully')
      setMembers(members.filter(m => m.id !== memberToDelete.id))
      setIsDeleteDialogOpen(false)
      setMemberToDelete(null)
    } catch (error: unknown) {
      console.error('Unexpected delete error:', error)
      toast.error('Failed to delete member. Please try again.')
    }
  }

  const handleCSVImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const convertDate = (dateStr: string | null | undefined): string | null => {
      if (!dateStr) return null
      const parts = dateStr.split('-')
      if (parts.length === 3) {
        if (parts[0].length === 4) return dateStr
        const [day, month, year] = parts
        return `${year}-${month}-${day}`
      }
      return dateStr
    }

    const normalizeGender = (gender: string | undefined): 'male' | 'female' | null => {
      if (!gender) return null
      const lower = gender.toLowerCase()
      if (lower === 'male' || lower === 'female') return lower
      return null
    }

    const normalizeMaritalStatus = (status: string | undefined): 'single' | 'married' | 'divorced' | 'widowed' | null => {
      if (!status) return null
      const lower = status.toLowerCase()
      if (['single', 'married', 'divorced', 'widowed'].includes(lower)) return lower as 'single' | 'married' | 'divorced' | 'widowed'
      return null
    }

    const reader = new FileReader()
    reader.onload = (event) => {
      const csvContent = event.target?.result as string
      Papa.parse(csvContent, {
        header: true,
        skipEmptyLines: true,
        complete: async (results) => {
          if (results.errors.length > 0) {
            toast.error(`CSV parsing failed: ${results.errors[0].message}`)
            return
          }

          const data = results.data as Record<string, string>[]
          const membersToImport = data.map((row) => ({
            first_name: row.first_name || row.firstName || row['First Name'] || '',
            last_name: row.last_name || row.lastName || row['Last Name'] || '',
            middle_name: row.middle_name || row.middleName || row['Middle Name'] || null,
            gender: normalizeGender(row.gender),
            dob: convertDate(row.dob || row.date_of_birth || row.dob),
            phone: row.phone || row.phone_number || row['Phone'] || null,
            email: row.email || row['Email'] || null,
            address: row.address || row['Address'] || null,
            occupation: row.occupation || row['Occupation'] || null,
            marital_status: normalizeMaritalStatus(row.marital_status),
            children_count: parseInt(row.children_count || row.childrenCount || row['Children Count'] || '0') || 0,
            image_url: row.image_url || row.imageUrl || row['Image URL'] || null,
            dept_id: row.dept_id || row.deptId || null,
          })).filter(m => m.first_name && m.last_name)

          if (membersToImport.length === 0) {
            toast.error('No valid members found in CSV')
            return
          }

          const { data: imported, error } = await supabase
            .from('members')
            .insert(membersToImport)
            .select()

          if (error) {
            console.error('CSV import error:', error)
            toast.error('Import failed. Please check your CSV format and try again.')
            return
          }

          toast.success(`Successfully imported ${imported?.length || 0} members`)
          setMembers([...members, ...(imported || [])])
        },
        error: (error) => {
          console.error('CSV parse error:', error)
          toast.error('Failed to parse CSV file. Please check the file format.')
        },
      })
    }
    reader.readAsText(file)

    e.target.value = ''
  }

  const downloadCSVTemplate = () => {
    const headers = ['first_name', 'last_name', 'middle_name', 'gender', 'dob', 'phone', 'email', 'address', 'occupation', 'marital_status', 'children_count', 'image_url']
    const csv = Papa.unparse({ fields: headers, data: [] })
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'members_template.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  const exportMembersCSV = () => {
    const headers = ['first_name', 'last_name', 'middle_name', 'gender', 'dob', 'phone', 'email', 'address', 'occupation', 'marital_status', 'children_count', 'image_url', 'department']
    const dataToExport = filteredMembers.map((member) => [
      member.first_name,
      member.last_name,
      member.middle_name || '',
      member.gender || '',
      member.dob || '',
      member.phone || '',
      member.email || '',
      member.address || '',
      member.occupation || '',
      member.marital_status || '',
      member.children_count || 0,
      member.image_url || '',
      departments.find((d) => d.id === member.dept_id)?.name || '',
    ])
    const csv = Papa.unparse({ fields: headers, data: dataToExport })
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `members_export_${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    URL.revokeObjectURL(url)
    toast.success(`Exported ${dataToExport.length} members`)
  }

  const totalPages = Math.ceil(filteredMembers.length / pageSize)
  const paginatedMembers = filteredMembers.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  )

  if (roleLoading || loading) {
    return <div className="flex h-full items-center justify-center">Loading...</div>
  }

  const isRegularMember = isMember && !isAdmin && !isWorker
  const userDepartment = (isHOD || isWorker) && profile?.dept_id ? departments.find(d => d.id === profile.dept_id) : null

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold">{isRegularMember ? 'My Profile' : 'Members'}</h1>
          <p className="text-muted-foreground">
            {isRegularMember
              ? 'View and update your profile information'
              : userDepartment
                ? `${userDepartment.name} Department (${members.length} members)`
                : `Manage church member profiles (${members.length} total)`
            }
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {!isRegularMember && (
            <>
              <Button variant="outline" onClick={exportMembersCSV}>
                <Download className="mr-2 h-4 w-4" />
                Export CSV
              </Button>

              <Button variant="outline" onClick={downloadCSVTemplate}>
                <Download className="mr-2 h-4 w-4" />
                Template
              </Button>

              <div className="flex items-center gap-2">
                <input
                  type="file"
                  accept=".csv"
                  onChange={handleCSVImport}
                  className="hidden"
                  id="csv-upload"
                />
                <Button variant="outline" onClick={() => document.getElementById('csv-upload')?.click()}>
                  <Upload className="mr-2 h-4 w-4" />
                  Import CSV
                </Button>
              </div>
            </>
          )}

          {isRegularMember && members.length > 0 && (
            <Button onClick={() => openEditSheet(members[0])}>
              <Edit className="mr-2 h-4 w-4" />
              Edit Profile
            </Button>
          )}
        </div>
      </div>

      {isRegularMember && members.length === 0 && (
        <Card>
          <CardContent className="pt-6">
            <div className="text-center text-muted-foreground">
              <p className="mb-2">You don't have a member profile linked to your account.</p>
              <p>Please contact an administrator to create your profile.</p>
            </div>
          </CardContent>
        </Card>
      )}

      <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
        {!isRegularMember && (
          <SheetTrigger
            render={
              <Button onClick={resetForm}>
                <Plus className="mr-2 h-4 w-4" />
                Add Member
              </Button>
            }
          />
        )}
        <SheetContent className="w-[95vw] max-w-4xl overflow-y-auto px-6">
          <SheetHeader>
            <SheetTitle>{editingMember ? 'Edit Member' : 'Add New Member'}</SheetTitle>
            <SheetDescription>
              {editingMember ? 'Update member information' : 'Enter the member\'s details'}
            </SheetDescription>
          </SheetHeader>

          <form onSubmit={handleSubmit} className="space-y-4 mt-6">
            <div className="flex items-center gap-4">
              <Avatar className="h-20 w-20">
                {formData.image_url && <AvatarImage src={formData.image_url} />}
                <AvatarFallback>
                  {formData.first_name?.[0]}{formData.last_name?.[0]}
                </AvatarFallback>
              </Avatar>
              <div>
                <input
                  type="file"
                  accept="image/*"
                  ref={fileInputRef}
                  onChange={handleImageUpload}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingImage}
                >
                  {uploadingImage ? 'Uploading...' : 'Upload Photo'}
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="first_name">First Name *</Label>
                <Input
                  id="first_name"
                  value={formData.first_name}
                  onChange={(e) => handleInputChange('first_name', e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="last_name">Last Name *</Label>
                <Input
                  id="last_name"
                  value={formData.last_name}
                  onChange={(e) => handleInputChange('last_name', e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="middle_name">Middle Name</Label>
                    <Input
                      id="middle_name"
                      value={formData.middle_name}
                      onChange={(e) => handleInputChange('middle_name', e.target.value)}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="gender">Gender</Label>
                      <Select value={formData.gender || ''} onValueChange={(v) => handleInputChange('gender', v || '')}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select gender" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="male">Male</SelectItem>
                          <SelectItem value="female">Female</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="dob">Date of Birth</Label>
                      <Input
                        id="dob"
                        type="date"
                        value={formData.dob}
                        onChange={(e) => handleInputChange('dob', e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="phone">Phone</Label>
                      <Input
                        id="phone"
                        value={formData.phone}
                        onChange={(e) => handleInputChange('phone', e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <Input
                        id="email"
                        type="email"
                        value={formData.email}
                        onChange={(e) => handleInputChange('email', e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="address">Address</Label>
                    <Textarea
                      id="address"
                      value={formData.address}
                      onChange={(e) => handleInputChange('address', e.target.value)}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="occupation">Occupation</Label>
                      <Input
                        id="occupation"
                        value={formData.occupation}
                        onChange={(e) => handleInputChange('occupation', e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="marital_status">Marital Status</Label>
                      <Select value={formData.marital_status || ''} onValueChange={(v) => handleInputChange('marital_status', v || '')}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="single">Single</SelectItem>
                          <SelectItem value="married">Married</SelectItem>
                          <SelectItem value="divorced">Divorced</SelectItem>
                          <SelectItem value="widowed">Widowed</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="anniversary">Anniversary</Label>
                      <Input
                        id="anniversary"
                        type="date"
                        value={formData.anniversary}
                        onChange={(e) => handleInputChange('anniversary', e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="children_count">Children Count</Label>
                      <Input
                        id="children_count"
                        type="number"
                        min="0"
                        value={formData.children_count}
                        onChange={(e) => handleInputChange('children_count', e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="dept_id">Department</Label>
                    <Select value={formData.dept_id || ''} onValueChange={(v) => handleInputChange('dept_id', v || '')}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select department" />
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
                      {saving ? 'Saving...' : editingMember ? 'Update' : 'Add Member'}
                    </Button>
                  </SheetFooter>
                </form>
        </SheetContent>
      </Sheet>

      {!isRegularMember && (
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search members..."
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1) }}
            className="pl-9"
          />
        </div>
      )}

      {isRegularMember ? null : (
        <Card>
          <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Member</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Gender</TableHead>
                <TableHead>Marital Status</TableHead>
                <TableHead>Department</TableHead>
                {canEdit && <TableHead className="w-12">Actions</TableHead>}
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
                const initials = `${member.first_name[0]}${member.last_name[0]}`
                const dept = departments.find((d) => d.id === member.dept_id)
                return (
                  <TableRow key={member.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="h-10 w-10">
                          {member.image_url && <AvatarImage src={member.image_url} />}
                          <AvatarFallback>{initials}</AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="font-medium">
                            {member.first_name} {member.middle_name && `${member.middle_name} `}{member.last_name}
                          </div>
                          {member.occupation && (
                            <div className="text-sm text-muted-foreground">{member.occupation}</div>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">{member.email || '-'}</div>
                      <div className="text-sm text-muted-foreground">{member.phone || '-'}</div>
                    </TableCell>
                    <TableCell className="capitalize">{member.gender || '-'}</TableCell>
                    <TableCell className="capitalize">{member.marital_status || '-'}</TableCell>
                    <TableCell>
                      {dept ? (
                        <Badge variant="secondary">{dept.name}</Badge>
                      ) : (
                        '-'
                      )}
                    </TableCell>
                    {canEdit && (
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger className="flex h-10 w-10 md:h-8 md:w-8 items-center justify-center rounded-md hover:bg-accent">
                            <MoreHorizontal className="h-4 w-4" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openEditSheet(member)}>
                              <Edit className="mr-2 h-4 w-4" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={() => {
                                setMemberToDelete(member)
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
      )}

      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Member</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete {memberToDelete?.first_name} {memberToDelete?.last_name}? This action cannot be undone.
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
