
import { createClient } from '@supabase/supabase-js'
import dotenv from "dotenv";

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
    // We can throw here or let the main app handle it gracefully
    console.warn('Missing Supabase environment variables. Functionality will be limited.')
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey)
