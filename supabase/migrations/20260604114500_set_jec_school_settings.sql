UPDATE public.school_settings
SET
  name = 'Jayden Educational Centre',
  motto = 'Nurturing All Round',
  tagline = COALESCE(NULLIF(tagline, 'Primary School Management'), 'Educational Centre'),
  updated_at = now()
WHERE name IS NULL
  OR name = ''
  OR name = 'School Name'
  OR name = 'Jayden Educational Centre';

INSERT INTO public.school_settings (name, tagline, motto, theme_color)
SELECT 'Jayden Educational Centre', 'Educational Centre', 'Nurturing All Round', '#1f3f92'
WHERE NOT EXISTS (SELECT 1 FROM public.school_settings);
