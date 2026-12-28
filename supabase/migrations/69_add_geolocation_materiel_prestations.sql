-- Migration 69 : Géo-localisation dans le pointage du matériel
ALTER TABLE public.materiel_prestations
  ADD COLUMN IF NOT EXISTS latitude double precision,
  ADD COLUMN IF NOT EXISTS longitude double precision;

