-- Add user_id column to members table to link with auth.users
ALTER TABLE members ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_members_user_id ON members(user_id);

-- Update existing members (optional - match by email if exists)
-- This would need to be done manually or via a script
