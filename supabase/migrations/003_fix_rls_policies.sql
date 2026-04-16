-- Migration: Fix RLS policies for members table
-- Fixes critical security vulnerabilities where:
-- 1. All authenticated users could view ALL members (privacy violation)
-- 2. All members could edit ANY other member (data integrity violation)

-- Drop existing policies first
DROP POLICY IF EXISTS "Members viewable by all authenticated" ON members;
DROP POLICY IF EXISTS "Members editable by admin, hod of their dept, or self" ON members;
DROP POLICY IF EXISTS "Members viewable by self or staff" ON members;
DROP POLICY IF EXISTS "Members editable by self or staff" ON members;
DROP POLICY IF EXISTS "Profiles are viewable by all authenticated users" ON profiles;
DROP POLICY IF EXISTS "Profiles viewable by self or staff" ON profiles;
DROP POLICY IF EXISTS "Admin, hod, worker can mark attendance" ON attendance_logs;
DROP POLICY IF EXISTS "Admin, hod, worker can update attendance" ON attendance_logs;
DROP POLICY IF EXISTS "Authenticated users can mark attendance" ON attendance_logs;
DROP POLICY IF EXISTS "Authenticated users can update attendance" ON attendance_logs;
DROP POLICY IF EXISTS "Staff can mark attendance" ON attendance_logs;
DROP POLICY IF EXISTS "Staff can update attendance" ON attendance_logs;
DROP FUNCTION IF EXISTS get_user_role();

-- Create a SECURITY DEFINER function to check user role (avoids recursion)
CREATE FUNCTION get_user_role()
RETURNS TEXT AS $$
  SELECT role FROM profiles WHERE id = auth.uid();
$$ LANGUAGE SQL SECURITY DEFINER STABLE;

-- Create secure SELECT policy for members
-- Users can view their own record OR if they are staff (admin/hod/worker)
CREATE POLICY "Members viewable by self or staff" ON members
    FOR SELECT
    TO authenticated
    USING (
        auth.uid() = user_id OR
        get_user_role() IN ('admin', 'hod', 'worker')
    );

-- Create secure UPDATE policy for members
-- Users can update their own record OR if they are staff
CREATE POLICY "Members editable by self or staff" ON members
    FOR UPDATE
    TO authenticated
    USING (
        auth.uid() = user_id OR
        get_user_role() IN ('admin', 'hod', 'worker')
    );

-- Create secure SELECT policy for profiles
-- Users can view their own profile OR if they are staff
CREATE POLICY "Profiles viewable by self or staff" ON profiles
    FOR SELECT
    TO authenticated
    USING (
        auth.uid() = id OR
        get_user_role() IN ('admin', 'hod', 'worker')
    );

-- Create attendance INSERT policy
CREATE POLICY "Staff can mark attendance" ON attendance_logs
    FOR INSERT
    TO authenticated
    WITH CHECK (
        get_user_role() IN ('admin', 'hod', 'worker')
    );

-- Create attendance UPDATE policy
CREATE POLICY "Staff can update attendance" ON attendance_logs
    FOR UPDATE
    TO authenticated
    USING (
        get_user_role() IN ('admin', 'hod', 'worker')
    );
