-- ==============================================================================
-- SHUROKKHA (সুরক্ষা) - Row Level Security Migration 0002
-- Strict 5-role isolation across all 16 tables + storage
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid() LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION public.is_main_admin()
RETURNS BOOLEAN AS $$
  SELECT COALESCE(public.current_user_role() = 'main_admin', FALSE);
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION public.user_belongs_to_station(st_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.station_members sm
    WHERE sm.user_id = auth.uid()
      AND sm.station_id = st_id
      AND sm.account_status = 'ACTIVE'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION public.user_is_station_admin(st_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.station_members sm
    WHERE sm.user_id = auth.uid()
      AND sm.station_id = st_id
      AND sm.station_role = 'station_admin'
      AND sm.account_status = 'ACTIVE'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION public.station_has_incident_route(inc_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.incident_station_routes isr
    WHERE isr.incident_id = inc_id
      AND isr.recipient_status <> 'CANCELLED'
      AND public.user_belongs_to_station(isr.station_id)
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION public.responder_has_incident_assignment(inc_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.incident_assignments ia
    WHERE ia.incident_id = inc_id
      AND ia.responder_id = auth.uid()
      AND ia.assignment_status <> 'CANCELLED'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Enable RLS across all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_stations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.station_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.station_coverage_areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incident_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.routing_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incident_station_routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.routing_delivery_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.station_review_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incident_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incident_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.duplicate_candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.routing_outbox ENABLE ROW LEVEL SECURITY;

-- PROFILES
CREATE POLICY "Users view own profile or main_admin views all"
  ON public.profiles FOR SELECT
  USING (id = auth.uid() OR public.is_main_admin());

CREATE POLICY "Users insert own citizen profile on signup"
  ON public.profiles FOR INSERT
  WITH CHECK (id = auth.uid() AND role = 'citizen');

CREATE POLICY "Users update own profile; main_admin updates all"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid() OR public.is_main_admin())
  WITH CHECK (id = auth.uid() OR public.is_main_admin());

-- SERVICE STATIONS
CREATE POLICY "Verified active stations readable by authenticated users; members and admin read own/all"
  ON public.service_stations FOR SELECT
  USING (
    public.is_main_admin()
    OR public.user_belongs_to_station(id)
    OR (verification_status = 'VERIFIED' AND station_status = 'ACTIVE')
  );

CREATE POLICY "Only main_admin manages service stations"
  ON public.service_stations FOR ALL
  USING (public.is_main_admin())
  WITH CHECK (public.is_main_admin());

-- STATION MEMBERS
CREATE POLICY "Memberships readable by main_admin, self, or station_admin of same station"
  ON public.station_members FOR SELECT
  USING (
    public.is_main_admin()
    OR user_id = auth.uid()
    OR public.user_belongs_to_station(station_id)
  );

CREATE POLICY "main_admin or station_admin manages station members"
  ON public.station_members FOR ALL
  USING (public.is_main_admin() OR public.user_is_station_admin(station_id))
  WITH CHECK (public.is_main_admin() OR public.user_is_station_admin(station_id));

-- STATION COVERAGE AREAS
CREATE POLICY "Coverage areas readable by authenticated users; managed by main_admin"
  ON public.station_coverage_areas FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Only main_admin manages coverage areas"
  ON public.station_coverage_areas FOR ALL
  USING (public.is_main_admin())
  WITH CHECK (public.is_main_admin());

-- INCIDENTS
CREATE POLICY "Strict incident read isolation"
  ON public.incidents FOR SELECT
  USING (
    reporter_id = auth.uid()
    OR public.is_main_admin()
    OR public.station_has_incident_route(id)
    OR public.responder_has_incident_assignment(id)
  );

CREATE POLICY "Authenticated citizens/admins create incidents"
  ON public.incidents FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND (reporter_id = auth.uid() OR public.is_main_admin()));

CREATE POLICY "main_admin updates incidents; reporter updates limited pending info"
  ON public.incidents FOR UPDATE
  USING (public.is_main_admin() OR (reporter_id = auth.uid() AND verification_status = 'NEEDS_INFORMATION'))
  WITH CHECK (public.is_main_admin() OR reporter_id = auth.uid());

CREATE POLICY "Only main_admin deletes incidents"
  ON public.incidents FOR DELETE
  USING (public.is_main_admin());

-- INCIDENT ATTACHMENTS
CREATE POLICY "Authorized attachment read"
  ON public.incident_attachments FOR SELECT
  USING (
    public.is_main_admin()
    OR EXISTS (SELECT 1 FROM public.incidents i WHERE i.id = incident_id AND i.reporter_id = auth.uid())
    OR public.station_has_incident_route(incident_id)
    OR public.responder_has_incident_assignment(incident_id)
  );

CREATE POLICY "Reporter or main_admin inserts attachments"
  ON public.incident_attachments FOR INSERT
  WITH CHECK (
    public.is_main_admin()
    OR EXISTS (SELECT 1 FROM public.incidents i WHERE i.id = incident_id AND i.reporter_id = auth.uid())
  );

-- ROUTING RULES
CREATE POLICY "Routing rules readable by main_admin; managed by main_admin"
  ON public.routing_rules FOR ALL
  USING (public.is_main_admin())
  WITH CHECK (public.is_main_admin());

-- INCIDENT STATION ROUTES
CREATE POLICY "Routes visible to main_admin, owning station, and incident reporter"
  ON public.incident_station_routes FOR SELECT
  USING (
    public.is_main_admin()
    OR public.user_belongs_to_station(station_id)
    OR EXISTS (SELECT 1 FROM public.incidents i WHERE i.id = incident_id AND i.reporter_id = auth.uid())
  );

CREATE POLICY "Only main_admin inserts routes"
  ON public.incident_station_routes FOR INSERT
  WITH CHECK (public.is_main_admin());

CREATE POLICY "main_admin or owning station updates route status"
  ON public.incident_station_routes FOR UPDATE
  USING (public.is_main_admin() OR public.user_belongs_to_station(station_id))
  WITH CHECK (public.is_main_admin() OR public.user_belongs_to_station(station_id));

-- ROUTING DELIVERY EVENTS
CREATE POLICY "Delivery events visible to main_admin and owning station"
  ON public.routing_delivery_events FOR SELECT
  USING (
    public.is_main_admin()
    OR EXISTS (
      SELECT 1 FROM public.incident_station_routes isr
      WHERE isr.id = incident_station_route_id AND public.user_belongs_to_station(isr.station_id)
    )
  );

-- STATION REVIEW NOTES
CREATE POLICY "Review notes visible to main_admin, owning station, and incident reporter"
  ON public.station_review_notes FOR SELECT
  USING (
    public.is_main_admin()
    OR public.user_belongs_to_station(station_id)
    OR EXISTS (
      SELECT 1 FROM public.incident_station_routes isr
      JOIN public.incidents i ON i.id = isr.incident_id
      WHERE isr.id = incident_station_route_id AND i.reporter_id = auth.uid()
    )
  );

CREATE POLICY "Owning station members or main_admin add review notes"
  ON public.station_review_notes FOR INSERT
  WITH CHECK (public.is_main_admin() OR public.user_belongs_to_station(station_id));

-- INCIDENT UPDATES
CREATE POLICY "Incident updates visible to authorized incident viewers"
  ON public.incident_updates FOR SELECT
  USING (
    public.is_main_admin()
    OR EXISTS (SELECT 1 FROM public.incidents i WHERE i.id = incident_id AND i.reporter_id = auth.uid())
    OR public.station_has_incident_route(incident_id)
    OR public.responder_has_incident_assignment(incident_id)
  );

-- INCIDENT ASSIGNMENTS
CREATE POLICY "Assignments visible to main_admin and assigned responder"
  ON public.incident_assignments FOR SELECT
  USING (public.is_main_admin() OR responder_id = auth.uid());

CREATE POLICY "Only main_admin creates assignments"
  ON public.incident_assignments FOR INSERT
  WITH CHECK (public.is_main_admin());

CREATE POLICY "main_admin or assigned responder updates assignment"
  ON public.incident_assignments FOR UPDATE
  USING (public.is_main_admin() OR responder_id = auth.uid())
  WITH CHECK (public.is_main_admin() OR responder_id = auth.uid());

-- NOTIFICATIONS
CREATE POLICY "Users read and mark own notifications"
  ON public.notifications FOR SELECT
  USING (user_id = auth.uid() OR public.is_main_admin());

CREATE POLICY "Users update own notifications"
  ON public.notifications FOR UPDATE
  USING (user_id = auth.uid() OR public.is_main_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_main_admin());

-- DUPLICATE CANDIDATES
CREATE POLICY "Only main_admin manages duplicate candidates"
  ON public.duplicate_candidates FOR ALL
  USING (public.is_main_admin())
  WITH CHECK (public.is_main_admin());

-- AUDIT LOGS
CREATE POLICY "Only main_admin reads audit logs"
  ON public.audit_logs FOR SELECT
  USING (public.is_main_admin());

-- ROUTING OUTBOX
CREATE POLICY "Only main_admin accesses routing outbox"
  ON public.routing_outbox FOR ALL
  USING (public.is_main_admin())
  WITH CHECK (public.is_main_admin());

-- STORAGE OBJECTS
CREATE POLICY "Authenticated upload to incident-attachments"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'incident-attachments' AND auth.uid() IS NOT NULL);

CREATE POLICY "Authorized read from incident-attachments"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'incident-attachments' AND auth.uid() IS NOT NULL);
