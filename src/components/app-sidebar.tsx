'use client'

import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { useRole } from '@/hooks/use-role'
import {
  Users,
  CalendarCheck,
  BarChart3,
  Building2,
  UserCog,
  ChevronRight,
  LogOut,
  Calendar,
  Bell,
  ClipboardList,
} from 'lucide-react'
import logo from '@/assets/logo.jpeg'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { createClient } from '@/lib/supabase/client'

type UserRole = 'admin' | 'hod' | 'worker' | 'member'

const menuItems: Array<{
  title: string
  icon: React.ElementType
  href: string
  roles: readonly UserRole[]
}> = [
  {
    title: 'Attendance',
    icon: CalendarCheck,
    href: '/attendance',
    roles: ['admin', 'hod', 'worker'] as const,
  },
  {
    title: 'Members',
    icon: Users,
    href: '/members',
    roles: ['admin', 'hod', 'worker', 'member'] as const,
  },
  {
    title: 'Analytics',
    icon: BarChart3,
    href: '/analytics',
    roles: ['admin'] as const,
  },
  {
    title: 'Notifications',
    icon: Bell,
    href: '/notifications',
    roles: ['admin'] as const,
  },
  {
    title: 'Departments',
    icon: Building2,
    href: '/departments',
    roles: ['admin'] as const,
  },
  {
    title: 'Services',
    icon: Calendar,
    href: '/services',
    roles: ['admin'] as const,
  },
  {
    title: 'Staff Management',
    icon: UserCog,
    href: '/staff',
    roles: ['admin'] as const,
  },
  {
    title: 'Audit Log',
    icon: ClipboardList,
    href: '/audit-log',
    roles: ['admin'] as const,
  },
]

export function AppSidebar() {
  const pathname = usePathname()
  const { profile } = useRole()
  const { isMobile } = useSidebar()
  const supabase = createClient()

  const userRole = profile?.role ?? 'member'

  const filteredItems = menuItems.filter((item) =>
    item.roles.includes(userRole)
  )

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    window.location.href = '/login'
  }

  const initials = profile?.full_name
    ?.split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase() ?? 'U'

  return (
    <Sidebar>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <Link href="/">
              <SidebarMenuButton size="lg">
                <Image
                  src={logo}
                  alt="Church Logo"
                  width={32}
                  height={32}
                  className="rounded-lg object-cover"
                />
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">Attendance Manager</span>
                  <span className="truncate text-xs capitalize">{profile?.role}</span>
                </div>
              </SidebarMenuButton>
            </Link>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
<SidebarMenu>
              {filteredItems.map((item) => {
                const isActive = pathname === item.href
                return (
                  <SidebarMenuItem key={item.href}>
                    <Link
                      href={item.href}
                      title={item.title}
                      className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-sidebar-accent hover:text-sidebar-accent-foreground ${isActive ? 'bg-primary/10 text-primary' : ''}`}
                    >
                      <item.icon className="size-5 shrink-0" />
                      <span className="font-medium">{item.title}</span>
                      {isActive && <ChevronRight className="ml-auto size-4" />}
                    </Link>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger className="w-full flex items-center gap-2 rounded-md p-2 text-sm hover:bg-sidebar-accent">
                <Avatar className="size-6">
                  <AvatarImage src="" />
                  <AvatarFallback className="text-xs">{initials}</AvatarFallback>
                </Avatar>
                <span className="truncate">{profile?.full_name || 'Loading...'}</span>
              </DropdownMenuTrigger>
              <DropdownMenuContent side={isMobile ? 'top' : 'top'} align="end" className="w-48">
                <Link href="/profile">
                  <DropdownMenuItem>
                    <Users className="mr-2 size-4" />
                    Profile
                  </DropdownMenuItem>
                </Link>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleSignOut} variant="destructive">
                  <LogOut className="mr-2 size-4" />
                  Sign Out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
