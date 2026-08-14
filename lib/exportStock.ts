// lib/exportStock.ts

export function downloadCSV(data: any[], filename: string) {
  if (!data || data.length === 0) {
    alert("Aucune donnée à exporter.");
    return;
  }

  // Récupération des en-têtes dynamiquement
  const headers = Object.keys(data[0]);

  const csvRows = [];
  // \uFEFF est le BOM (Byte Order Mark), indispensable pour forcer Excel à lire l'UTF-8
  csvRows.push("\uFEFF" + headers.join(";"));

  for (const row of data) {
    const values = headers.map((header) => {
      const value = row[header];
      // Éviter les "null" et échapper les guillemets existants
      const stringValue =
        value === null || value === undefined ? "" : String(value);
      return `"${stringValue.replace(/"/g, '""')}"`;
    });
    csvRows.push(values.join(";"));
  }

  const csvContent = csvRows.join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  // Déclenchement du téléchargement
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
