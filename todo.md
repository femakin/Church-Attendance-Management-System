# Project Specification: Church Database & Attendance Management System (MVP)

## 1. Core Objective
Build a Next.js (App Router) + Supabase + shadcn/ui application to manage church membership, roles (Admin, HOD, Worker), and real-time attendance tracking with time-locked logic.

## 2. Tech Stack
- **Framework:** Next.js 14+ (App Router, Server Actions)
- **Styling:** Tailwind CSS + shadcn/ui
- **Backend/Auth:** Supabase (Auth, PostgreSQL, Storage for member photos)
- **Icons:** Lucide React
- **Charts:** Recharts

## 3. Database Schema (PostgreSQL/Supabase)
Generate SQL for the following:
- **profiles:** id (uuid, references auth.users), full_name, role (enum: 'admin', 'hod', 'worker', 'member'), dept_id (uuid, references departments).
- **departments:** id, name, description.
- **members:** id, first_name, last_name, middle_name, gender, dob, phone, email, address, occupation, company_info (jsonb), image_url, anniversary, marital_status, children_count.
- **services:** id, name (e.g., "Sunday Service 1"), day_of_week (int), start_time (time), end_time (time).
- **attendance_logs:** id, member_id, service_id, status (present/absent), marked_by (uuid), created_at (timestamp).

## 4. Key Logic & Features
### A. Role-Based Access (RBAC)
- **Admin:** Full access to Analytics, Staff Management, and Department setup.
- **HOD:** Access to their specific department's members and attendance marking.
- **Worker:** Access to view members and mark attendance.
- **Member:** Can only view/edit their own profile (if logged in).

### B. Attendance Marking Logic
- The "Mark Attendance" checkbox must be `disabled` unless `current_time` falls within a `services` window.
- When a name is clicked, show a **shadcn/ui Dialog** with the member's Name and Image for confirmation.
- Support "Group Checkmark": select multiple rows -> Preview List -> Confirm & Submit.

### C. Member Management
- Form to add members with all fields (including nested company info).
- Implementation of "Wish" button: Disabled unless `current_day` matches `member.dob` or `member.anniversary`.
- Bulk import via CSV (use `papaparse`).

### D. Analytics Dashboard
- 4 Stat Cards: Total Staff, Total Units, Total Members, Attendance Today.
- A Line Chart showing attendance trends (Peaks and Deeps).

## 5. UI Requirements (Using shadcn/ui)
- **Sidebar:** Navigation that conditionally renders links based on the user's role.
- **Member Table:** Searchable, filterable by year/month.
- **Responsive:** Mobile-first for Workers marking attendance on the go.

## 6. Development Instructions
1. Initialize the Next.js app with Tailwind and Lucide.
2. Set up Supabase Auth and RLS (Row Level Security) policies so HODs can only see their department's data.
3. Create the `useRole` hook to manage client-side UI permissions.
4. Implement the "Attendance System" page with the specific time-lock and confirmation-popup flow.
5. Build the "Analytics" page using Recharts.

---
**First Task:** Generate the SQL migrations for Supabase to create the tables, enums, and RLS policies described above. Then, provide the `layout.tsx` for the sidebar and the `page.tsx` for the Attendance dashboard.