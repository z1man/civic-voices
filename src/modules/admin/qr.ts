import "server-only";
import { create } from "qrcode";

export type QrMatrix = {
  /** Modules per side (without the quiet zone). */
  size: number;
  /** SVG path covering every dark module (run-length encoded per row). */
  path: string;
};

/**
 * QR code for `text` as a compact SVG path. Error correction "M" survives a little ink smudging on
 * printed cards while keeping the code small enough to scan from across a classroom.
 */
export function qrMatrix(text: string): QrMatrix {
  const qr = create(text, { errorCorrectionLevel: "M" });
  const { size, data } = qr.modules;
  let path = "";
  for (let y = 0; y < size; y++) {
    let x = 0;
    while (x < size) {
      if (!data[y * size + x]) {
        x++;
        continue;
      }
      let run = 1;
      while (x + run < size && data[y * size + x + run]) run++;
      path += `M${x} ${y}h${run}v1h-${run}z`;
      x += run;
    }
  }
  return { size, path };
}
