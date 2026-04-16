'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useRole } from '@/hooks/use-role'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Plus, MoreHorizontal, Edit, Trash2, Clock, Calendar } from 'lucide-react'
import { toast } from 'sonner'

interface Service {
  id: string
  name: string
  day_of_week: number
  start_time: string
  end_time: string
  is_active: boolean
  created_at: string
}

interface ServiceFormData {
  name: string
  day_of_week: string
  start_time: string
  end_time: string
  is_active: boolean
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export default function ServicesPage() {
  const { loading, isAdmin } = useRole()
  const supabase = createClient()
  const [services, setServices] = useState<Service[]>([])
  const [loadingData, setLoadingData] = useState(true)
  const [isSheetOpen, setIsSheetOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [editingService, setEditingService] = useState<Service | null>(null)
  const [serviceToDelete, setServiceToDelete] = useState<Service | null>(null)
  const [formData, setFormData] = useState<ServiceFormData>({
    name: '',
    day_of_week: '0',
    start_time: '09:00',
    end_time: '12:00',
    is_active: true,
  })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const fetchServices = async () => {
      const { data } = await supabase
        .from('services')
        .select('*')
        .order('day_of_week')
      if (data) setServices(data)
      setLoadingData(false)
    }
    fetchServices()
  }, [supabase])

  const resetForm = () => {
    setFormData({
      name: '',
      day_of_week: '0',
      start_time: '09:00',
      end_time: '12:00',
      is_active: true,
    })
    setEditingService(null)
  }

  const openEditSheet = (service: Service) => {
    setEditingService(service)
    setFormData({
      name: service.name,
      day_of_week: service.day_of_week.toString(),
      start_time: service.start_time.slice(0, 5),
      end_time: service.end_time.slice(0, 5),
      is_active: service.is_active,
    })
    setIsSheetOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.name.trim()) {
      toast.error('Service name is required')
      return
    }
    if (!formData.start_time || !formData.end_time) {
      toast.error('Start time and end time are required')
      return
    }

    setSaving(true)

    const serviceData = {
      name: formData.name,
      day_of_week: parseInt(formData.day_of_week),
      start_time: formData.start_time,
      end_time: formData.end_time,
      is_active: formData.is_active,
    }

    try {
      if (editingService) {
        const { error } = await supabase
          .from('services')
          .update(serviceData)
          .eq('id', editingService.id)

        if (error) throw error
        toast.success('Service updated successfully')
        setServices(services.map(s =>
          s.id === editingService.id ? { ...s, ...serviceData } : s
        ))
      } else {
        const { data, error } = await supabase
          .from('services')
          .insert(serviceData)
          .select()
          .single()

        if (error) throw error
        toast.success('Service added successfully')
        setServices([...services, data].sort((a, b) => a.day_of_week - b.day_of_week))
      }

      setIsSheetOpen(false)
      resetForm()
    } catch (error: unknown) {
      console.error('Error saving service:', error)
      toast.error('Failed to save service. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!serviceToDelete) return

    try {
      const { error } = await supabase
        .from('services')
        .delete()
        .eq('id', serviceToDelete.id)

      if (error) {
        if (error.code === '2350003' || error.code === '23503') {
          toast.error('Cannot delete service. Attendance records exist for this service.')
        } else {
          console.error('Delete error:', error)
          toast.error('Failed to delete service. Please try again.')
        }
        return
      }

      toast.success('Service deleted successfully')
      setServices(services.filter(s => s.id !== serviceToDelete.id))
      setIsDeleteDialogOpen(false)
      setServiceToDelete(null)
    } catch (error: unknown) {
      console.error('Unexpected delete error:', error)
      toast.error('Failed to delete service. Please try again.')
    }
  }

  const formatTime = (time: string) => {
    const [hours, minutes] = time.split(':')
    const hour = parseInt(hours)
    const ampm = hour >= 12 ? 'PM' : 'AM'
    const displayHour = hour % 12 || 12
    return `${displayHour}:${minutes} ${ampm}`
  }

  if (loading || loadingData) {
    return <div className="flex h-full items-center justify-center">Loading...</div>
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold">Services</h1>
          <p className="text-muted-foreground">
            Manage church services and service times ({services.length} total)
          </p>
        </div>

        {isAdmin && (
          <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
            <SheetTrigger
              render={
                <Button onClick={resetForm}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Service
                </Button>
              }
            />
    <SheetContent className="w-[95vw] max-w-4xl overflow-y-auto px-6">
              <SheetHeader>
                <SheetTitle>{editingService ? 'Edit Service' : 'Add Service'}</SheetTitle>
                <SheetDescription>
                  {editingService ? 'Update service details' : 'Enter the service details'}
                </SheetDescription>
              </SheetHeader>

              <form onSubmit={handleSubmit} className="space-y-4 mt-6">
                <div className="space-y-2">
                  <Label htmlFor="name">Service Name *</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g., Sunday Service, Bible Study"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="day_of_week">Day of Week *</Label>
                  <Select
                    value={formData.day_of_week}
                    onValueChange={(v) => setFormData({ ...formData, day_of_week: v || '0' })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select day" />
                    </SelectTrigger>
                    <SelectContent>
                      {DAYS.map((day, index) => (
                        <SelectItem key={index} value={index.toString()}>
                          {day}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="start_time">Start Time *</Label>
                    <Input
                      id="start_time"
                      type="time"
                      value={formData.start_time}
                      onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="end_time">End Time *</Label>
                    <Input
                      id="end_time"
                      type="time"
                      value={formData.end_time}
                      onChange={(e) => setFormData({ ...formData, end_time: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="is_active"
                    checked={formData.is_active}
                    onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked === true })}
                  />
                  <Label htmlFor="is_active" className="cursor-pointer">
                    Service is active
                  </Label>
                </div>

                <SheetFooter>
                  <Button type="button" variant="outline" onClick={() => setIsSheetOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={saving}>
                    {saving ? 'Saving...' : editingService ? 'Update' : 'Add Service'}
                  </Button>
                </SheetFooter>
              </form>
            </SheetContent>
          </Sheet>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {services.map((service) => (
          <Card key={service.id} className={!service.is_active ? 'opacity-60' : ''}>
            <CardHeader className="flex flex-row items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                  <Calendar className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <CardTitle className="text-lg">{service.name}</CardTitle>
                  <p className="text-sm text-muted-foreground">{DAYS[service.day_of_week]}</p>
                </div>
              </div>
              {isAdmin && (
                <DropdownMenu>
                  <DropdownMenuTrigger className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-accent">
                    <MoreHorizontal className="h-4 w-4" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => openEditSheet(service)}>
                      <Edit className="mr-2 h-4 w-4" />
                      Edit
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => {
                        setServiceToDelete(service)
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
              <div className="flex items-center gap-2 text-sm">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <span>
                  {formatTime(service.start_time)} - {formatTime(service.end_time)}
                </span>
              </div>
              {!service.is_active && (
                <p className="mt-2 text-sm text-amber-600">Inactive</p>
              )}
            </CardContent>
          </Card>
        ))}

        {services.length === 0 && (
          <div className="col-span-full text-center py-12 text-muted-foreground">
            No services yet. Add your first service to get started.
          </div>
        )}
      </div>

      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Service</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{serviceToDelete?.name}"? This action cannot be undone.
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
