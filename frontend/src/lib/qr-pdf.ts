import { jsPDF } from "jspdf";

export type PdfStudentCard = {
  name: string;
  roll_no: number;
  class_name: string;
  token: string;
  qrDataUrl: string;
  photo_data?: string | null;
  parent_name?: string | null;
  phone?: string | null;
  dob?: string | null;
  blood_group?: string | null;
  address?: string | null;
  extra_info?: string | null;
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return (
    parts
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "ST"
  );
}

async function renderCardToPng(card: PdfStudentCard, schoolName: string): Promise<string> {
  // 92mm x 74mm at ~300 DPI -> 1086 x 874 px (2 cols x 3 rows = 6 cards per A4 page)
  const w = 1086;
  const h = 874;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  // White card background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);

  // Outer dashed cut guide
  ctx.save();
  ctx.strokeStyle = "#9aa39c";
  ctx.lineWidth = 4;
  ctx.setLineDash([14, 10]);
  ctx.strokeRect(4, 4, w - 8, h - 8);
  ctx.restore();

  // Green header bar
  ctx.fillStyle = "#227a4b";
  ctx.fillRect(4, 4, w - 8, 106);

  ctx.fillStyle = "#ffffff";
  ctx.font = '800 31px "Nunito", "Noto Sans Devanagari", system-ui, sans-serif';
  ctx.textBaseline = "middle";
  ctx.fillText(schoolName, 32, 57, 700);

  ctx.font = '700 26px "Nunito", "Noto Sans Devanagari", system-ui, sans-serif';
  ctx.textAlign = "right";
  ctx.fillText(card.class_name, w - 32, 57, 290);
  ctx.textAlign = "left";

  // LEFT SIDE: Clear Child Photo (passport proportion)
  const photoX = 32;
  const photoY = 142;
  const photoW = 246;
  const photoH = 292;

  if (card.photo_data) {
    try {
      const photoImg = await loadImage(card.photo_data);
      const targetRatio = photoW / photoH;
      const imgRatio = photoImg.width / photoImg.height;
      let sx = 0;
      let sy = 0;
      let sw = photoImg.width;
      let sh = photoImg.height;
      if (imgRatio > targetRatio) {
        sw = photoImg.height * targetRatio;
        sx = (photoImg.width - sw) / 2;
      } else {
        sh = photoImg.width / targetRatio;
        sy = (photoImg.height - sh) / 2;
      }
      ctx.drawImage(photoImg, sx, sy, sw, sh, photoX, photoY, photoW, photoH);
    } catch {
      ctx.fillStyle = "#e6f4ec";
      ctx.fillRect(photoX, photoY, photoW, photoH);
    }
  } else {
    ctx.fillStyle = "#e6f4ec";
    ctx.fillRect(photoX, photoY, photoW, photoH);
    ctx.fillStyle = "#185c37";
    ctx.font = '800 78px "Nunito", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(getInitials(card.name), photoX + photoW / 2, photoY + photoH / 2);
    ctx.textAlign = "left";
  }
  ctx.strokeStyle = "#227a4b";
  ctx.lineWidth = 4;
  ctx.strokeRect(photoX, photoY, photoW, photoH);

  // RIGHT SIDE: Crisp QR Code + Token
  const qrSize = 256;
  const qrX = w - qrSize - 32;
  const qrY = 142;
  const qrImg = await loadImage(card.qrDataUrl);
  ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
  ctx.strokeStyle = "#e7e2d3";
  ctx.lineWidth = 3;
  ctx.strokeRect(qrX, qrY, qrSize, qrSize);

  ctx.fillStyle = "#5c6b61";
  ctx.font = '600 20px monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText(card.token, qrX + qrSize / 2, qrY + qrSize + 12, qrSize);
  ctx.textAlign = "left";

  // MIDDLE: Safe Printed Info ONLY (no home address, parent phone, DOB, or blood group on lost cards)
  const midX = photoX + photoW + 28;
  const midW = qrX - midX - 24;

  ctx.fillStyle = "#1f2e25";
  ctx.font = '800 40px "Nunito", "Noto Sans Devanagari", system-ui, sans-serif';
  ctx.textBaseline = "top";
  const nameLines = wrapText(ctx, card.name, midW, 2);
  nameLines.forEach((line, i) => {
    ctx.fillText(line, midX, 148 + i * 48, midW);
  });

  let curY = 148 + nameLines.length * 48 + 18;

  ctx.fillStyle = "#185c37";
  ctx.font = '800 30px "Nunito", "Noto Sans Devanagari", system-ui, sans-serif';
  ctx.fillText(`Roll No: ${card.roll_no}`, midX, curY, midW);
  curY += 42;

  ctx.fillStyle = "#334239";
  ctx.font = '700 26px "Nunito", "Noto Sans Devanagari", system-ui, sans-serif';
  ctx.fillText(`Class: ${card.class_name}`, midX, curY, midW);
  curY += 44;

  ctx.fillStyle = "#5c6b61";
  ctx.font = '600 22px "Nunito", "Noto Sans Devanagari", system-ui, sans-serif';
  const safeNoteLines = wrapText(ctx, `If found, please return to ${schoolName}.`, midW, 2);
  for (const line of safeNoteLines) {
    if (curY > h - 100) break;
    ctx.fillText(line, midX, curY, midW);
    curY += 30;
  }

  // Footer instruction
  ctx.fillStyle = "#f4f6f3";
  ctx.fillRect(4, h - 66, w - 8, 62);
  ctx.fillStyle = "#48574d";
  ctx.font = '700 22px "Nunito", "Noto Sans Devanagari", system-ui, sans-serif';
  ctx.textBaseline = "middle";
  ctx.fillText(
    "Scan QR with phone camera for homework • गृहपाठासाठी कॅमेऱ्याने स्कॅन करा",
    32,
    h - 35,
    w - 64
  );

  return canvas.toDataURL("image/png");
}

/**
 * Generate a printable A4 PDF (2 columns x 3 rows = 6 ID cards per page)
 * with Child Photo on the left, Student Info in the middle, and QR Code on the right.
 */
export async function downloadQrCardsPdf(
  cards: PdfStudentCard[],
  schoolName: string,
  filename = "student_qr_cards.pdf"
): Promise<void> {
  if (!cards.length) return;

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = 210;
  const marginX = 10;
  const marginY = 10;
  const colGap = 6;
  const rowGap = 10;
  const cols = 2;
  const rowsPerPage = 3;
  const cardsPerPage = cols * rowsPerPage;

  const cardW = (pageWidth - marginX * 2 - colGap) / cols; // 92mm
  const cardH = 74;

  for (let index = 0; index < cards.length; index++) {
    if (index > 0 && index % cardsPerPage === 0) {
      doc.addPage();
    }
    const posInPage = index % cardsPerPage;
    const col = posInPage % cols;
    const row = Math.floor(posInPage / cols);

    const x = marginX + col * (cardW + colGap);
    const y = marginY + row * (cardH + rowGap);

    const cardPng = await renderCardToPng(cards[index]!, schoolName);
    doc.addImage(cardPng, "PNG", x, y, cardW, cardH);
  }

  doc.save(filename);
}
