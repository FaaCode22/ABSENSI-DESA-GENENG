import fs from "node:fs";
import path from "node:path";
import pdfmake from "pdfmake";

// Font didaftarkan sekali (Roboto bawaan pdfmake).
let fontTerdaftar = false;
function siapkanFont() {
  if (fontTerdaftar) return;
  const dasar = path.join(process.cwd(), "node_modules", "pdfmake", "fonts", "Roboto");
  pdfmake.addFonts({
    Roboto: {
      normal: path.join(dasar, "Roboto-Regular.ttf"),
      bold: path.join(dasar, "Roboto-Medium.ttf"),
      italics: path.join(dasar, "Roboto-Italic.ttf"),
      bolditalics: path.join(dasar, "Roboto-MediumItalic.ttf"),
    },
  });
  fontTerdaftar = true;
}

export async function renderPdf(docDefinition: { content: unknown[] } & Record<string, unknown>): Promise<Buffer> {
  siapkanFont();
  const dokumen = pdfmake.createPdf(docDefinition as unknown as Parameters<typeof pdfmake.createPdf>[0]);
  return dokumen.getBuffer();
}

// Logo desa sebagai data URI (JPEG/PNG didukung langsung).
export function logoDataUri(): string | null {
  const lokasi = path.join(process.cwd(), "public", "images", "logo.png");
  try {
    return `data:image/png;base64,${fs.readFileSync(lokasi).toString("base64")}`;
  } catch {
    return null;
  }
}
