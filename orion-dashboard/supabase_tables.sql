-- ==============================================================================
-- DentaCare Pro Cloud Storage Migration
-- This script creates the table needed to store all user data securely in the cloud.
-- Copy and paste this into your Supabase SQL Editor and click "Run".
-- ==============================================================================

-- Create the user_data table to store JSON data linked to each email
CREATE TABLE IF NOT EXISTS public.user_data (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    patients JSONB DEFAULT '[]'::jsonb,
    appointments JSONB DEFAULT '[]'::jsonb,
    wishlist JSONB DEFAULT '[]'::jsonb,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable Row Level Security (RLS) to ensure privacy
ALTER TABLE public.user_data ENABLE ROW LEVEL SECURITY;

-- Create policies so users can only access and modify their own data
CREATE POLICY "Users can view their own data" ON public.user_data
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own data" ON public.user_data
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own data" ON public.user_data
    FOR UPDATE USING (auth.uid() = user_id);

-- Success message (optional but helpful if you check logs)
COMMENT ON TABLE public.user_data IS 'Stores cloud-synced patients, appointments, and wishlist data for users.';

-- ==============================================================================
-- Table for Doctor / Hospital Personal Information
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.personal_info (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT,
    hospital_name TEXT,
    phone TEXT,
    hospital_phone TEXT,
    hospital_email TEXT,
    hospital_address TEXT,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.personal_info ENABLE ROW LEVEL SECURITY;

-- Create policies so users can only access and modify their own data
CREATE POLICY "Users can view their own personal info" ON public.personal_info
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own personal info" ON public.personal_info
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own personal info" ON public.personal_info
    FOR UPDATE USING (auth.uid() = user_id);

-- ==============================================================================
-- Table for Inventory and Monthly Expenses
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.inventory (
    id TEXT PRIMARY KEY, -- format: [UUID]_[YYYY-MM]
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    month TEXT,
    rent NUMERIC DEFAULT 0,
    staff NUMERIC DEFAULT 0,
    electricity NUMERIC DEFAULT 0,
    lab NUMERIC DEFAULT 0,
    materials JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;

-- Create policies so users can only access and modify their own data
CREATE POLICY "Users can view their own inventory" ON public.inventory
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own inventory" ON public.inventory
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own inventory" ON public.inventory
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own inventory" ON public.inventory
    FOR DELETE USING (auth.uid() = user_id);
