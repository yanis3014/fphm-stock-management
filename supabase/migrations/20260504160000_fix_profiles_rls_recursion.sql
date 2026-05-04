-- Fix: infinite recursion detected in policy for relation "profiles"
-- Cause : les policies qui font EXISTS (SELECT ... FROM profiles ...) se ré-appliquent sur profiles.
-- Solution : lire le rôle via une fonction SECURITY DEFINER qui ne sélectionne que la ligne auth.uid()
--            (la policy de base « sa propre ligne » suffit pour cette lecture).

CREATE OR REPLACE FUNCTION public.current_profile_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid() LIMIT 1;
$$;

COMMENT ON FUNCTION public.current_profile_role() IS
  'Rôle du compte courant ; évite la récursion RLS (pas de JOIN sur profiles dans les policies).';

GRANT EXECUTE ON FUNCTION public.current_profile_role() TO authenticated;

-- Profils : remplacer les policies récursives
DROP POLICY IF EXISTS "Lecture profil soi ou admin" ON public.profiles;
DROP POLICY IF EXISTS "Mise a jour profil soi" ON public.profiles;
DROP POLICY IF EXISTS "Admin gestion profiles" ON public.profiles;

CREATE POLICY "Lecture profil soi ou admin"
  ON public.profiles FOR SELECT
  USING (
    id = auth.uid()
    OR public.current_profile_role() = 'admin'
  );

CREATE POLICY "Mise a jour profil soi"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

CREATE POLICY "Admin gestion profiles"
  ON public.profiles FOR ALL
  USING (public.current_profile_role() = 'admin')
  WITH CHECK (public.current_profile_role() = 'admin');

-- Autres tables : remplacer EXISTS (profiles ...) par le rôle
DROP POLICY IF EXISTS "Ecriture locations technicien admin" ON public.locations;

CREATE POLICY "Ecriture locations technicien admin"
  ON public.locations FOR ALL
  USING (
    public.current_profile_role() IN ('technicien', 'admin')
  )
  WITH CHECK (
    public.current_profile_role() IN ('technicien', 'admin')
  );

DROP POLICY IF EXISTS "Ecriture produits technicien admin" ON public.products;

CREATE POLICY "Ecriture produits technicien admin"
  ON public.products FOR ALL
  USING (
    public.current_profile_role() IN ('technicien', 'admin')
  )
  WITH CHECK (
    public.current_profile_role() IN ('technicien', 'admin')
  );

DROP POLICY IF EXISTS "Lecture rapports inventaire technicien admin" ON public.inventory_reports;
DROP POLICY IF EXISTS "Ecriture rapports inventaire technicien admin" ON public.inventory_reports;

CREATE POLICY "Lecture rapports inventaire technicien admin"
  ON public.inventory_reports FOR SELECT
  USING (
    public.current_profile_role() IN ('technicien', 'admin')
  );

CREATE POLICY "Ecriture rapports inventaire technicien admin"
  ON public.inventory_reports FOR ALL
  USING (
    public.current_profile_role() IN ('technicien', 'admin')
  )
  WITH CHECK (
    public.current_profile_role() IN ('technicien', 'admin')
  );
