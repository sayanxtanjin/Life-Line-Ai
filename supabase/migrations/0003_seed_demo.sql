-- ==============================================================================
-- SHUROKKHA (সুরক্ষা) - Demonstration Seed Data (0003)
-- All demo stations and records are clearly labeled DEMO and marked is_demo = true.
-- ==============================================================================

INSERT INTO public.service_stations (
  id, station_name, organization_name, station_type, address,
  latitude, longitude, coverage_area, contact_information,
  station_status, verification_status, integration_status, is_demo
) VALUES
  (
    '11111111-1111-4111-8111-111111111101',
    'Demo Fire Service Station — Motijheel',
    'Shurokkha Demo Fire Service',
    'FIRE_SERVICE',
    '25 Toyenbee Circular Road, Motijheel, Dhaka 1000',
    23.7330,
    90.4172,
    '{"radius_km": 25, "zones": ["Dhaka Central", "Motijheel", "Dhanmondi", "Gulshan"]}'::jsonb,
    '{"phone": "+880-1700-000101", "email": "fire.demo@shurokkha.example", "radio": "DEMO-CH-01"}'::jsonb,
    'ACTIVE',
    'VERIFIED',
    'INTERNAL_ONLY',
    TRUE
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'Demo Healthcare Station — Central Medical',
    'Shurokkha Demo Healthcare Network',
    'HEALTHCARE',
    '14 Mirpur Road, Dhanmondi, Dhaka 1205',
    23.7465,
    90.3760,
    '{"radius_km": 25, "zones": ["Dhaka Central", "Dhanmondi", "Motijheel", "Mirpur"]}'::jsonb,
    '{"phone": "+880-1700-000201", "email": "health.demo@shurokkha.example", "er_desk": "DEMO-ER-01"}'::jsonb,
    'ACTIVE',
    'VERIFIED',
    'INTERNAL_ONLY',
    TRUE
  ),
  (
    '11111111-1111-4111-8111-111111111103',
    'Demo Disaster Response Station — Dhaka North',
    'Shurokkha Demo Disaster Response Unit',
    'DISASTER_RESPONSE',
    '51 Uttara Sector 7, Dhaka 1230',
    23.8682,
    90.3982,
    '{"radius_km": 35, "zones": ["Dhaka North", "Uttara", "Mirpur", "Flood Plains"]}'::jsonb,
    '{"phone": "+880-1700-000301", "email": "disaster.demo@shurokkha.example"}'::jsonb,
    'ACTIVE',
    'VERIFIED',
    'INTERNAL_ONLY',
    TRUE
  ),
  (
    '11111111-1111-4111-8111-111111111104',
    'Demo Public Safety & Infrastructure Desk',
    'Shurokkha Demo Civic Operations',
    'OTHER_AUTHORIZED_SERVICE',
    '10 Shahbag Avenue, Dhaka 1000',
    23.7389,
    90.3958,
    '{"radius_km": 30, "zones": ["Dhaka Metro"]}'::jsonb,
    '{"phone": "+880-1700-000401", "email": "civic.demo@shurokkha.example"}'::jsonb,
    'ACTIVE',
    'VERIFIED',
    'INTERNAL_ONLY',
    TRUE
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.station_coverage_areas (id, station_id, coverage_geometry, coverage_name) VALUES
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', '{"type": "Circle", "center": [23.7330, 90.4172], "radius_km": 25}'::jsonb, 'Dhaka Central Fire Coverage (Demo)'),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111102', '{"type": "Circle", "center": [23.7465, 90.3760], "radius_km": 25}'::jsonb, 'Dhaka Metro Healthcare Coverage (Demo)'),
  ('22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111103', '{"type": "Circle", "center": [23.8682, 90.3982], "radius_km": 35}'::jsonb, 'Greater Dhaka Disaster Coverage (Demo)')
ON CONFLICT (id) DO NOTHING;

-- Default Multi-Station Routing Rules (Section 11.2)
INSERT INTO public.routing_rules (
  id, rule_name, incident_category, station_type, routing_conditions,
  require_location, allow_multiple_recipients, enabled, priority
) VALUES
  ('33333333-3333-4333-8333-333333333301', 'Fire -> Primary Fire Service', 'FIRE', 'FIRE_SERVICE', '{"role": "primary"}'::jsonb, TRUE, TRUE, TRUE, 10),
  ('33333333-3333-4333-8333-333333333302', 'Fire -> Simultaneous Healthcare Support', 'FIRE', 'HEALTHCARE', '{"role": "secondary", "simultaneous": true}'::jsonb, TRUE, TRUE, TRUE, 20),
  ('33333333-3333-4333-8333-333333333303', 'Road Accident -> Primary Healthcare', 'ROAD_ACCIDENT', 'HEALTHCARE', '{"role": "primary"}'::jsonb, TRUE, TRUE, TRUE, 10),
  ('33333333-3333-4333-8333-333333333304', 'Road Accident -> Conditional Fire Service (Hazard/Entrapment)', 'ROAD_ACCIDENT', 'FIRE_SERVICE', '{"role": "conditional", "keywords": ["fire", "smoke", "trapped", "entrapment", "fuel", "leak", "explosion", "আগুন", "আটকা"]}'::jsonb, TRUE, TRUE, TRUE, 20),
  ('33333333-3333-4333-8333-333333333305', 'Medical Emergency -> Primary Healthcare', 'MEDICAL', 'HEALTHCARE', '{"role": "primary"}'::jsonb, TRUE, TRUE, TRUE, 10),
  ('33333333-3333-4333-8333-333333333306', 'Flood -> Primary Disaster Response', 'FLOOD', 'DISASTER_RESPONSE', '{"role": "primary"}'::jsonb, TRUE, TRUE, TRUE, 10),
  ('33333333-3333-4333-8333-333333333307', 'Flood -> Conditional Healthcare Support', 'FLOOD', 'HEALTHCARE', '{"role": "conditional", "keywords": ["injury", "injured", "medical", "sick", "drowning", "hospital", "আহত", "অসুস্থ", "চিকিৎসা"]}'::jsonb, TRUE, TRUE, TRUE, 20),
  ('33333333-3333-4333-8333-333333333308', 'Natural Disaster -> Primary Disaster Response', 'NATURAL_DISASTER', 'DISASTER_RESPONSE', '{"role": "primary"}'::jsonb, TRUE, TRUE, TRUE, 10),
  ('33333333-3333-4333-8333-333333333309', 'Natural Disaster -> Healthcare Support', 'NATURAL_DISASTER', 'HEALTHCARE', '{"role": "secondary", "simultaneous": true}'::jsonb, TRUE, TRUE, TRUE, 20),
  ('33333333-3333-4333-8333-333333333310', 'Natural Disaster -> Fire Service Support', 'NATURAL_DISASTER', 'FIRE_SERVICE', '{"role": "conditional", "keywords": ["collapse", "fire", "trapped", "gas", "ধ্বস", "আগুন"]}'::jsonb, TRUE, TRUE, TRUE, 30),
  ('33333333-3333-4333-8333-333333333311', 'Infrastructure -> Civic & Utility Service', 'INFRASTRUCTURE', 'OTHER_AUTHORIZED_SERVICE', '{"role": "primary"}'::jsonb, TRUE, TRUE, TRUE, 10)
ON CONFLICT (id) DO NOTHING;
