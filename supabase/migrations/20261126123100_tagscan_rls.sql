-- Row Level Security for TagScan.
-- Every policy is scoped to `authenticated` AND to the row owner.
-- (select auth.uid()) is evaluated once per statement, not once per row.

-- ── Profiles ────────────────────────────────────────────────────────────────
create policy "Users can read their own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

-- Column grants limit this to display_name, default_category, notifications_enabled.
create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- No INSERT policy: the on_auth_user_created trigger creates the row.
-- No DELETE policy: deleting the auth user cascades (delete-account function).

-- ── Scans ───────────────────────────────────────────────────────────────────
-- Includes soft-deleted rows, so Undo (an UPDATE, which needs SELECT) can find them.
create policy "Users can read their own scans"
  on public.scans for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- Column grants limit this to saved and deleted_at.
create policy "Users can update their own scans"
  on public.scans for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- No INSERT / DELETE policies: creating and purging scans is Edge-Function-only.
-- service_role bypasses RLS.
