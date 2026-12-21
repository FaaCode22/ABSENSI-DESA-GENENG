// Deteksi tipe berkas dari magic bytes (murni, bisa diuji tanpa server).

const MAGIC: Record<string, string[][]> = {
  "application/pdf": [["25", "50", "44", "46"]],                       // %PDF
  "image/jpeg": [["ff", "d8", "ff"]],                                   // 0xFFD8FF
  "image/png": [["89", "50", "4e", "47", "0d", "0a", "1a", "0a"]],      // PNG signature
};

export function mimeDariBuffer(buf: Buffer): string | null {
  const hex = buf.subarray(0, 16).toString("hex");
  for (const [mime, pola] of Object.entries(MAGIC)) {
    for (const p of pola) {
      if (p.every((byteHex, i) => hex.startsWith(byteHex, i * 2))) return mime;
    }
  }
  return null;
}

export const EKSTENSI_MIME: Record<string, string> = { "application/pdf": "pdf", "image/png": "png", "image/jpeg": "jpg" };
