-- ============================================================================
-- Style Inn Multi-Tenant Clinic & Salon Appointment Booking System
-- Supabase PostgreSQL Schema with Strict Row-Level Security (RLS)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. BUSINESSES (Tenants)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.businesses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  slug text UNIQUE NOT NULL,
  name text NOT NULL,
  business_type text NOT NULL DEFAULT 'clinic' CHECK (business_type IN ('clinic', 'salon')),
  phone text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  city text NOT NULL DEFAULT '',
  owner_name text NOT NULL DEFAULT '',
  logo_url text,
  open_time text NOT NULL DEFAULT '09:00',
  close_time text NOT NULL DEFAULT '21:00',
  slot_interval_mins integer NOT NULL DEFAULT 20 CHECK (slot_interval_mins >= 5 AND slot_interval_mins <= 120),
  owner_pin text NOT NULL DEFAULT '1234',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_businesses_slug ON public.businesses(slug);
CREATE INDEX IF NOT EXISTS idx_businesses_owner ON public.businesses(owner_user_id);

-- ----------------------------------------------------------------------------
-- 2. STAFF SPECIALISTS (Doctors / Stylists / Aestheticians)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.staff_specialists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  name text NOT NULL,
  role_title text NOT NULL DEFAULT '',
  working_days jsonb NOT NULL DEFAULT '["Mon","Tue","Wed","Thu","Fri","Sat"]'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_staff_business ON public.staff_specialists(business_id);

-- ----------------------------------------------------------------------------
-- 3. SERVICES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  name text NOT NULL,
  duration_mins integer NOT NULL DEFAULT 30 CHECK (duration_mins > 0),
  fee_pkr numeric(12, 2) NOT NULL DEFAULT 0 CHECK (fee_pkr >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_services_business ON public.services(business_id);

-- ----------------------------------------------------------------------------
-- 4. CLIENTS (Patients / Customers)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  name text NOT NULL,
  phone text NOT NULL,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_clients_business ON public.clients(business_id);
CREATE INDEX IF NOT EXISTS idx_clients_phone ON public.clients(business_id, phone);

-- ----------------------------------------------------------------------------
-- 5. APPOINTMENTS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE RESTRICT,
  specialist_id uuid NOT NULL REFERENCES public.staff_specialists(id) ON DELETE RESTRICT,
  service_id uuid NOT NULL REFERENCES public.services(id) ON DELETE RESTRICT,
  token_number text NOT NULL,
  appointment_date date NOT NULL,
  time_slot text NOT NULL,
  fee_pkr numeric(12, 2) NOT NULL DEFAULT 0,
  paid_amount numeric(12, 2) NOT NULL DEFAULT 0,
  payment_method text NOT NULL DEFAULT 'Unpaid'
    CHECK (payment_method IN ('Cash', 'Bank Transfer', 'JazzCash', 'EasyPaisa', 'Unpaid')),
  status text NOT NULL DEFAULT 'booked'
    CHECK (status IN ('booked', 'checked_in', 'completed', 'cancelled', 'no_show')),
  source text NOT NULL DEFAULT 'walk_in'
    CHECK (source IN ('walk_in', 'online_link')),
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_appointments_business_date
  ON public.appointments(business_id, appointment_date);
CREATE INDEX IF NOT EXISTS idx_appointments_slot_lookup
  ON public.appointments(business_id, specialist_id, appointment_date, time_slot);

-- Prevent double booking for active (non-cancelled/non-no_show) appointments
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_active_slot
  ON public.appointments(business_id, specialist_id, appointment_date, time_slot)
  WHERE status IN ('booked', 'checked_in', 'completed');

-- ----------------------------------------------------------------------------
-- HELPER FUNCTIONS: Business Owner & Super Admin checks
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT lower(coalesce(auth.jwt() ->> 'email', '')) = 'javedpak@gmail.com';
$$;

CREATE OR REPLACE FUNCTION public.is_business_owner(target_business_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.businesses b
    WHERE b.id = target_business_id
      AND b.owner_user_id = auth.uid()
  ) OR public.is_super_admin();
$$;

-- Helper view for public slot availability (exposes only non-PII slot lock info)
CREATE OR REPLACE VIEW public.public_booked_slots AS
SELECT
  a.business_id,
  a.specialist_id,
  a.appointment_date,
  a.time_slot,
  a.status
FROM public.appointments a
JOIN public.businesses b ON b.id = a.business_id
WHERE b.is_active = true
  AND a.status IN ('booked', 'checked_in', 'completed');

GRANT SELECT ON public.public_booked_slots TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- ENABLE ROW-LEVEL SECURITY ON ALL TABLES
-- ----------------------------------------------------------------------------
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_specialists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- RLS POLICIES: businesses
-- ----------------------------------------------------------------------------
-- Public can view active businesses (needed for /book/:slug), owner & super admin can view all
DROP POLICY IF EXISTS "Public can read active businesses" ON public.businesses;
CREATE POLICY "Public can read active businesses"
  ON public.businesses FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR owner_user_id = auth.uid() OR public.is_super_admin());

-- Authenticated owner or super admin can update business
DROP POLICY IF EXISTS "Owner can update own business" ON public.businesses;
CREATE POLICY "Owner can update own business"
  ON public.businesses FOR UPDATE
  TO authenticated
  USING (owner_user_id = auth.uid() OR public.is_super_admin())
  WITH CHECK (owner_user_id = auth.uid() OR public.is_super_admin());

-- Super admin or authenticated user can create a business
DROP POLICY IF EXISTS "Authenticated can insert business" ON public.businesses;
CREATE POLICY "Authenticated can insert business"
  ON public.businesses FOR INSERT
  TO authenticated
  WITH CHECK (owner_user_id = auth.uid() OR owner_user_id IS NULL OR public.is_super_admin());

-- Super admin can delete a tenant business if needed
DROP POLICY IF EXISTS "Super admin can delete business" ON public.businesses;
CREATE POLICY "Super admin can delete business"
  ON public.businesses FOR DELETE
  TO authenticated
  USING (public.is_super_admin());

-- ----------------------------------------------------------------------------
-- RLS POLICIES: staff_specialists
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can read active specialists" ON public.staff_specialists;
CREATE POLICY "Public can read active specialists"
  ON public.staff_specialists FOR SELECT
  TO anon, authenticated
  USING (
    (is_active = true AND EXISTS (
      SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.is_active = true
    ))
    OR public.is_business_owner(business_id)
  );

DROP POLICY IF EXISTS "Owner manages specialists" ON public.staff_specialists;
CREATE POLICY "Owner manages specialists"
  ON public.staff_specialists FOR ALL
  TO authenticated
  USING (public.is_business_owner(business_id))
  WITH CHECK (public.is_business_owner(business_id));

-- ----------------------------------------------------------------------------
-- RLS POLICIES: services
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can read active services" ON public.services;
CREATE POLICY "Public can read active services"
  ON public.services FOR SELECT
  TO anon, authenticated
  USING (
    (is_active = true AND EXISTS (
      SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.is_active = true
    ))
    OR public.is_business_owner(business_id)
  );

DROP POLICY IF EXISTS "Owner manages services" ON public.services;
CREATE POLICY "Owner manages services"
  ON public.services FOR ALL
  TO authenticated
  USING (public.is_business_owner(business_id))
  WITH CHECK (public.is_business_owner(business_id));

-- ----------------------------------------------------------------------------
-- RLS POLICIES: clients
-- ----------------------------------------------------------------------------
-- Public self-booking can insert a new client record for an active business
DROP POLICY IF EXISTS "Public can insert client for active business" ON public.clients;
CREATE POLICY "Public can insert client for active business"
  ON public.clients FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.businesses b
      WHERE b.id = business_id AND b.is_active = true
    )
  );

-- Only authenticated business owner can read/update/delete clients
DROP POLICY IF EXISTS "Owner manages clients" ON public.clients;
CREATE POLICY "Owner manages clients"
  ON public.clients FOR ALL
  TO authenticated
  USING (public.is_business_owner(business_id))
  WITH CHECK (public.is_business_owner(business_id));

-- ----------------------------------------------------------------------------
-- RLS POLICIES: appointments
-- ----------------------------------------------------------------------------
-- Public can read booked slots for active businesses to prevent double-booking
DROP POLICY IF EXISTS "Public can read booked slots for active business" ON public.appointments;
CREATE POLICY "Public can read booked slots for active business"
  ON public.appointments FOR SELECT
  TO anon, authenticated
  USING (
    public.is_business_owner(business_id)
    OR EXISTS (
      SELECT 1 FROM public.businesses b
      WHERE b.id = business_id AND b.is_active = true
    )
  );

-- Public self-booking can create an online_link appointment for an active business
DROP POLICY IF EXISTS "Public can insert online booking" ON public.appointments;
CREATE POLICY "Public can insert online booking"
  ON public.appointments FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    source = 'online_link'
    AND status = 'booked'
    AND EXISTS (
      SELECT 1 FROM public.businesses b
      WHERE b.id = business_id AND b.is_active = true
    )
  );

-- Authenticated business owner has full management over their appointments
DROP POLICY IF EXISTS "Owner manages appointments" ON public.appointments;
CREATE POLICY "Owner manages appointments"
  ON public.appointments FOR ALL
  TO authenticated
  USING (public.is_business_owner(business_id))
  WITH CHECK (public.is_business_owner(business_id));
