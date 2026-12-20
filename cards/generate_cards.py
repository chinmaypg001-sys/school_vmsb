#!/usr/bin/env python3
"""Generate QR code PNGs, Supabase import CSV, and a printable A4 HTML card sheet."""

import argparse
import csv
import html
import re
import secrets
from pathlib import Path

import qrcode

DEFAULT_BASE_URL = "https://yourapp.com/p.html?t="


def safe_slug(value: str) -> str:
    """Return a filesystem-safe slug for QR image filenames."""
    slug = re.sub(r"[^a-zA-Z0-9_-]+", "_", value.strip())
    return slug.strip("_") or "student"


def build_printable_html(cards: list[dict], school_name: str, out_html: Path) -> None:
    """Create a print-ready A4 HTML page containing all student QR cards."""
    card_blocks = []
    for c in cards:
        name = html.escape(c["name"])
        roll_no = html.escape(str(c["roll_no"]))
        class_label = html.escape(c.get("class_label") or f"Class {c['class_id']}")
        img_rel = html.escape(c["qr_rel_path"])
        card_blocks.append(
            f"""
            <article class="card">
              <div class="card-header">
                <div class="school">{html.escape(school_name)}</div>
                <div class="subtitle">Attendance &amp; Homework Card • हजेरी व गृहपाठ कार्ड</div>
              </div>
              <div class="card-body">
                <img class="qr" src="{img_rel}" alt="QR for {name}">
                <div class="info">
                  <div class="name">{name}</div>
                  <div class="meta">Roll No / हजेरी क्र.: <strong>{roll_no}</strong></div>
                  <div class="meta">Class / इयत्ता: <strong>{class_label}</strong></div>
                  <div class="hint">Scan with phone camera for daily homework.<br>गृहपाठासाठी मोबाईल कॅमेऱ्याने स्कॅन करा.</div>
                </div>
              </div>
            </article>
            """.strip()
        )

    page = f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Printable Student QR Cards</title>
  <style>
    * {{ box-sizing: border-box; }}
    body {{
      font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      margin: 0;
      padding: 16px;
      background: #f3f4f6;
      color: #111827;
    }}
    .toolbar {{
      max-width: 210mm;
      margin: 0 auto 16px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      background: #fff;
      padding: 12px 16px;
      border-radius: 10px;
      border: 1px solid #e5e7eb;
    }}
    .toolbar button {{
      background: #1d4ed8;
      color: #fff;
      border: none;
      padding: 10px 18px;
      border-radius: 8px;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
    }}
    .grid {{
      max-width: 210mm;
      margin: 0 auto;
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 12px;
    }}
    .card {{
      background: #fff;
      border: 1.5px dashed #9ca3af;
      border-radius: 10px;
      padding: 12px;
      break-inside: avoid;
      page-break-inside: avoid;
    }}
    .card-header {{
      border-bottom: 1px solid #e5e7eb;
      padding-bottom: 6px;
      margin-bottom: 10px;
    }}
    .school {{
      font-weight: 700;
      font-size: 14px;
      color: #1e3a8a;
    }}
    .subtitle {{
      font-size: 11px;
      color: #4b5563;
    }}
    .card-body {{
      display: flex;
      gap: 12px;
      align-items: center;
    }}
    .qr {{
      width: 110px;
      height: 110px;
      flex-shrink: 0;
      border: 1px solid #e5e7eb;
      border-radius: 6px;
    }}
    .info {{
      min-width: 0;
    }}
    .name {{
      font-size: 16px;
      font-weight: 700;
      margin-bottom: 4px;
      word-break: break-word;
    }}
    .meta {{
      font-size: 12px;
      margin-bottom: 3px;
      color: #374151;
    }}
    .hint {{
      margin-top: 6px;
      font-size: 10.5px;
      line-height: 1.35;
      color: #6b7280;
    }}
    @media print {{
      body {{ background: #fff; padding: 0; }}
      .toolbar {{ display: none; }}
      .grid {{ gap: 8px; }}
    }}
  </style>
</head>
<body>
  <div class="toolbar">
    <span><strong>{len(cards)}</strong> student QR cards ready to print (A4)</span>
    <button onclick="window.print()">Print / Save PDF</button>
  </div>
  <main class="grid">
    {"".join(card_blocks)}
  </main>
</body>
</html>
"""
    out_html.write_text(page, encoding="utf-8")


def main() -> None:
    script_dir = Path(__file__).resolve().parent
    parser = argparse.ArgumentParser(description="Generate student QR attendance/homework cards.")
    parser.add_argument("--base-url", default=DEFAULT_BASE_URL, help="Hosted p.html URL ending with ?t=")
    parser.add_argument("--input", default=str(script_dir / "students.csv"), help="Input CSV (name,roll_no,class_id)")
    parser.add_argument(
        "--output-csv",
        default=str(script_dir / "students_with_tokens.csv"),
        help="Output CSV to import into Supabase students table",
    )
    parser.add_argument("--qr-dir", default=str(script_dir / "qr_images"), help="Directory for QR PNG images")
    parser.add_argument(
        "--html-out",
        default=str(script_dir / "printable_cards.html"),
        help="Printable A4 HTML card sheet output path",
    )
    parser.add_argument("--school-name", default="Vidya Mandir Shinoli Budruk • विद्या मंदिर शिनोली बुद्रुक", help="School header on printed cards")
    args = parser.parse_args()

    in_path = Path(args.input)
    out_csv_path = Path(args.output_csv)
    qr_dir = Path(args.qr_dir)
    html_out = Path(args.html_out)

    if not in_path.exists():
        raise FileNotFoundError(f"Input CSV not found: {in_path}")

    qr_dir.mkdir(parents=True, exist_ok=True)

    rows_for_supabase = []
    cards_for_html = []
    seen_tokens: set[str] = set()

    with in_path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        required = {"name", "roll_no", "class_id"}
        if not reader.fieldnames or not required.issubset(set(reader.fieldnames)):
            raise ValueError(f"CSV must contain columns: {', '.join(sorted(required))}")

        for r in reader:
            name = (r["name"] or "").strip()
            roll_no = (r["roll_no"] or "").strip()
            class_id = (r["class_id"] or "").strip()
            if not name or not roll_no or not class_id:
                continue

            token = secrets.token_urlsafe(9)
            while token in seen_tokens:
                token = secrets.token_urlsafe(9)
            seen_tokens.add(token)

            qr_filename = f"qr_c{safe_slug(class_id)}_r{safe_slug(roll_no)}_{safe_slug(name)}.png"
            qr_path = qr_dir / qr_filename
            qr_img = qrcode.make(args.base_url + token)
            qr_img.save(qr_path)

            rows_for_supabase.append(
                {
                    "token": token,
                    "name": name,
                    "roll_no": roll_no,
                    "class_id": class_id,
                }
            )
            cards_for_html.append(
                {
                    "name": name,
                    "roll_no": roll_no,
                    "class_id": class_id,
                    "class_label": (r.get("class_name") or "").strip(),
                    "qr_rel_path": f"{qr_dir.name}/{qr_filename}",
                }
            )

    if not rows_for_supabase:
        raise ValueError("No valid student rows found in input CSV.")

    with out_csv_path.open("w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=["token", "name", "roll_no", "class_id"])
        writer.writeheader()
        writer.writerows(rows_for_supabase)

    build_printable_html(cards_for_html, args.school_name, html_out)
    print(f"Generated {len(rows_for_supabase)} QR cards in {qr_dir}")
    print(f"Supabase import CSV: {out_csv_path}")
    print(f"Printable card sheet: {html_out}")


if __name__ == "__main__":
    main()
