-- Enable Row Level Security on all public tables for Supabase Data API hardening.
-- Server-side Prisma connects via privileged database role, while PostgREST (anon/authenticated) has zero access.
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Book" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ReadingSession" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ActiveTimer" ENABLE ROW LEVEL SECURITY;
