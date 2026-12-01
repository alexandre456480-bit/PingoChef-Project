BEGIN;

UPDATE public.design_settings
SET template_key = 'default'
WHERE template_key = 'neon-arcade';

ALTER TABLE public.design_settings
  ADD CONSTRAINT design_settings_no_neon_arcade
  CHECK (template_key <> 'neon-arcade');

COMMIT;
