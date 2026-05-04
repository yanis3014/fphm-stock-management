-- Accès temporaire : écriture produits / emplacements / rapports d'inventaire
-- pour tout utilisateur authentifié (import / export / inventaire pour tous les rôles).

DROP POLICY IF EXISTS "Ecriture locations technicien admin" ON public.locations;
DROP POLICY IF EXISTS "Ecriture locations authentifies" ON public.locations;

CREATE POLICY "Ecriture locations authentifies"
  ON public.locations FOR ALL
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Ecriture produits technicien admin" ON public.products;
DROP POLICY IF EXISTS "Ecriture produits authentifies" ON public.products;

CREATE POLICY "Ecriture produits authentifies"
  ON public.products FOR ALL
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Lecture rapports inventaire technicien admin" ON public.inventory_reports;
DROP POLICY IF EXISTS "Ecriture rapports inventaire technicien admin" ON public.inventory_reports;
DROP POLICY IF EXISTS "Lecture rapports inventaire authentifies" ON public.inventory_reports;
DROP POLICY IF EXISTS "Ecriture rapports inventaire authentifies" ON public.inventory_reports;

CREATE POLICY "Lecture rapports inventaire authentifies"
  ON public.inventory_reports FOR SELECT
  USING (auth.role() = 'authenticated');

CREATE POLICY "Ecriture rapports inventaire authentifies"
  ON public.inventory_reports FOR ALL
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');
