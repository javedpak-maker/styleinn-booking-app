-- ============================================================================
-- Style Inn Multi-Tenant Clinic & Salon Appointment Booking System
-- Supabase PostgreSQL Schema with Strict Row-Level Security (RLS)
-- Prefixed with booking_* for clean co-existence on shared Supabase projects
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. BOOKING_BUSINESSES (Tenants)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.booking_businesses (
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

CREATE INDEX IF NOT EXISTS idx_booking_businesses_slug ON public.booking_businesses(slug);
CREATE INDEX IF NOT EXISTS idx_booking_businesses_owner ON public.booking_businesses(owner_user_id);

-- ----------------------------------------------------------------------------
-- 2. BOOKING_STAFF_SPECIALISTS (Doctors / Stylists / Aestheticians)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.booking_staff_specialists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.booking_businesses(id) ON DELETE CASCADE,
  name text NOT NULL,
  role_title text NOT NULL DEFAULT '',
  working_days jsonb NOT NULL DEFAULT '["Mon","Tue","Wed","Thu","Fri","Sat"]'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_booking_staff_business ON public.booking_staff_specialists(business_id);

-- ----------------------------------------------------------------------------
-- 3. BOOKING_SERVICES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.booking_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.booking_businesses(id) ON DELETE CASCADE,
  name text NOT NULL,
  duration_mins integer NOT NULL DEFAULT 30 CHECK (duration_mins > 0),
  fee_pkr numeric(12, 2) NOT NULL DEFAULT 0 CHECK (fee_pkr >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_booking_services_business ON public.booking_services(business_id);

-- ----------------------------------------------------------------------------
-- 4. BOOKING_CLIENTS (Patients / Customers)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.booking_clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.booking_businesses(id) ON DELETE CASCADE,
  name text NOT NULL,
  phone text NOT NULL,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_booking_clients_business ON public.booking_clients(business_id);
CREATE INDEX IF NOT EXISTS idx_booking_clients_phone ON public.booking_clients(business_id, phone);

-- ----------------------------------------------------------------------------
-- 5. BOOKING_APPOINTMENTS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.booking_appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.booking_businesses(id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES public.booking_clients(id) ON DELETE RESTRICT,
  specialist_id uuid NOT NULL REFERENCES public.booking_staff_specialists(id) ON DELETE RESTRICT,
  service_id uuid NOT NULL REFERENCES public.booking_services(id) ON DELETE RESTRICT,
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

CREATE INDEX IF NOT EXISTS idx_booking_appts_business_date
  ON public.booking_appointments(business_id, appointment_date);
CREATE INDEX IF NOT EXISTS idx_booking_appts_slot_lookup
  ON public.booking_appointments(business_id, specialist_id, appointment_date, time_slot);

CREATE UNIQUE INDEX IF NOT EXISTS idx_booking_unique_active_slot
  ON public.booking_appointments(business_id, specialist_id, appointment_date, time_slot)
  WHERE status IN ('booked', 'checked_in', 'completed');

-- ----------------------------------------------------------------------------
-- HELPER FUNCTIONS: Business Owner & Super Admin checks
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_booking_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT lower(coalesce(auth.jwt() ->> 'email', '')) = 'javedpak@gmail.com';
$$;

CREATE OR REPLACE FUNCTION public.is_booking_owner(target_business_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.booking_businesses b
    WHERE b.id = target_business_id
      AND b.owner_user_id = auth.uid()
  ) OR public.is_booking_super_admin();
$$;

-- ----------------------------------------------------------------------------
-- ENABLE ROW-LEVEL SECURITY ON ALL BOOKING TABLES
-- ----------------------------------------------------------------------------
ALTER TABLE public.booking_businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_staff_specialists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_appointments ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- RLS POLICIES: booking_businesses
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can read active booking businesses" ON public.booking_businesses;
CREATE POLICY "Public can read active booking businesses"
  ON public.booking_businesses FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR owner_user_id = auth.uid() OR public.is_booking_super_admin());

DROP POLICY IF EXISTS "Owner or super admin can update booking business" ON public.booking_businesses;
CREATE POLICY "Owner or super admin can update booking business"
  ON public.booking_businesses FOR UPDATE
  TO authenticated
  USING (owner_user_id = auth.uid() OR public.is_booking_super_admin())
  WITH CHECK (owner_user_id = auth.uid() OR public.is_booking_super_admin());

DROP POLICY IF EXISTS "Authenticated can insert booking business" ON public.booking_businesses;
CREATE POLICY "Authenticated can insert booking business"
  ON public.booking_businesses FOR INSERT
  TO authenticated
  WITH CHECK (owner_user_id = auth.uid() OR owner_user_id IS NULL OR public.is_booking_super_admin());

DROP POLICY IF EXISTS "Super admin can delete booking business" ON public.booking_businesses;
CREATE POLICY "Super admin can delete booking business"
  ON public.booking_businesses FOR DELETE
  TO authenticated
  USING (public.is_booking_super_admin());

-- ----------------------------------------------------------------------------
-- RLS POLICIES: booking_staff_specialists
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can read active booking specialists" ON public.booking_staff_specialists;
CREATE POLICY "Public can read active booking specialists"
  ON public.booking_staff_specialists FOR SELECT
  TO anon, authenticated
  USING (
    (is_active = true AND EXISTS (
      SELECT 1 FROM public.booking_businesses b WHERE b.id = business_id AND b.is_active = true
    ))
    OR public.is_booking_owner(business_id)
  );

DROP POLICY IF EXISTS "Owner manages booking specialists" ON public.booking_staff_specialists;
CREATE POLICY "Owner manages booking specialists"
  ON public.booking_staff_specialists FOR ALL
  TO authenticated
  USING (public.is_booking_owner(business_id))
  WITH CHECK (public.is_booking_owner(business_id));

-- ----------------------------------------------------------------------------
-- RLS POLICIES: booking_services
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can read active booking services" ON public.booking_services;
CREATE POLICY "Public can read active booking services"
  ON public.booking_services FOR SELECT
  TO anon, authenticated
  USING (
    (is_active = true AND EXISTS (
      SELECT 1 FROM public.booking_businesses b WHERE b.id = business_id AND b.is_active = true
    ))
    OR public.is_booking_owner(business_id)
  );

DROP POLICY IF EXISTS "Owner manages booking services" ON public.booking_services;
CREATE POLICY "Owner manages booking services"
  ON public.booking_services FOR ALL
  TO authenticated
  USING (public.is_booking_owner(business_id))
  WITH CHECK (public.is_booking_owner(business_id));

-- ----------------------------------------------------------------------------
-- RLS POLICIES: booking_clients
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can insert booking client for active business" ON public.booking_clients;
CREATE POLICY "Public can insert booking client for active business"
  ON public.booking_clients FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.booking_businesses b
      WHERE b.id = business_id AND b.is_active = true
    )
  );

DROP POLICY IF EXISTS "Owner manages booking clients" ON public.booking_clients;
CREATE POLICY "Owner manages booking clients"
  ON public.booking_clients FOR ALL
  TO authenticated
  USING (public.is_booking_owner(business_id))
  WITH CHECK (public.is_booking_owner(business_id));

-- ----------------------------------------------------------------------------
-- RLS POLICIES: booking_appointments
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can read booking slots for active business" ON public.booking_appointments;
CREATE POLICY "Public can read booking slots for active business"
  ON public.booking_appointments FOR SELECT
  TO anon, authenticated
  USING (
    public.is_booking_owner(business_id)
    OR EXISTS (
      SELECT 1 FROM public.booking_businesses b
      WHERE b.id = business_id AND b.is_active = true
    )
  );

DROP POLICY IF EXISTS "Public can insert online booking appointment" ON public.booking_appointments;
CREATE POLICY "Public can insert online booking appointment"
  ON public.booking_appointments FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    source = 'online_link'
    AND status = 'booked'
    AND EXISTS (
      SELECT 1 FROM public.booking_businesses b
      WHERE b.id = business_id AND b.is_active = true
    )
  );

DROP POLICY IF EXISTS "Owner manages booking appointments" ON public.booking_appointments;
CREATE POLICY "Owner manages booking appointments"
  ON public.booking_appointments FOR ALL
  TO authenticated
  USING (public.is_booking_owner(business_id))
  WITH CHECK (public.is_booking_owner(business_id));
