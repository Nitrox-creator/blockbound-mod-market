CREATE TABLE public.mods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 60),
  author text NOT NULL CHECK (char_length(author) BETWEEN 1 AND 40),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 500),
  config jsonb NOT NULL,
  downloads integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (pg_column_size(config) < 20000)
);
GRANT SELECT, INSERT ON public.mods TO anon, authenticated;
GRANT ALL ON public.mods TO service_role;
ALTER TABLE public.mods ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read mods" ON public.mods FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Anyone can publish mods" ON public.mods FOR INSERT TO anon, authenticated WITH CHECK (downloads = 0);
CREATE INDEX mods_created_idx ON public.mods (created_at DESC);
CREATE FUNCTION public.increment_mod_downloads(mod_id uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.mods SET downloads = downloads + 1 WHERE id = mod_id;
$$;
GRANT EXECUTE ON FUNCTION public.increment_mod_downloads(uuid) TO anon, authenticated;