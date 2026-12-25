-- Migration 0004: Complete PDF Specification Tables & Fields
-- Adds RESCUE & ENVIRONMENTAL categories, anonymous/cancellation fields,
-- responder availability, incident messages, resource inventory & allocations,
-- and admin platform/AI settings.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS availability_status TEXT NOT NULL DEFAULT 'AVAILABLE'
  CHECK (availability_status IN ('AVAILABLE', 'ON_DUTY', 'BUSY', 'OFFLINE'));

ALTER TABLE public.incidents
  ADD COLUMN IF NOT EXISTS is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS cancellation_requested BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS cancellation_reason TEXT;

-- Expand incident category and status constraints safely if present
DO $$
BEGIN
  ALTER TABLE public.incidents DROP CONSTRAINT IF EXISTS incidents_category_check;
  ALTER TABLE public.incidents ADD CONSTRAINT incidents_category_check CHECK (
    category IN (
      'FIRE', 'ROAD_ACCIDENT', 'MEDICAL', 'FLOOD', 'NATURAL_DISASTER',
      'INFRASTRUCTURE', 'PUBLIC_SAFETY', 'RESCUE', 'ENVIRONMENTAL', 'OTHER', 'UNKNOWN'
    )
  );
  ALTER TABLE public.incidents DROP CONSTRAINT IF EXISTS incidents_overall_status_check;
  ALTER TABLE public.incidents ADD CONSTRAINT incidents_overall_status_check CHECK (
    overall_status IN (
      'SUBMITTED', 'AI_ANALYZED', 'PENDING_MANUAL_ROUTING', 'ROUTED',
      'AWAITING_MULTI_STATION_REVIEW', 'MULTI_STATION_REVIEW_STARTED',
      'PARTIAL_STATION_REVIEW_COMPLETED', 'REQUIRED_STATION_REVIEWS_COMPLETED',
      'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'REJECTED'
    )
  );
END $$;

CREATE TABLE IF NOT EXISTS public.incident_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id UUID NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  sender_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  sender_name TEXT NOT NULL,
  sender_role TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_incident_messages_incident_id
  ON public.incident_messages (incident_id, created_at ASC);

CREATE TABLE IF NOT EXISTS public.resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('VEHICLE', 'MEDICAL', 'RESCUE_GEAR', 'COMMUNICATION', 'OTHER')),
  station_id UUID REFERENCES public.service_stations(id) ON DELETE SET NULL,
  total_quantity INTEGER NOT NULL DEFAULT 1 CHECK (total_quantity >= 0),
  available_quantity INTEGER NOT NULL DEFAULT 1 CHECK (available_quantity >= 0),
  unit TEXT NOT NULL DEFAULT 'units',
  status TEXT NOT NULL DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE', 'LOW_STOCK', 'MAINTENANCE', 'OUT_OF_STOCK')),
  notes TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.resource_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_id UUID NOT NULL REFERENCES public.resources(id) ON DELETE CASCADE,
  incident_id UUID NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  allocated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'ALLOCATED' CHECK (status IN ('ALLOCATED', 'RETURNED')),
  allocated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  returned_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.admin_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  allow_guest_reporting BOOLEAN NOT NULL DEFAULT TRUE,
  allow_anonymous_reporting BOOLEAN NOT NULL DEFAULT TRUE,
  ai_uncertainty_banner TEXT NOT NULL DEFAULT 'AI severity and category are preliminary only; authorized human verification is required.',
  ai_custom_instruction TEXT NOT NULL DEFAULT '',
  duplicate_similarity_threshold NUMERIC NOT NULL DEFAULT 0.35,
  default_map_heatmap_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.admin_settings (id) VALUES ('default') ON CONFLICT (id) DO NOTHING;

-- RLS policies
ALTER TABLE public.incident_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resource_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role full access incident_messages" ON public.incident_messages
  USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');
CREATE POLICY "Service role full access resources" ON public.resources
  USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');
CREATE POLICY "Service role full access resource_allocations" ON public.resource_allocations
  USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');
CREATE POLICY "Service role full access admin_settings" ON public.admin_settings
  USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');
