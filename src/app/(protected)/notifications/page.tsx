import { Calendar, Gift, MessageSquare } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export default function NotificationsPage() {
  return (
    <div className="container mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Notifications</h1>
        <p className="text-muted-foreground">
          Configure birthday and anniversary notifications for members
        </p>
      </div>

      <Card className="border-dashed border-2">
        <CardHeader className="text-center pb-2">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
            <Gift className="h-8 w-8 text-muted-foreground" />
          </div>
          <CardTitle className="text-2xl">Coming Soon</CardTitle>
          <CardDescription className="text-base max-w-md mx-auto">
            Birthday and anniversary notification features are currently under development.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-center">
          <div className="grid gap-4 md:grid-cols-3 max-w-2xl mx-auto mt-6">
            <div className="p-4 rounded-lg bg-muted/50">
              <Calendar className="h-6 w-6 mx-auto mb-2 text-primary" />
              <h3 className="font-medium">Birthday Reminders</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Automatic notifications for upcoming member birthdays
              </p>
            </div>
            <div className="p-4 rounded-lg bg-muted/50">
              <Gift className="h-6 w-6 mx-auto mb-2 text-primary" />
              <h3 className="font-medium">Anniversary Alerts</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Stay informed about member anniversaries
              </p>
            </div>
            <div className="p-4 rounded-lg bg-muted/50">
              <MessageSquare className="h-6 w-6 mx-auto mb-2 text-primary" />
              <h3 className="font-medium">SMS & Email</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Send personalized messages via SMS or email
              </p>
            </div>
          </div>
          <p className="text-sm text-muted-foreground mt-8">
            This feature will allow you to send automated or manual notifications to members on their special days.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
