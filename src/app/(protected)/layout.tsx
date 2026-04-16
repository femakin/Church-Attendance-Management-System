import { AuthGuard } from '@/components/auth-guard'
import { TooltipProvider } from '@/components/ui/tooltip'
import { SidebarProvider } from '@/components/ui/sidebar'
import { AppSidebar } from '@/components/app-sidebar'
import { MobileHeader } from '@/components/mobile-header'

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <TooltipProvider>
      <SidebarProvider defaultOpen={false}>
        <AuthGuard>
          <div className="flex h-screen w-full">
            <AppSidebar />
            <main className="flex-1 overflow-y-auto pt-14 md:pt-0">
              <MobileHeader />
              {children}
            </main>
          </div>
        </AuthGuard>
      </SidebarProvider>
    </TooltipProvider>
  )
}
