export type UserRole = "admin" | "enseignant" | "technicien";

export interface Profile {
  id: string;
  full_name: string;
  role: UserRole;
  email: string | null;
}

export interface LocationRow {
  id: string;
  name: string;
  type: string | null;
  description: string | null;
}

export interface ProductRow {
  id: string;
  designation: string;
  reference: string | null;
  marque: string | null;
  conditionnement: string | null;
  quantite: number;
  unite: string | null;
  seuil_alerte: number | null;
  date_peremption: string | null;
  usage_type: string[];
  manipulation: string | null;
  pictogramme: string | null;
  location_id: string | null;
  qr_code_url: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type ProductWithLocation = ProductRow & {
  locations: Pick<LocationRow, "id" | "name"> | null;
};

export interface MovementRow {
  id: string;
  product_id: string;
  user_id: string | null;
  user_name: string | null;
  user_role: string | null; // ← ajouté
  type: "entree" | "sortie";
  quantite: number;
  motif: string | null;
  notes: string | null;
  created_at: string;
}
export interface Product {
  id: string;
  name: string;
  batchNumber: string;
  quantity: number;
  unit: string;
  expirationDate: string;
  locationId: string;
  qrValue: string;
  createdAt: string;
}

export interface StockMovement {
  id: string;
  productId: string;
  movementType: "in" | "out";
  quantity: number;
  reason?: string;
  createdAt: string;
}

export interface StockAlert {
  id: string;
  productId: string;
  type: "low_stock" | "expiring_soon";
  message: string;
}
