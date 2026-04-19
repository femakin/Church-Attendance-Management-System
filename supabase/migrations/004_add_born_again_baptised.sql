-- Add born_again and baptised columns to members table
ALTER TABLE members 
ADD COLUMN IF NOT EXISTS born_again BOOLEAN DEFAULT NULL,
ADD COLUMN IF NOT EXISTS baptised BOOLEAN DEFAULT NULL;

-- Create indexes for the new columns
CREATE INDEX IF NOT EXISTS idx_members_born_again ON members(born_again);
CREATE INDEX IF NOT EXISTS idx_members_baptised ON members(baptised);