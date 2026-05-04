CREATE TABLE IF NOT EXISTS public.inventory_reports (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  date_inventaire TIMESTAMPTZ DEFAULT NOW(),
  responsable_id UUID REFERENCES auth.users(id),
  responsable_name TEXT,
  total_produits INTEGER,
  concordants INTEGER,
  mis_a_jour INTEGER,
  nouveaux INTEGER,
  ignores INTEGER,
  details JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.inventory_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lecture rapports inventaire technicien admin" ON public.inventory_reports;
DROP POLICY IF EXISTS "Ecriture rapports inventaire technicien admin" ON public.inventory_reports;

CREATE POLICY "Lecture rapports inventaire technicien admin"
  ON public.inventory_reports FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('technicien', 'admin')
    )
  );

CREATE POLICY "Ecriture rapports inventaire technicien admin"
  ON public.inventory_reports FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('technicien', 'admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('technicien', 'admin')
    )
  );
