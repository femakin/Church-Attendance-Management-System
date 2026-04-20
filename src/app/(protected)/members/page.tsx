'use client'

import { useEffect, useState, useRef, useTransition } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRole } from '@/hooks/use-role'
import { uploadImage } from '@/app/actions/upload'
import { logAuditEvent } from '@/lib/audit'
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
  Eye,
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
  born_again: boolean | null
  baptised: boolean | null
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
  born_again: string
  baptised: string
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
  born_again: '',
  baptised: '',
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
  const [viewingMember, setViewingMember] = useState<Member | null>(null)
  const [isPending, startTransition] = useTransition()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [deptFilter, setDeptFilter] = useState('')
  const [genderFilter, setGenderFilter] = useState('')
  const [maritalFilter, setMaritalFilter] = useState('')
  const [bornAgainFilter, setBornAgainFilter] = useState('')

  useEffect(() => {
    const fetchData = async () => {
      const deptId = profile?.dept_id
      let membersQuery = supabase.from('members').select('*').order('last_name')

      // Admin sees all members - no filter needed
      // Member (with no worker/hod role) sees only their own profile
      // HOD and Workers see only their department's members (if dept_id is set)
      if (!isAdmin) {
        if (isMember || (!isHOD && !isWorker)) {
          // Regular member or unknown role - show only their own record
          membersQuery = membersQuery.eq('user_id', user?.id)
        } else if ((isHOD || isWorker) && deptId) {
          // HOD or Worker with a department assigned - filter by dept
          membersQuery = membersQuery.eq('dept_id', deptId)
        }
        // If HOD/Worker but no dept_id - they won't see any members (intentional)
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
    if (!fullName.includes(searchQuery.toLowerCase())) return false
    if (deptFilter && member.dept_id !== deptFilter) return false
    if (genderFilter && member.gender !== genderFilter) return false
    if (maritalFilter && member.marital_status !== maritalFilter) return false
    if (bornAgainFilter === 'yes' && member.born_again !== true) return false
    if (bornAgainFilter === 'no' && (member.born_again === null || member.born_again !== false)) return false
    return true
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
      born_again: member.born_again === true ? 'yes' : member.born_again === false ? 'no' : '',
      baptised: member.baptised === true ? 'yes' : member.baptised === false ? 'no' : '',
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

    const formData = new FormData()
    formData.append('file', file)

    startTransition(async () => {
      const result = await uploadImage(formData)
      
      if (result.error) {
        toast.error(result.error)
      } else if (result.url) {
        setFormData((prev) => ({ ...prev, image_url: result.url }))
        toast.success('Image uploaded successfully')
      }
      setUploadingImage(false)
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.first_name || !formData.last_name) {
      toast.error('First name and last name are required')
      return
    }

    setSaving(true)

    const normalizeYesNo = (value: string): boolean | null => {
      if (!value) return null
      const lower = value.toLowerCase()
      if (lower === 'yes' || lower === 'y' || lower === 'true') return true
      if (lower === 'no' || lower === 'n' || lower === 'false') return false
      return null
    }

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
      born_again: normalizeYesNo(formData.born_again),
      baptised: normalizeYesNo(formData.baptised),
    }

    try {
      if (editingMember) {
        const { error } = await supabase
          .from('members')
          .update(memberData)
          .eq('id', editingMember.id)

        if (error) throw error
        toast.success('Member updated successfully')
        
        await logAuditEvent(
          'member_updated',
          `Updated member: ${memberData.first_name} ${memberData.last_name}`,
          user?.id || ''
        )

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
        
        await logAuditEvent(
          'member_created',
          `Created member: ${memberData.first_name} ${memberData.last_name}`,
          user?.id || ''
        )
        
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
      
      await logAuditEvent(
        'member_deleted',
        `Deleted member: ${memberToDelete.first_name} ${memberToDelete.last_name}`,
        user?.id || ''
      )
      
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

    const monthNames: string[] = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec', 'january', 'february', 'march', 'april', 'may ', 'june', 'july', 'august', 'september', 'october', 'november', 'december']

    const convertDate = (dateStr: string | null | undefined): string | null => {
      if (!dateStr || typeof dateStr !== 'string') return null
      
      const trimmed = dateStr.trim().toLowerCase()
      if (!trimmed || trimmed === '' || trimmed === '-' || trimmed === 'n/a' || trimmed === 'na' || trimmed === 'none' || trimmed === 'null' || trimmed === 'undefined') return null

      try {
        let year = new Date().getFullYear()
        let month = 1
        let day = 1
        
        // Check if it's just a number (day of month)
        if (/^\d{1,2}$/.test(trimmed)) {
          const d = parseInt(trimmed, 10)
          if (d >= 1 && d <= 31) {
            day = d
            return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
          }
          return null
        }
        
        // Check for DD/MM or DD-MM (day/month with current year)
        if (/^\d{1,2}[-\/]\d{1,2}$/.test(trimmed)) {
          const parts = trimmed.split(/[-\/]/)
          const d = parseInt(parts[0], 10)
          const m = parseInt(parts[1], 10)
          if (d >= 1 && d <= 31 && m >= 1 && m <= 12) {
            day = d
            month = m
            return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
          }
          return null
        }
        
        // Check for full date with various separators
        const fullDateMatch = trimmed.match(/^(\d{1,4})[-/\s](\d{1,2}|[a-zA-Z]+)[-/\s](\d{1,4})$/i)
        if (fullDateMatch) {
          const part1 = fullDateMatch[1]
          const part2 = fullDateMatch[2]
          const part3 = fullDateMatch[3]
          
          // Determine which part is year
          if (part1.length === 4) year = parseInt(part1, 10)
          else if (part3.length === 4) year = parseInt(part3, 10)
          
          // Check for month name in any position
          for (const part of [part1, part2, part3]) {
            const monthIndex = monthNames.findIndex(m => part.toLowerCase().includes(m))
            if (monthIndex >= 0 && monthIndex < 12) {
              month = monthIndex + 1
              break
            }
            const numPart = parseInt(part, 10)
            if (!isNaN(numPart) && numPart >= 1 && numPart <= 12) {
              month = numPart
            }
          }
          
          // Get day
          const dayParts = [part1, part2, part3].filter(p => !isNaN(parseInt(p, 10)) && parseInt(p, 10) <= 31)
          if (dayParts.length > 0) {
            const d = parseInt(dayParts[dayParts.length - 1], 10)
            if (d >= 1 && d <= 31) day = d
          }
          
          // Validate
          if (year >= 1900 && year <= 2100 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
            return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
          }
        }
        
        // Try native Date parsing as fallback
        const date = new Date(dateStr)
        if (!isNaN(date.getTime()) && date.getFullYear() > 1900 && date.getFullYear() < 2100) {
          return date.toISOString().split('T')[0]
        }
        
        return null
      } catch {
        console.log('Could not parse date:', dateStr)
        return null
      }
    }

    const normalizeGender = (gender: string | undefined): 'male' | 'female' | null => {
      if (!gender || typeof gender !== 'string') return null
      const lower = gender.toLowerCase().trim()
      if (lower === 'male' || lower === 'm') return 'male'
      if (lower === 'female' || lower === 'f') return 'female'
      return null
    }

    const normalizeMaritalStatus = (status: string | undefined): 'single' | 'married' | 'divorced' | 'widowed' | null => {
      if (!status || typeof status !== 'string') return null
      const lower = status.toLowerCase().trim()
      if (lower === 'single' || lower === 's') return 'single'
      if (lower === 'married' || lower === 'm') return 'married'
      if (lower === 'divorced' || lower === 'd') return 'divorced'
      if (lower === 'widowed' || lower === 'w') return 'widowed'
      return null
    }

    const normalizeYesNo = (value: string | undefined): boolean | null => {
      if (!value || typeof value !== 'string') return null
      const lower = value.toLowerCase().trim()
      if (lower === 'yes' || lower === 'y' || lower === 'true') return true
      if (lower === 'no' || lower === 'n' || lower === 'false') return false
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
          const membersToImport = data.map((row) => {
            const fullName = row['Full Name'] || row['Full Name '] || row['full_name'] || ''
            let firstName = ''
            let lastName = ''
            
            if (fullName) {
              const parts = fullName.trim().split(' ')
              if (parts.length >= 2) {
                firstName = parts[0]
                lastName = parts.slice(1).join(' ')
              } else {
                firstName = fullName
                lastName = ''
              }
            }

return {
              first_name: row['first_name'] || firstName || '',
              last_name: row['last_name'] || lastName || '',
              middle_name: null,
              gender: normalizeGender(row['Gender'] || row['gender']),
              dob: convertDate(row['Date of Birth'] || row['dob']),
              phone: row['Phone Number'] || row['phone'],
              email: row['Email address'] || row['email'],
              address: row['Address'] || row['address'],
              occupation: row['Occupation'] || row['occupation'],
              anniversary: convertDate(row['Wedding Anniversary'] || row['anniversary']),
              marital_status: normalizeMaritalStatus(row['Marital Status'] || row['marital_status']),
              children_count: parseInt(row['Children Count'] || row['children_count'] || '0', 10) || 0,
              image_url: row['Image (url)'] || row['image_url'],
              dept_id: null,
              born_again: normalizeYesNo(row['Born Again?'] || row['born_again']),
              baptised: normalizeYesNo(row['Baptised?'] || row['baptised']),
            }
          }).filter(m => m.first_name && m.last_name)

          if (membersToImport.length === 0) {
            toast.error('No valid members found in CSV. Please check that your CSV has entries with First Name and Last Name.')
            return
          }

          // Get existing departments
          const { data: existingDepts } = await supabase.from('departments').select('id, name')
          const deptMap = new Map(existingDepts?.map(d => [d.name.toLowerCase(), d.id]) || [])
          
          // Find departments in CSV that don't exist
          const csvDeptNames = new Set<string>()
          data.forEach(row => {
            const deptName = row['Church Unit(S)'] || row['Church Unit'] || row['church_unit'] || row['Department'] || row['Department '] || row['Church'] || row['Unit'] || ''
            if (deptName && deptName.trim()) {
              csvDeptNames.add(deptName.trim())
            }
          })
          
          // Create missing departments
          const newDepts: { name: string; id: string }[] = []
          for (const deptName of csvDeptNames) {
            if (!deptMap.has(deptName.toLowerCase())) {
              const { data: newDept, error: createError } = await supabase
                .from('departments')
                .insert({ name: deptName })
                .select('id, name')
                .single()
              
              if (!createError && newDept) {
                deptMap.set(newDept.name.toLowerCase(), newDept.id)
                newDepts.push(newDept)
              }
            }
          }
          
          if (newDepts.length > 0) {
            toast.info(`Created ${newDepts.length} new department(s): ${newDepts.map(d => d.name).join(', ')}`)
          }

          // Map department names to IDs
          const csvData = data as Record<string, string>[]
          const membersWithDepts = membersToImport.map((row, idx) => {
            const csvRow = csvData[idx]
            const csvDeptName = csvRow?.['Church Unit(S)'] || csvRow?.['Church Unit'] || csvRow?.['church_unit'] || csvRow?.['Department'] || ''
            const matchedDeptId = csvDeptName.trim() ? deptMap.get(csvDeptName.toLowerCase()) : null
            return { ...row, dept_id: matchedDeptId }
          })

          let imported = []
          let insertError = null
          
          // Try inserting in batches
          const batchSize = 50
          for (let i = 0; i < membersWithDepts.length; i += batchSize) {
            const batch = membersWithDepts.slice(i, i + batchSize)
            const { data, error } = await supabase
              .from('members')
              .insert(batch)
              .select()
            
            if (error) {
              insertError = error
              console.error('CSV import batch error:', error)
              break
            }
            if (data) imported.push(...data)
          }

          if (insertError) {
            const errorMsg = insertError.message || ''
            
            if (errorMsg.includes('date')) {
              toast.error('Date format error in CSV. Please use YYYY-MM-DD format (e.g., 2020-12-15).')
            } else if (errorMsg.includes('email')) {
              toast.error('Email format error. Please check email addresses are valid.')
            } else if (errorMsg.includes('duplicate')) {
              toast.error('Some members already exist. They may be duplicates.')
            } else {
              toast.error(`Import failed: ${errorMsg}. Please check your CSV data.`)
            }
            return
          }

          toast.success(`Successfully imported ${imported.length} members`)
          setMembers([...members, ...imported])
        },
        error: (parseError) => {
          console.error('CSV parse error:', parseError)
          toast.error('Failed to parse CSV file. Please ensure it is a valid CSV format.')
        },
      })
    }
    reader.readAsText(file)

    e.target.value = ''
  }

  const downloadCSVTemplate = () => {
    const headers = ['Full Name', 'Address', 'Email address', 'Phone Number', 'Date of Birth', 'Wedding Anniversary', 'Occupation', 'Church Unit(S)', 'Born Again?', 'Baptised?', 'Image (url)']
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
    const headers = ['Full Name', 'Address', 'Email address', 'Phone Number', 'Date of Birth', 'Wedding Anniversary', 'Occupation', 'Church Unit(S)', 'Born Again?', 'Baptised?', 'Image (url)', 'Department']
    const dataToExport = filteredMembers.map((member) => [
      `${member.first_name} ${member.last_name}`,
      member.address || '',
      member.email || '',
      member.phone || '',
      member.dob || '',
      member.anniversary || '',
      member.occupation || '',
      departments.find((d) => d.id === member.dept_id)?.name || '',
      member.born_again !== null ? (member.born_again ? 'YES' : 'NO') : '',
      member.baptised !== null ? (member.baptised ? 'YES' : 'NO') : '',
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
                        {formData.dept_id 
                          ? departments.find(d => d.id === formData.dept_id)?.name 
                          : <SelectValue placeholder="Select department" />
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

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="born_again">Born Again?</Label>
                      <Select value={formData.born_again || ''} onValueChange={(v) => handleInputChange('born_again', v || '')}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="yes">Yes</SelectItem>
                          <SelectItem value="no">No</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="baptised">Baptised?</Label>
                      <Select value={formData.baptised || ''} onValueChange={(v) => handleInputChange('baptised', v || '')}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="yes">Yes</SelectItem>
                          <SelectItem value="no">No</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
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
        <div className="space-y-4">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search members..."
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1) }}
              className="pl-9"
            />
          </div>
          
          <div className="flex flex-wrap items-center gap-2">
            <Select value={deptFilter} onValueChange={(v) => { setDeptFilter(v || ''); setCurrentPage(1) }}>
              <SelectTrigger className="w-[150px]">
                {departments.find(d => d.id === deptFilter)?.name || 'All Departments'}
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All Departments</SelectItem>
                {departments.map((dept) => (
                  <SelectItem key={dept.id} value={dept.id}>{dept.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            <Select value={genderFilter} onValueChange={(v) => { setGenderFilter(v || ''); setCurrentPage(1) }}>
              <SelectTrigger className="w-[130px]">
                {genderFilter === 'male' ? 'Male' : genderFilter === 'female' ? 'Female' : 'All Genders'}
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All Genders</SelectItem>
                <SelectItem value="male">Male</SelectItem>
                <SelectItem value="female">Female</SelectItem>
              </SelectContent>
            </Select>
            
            <Select value={maritalFilter} onValueChange={(v) => { setMaritalFilter(v || ''); setCurrentPage(1) }}>
              <SelectTrigger className="w-[150px]">
                {maritalFilter ? maritalFilter.charAt(0).toUpperCase() + maritalFilter.slice(1) : 'All Status'}
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All Status</SelectItem>
                <SelectItem value="single">Single</SelectItem>
                <SelectItem value="married">Married</SelectItem>
                <SelectItem value="divorced">Divorced</SelectItem>
                <SelectItem value="widowed">Widowed</SelectItem>
              </SelectContent>
            </Select>
            
            <Select value={bornAgainFilter} onValueChange={(v) => { setBornAgainFilter(v || ''); setCurrentPage(1) }}>
              <SelectTrigger className="w-[140px]">
                {bornAgainFilter === 'yes' ? 'Born Again' : bornAgainFilter === 'no' ? 'Not Born Again' : 'Born Again?'}
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All</SelectItem>
                <SelectItem value="yes">Born Again</SelectItem>
                <SelectItem value="no">Not Born Again</SelectItem>
              </SelectContent>
            </Select>
            
            {(deptFilter || genderFilter || maritalFilter || bornAgainFilter) && (
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => {
                  setDeptFilter('')
                  setGenderFilter('')
                  setMaritalFilter('')
                  setBornAgainFilter('')
                  setCurrentPage(1)
                }}
                className="border-dashed"
              >
                Clear Filters
              </Button>
            )}
          </div>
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
                            <DropdownMenuItem onClick={() => setViewingMember(member)}>
                              <Eye className="mr-2 h-4 w-4" />
                              View
                            </DropdownMenuItem>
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

      <Dialog open={!!viewingMember} onOpenChange={(open) => !open && setViewingMember(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Member Details</DialogTitle>
          </DialogHeader>
          {viewingMember && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="md:col-span-2 flex items-center gap-4">
                <Avatar className="h-20 w-20">
                  {viewingMember.image_url && <AvatarImage src={viewingMember.image_url} />}
                  <AvatarFallback className="text-xl">
                    {viewingMember.first_name[0]}{viewingMember.last_name[0]}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <DialogTitle className="text-xl">
                    {viewingMember.first_name} {viewingMember.middle_name && `${viewingMember.middle_name} `}{viewingMember.last_name}
                  </DialogTitle>
                  <p className="text-muted-foreground capitalize">
                    {viewingMember.gender || 'Not specified'} · {viewingMember.marital_status || 'Not specified'}
                  </p>
                </div>
              </div>

              <div className="space-y-1">
                <p className="text-sm font-medium">Email</p>
                <p className="text-muted-foreground">{viewingMember.email || '-'}</p>
              </div>

              <div className="space-y-1">
                <p className="text-sm font-medium">Phone</p>
                <p className="text-muted-foreground">{viewingMember.phone || '-'}</p>
              </div>

              <div className="space-y-1">
                <p className="text-sm font-medium">Date of Birth</p>
                <p className="text-muted-foreground">{viewingMember.dob || '-'}</p>
              </div>

              <div className="space-y-1">
                <p className="text-sm font-medium">Anniversary</p>
                <p className="text-muted-foreground">{viewingMember.anniversary || '-'}</p>
              </div>

              <div className="md:col-span-2 space-y-1">
                <p className="text-sm font-medium">Address</p>
                <p className="text-muted-foreground">{viewingMember.address || '-'}</p>
              </div>

              <div className="space-y-1">
                <p className="text-sm font-medium">Occupation</p>
                <p className="text-muted-foreground">{viewingMember.occupation || '-'}</p>
              </div>

              <div className="space-y-1">
                <p className="text-sm font-medium">Department</p>
                <p className="text-muted-foreground">
                  {departments.find(d => d.id === viewingMember.dept_id)?.name || '-'}
                </p>
              </div>

              <div className="space-y-1">
                <p className="text-sm font-medium">Children Count</p>
                <p className="text-muted-foreground">{viewingMember.children_count || 0}</p>
              </div>

              <div className="space-y-1">
                <p className="text-sm font-medium">Born Again</p>
                <p className="text-muted-foreground">
                  {viewingMember.born_again === true ? 'Yes' : viewingMember.born_again === false ? 'No' : '-'}
                </p>
              </div>

              <div className="space-y-1">
                <p className="text-sm font-medium">Baptised</p>
                <p className="text-muted-foreground">
                  {viewingMember.baptised === true ? 'Yes' : viewingMember.baptised === false ? 'No' : '-'}
                </p>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewingMember(null)}>
              Close
            </Button>
            <Button onClick={() => { setViewingMember(null); openEditSheet(viewingMember!) }}>
              <Edit className="mr-2 h-4 w-4" />
              Edit
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
