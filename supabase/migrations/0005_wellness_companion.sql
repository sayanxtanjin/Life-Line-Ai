-- Migration 0005: Personal AI Wellness Companion Tables & RLS
-- User-scoped tables ensuring strict ownership (auth.uid() = user_id).

CREATE TABLE IF NOT EXISTS public.wellness_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('HYDRATION', 'MOVEMENT', 'MEAL', 'EYE_POSTURE', 'CUSTOM')),
  label TEXT NOT NULL,
  value NUMERIC NOT NULL DEFAULT 1,
  unit TEXT NOT NULL DEFAULT 'entry',
  note TEXT,
  logged_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.sleep_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sleep_time TEXT NOT NULL,
  wake_time TEXT NOT NULL,
  duration_hours NUMERIC NOT NULL DEFAULT 7,
  quality_note TEXT,
  logged_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.mood_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  mood_label TEXT NOT NULL CHECK (mood_label IN ('CALM', 'GOOD', 'OKAY', 'TIRED', 'STRESSED', 'LOW')),
  journal_text TEXT,
  reflection_prompt TEXT,
  logged_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.reminders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('HYDRATION', 'SLEEP', 'MOVEMENT', 'MEAL', 'MEDICATION', 'EYE_POSTURE', 'APPOINTMENT', 'CUSTOM')),
  title TEXT NOT NULL,
  schedule_time TEXT NOT NULL,
  frequency TEXT NOT NULL DEFAULT 'DAILY' CHECK (frequency IN ('DAILY', 'WEEKDAYS', 'CUSTOM')),
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  snooze_until TIMESTAMPTZ,
  family_shared BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'APPOINTMENT' CHECK (kind IN ('APPOINTMENT', 'VACCINATION', 'NOTE', 'DOCUMENT')),
  title TEXT NOT NULL,
  scheduled_at TIMESTAMPTZ,
  notes TEXT,
  document_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.medication_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  medication_name TEXT NOT NULL,
  instructions TEXT NOT NULL,
  reminder_times JSONB NOT NULL DEFAULT '[]'::jsonb,
  taken_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ai_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  messages JSONB NOT NULL DEFAULT '[]'::jsonb,
  retention_days INTEGER NOT NULL DEFAULT 30,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.wellness_preferences (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  family_sharing_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  trusted_contact_name TEXT,
  trusted_contact_phone TEXT,
  emergency_contacts JSONB NOT NULL DEFAULT '[]'::jsonb,
  accessibility_large_text BOOLEAN NOT NULL DEFAULT FALSE,
  accessibility_high_contrast BOOLEAN NOT NULL DEFAULT FALSE,
  busy_hours TEXT,
  quiet_hours TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable strict Row Level Security
ALTER TABLE public.wellness_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sleep_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mood_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medication_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wellness_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner full access wellness_logs" ON public.wellness_logs
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Owner full access sleep_logs" ON public.sleep_logs
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Owner full access mood_logs" ON public.mood_logs
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Owner full access reminders" ON public.reminders
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Owner full access appointments" ON public.appointments
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Owner full access medication_schedules" ON public.medication_schedules
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Owner full access ai_conversations" ON public.ai_conversations
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Owner full access wellness_preferences" ON public.wellness_preferences
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
