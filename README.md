# Church Attendance Management System

A modern church database and attendance management system built with Next.js 16+, Supabase, and shadcn/ui.

## Features

### Core Functionality

- **Authentication** - Role-based access control with Supabase Auth
- **Member Management** - Full CRUD operations, profile photos, CSV import/export, search & filter
- **Attendance Tracking** - Time-locked attendance marking with confirmation dialogs, department/phone display
- **Department Management** - Create and manage church departments, search & pagination
- **Service Management** - Configure service times and schedules
- **Staff Management** - Create and manage users with roles (Admin, HOD, Worker, Member)
- **Analytics Dashboard** - Real-time attendance trends and statistics
- **Audit Log** - Track all user activities in the system

### Roles & Permissions

| Role | Access Level |
|------|-------------|
| **Admin** | Full access: Staff, Attendance, Members, Analytics, Departments, Services |
| **HOD** | Attendance (department), Members (department) |
| **Worker** | Attendance, Members |
| **Member** | Own profile only, own attendance |

## Tech Stack

- **Frontend**: Next.js 16 (App Router), React 19, TypeScript
- **Styling**: Tailwind CSS, shadcn/ui (Base UI)
- **Backend**: Supabase (Auth, PostgreSQL, Storage)
- **Charts**: Recharts
- **CSV Parsing**: PapaParse
- **Icons**: Lucide React

## Getting Started

### Prerequisites

- Node.js 18+ installed
- A Supabase project

### 1. Clone and Install

```bash
cd churchattendacemgt
npm install
```

### 2. Set Up Supabase

1. Go to [supabase.com](https://supabase.com) and create a new project
2. Go to **Project Settings > API** and copy:
   - `Project URL`
   - `anon public` key
   - `service_role` key (for admin features)

3. Create `.env.local` file:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

### 3. Run Database Migrations

1. In Supabase Dashboard, go to **SQL Editor**
2. Run migration files in order:

**Migration 1: `supabase/migrations/001_initial_schema.sql`**

This creates:
- All database tables (profiles, members, departments, services, attendance_logs)
- Enum types (user_role, gender_type, marital_status_type, attendance_status)
- Row Level Security (RLS) policies
- Storage bucket for member photos
- Auto profile creation trigger
- Sample data

**Migration 2: `supabase/migrations/002_add_user_id_to_members.sql`**

This adds:
- `user_id` column to members table (links members to auth.users)
- Index for faster lookups

**Migration 3: `supabase/migrations/003_fix_rls_policies.sql`**

This fixes critical security vulnerabilities:
- Restricts member visibility to self or staff only
- Restricts member edits to self or staff only
- Restricts profile visibility to self or staff only
- Only staff (admin/hod/worker) can mark attendance

**Migration 4: `supabase/migrations/20240419_audit_logs.sql`**

This adds:
- `audit_logs` table to track all user activities
- Indexes for efficient querying
- RLS policy for admin-only access to audit logs

### 4. Create Admin User

**Option A: Using Staff Management (after initial setup)**

1. Sign up as a new user at `/login`
2. In Supabase **SQL Editor**, manually update your role:

```sql
UPDATE profiles 
SET role = 'admin' 
WHERE id = 'your-user-id';
```

**Option B: Manually in Supabase Dashboard**

1. Go to **Authentication > Users** in Supabase
2. Click **Add User** → **Create new user**
3. Enter email and password
4. In User Metadata, add: `{"full_name": "Your Name"}`
5. Click **Create user**
6. Manually update the user's role in **Table Editor > profiles**:
   - Find your user
   - Change `role` from `member` to `admin`

### 5. Link Existing Members to Users

After adding the `user_id` column, you may need to link members to their user accounts:

```sql
-- Example: Link by matching email
UPDATE members m
SET user_id = u.id
FROM auth.users u
WHERE m.email = u.email AND m.user_id IS NULL;
```

### 6. Run the App

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Project Structure

```
src/
├── app/
│   ├── (protected)/        # Protected routes (require auth)
│   │   ├── analytics/     # Analytics dashboard
│   │   ├── attendance/    # Attendance marking
│   │   ├── departments/   # Department management
│   │   ├── members/       # Member management
│   │   ├── services/      # Service management
│   │   ├── staff/         # Staff/user management
│   │   └── page.tsx       # Dashboard
│   ├── login/             # Public auth page
│   └── layout.tsx         # Root layout
├── components/
│   ├── app-sidebar.tsx    # Sidebar with role-based navigation
│   ├── auth-guard.tsx     # Auth protection wrapper
│   └── ui/               # shadcn/ui components
├── hooks/
│   └── use-role.ts        # Role-based permissions hook
└── lib/
    └── supabase/          # Supabase client utilities
```

## Database Schema

### Tables

**profiles** - Extends auth.users
- `id` (uuid) - References auth.users
- `full_name` (varchar)
- `role` (enum: admin, hod, worker, member)
- `dept_id` (uuid) - References departments

**members** - Church members
- `user_id` (uuid) - Links to auth.users (optional)
- Personal info: first_name, last_name, middle_name, gender, dob
- Contact: phone, email, address
- Professional: occupation, company_info
- Family: marital_status, children_count, anniversary
- Media: image_url (from Supabase Storage)
- Organization: dept_id

**departments** - Church units
- name, description

**services** - Service schedule
- name, day_of_week, start_time, end_time, is_active

**attendance_logs** - Attendance records
- member_id, service_id, status, marked_by, created_at

## Key Features Explained

### Role-Based Access Control

- **Members** only see and edit their own profile
- **Workers** can mark attendance and view all members
- **HODs** have department-level access
- **Admins** have full access including Staff Management

### Time-Locked Attendance

The attendance marking system only works during configured service windows:

```typescript
// Check if current time is within service hours
function isWithinServiceWindow(service: Service): boolean {
  const now = new Date()
  const currentDay = now.getDay()
  const currentTime = now.toTimeString().slice(0, 5)

  if (service.day_of_week !== currentDay) return false
  return currentTime >= service.start_time && currentTime <= service.end_time
}
```

### CSV Import

Members can be imported via CSV with flexible column names:

| Required | Optional |
|----------|----------|
| first_name | middle_name |
| last_name | gender (male/female) |
| | dob (DD-MM-YYYY or YYYY-MM-DD) |
| | phone |
| | email |
| | address |
| | occupation |
| | marital_status (single/married/divorced/widowed) |
| | children_count |
| | image_url |

Download the template from **Members > Template** button.

### CSV Export

Export members or attendance records to CSV for reporting.

### Pagination

Members and Attendance pages support pagination with configurable page sizes (5, 10, 25, 50).

### Profile Photos

Photos are uploaded to Supabase Storage bucket `member-photos` and stored as URLs in the database.

## Scripts

```bash
npm run dev      # Start development server
npm run build    # Build for production
npm run start    # Start production server
npm run lint     # Run ESLint
```

## Environment Variables

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anonymous key |

## Troubleshooting

### User Creation Fails in Staff Management

The `supabase.auth.admin.createUser` API requires the `service_role` key. If user creation fails:

1. Ensure you're using the service_role key (not anon key) for server-side operations
2. Alternative: Create users manually in Supabase Dashboard

### Members Can't See Own Profile

1. Ensure members table has `user_id` column (run migration 002)
2. Link members to users by updating their `user_id` field

### Attendance Not Working

1. Check that a service exists for today
2. Verify current time is within service window
3. Check browser console for errors

### RLS Policy Issues

If you get permission errors:
1. Check user is logged in
2. Verify user's role in profiles table
3. Ensure RLS is enabled on all tables

### Empty Avatar Images Showing Warning

This happens when `image_url` is an empty string. The code now handles this correctly with conditional rendering.

## Contributing

Contributions are welcome! Please follow these guidelines:

### Getting Started

1. Fork the repository
2. Clone your fork: `git clone https://github.com/your-username/churchattendacemgt.git`
3. Create a branch: `git checkout -b feature/your-feature-name`
4. Make your changes
5. Run linting and type checking: `npm run lint && npx tsc --noEmit`
6. Commit your changes: `git commit -m "Add: your feature description"`
7. Push to your fork and create a Pull Request

### Coding Standards

- **TypeScript**: Strict mode enabled. Avoid `any` types.
- **React**: Use functional components with hooks. Client components must have `'use client'` directive.
- **Naming**: 
  - Components: PascalCase (`MemberCard.tsx`)
  - Hooks: camelCase with `use` prefix (`useRole.ts`)
  - Utilities: camelCase (`createClient.ts`)
- **Imports**: Use path aliases (`@/` for `src/`). Organize: React → external → internal → types.
- **UI Components**: Use shadcn/ui components from `@/components/ui/`

### Component Structure

```typescript
'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
// ... other imports

interface Props {
  // ...
}

export function ComponentName({ prop1, prop2 }: Props) {
  // hooks first
  // then handlers
  // then render
  
  return (
    // JSX
  )
}
```

### Adding New Features

1. **New pages**: Add to `src/app/(protected)/` with role-based access
2. **API routes**: Add to `src/app/api/` with proper auth checks
3. **Components**: Add reusable components to `src/components/`
4. **Hooks**: Add custom hooks to `src/hooks/`

### Role-Based Features

When adding features that require role checks:

```typescript
const { profile, isAdmin, isHOD, isWorker, isMember } = useRole()

// Check role before rendering
if (isAdmin) {
  // show admin features
}
```

### Database Changes

1. Create a new migration file in `supabase/migrations/`
2. Name format: `XXX_description.sql` (e.g., `003_add_phone_to_members.sql`)
3. Test migrations in Supabase SQL Editor first
4. Update schema documentation in this README

### Security Considerations

When adding features, follow these security practices:

1. **Never expose internal errors to users**:
```typescript
// BAD - exposes internal details
toast.error(`Failed: ${error.message}`)

// GOOD - generic error message
console.error('Save error:', error)
toast.error('Failed to save. Please try again.')
```

2. **Always validate API inputs**:
```typescript
// Check required fields
if (!email || !password) {
  return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
}

// Validate data formats
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
if (!emailRegex.test(email)) {
  return NextResponse.json({ error: 'Invalid email' }, { status: 400 })
}
```

3. **Check authentication and authorization**:
```typescript
async function checkAdminAuth() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return { authorized: false }
  }
  // Check role...
}
```

4. **Use UUID validation for IDs**:
```typescript
function isValidUUID(id: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
  return uuidRegex.test(id)
}
```

5. **Sanitize all user inputs** to prevent XSS

### Testing

Before submitting:
1. Build the project: `npm run build`
2. Run type check: `npx tsc --noEmit`
3. Check for any console errors

### Pull Request Guidelines

- Title: Clear and descriptive (e.g., "Add CSV export for members")
- Description: Explain what and why
- Screenshots: For UI changes
- Related issues: Link to issues

## License

MIT
