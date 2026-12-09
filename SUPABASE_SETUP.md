# MOODIFY — Supabase Setup Guide

Follow these steps to connect MOODIFY to your Supabase project for authentication and PostgreSQL storage:

## 1. Create a Supabase Project
1. Sign in to [Supabase](https://supabase.com/dashboard) and create a new project.
2. Open **Project Settings → API** and copy:
   - **Project URL** (`NEXT_PUBLIC_SUPABASE_URL`)
   - **Project API Key** (`anon` / `publishable` key for `NEXT_PUBLIC_SUPABASE_ANON_KEY`)

## 2. Configure Environment Variables
1. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
2. Fill in `.env.local` with your project credentials:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-or-publishable-key
   ```
   Never place the `service_role` or secret key in `.env.local` under `NEXT_PUBLIC_`.

## 3. Run the Database Migration
1. Open the **SQL Editor** in your Supabase Dashboard.
2. Copy the contents of [`supabase/migrations/001_auth_profiles_and_mood_entries.sql`](supabase/migrations/001_auth_profiles_and_mood_entries.sql) and run it.
3. Verify that `public.profiles` and `public.mood_entries` exist under **Table Editor**, and that **RLS** is enabled on both tables.

## 4. Configure Authentication Redirect URLs
1. In Supabase Dashboard, go to **Authentication → URL Configuration**.
2. Set **Site URL** to `http://localhost:3000` (or your port, e.g. `http://localhost:3100`, and your production URL when deployed).
3. Add the following to **Redirect URLs**:
   - `http://localhost:3000/auth/callback`
   - `http://localhost:3000/auth/confirm`
   - `http://localhost:3000/reset-password`
   (Adjust the port if running on `:3100`.)
4. Under **Authentication → Providers → Email**, ensure Email provider is enabled. Email confirmation can be toggled on or off depending on whether you want users to verify their email before signing in.
