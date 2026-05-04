import * as XLSX from "xlsx";

export interface ParsedProduct {
  designation: string;
  reference: string | null;
  marque: string | null;
  conditionnement: string | null;
  quantite: number;
  date_peremption: string | null;
  location_name: string;
  usage_type: string[];
  manipulation: string | null;
  pictogramme: string | null;
  source_sheet: string;
  raw_quantite: string;
  quantite_estimee?: boolean;
  row_number?: number;
  errors?: string[];
}

export type ParsingWarning = {
  source_sheet: string;
  row_number?: number;
  field?: keyof ParsedProduct | "header" | "location";
  message: string;
};

export type ParsedRowStatus = {
  level: "ok" | "warning" | "error";
  label: string;
  messages: string[];
};

type ColumnMap = Partial<Record<keyof ParsedProduct | "enseignement" | "recherche" | "usage", number>>;

const parsingWarnings: ParsingWarning[] = [];

export function resetParsingWarnings() {
  parsingWarnings.length = 0;
}

export function addParsingWarning(warning: ParsingWarning) {
  parsingWarnings.push(warning);
}

export function getParsingWarnings() {
  return [...parsingWarnings];
}

export function deriveRowStatus(product: ParsedProduct): ParsedRowStatus {
  if (product.errors?.length) {
    return { level: "error", label: "Erreur", messages: product.errors };
  }

  if (product.quantite_estimee) {
    return {
      level: "warning",
      label: "Quantité estimée",
      messages: [`Quantité déduite depuis "${product.raw_quantite || "vide"}".`],
    };
  }

  return { level: "ok", label: "OK", messages: [] };
}

export async function parseLabExcel(file: File): Promise<ParsedProduct[]> {
  const data = await file.arrayBuffer();
  const workbook = XLSX.read(data, { type: "array", cellDates: true });
  const products: ParsedProduct[] = [];

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: "",
      raw: true,
    });

    const headerIndex = detectHeaderRow(rows);
    const contentHint = rows
      .slice(0, Math.max(headerIndex + 1, 8))
      .flat()
      .map(cellToString)
      .join(" ");
    const locationName = inferLocationName(sheetName, contentHint);

    if (headerIndex === -1) {
      addParsingWarning({
        source_sheet: sheetName,
        field: "header",
        message: "Aucune ligne d'en-tête reconnue dans cette feuille.",
      });
      continue;
    }

    const columnMap = mapHeaderColumns(rows[headerIndex]);
    if (columnMap.designation === undefined) {
      addParsingWarning({
        source_sheet: sheetName,
        row_number: headerIndex + 1,
        field: "designation",
        message: "Colonne Désignation introuvable.",
      });
      continue;
    }

    for (let rowIndex = headerIndex + 1; rowIndex < rows.length; rowIndex += 1) {
      const row = rows[rowIndex] ?? [];
      const designation = cleanDesignation(readCell(row, columnMap.designation));

      if (!isValidDesignation(designation, row)) {
        continue;
      }

      const quantityResult = parseQuantity(readOptionalCell(row, columnMap.quantite));
      const dateResult = parseExpirationDate(readOptionalRawCell(row, columnMap.date_peremption));
      const errors: string[] = [];

      if (!Number.isFinite(quantityResult.value) || quantityResult.value < 0) {
        errors.push("Quantité invalide.");
      }

      if (dateResult.warning) {
        addParsingWarning({
          source_sheet: sheetName,
          row_number: rowIndex + 1,
          field: "date_peremption",
          message: dateResult.warning,
        });
      }

      products.push({
        designation,
        reference: nullableString(readOptionalCell(row, columnMap.reference)),
        marque: nullableString(readOptionalCell(row, columnMap.marque)),
        conditionnement: nullableString(readOptionalCell(row, columnMap.conditionnement)),
        quantite: quantityResult.value,
        date_peremption: dateResult.value,
        location_name: locationName,
        usage_type: parseUsageType(row, columnMap),
        manipulation: nullableString(readOptionalCell(row, columnMap.manipulation)),
        pictogramme: nullableString(readOptionalCell(row, columnMap.pictogramme)),
        source_sheet: sheetName,
        raw_quantite: quantityResult.raw,
        quantite_estimee: quantityResult.estimated,
        row_number: rowIndex + 1,
        errors,
      });
    }
  }

  return products;
}

export function normalizeText(value: unknown) {
  return cellToString(value)
    .replace(/\u00a0/g, " ")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function similarity(left: string, right: string) {
  const a = normalizeText(left);
  const b = normalizeText(right);

  if (!a && !b) return 1;
  if (!a || !b) return 0;

  const distance = levenshtein(a, b);
  return 1 - distance / Math.max(a.length, b.length);
}

function detectHeaderRow(rows: unknown[][]) {
  const startIndex = 7;
  const endIndex = Math.min(rows.length, startIndex + 15);
  let bestIndex = -1;
  let bestScore = 0;

  for (let index = startIndex; index < endIndex; index += 1) {
    const map = mapHeaderColumns(rows[index] ?? []);
    const score = Object.keys(map).length + (map.designation !== undefined ? 4 : 0);

    if (score > bestScore && map.designation !== undefined) {
      bestScore = score;
      bestIndex = index;
    }
  }

  return bestIndex;
}

function mapHeaderColumns(row: unknown[]) {
  const map: ColumnMap = {};

  row.forEach((cell, index) => {
    const normalized = normalizeText(cell);
    if (!normalized) return;

    if (matchesAny(normalized, ["designation", "denomination", "produit", "article"])) {
      map.designation = index;
      return;
    }

    if (matchesAny(normalized, ["n lot", "numero lot", "n de lot", "n lot", "lot", "reference", "ref", "n_lot"])) {
      map.reference = index;
      return;
    }

    if (matchesAny(normalized, ["marque", "fabricant", "fournisseur"])) {
      map.marque = index;
      return;
    }

    if (matchesAny(normalized, ["conditionnement", "cond", "format", "unite"])) {
      map.conditionnement = index;
      return;
    }

    if (matchesAny(normalized, ["quantite", "qte", "qty", "stock", "nombre"])) {
      map.quantite = index;
      return;
    }

    if (matchesAny(normalized, ["date peremption", "peremption", "expiration", "date expiration", "dlc"])) {
      map.date_peremption = index;
      return;
    }

    if (matchesAny(normalized, ["enseignement", "ens"])) {
      map.enseignement = index;
      return;
    }

    if (matchesAny(normalized, ["recherche", "rech"])) {
      map.recherche = index;
      return;
    }

    if (matchesAny(normalized, ["usage", "destination", "utilisation"])) {
      map.usage = index;
      return;
    }

    if (matchesAny(normalized, ["manipulation", "precaution", "securite"])) {
      map.manipulation = index;
      return;
    }

    if (matchesAny(normalized, ["pictogramme", "picto", "danger", "ghs"])) {
      map.pictogramme = index;
    }
  });

  return map;
}

function inferLocationName(sheetName: string, contentHint: string) {
  const source = `${sheetName} ${contentHint}`;
  const normalized = normalizeText(source);

  if (/(^|\s)4($|\s)/.test(normalized) || source.includes("+4") || normalized.includes("refrigerateur")) {
    return "Réfrigérateur Ref-07";
  }

  if (/(^|\s)20($|\s)/.test(normalized) || source.includes("-20") || normalized.includes("congelateur")) {
    return "Congélateur -20°C";
  }

  if (normalized.includes("inflammable")) {
    return "Armoire inflammable couloir";
  }

  if (normalized.includes("consommable") || normalized.includes("reactifs") || normalized.includes("reactif")) {
    return "Dépôt général";
  }

  return sheetName.trim() || "Emplacement non identifié";
}

function parseExpirationDate(value: unknown): { value: string | null; warning?: string } {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return { value: value.toISOString().slice(0, 10) };
  }

  if (typeof value === "number") {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (parsed) {
      const year = String(parsed.y).padStart(4, "0");
      const month = String(parsed.m).padStart(2, "0");
      const day = String(parsed.d).padStart(2, "0");
      return { value: `${year}-${month}-${day}` };
    }
  }

  const raw = cellToString(value);
  const normalized = normalizeText(raw);

  if (!normalized || ["np", "na", "ras", "-", "neant", "non perime"].includes(normalized)) {
    return { value: null };
  }

  const date = new Date(raw);
  if (!Number.isNaN(date.getTime()) && /\d{4}/.test(raw)) {
    return { value: date.toISOString().slice(0, 10) };
  }

  return {
    value: null,
    warning: `Date de péremption non interprétée: "${raw}".`,
  };
}

function parseQuantity(value: unknown) {
  const raw = cellToString(value);
  const match = raw.replace(",", ".").match(/-?\d+(?:\.\d+)?/);

  if (match) {
    const parsed = Number.parseFloat(match[0]);
    return {
      value: Number.isFinite(parsed) ? parsed : 0,
      raw,
      estimated: raw.replace(match[0], "").trim().length > 0,
    };
  }

  if (raw.trim()) {
    return { value: 1, raw, estimated: true };
  }

  return { value: 0, raw, estimated: true };
}

function parseUsageType(row: unknown[], columns: ColumnMap) {
  const usage = new Set<string>();
  const enseignement = normalizeText(readOptionalCell(row, columns.enseignement));
  const recherche = normalizeText(readOptionalCell(row, columns.recherche));
  const combined = normalizeText(readOptionalCell(row, columns.usage));

  if (isMarked(enseignement) || combined.includes("enseignement")) {
    usage.add("enseignement");
  }

  if (isMarked(recherche) || combined.includes("recherche")) {
    usage.add("recherche");
  }

  return [...usage];
}

function isMarked(value: string) {
  return Boolean(value) && !["non", "no", "0", "-", "n", "false"].includes(value);
}

function readCell(row: unknown[], index: number) {
  return cellToString(row[index]);
}

function readOptionalCell(row: unknown[], index?: number) {
  return index === undefined ? "" : cellToString(row[index]);
}

function readOptionalRawCell(row: unknown[], index?: number) {
  return index === undefined ? "" : row[index];
}

function nullableString(value: unknown) {
  const clean = cellToString(value).replace(/\s+/g, " ").trim();
  return clean ? clean : null;
}

function cleanDesignation(value: unknown) {
  return cellToString(value).replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}

function isValidDesignation(designation: string, row: unknown[]) {
  if (!designation) return false;

  const normalized = normalizeText(designation);
  if (normalized.length < 2) return false;

  const subtitleWords = ["designation", "total", "stock", "reactifs", "consommables", "inventaire", "observation"];
  if (subtitleWords.includes(normalized)) return false;

  const nonEmptyCells = row.filter((cell) => cellToString(cell).trim()).length;
  return nonEmptyCells > 1;
}

function matchesAny(value: string, candidates: string[]) {
  return candidates.some((candidate) => value.includes(normalizeText(candidate)));
}

function cellToString(value: unknown) {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString();
  return String(value).replace(/\u00a0/g, " ").trim();
}

function levenshtein(a: string, b: string) {
  const matrix = Array.from({ length: b.length + 1 }, (_, row) => [row]);

  for (let column = 0; column <= a.length; column += 1) {
    matrix[0][column] = column;
  }

  for (let row = 1; row <= b.length; row += 1) {
    for (let column = 1; column <= a.length; column += 1) {
      matrix[row][column] =
        b.charAt(row - 1) === a.charAt(column - 1)
          ? matrix[row - 1][column - 1]
          : Math.min(
              matrix[row - 1][column - 1] + 1,
              matrix[row][column - 1] + 1,
              matrix[row - 1][column] + 1,
            );
    }
  }

  return matrix[b.length][a.length];
}
