-- ==============================================================================
-- SHUROKKHA (সুরক্ষা) - Database Schema Migration 0001
-- Normalized PostgreSQL schema for Supabase
-- Supports 5 roles: citizen, main_admin, station_admin, station_staff, responder
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Helper function to auto-update updated_at columns
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ==============================================================================
-- TABLE 1: profiles
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  avatar_url TEXT,
  role TEXT NOT NULL DEFAULT 'citizen' CHECK (
    role IN ('citizen', 'main_admin', 'station_admin', 'station_staff', 'responder')
  ),
  account_status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (
    account_status IN ('ACTIVE', 'INACTIVE', 'SUSPENDED', 'PENDING')
  ),
  preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'bn')),
  theme_preference TEXT NOT NULL DEFAULT 'system' CHECK (theme_preference IN ('dark', 'light', 'system')),
  notification_preferences JSONB NOT NULL DEFAULT '{"in_app": true, "email": false}'::jsonb,
  privacy_preferences JSONB NOT NULL DEFAULT '{"share_precise_location": true, "hide_phone_from_public": true}'::jsonb,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);
CREATE INDEX IF NOT EXISTS idx_profiles_status ON public.profiles(account_status);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Prevent ordinary users from escalating their own role via direct table updates
CREATE OR REPLACE FUNCTION public.prevent_self_role_change()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF auth.uid() IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'main_admin'
    ) THEN
      RAISE EXCEPTION 'Only main administrators can change user roles.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_profiles_prevent_role_change
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_self_role_change();

-- ==============================================================================
-- TABLE 2: service_stations
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.service_stations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  station_name TEXT NOT NULL,
  organization_name TEXT NOT NULL,
  station_type TEXT NOT NULL CHECK (
    station_type IN ('FIRE_SERVICE', 'HEALTHCARE', 'DISASTER_RESPONSE', 'POLICE', 'OTHER_AUTHORIZED_SERVICE')
  ),
  address TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  coverage_area JSONB NOT NULL DEFAULT '{"radius_km": 15, "zones": []}'::jsonb,
  contact_information JSONB NOT NULL DEFAULT '{}'::jsonb,
  station_status TEXT NOT NULL DEFAULT 'PENDING_VERIFICATION' CHECK (
    station_status IN ('ACTIVE', 'TEMPORARILY_UNAVAILABLE', 'INACTIVE', 'PENDING_VERIFICATION')
  ),
  verification_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (
    verification_status IN ('PENDING', 'VERIFIED', 'REJECTED')
  ),
  integration_status TEXT NOT NULL DEFAULT 'INTERNAL_ONLY' CHECK (
    integration_status IN ('INTERNAL_ONLY', 'EXTERNAL_CONFIGURED', 'EXTERNAL_VERIFIED')
  ),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_service_stations_type ON public.service_stations(station_type);
CREATE INDEX IF NOT EXISTS idx_service_stations_status ON public.service_stations(station_status, verification_status);
CREATE INDEX IF NOT EXISTS idx_service_stations_coords ON public.service_stations(latitude, longitude);

CREATE TRIGGER trg_service_stations_updated_at
  BEFORE UPDATE ON public.service_stations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ==============================================================================
-- TABLE 3: station_members
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.station_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  station_id UUID NOT NULL REFERENCES public.service_stations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  station_role TEXT NOT NULL DEFAULT 'station_staff' CHECK (
    station_role IN ('station_admin', 'station_staff')
  ),
  account_status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (
    account_status IN ('ACTIVE', 'INACTIVE', 'SUSPENDED')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(station_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_station_members_station ON public.station_members(station_id);
CREATE INDEX IF NOT EXISTS idx_station_members_user ON public.station_members(user_id);

-- ==============================================================================
-- TABLE 4: station_coverage_areas
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.station_coverage_areas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  station_id UUID NOT NULL REFERENCES public.service_stations(id) ON DELETE CASCADE,
  coverage_geometry JSONB NOT NULL,
  coverage_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_station_coverage_station ON public.station_coverage_areas(station_id);

CREATE TRIGGER trg_station_coverage_updated_at
  BEFORE UPDATE ON public.station_coverage_areas
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ==============================================================================
-- TABLE 5: incidents
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_number TEXT NOT NULL UNIQUE,
  reporter_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  original_language TEXT NOT NULL DEFAULT 'en' CHECK (original_language IN ('en', 'bn')),
  category TEXT NOT NULL CHECK (
    category IN ('FIRE', 'ROAD_ACCIDENT', 'MEDICAL', 'FLOOD', 'NATURAL_DISASTER', 'INFRASTRUCTURE', 'PUBLIC_SAFETY', 'OTHER', 'UNKNOWN')
  ),
  ai_suggested_category TEXT CHECK (
    ai_suggested_category IN ('FIRE', 'ROAD_ACCIDENT', 'MEDICAL', 'FLOOD', 'NATURAL_DISASTER', 'INFRASTRUCTURE', 'PUBLIC_SAFETY', 'OTHER', 'UNKNOWN')
  ),
  severity TEXT NOT NULL DEFAULT 'UNKNOWN' CHECK (
    severity IN ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'UNKNOWN')
  ),
  ai_suggested_severity TEXT CHECK (
    ai_suggested_severity IN ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'UNKNOWN')
  ),
  ai_summary TEXT,
  reported_facts JSONB NOT NULL DEFAULT '[]'::jsonb,
  reported_risks JSONB NOT NULL DEFAULT '[]'::jsonb,
  recommended_actions JSONB NOT NULL DEFAULT '[]'::jsonb,
  missing_information JSONB NOT NULL DEFAULT '[]'::jsonb,
  ai_analysis_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (
    ai_analysis_status IN ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED')
  ),
  ai_error TEXT,
  ai_is_demo_mock BOOLEAN NOT NULL DEFAULT FALSE,
  verification_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (
    verification_status IN ('PENDING', 'VERIFIED', 'NEEDS_INFORMATION', 'DUPLICATE', 'REJECTED')
  ),
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  location_description TEXT,
  voice_transcript TEXT,
  contact_phone TEXT,
  overall_status TEXT NOT NULL DEFAULT 'SUBMITTED' CHECK (
    overall_status IN (
      'SUBMITTED',
      'AI_ANALYZED',
      'PENDING_MANUAL_ROUTING',
      'ROUTED',
      'AWAITING_MULTI_STATION_REVIEW',
      'MULTI_STATION_REVIEW_STARTED',
      'PARTIAL_STATION_REVIEW_COMPLETED',
      'REQUIRED_STATION_REVIEWS_COMPLETED',
      'IN_PROGRESS',
      'RESOLVED',
      'CLOSED'
    )
  ),
  assigned_to UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  idempotency_key TEXT UNIQUE,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_incidents_reporter ON public.incidents(reporter_id);
CREATE INDEX IF NOT EXISTS idx_incidents_category ON public.incidents(category);
CREATE INDEX IF NOT EXISTS idx_incidents_severity ON public.incidents(severity);
CREATE INDEX IF NOT EXISTS idx_incidents_overall_status ON public.incidents(overall_status);
CREATE INDEX IF NOT EXISTS idx_incidents_verification ON public.incidents(verification_status);
CREATE INDEX IF NOT EXISTS idx_incidents_created ON public.incidents(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_incidents_coords ON public.incidents(latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_incidents_demo ON public.incidents(is_demo);

CREATE TRIGGER trg_incidents_updated_at
  BEFORE UPDATE ON public.incidents
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ==============================================================================
-- TABLE 6: incident_attachments
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.incident_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id UUID NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  filename TEXT NOT NULL,
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/jpg', 'image/png', 'image/webp')),
  file_size INTEGER NOT NULL CHECK (file_size > 0 AND file_size <= 10485760),
  uploaded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_incident_attachments_incident ON public.incident_attachments(incident_id);

-- ==============================================================================
-- TABLE 7: routing_rules
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.routing_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_name TEXT NOT NULL,
  incident_category TEXT NOT NULL CHECK (
    incident_category IN ('FIRE', 'ROAD_ACCIDENT', 'MEDICAL', 'FLOOD', 'NATURAL_DISASTER', 'INFRASTRUCTURE', 'PUBLIC_SAFETY', 'OTHER', 'UNKNOWN')
  ),
  station_type TEXT NOT NULL CHECK (
    station_type IN ('FIRE_SERVICE', 'HEALTHCARE', 'DISASTER_RESPONSE', 'POLICE', 'OTHER_AUTHORIZED_SERVICE')
  ),
  routing_conditions JSONB NOT NULL DEFAULT '{}'::jsonb,
  require_location BOOLEAN NOT NULL DEFAULT TRUE,
  allow_multiple_recipients BOOLEAN NOT NULL DEFAULT TRUE,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  priority INTEGER NOT NULL DEFAULT 100,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_routing_rules_category ON public.routing_rules(incident_category, enabled, priority);

CREATE TRIGGER trg_routing_rules_updated_at
  BEFORE UPDATE ON public.routing_rules
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ==============================================================================
-- TABLE 8: incident_station_routes
-- Independent recipient records per incident + station
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.incident_station_routes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id UUID NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  station_id UUID NOT NULL REFERENCES public.service_stations(id) ON DELETE CASCADE,
  routing_rule_id UUID REFERENCES public.routing_rules(id) ON DELETE SET NULL,
  routing_reason TEXT NOT NULL,
  recipient_status TEXT NOT NULL DEFAULT 'QUEUED' CHECK (
    recipient_status IN (
      'QUEUED', 'SENT', 'DELIVERED', 'ACKNOWLEDGED', 'UNDER_REVIEW',
      'ACCEPTED', 'INFORMATION_REQUESTED', 'OUT_OF_SCOPE', 'COMPLETED',
      'FAILED', 'CANCELLED'
    )
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  sent_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  acknowledged_at TIMESTAMPTZ,
  reviewed_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  last_error TEXT
);

-- Prevent accidental duplicate active recipient records for same incident + station
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_active_incident_station_route
  ON public.incident_station_routes(incident_id, station_id)
  WHERE recipient_status <> 'CANCELLED';

CREATE INDEX IF NOT EXISTS idx_routes_incident ON public.incident_station_routes(incident_id);
CREATE INDEX IF NOT EXISTS idx_routes_station ON public.incident_station_routes(station_id);
CREATE INDEX IF NOT EXISTS idx_routes_status ON public.incident_station_routes(recipient_status);

-- ==============================================================================
-- TABLE 9: routing_delivery_events
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.routing_delivery_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_station_route_id UUID NOT NULL REFERENCES public.incident_station_routes(id) ON DELETE CASCADE,
  delivery_channel TEXT NOT NULL CHECK (
    delivery_channel IN ('INTERNAL_INBOX', 'EMAIL', 'SMS', 'AUTHORIZED_API')
  ),
  event_type TEXT NOT NULL,
  provider_reference TEXT,
  delivery_status TEXT NOT NULL CHECK (delivery_status IN ('QUEUED', 'SENT', 'DELIVERED', 'FAILED')),
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_delivery_events_route ON public.routing_delivery_events(incident_station_route_id, created_at DESC);

-- ==============================================================================
-- TABLE 10: station_review_notes
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.station_review_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_station_route_id UUID NOT NULL REFERENCES public.incident_station_routes(id) ON DELETE CASCADE,
  station_id UUID NOT NULL REFERENCES public.service_stations(id) ON DELETE CASCADE,
  author_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  review_type TEXT NOT NULL DEFAULT 'PROGRESS_NOTE' CHECK (
    review_type IN ('ACKNOWLEDGEMENT', 'REVIEW_STARTED', 'PROGRESS_NOTE', 'INFO_REQUEST', 'COMPLETION', 'OUT_OF_SCOPE')
  ),
  note TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_station_notes_route ON public.station_review_notes(incident_station_route_id, created_at ASC);

-- ==============================================================================
-- TABLE 11: incident_updates
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.incident_updates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id UUID NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_incident_updates_incident ON public.incident_updates(incident_id, created_at ASC);

-- ==============================================================================
-- TABLE 12: incident_assignments
-- Responder assignments
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.incident_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id UUID NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  responder_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  assigned_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  assignment_status TEXT NOT NULL DEFAULT 'ASSIGNED' CHECK (
    assignment_status IN ('ASSIGNED', 'ACKNOWLEDGED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')
  ),
  instructions TEXT,
  progress_notes JSONB NOT NULL DEFAULT '[]'::jsonb,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  acknowledged_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_assignments_incident ON public.incident_assignments(incident_id);
CREATE INDEX IF NOT EXISTS idx_assignments_responder ON public.incident_assignments(responder_id);

-- ==============================================================================
-- TABLE 13: notifications
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  incident_id UUID REFERENCES public.incidents(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications(user_id, created_at DESC);

-- ==============================================================================
-- TABLE 14: duplicate_candidates
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.duplicate_candidates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id UUID NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  candidate_incident_id UUID NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  similarity_score NUMERIC(4,3) NOT NULL CHECK (similarity_score >= 0 AND similarity_score <= 1),
  shared_characteristics JSONB NOT NULL DEFAULT '[]'::jsonb,
  review_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (
    review_status IN ('PENDING', 'CONFIRMED_DUPLICATE', 'DISMISSED')
  ),
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(incident_id, candidate_incident_id)
);

CREATE INDEX IF NOT EXISTS idx_duplicate_candidates_incident ON public.duplicate_candidates(incident_id);

-- ==============================================================================
-- TABLE 15: audit_logs
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON public.audit_logs(entity_type, entity_id);

-- ==============================================================================
-- TABLE 16: routing_outbox
-- Durable transactional outbox for idempotent multi-station routing
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.routing_outbox (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  processing_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (
    processing_status IN ('PENDING', 'PROCESSING', 'PROCESSED', 'FAILED')
  ),
  attempts INTEGER NOT NULL DEFAULT 0,
  available_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at TIMESTAMPTZ,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_routing_outbox_status ON public.routing_outbox(processing_status, available_at);

-- Storage bucket for protected incident attachments
INSERT INTO storage.buckets (id, name, public)
VALUES ('incident-attachments', 'incident-attachments', false)
ON CONFLICT (id) DO NOTHING;
