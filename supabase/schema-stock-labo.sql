-- =============================================================================
-- Schéma Supabase — Gestion de stock laboratoire pharmaceutique
-- À exécuter dans : SQL Editor (Supabase) ou via migration CLI.
-- Extensions : gen_random_uuid() nécessite pgcrypto (activé par défaut sur Supabase).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------

-- 1. Emplacements (étagères, congélateurs, frigos, etc.)
CREATE TABLE IF NOT EXISTS public.locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Unicité du libellé pour éviter les doublons d’emplacements (seed idempotent possible).
  name TEXT NOT NULL UNIQUE,
  type TEXT CHECK (type IN ('refrigerateur', 'congelateur', 'armoire', 'paillasse', 'autre')),
  description TEXT,
  qr_code_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.locations IS 'Zones de stockage (armoires, frigos, paillasses, etc.).';

-- 2. Produits
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  designation TEXT NOT NULL,
  reference TEXT,
  marque TEXT,
  conditionnement TEXT,
  quantite NUMERIC NOT NULL DEFAULT 0,
  unite TEXT,
  seuil_alerte NUMERIC DEFAULT 1,
  date_peremption DATE,
  usage_type TEXT[] NOT NULL DEFAULT '{}',
  manipulation TEXT,
  pictogramme TEXT,
  location_id UUID REFERENCES public.locations (id),
  qr_code_url TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.products IS 'Réactifs et consommables avec seuils et péremption.';

CREATE INDEX IF NOT EXISTS products_location_id_idx ON public.products (location_id);
CREATE INDEX IF NOT EXISTS products_date_peremption_idx ON public.products (date_peremption);

-- 3. Mouvements : après products (FK product_id → products)
CREATE TABLE IF NOT EXISTS public.movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products (id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users (id),
  user_name TEXT,
  type TEXT NOT NULL CHECK (type IN ('entree', 'sortie')),
  quantite NUMERIC NOT NULL CHECK (quantite > 0),
  motif TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.movements IS 'Historique des entrées / sorties de stock.';

CREATE INDEX IF NOT EXISTS movements_product_id_idx ON public.movements (product_id);
CREATE INDEX IF NOT EXISTS movements_created_at_idx ON public.movements (created_at DESC);
CREATE INDEX IF NOT EXISTS movements_user_id_idx ON public.movements (user_id);

-- 4. Profils (complément auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT 'Utilisateur',
  role TEXT NOT NULL DEFAULT 'enseignant'
    CHECK (role IN ('technicien', 'enseignant', 'admin')),
  email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.profiles IS 'Profil métier associé au compte Supabase Auth.';

-- -----------------------------------------------------------------------------
-- Triggers utilitaires
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS products_updated_at ON public.products;

CREATE TRIGGER products_updated_at
BEFORE UPDATE ON public.products
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at();  -- PG14+ / Supabase : synonyme de EXECUTE PROCEDURE (PG15)

-- À l'inscription : création du profil (full_name / role remplis depuis les métadonnées ou fallback)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(
      NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''),
      NULLIF(TRIM(NEW.raw_user_meta_data ->> 'name'), ''),
      split_part(COALESCE(NEW.email, ''), '@', 1),
      'Utilisateur'
    ),
    CASE
      WHEN NEW.raw_user_meta_data ->> 'role' IN ('technicien', 'enseignant', 'admin')
        THEN NEW.raw_user_meta_data ->> 'role'
      ELSE 'enseignant'
    END
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_user();  -- PG14+ / Supabase (PG15)

-- Évite la récursion infinie des policies sur profiles (voir migration fix RLS).
CREATE OR REPLACE FUNCTION public.current_profile_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid() LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.current_profile_role() TO authenticated;

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------

ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Supprime les anciennes policies si vous ré-exécutez le script (noms fixes)
DROP POLICY IF EXISTS "Lecture locations authentifies" ON public.locations;
DROP POLICY IF EXISTS "Ecriture locations technicien admin" ON public.locations;
DROP POLICY IF EXISTS "Ecriture locations authentifies" ON public.locations;

DROP POLICY IF EXISTS "Lecture produits authentifies" ON public.products;
DROP POLICY IF EXISTS "Ecriture produits technicien admin" ON public.products;
DROP POLICY IF EXISTS "Ecriture produits authentifies" ON public.products;

DROP POLICY IF EXISTS "Lecture mouvements authentifies" ON public.movements;
DROP POLICY IF EXISTS "Insertion mouvements authentifies" ON public.movements;

DROP POLICY IF EXISTS "Lecture profil soi ou admin" ON public.profiles;
DROP POLICY IF EXISTS "Mise a jour profil soi" ON public.profiles;
DROP POLICY IF EXISTS "Admin gestion profiles" ON public.profiles;

-- Locations : lecture pour tout utilisateur connecté ; écriture tous authentifiés (temporaire)
CREATE POLICY "Lecture locations authentifies"
  ON public.locations FOR SELECT
  USING (auth.role() = 'authenticated');

CREATE POLICY "Ecriture locations authentifies"
  ON public.locations FOR ALL
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

-- Produits : lecture + écriture pour tout utilisateur connecté (temporaire)
CREATE POLICY "Lecture produits authentifies"
  ON public.products FOR SELECT
  USING (auth.role() = 'authenticated');

CREATE POLICY "Ecriture produits authentifies"
  ON public.products FOR ALL
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

-- Mouvements : lecture tous authentifiés ; création tous authentifiés
CREATE POLICY "Lecture mouvements authentifies"
  ON public.movements FOR SELECT
  USING (auth.role() = 'authenticated');

CREATE POLICY "Insertion mouvements authentifies"
  ON public.movements FOR INSERT
  WITH CHECK (auth.role() = 'authenticated');

-- Profils : chaque utilisateur lit / met à jour son profil ; admin voit et modifie tout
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

-- -----------------------------------------------------------------------------
-- Données initiales — emplacements (fichiers Excel / dépôt parasitologie)
-- Idempotent sans ON CONFLICT sans cible : n’insère que si le nom n’existe pas encore.
-- (La contrainte UNIQUE sur name renforce l’intégrité ; ce filtre évite les erreurs au rejeu.)
-- -----------------------------------------------------------------------------

INSERT INTO public.locations (name, type, description)
SELECT v.name, v.type, v.description
FROM (
  VALUES
    ('Réfrigérateur Ref-07', 'refrigerateur', 'Dépôt service parasitologie'),
    ('Congélateur -20°C', 'congelateur', 'Dépôt service parasitologie'),
    ('Armoire inflammable couloir', 'armoire', 'Produits inflammables couloir E3A2'),
    ('Dépôt général', 'autre', 'Réactifs et consommables dépôt'),
    ('Paillasse N°2 dépôt', 'paillasse', 'Consommables paillasse 2'),
    ('Paillasse N°3 dépôt', 'paillasse', 'Consommables paillasse 3')
) AS v(name, type, description)
WHERE NOT EXISTS (
  SELECT 1 FROM public.locations l WHERE l.name = v.name
);

-- 5. Rapports d'inventaire physique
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
DROP POLICY IF EXISTS "Lecture rapports inventaire authentifies" ON public.inventory_reports;
DROP POLICY IF EXISTS "Ecriture rapports inventaire authentifies" ON public.inventory_reports;

CREATE POLICY "Lecture rapports inventaire authentifies"
  ON public.inventory_reports FOR SELECT
  USING (auth.role() = 'authenticated');

CREATE POLICY "Ecriture rapports inventaire authentifies"
  ON public.inventory_reports FOR ALL
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');
