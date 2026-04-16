'use client'

import { useSidebar } from '@/components/ui/sidebar'
import { Menu } from 'lucide-react'
import Image from 'next/image'
import logo from '@/assets/logo.jpeg'

export function MobileHeader() {
  const { toggleSidebar } = useSidebar()

  return (
    <div className="md:hidden fixed top-0 left-0 right-0 h-14 bg-background border-b z-50 flex items-center px-4 gap-4">
      <button
        onClick={toggleSidebar}
        className="p-2 rounded-md hover:bg-accent"
        aria-label="Toggle menu"
      >
        <Menu className="h-5 w-5" />
      </button>
      <div className="flex items-center gap-2">
        <Image
          src={logo}
          alt="Logo"
          width={28}
          height={28}
          className="rounded object-cover"
        />
        <span className="font-semibold">Attendance Manager</span>
      </div>
    </div>
  )
}
