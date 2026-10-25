#!/usr/bin/env python3
"""
render_schema.py - Render Mermaid ERD schemas to HTML and standalone SVG.

Completely offline and self-contained:
- No Kroki API / external network calls.
- No mmdc (Mermaid CLI) / headless browser required.

Outputs:
  - .html : Interactive responsive viewer with Mermaid.js, SVG export, and Print-to-PDF.
  - .svg  : Pure-Python vector graphic ERD with tables, columns, key badges, and relations.

Usage:
    python render_schema.py [options]

Examples:
    # Generate both HTML and SVG:
    python render_schema.py --format all

    # Generate only SVG:
    python render_schema.py --format svg

    # Generate only HTML:
    python render_schema.py --format html

    # Custom input/output paths:
    python render_schema.py --input er_schema.mermaid --output schema.svg --format svg
"""

import argparse
import html
import re
import sys
from pathlib import Path


def parse_mermaid_er(text: str):
    """Parse entities, fields, and relationships from Mermaid erDiagram markup."""
    entities = {}
    current_entity = None
    current_fields = []
    rels = []

    rel_regex = re.compile(
        r"^([a-zA-Z0-9_]+)\s+([\|o\}\{\.\-]+)\s+([a-zA-Z0-9_]+)(?:\s*:\s*\"([^\"]*)\")?$"
    )
    entity_header_regex = re.compile(r"^([a-zA-Z0-9_]+)\s*\{\s*$")

    for raw_line in text.splitlines():
        line = raw_line.strip()
        if not line or line == "erDiagram":
            continue

        if current_entity:
            if line == "}":
                entities[current_entity] = current_fields
                current_entity = None
                current_fields = []
            else:
                parts = line.split(maxsplit=2)
                ftype = parts[0] if len(parts) > 0 else ""
                fname = parts[1] if len(parts) > 1 else ""
                rest = parts[2] if len(parts) > 2 else ""
                comment = ""
                if '"' in rest:
                    cm = re.search(r"\"([^\"]*)\"", rest)
                    if cm:
                        comment = cm.group(1)
                    keys = [k for k in rest.split('"')[0].split() if k]
                else:
                    keys = rest.split()
                current_fields.append(
                    {"type": ftype, "name": fname, "keys": keys, "comment": comment}
                )
            continue

        em = entity_header_regex.match(line)
        if em:
            current_entity = em.group(1)
            current_fields = []
            continue

        rm = rel_regex.match(line)
        if rm:
            rels.append(
                {
                    "from": rm.group(1),
                    "cardinality": rm.group(2),
                    "to": rm.group(3),
                    "label": rm.group(4) or "",
                }
            )

    return entities, rels


def generate_svg(entities: dict, rels: list, title: str = "Nutridex ERD Schema") -> str:
    """Generate a clean, standalone, dark-themed SVG diagram directly from parsed entities and relations."""
    box_width = 320
    header_height = 38
    row_height = 26
    padding = 12

    # Layout entity boxes in 3 columns for balanced visual readability
    column_map = {
        "user": (0, 0),
        "target": (0, 1),
        "weight": (0, 2),
        "logged_foods": (1, 0),
        "logged_food": (1, 1),
        "food": (2, 0),
        "food_fts": (2, 1),
    }

    col_x = [60, 480, 900]
    col_y_cursors = [90, 90, 90]
    gap_y = 45

    layout = {}
    for entity_name, fields in entities.items():
        col_idx, _ = column_map.get(entity_name, (0, 0))
        x = col_x[col_idx]
        y = col_y_cursors[col_idx]
        box_height = header_height + (len(fields) * row_height) + padding
        layout[entity_name] = {
            "x": x,
            "y": y,
            "w": box_width,
            "h": box_height,
            "fields": fields,
        }
        col_y_cursors[col_idx] += box_height + gap_y

    svg_width = 1280
    svg_height = max(col_y_cursors) + 40

    svg_parts = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {svg_width} {svg_height}" '
        f'width="{svg_width}" height="{svg_height}" style="background-color: #0b1120;">',
        "<defs>",
        '  <marker id="dot" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6">',
        '    <circle cx="5" cy="5" r="3.5" fill="#10b981" />',
        "  </marker>",
        '  <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">',
        '    <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#10b981" />',
        "  </marker>",
        '  <filter id="shadow" x="-5%" y="-5%" width="110%" height="110%">',
        '    <feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="#000000" flood-opacity="0.4"/>',
        "  </filter>",
        "</defs>",
        "",
        "<!-- Title Header -->",
        f'<text x="60" y="50" fill="#f8fafc" font-size="22px" font-weight="bold" font-family="sans-serif">{html.escape(title)}</text>',
        "",
        "<!-- Relationship Lines -->",
    ]

    for rel in rels:
        src = layout.get(rel["from"])
        dst = layout.get(rel["to"])
        if not src or not dst:
            continue

        # Calculate best connection points
        if src["x"] < dst["x"]:
            x1 = src["x"] + src["w"]
            y1 = src["y"] + (header_height / 2) + 20
            x2 = dst["x"]
            y2 = dst["y"] + (header_height / 2) + 20
            cx1 = x1 + abs(x2 - x1) * 0.4
            cy1 = y1
            cx2 = x2 - abs(x2 - x1) * 0.4
            cy2 = y2
        elif src["x"] > dst["x"]:
            x1 = src["x"]
            y1 = src["y"] + (header_height / 2) + 20
            x2 = dst["x"] + dst["w"]
            y2 = dst["y"] + (header_height / 2) + 20
            cx1 = x1 - abs(x1 - x2) * 0.4
            cy1 = y1
            cx2 = x2 + abs(x1 - x2) * 0.4
            cy2 = y2
        else:
            # Same column
            x1 = src["x"] + (src["w"] / 2)
            y1 = src["y"] + src["h"]
            x2 = dst["x"] + (dst["w"] / 2)
            y2 = dst["y"]
            cx1 = x1
            cy1 = y1 + (y2 - y1) * 0.5
            cx2 = x2
            cy2 = y2 - (y2 - y1) * 0.5

        path_d = f"M {x1:.1f} {y1:.1f} C {cx1:.1f} {cy1:.1f}, {cx2:.1f} {cy2:.1f}, {x2:.1f} {y2:.1f}"
        svg_parts.append(
            f'<path d="{path_d}" fill="none" stroke="#10b981" stroke-width="2" '
            f'stroke-dasharray="none" marker-start="url(#dot)" marker-end="url(#arrow)" />'
        )

        # Relationship label badge
        if rel["label"]:
            mid_x = (x1 + x2) / 2
            mid_y = (y1 + y2) / 2
            lbl = html.escape(rel["label"])
            badge_w = len(lbl) * 6.5 + 16
            svg_parts.append(
                f'<g transform="translate({mid_x - badge_w / 2:.1f}, {mid_y - 11:.1f})">'
                f'<rect width="{badge_w:.1f}" height="20" rx="4" fill="#0f172a" stroke="#334155" stroke-width="1"/>'
                f'<text x="{badge_w / 2:.1f}" y="14" fill="#cbd5e1" font-size="10.5px" font-family="sans-serif" text-anchor="middle">{lbl}</text>'
                f"</g>"
            )

    svg_parts.append("\n<!-- Entity Tables -->")

    for entity_name, box in layout.items():
        x = box["x"]
        y = box["y"]
        w = box["w"]
        h = box["h"]
        fields = box["fields"]

        # Table container
        svg_parts.append(f'<g id="entity_{entity_name}" filter="url(#shadow)">')
        # Main box
        svg_parts.append(
            f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="8" ry="8" fill="#1e293b" stroke="#334155" stroke-width="1.5"/>'
        )
        # Header box
        header_fill = "#0d9488" if entity_name == "user" else "#0f766e"
        svg_parts.append(
            f'<path d="M {x} {y + 8} Q {x} {y} {x + 8} {y} L {x + w - 8} {y} Q {x + w} {y} {x + w} {y + 8} L {x + w} {y + header_height} L {x} {y + header_height} Z" fill="{header_fill}"/>'
        )
        # Header text
        svg_parts.append(
            f'<text x="{x + 16}" y="{y + 24}" fill="#ffffff" font-size="15px" font-weight="700" font-family="sans-serif">{entity_name}</text>'
        )

        # Fields
        cur_y = y + header_height + 18
        for i, f in enumerate(fields):
            # Alternating subtle row striping
            if i % 2 == 1:
                svg_parts.append(
                    f'<rect x="{x + 1}" y="{cur_y - 14}" width="{w - 2}" height="{row_height}" fill="#0f172a" fill-opacity="0.25"/>'
                )

            # Field type
            ftype = html.escape(f["type"])
            svg_parts.append(
                f'<text x="{x + 16}" y="{cur_y}" fill="#38bdf8" font-size="12px" font-family="monospace">{ftype}</text>'
            )

            # Field name
            fname = html.escape(f["name"])
            svg_parts.append(
                f'<text x="{x + 90}" y="{cur_y}" fill="#e2e8f0" font-size="12.5px" font-weight="500" font-family="sans-serif">{fname}</text>'
            )

            # Badges (PK, FK, UK)
            badge_x = x + w - 16
            for k in reversed(f["keys"]):
                k_clean = k.upper()
                badge_w = 26
                badge_x -= badge_w
                badge_color = (
                    "#f59e0b"
                    if "PK" in k_clean
                    else ("#818cf8" if "FK" in k_clean else "#34d399")
                )
                svg_parts.append(
                    f'<rect x="{badge_x}" y="{cur_y - 11}" width="{badge_w}" height="15" rx="3" '
                    f'fill="{badge_color}" fill-opacity="0.18" stroke="{badge_color}" stroke-width="0.8"/>'
                )
                svg_parts.append(
                    f'<text x="{badge_x + badge_w / 2}" y="{cur_y}" fill="{badge_color}" font-size="9.5px" '
                    f'font-weight="bold" font-family="sans-serif" text-anchor="middle">{html.escape(k_clean)}</text>'
                )
                badge_x -= 6

            cur_y += row_height

        svg_parts.append("</g>")

    svg_parts.append("</svg>")
    return "\n".join(svg_parts)


def generate_html_documentation(
    mermaid_code: str,
    svg_content: str,
    output_path: Path,
    title: str = "Nutridex ERD Documentation",
):
    """Generate a responsive HTML document with Mermaid.js, instant SVG download, and Print-to-PDF."""
    escaped_svg = (
        svg_content.replace("\\", "\\\\").replace("`", "\\`").replace("${", "\\${")
    )

    html_content = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{html.escape(title)}</title>
  <script src="https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js"></script>
  <style>
    :root {{
      --primary: #10b981;
      --primary-dark: #059669;
      --bg: #090d16;
      --card-bg: #111827;
      --text: #f9fafb;
      --text-muted: #9ca3af;
      --border: #1f2937;
    }}
    * {{ box-sizing: border-box; }}
    body {{
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background-color: var(--bg);
      color: var(--text);
      margin: 0;
      padding: 2rem 1.5rem;
      line-height: 1.5;
    }}
    .container {{
      max-width: 1320px;
      margin: 0 auto;
    }}
    header {{
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
      margin-bottom: 2rem;
      border-bottom: 1px solid var(--border);
      padding-bottom: 1.25rem;
    }}
    h1 {{
      margin: 0 0 0.25rem 0;
      color: var(--primary);
      font-size: 1.75rem;
    }}
    .subtitle {{
      color: var(--text-muted);
      margin: 0;
      font-size: 0.95rem;
    }}
    .actions {{
      display: flex;
      gap: 0.75rem;
    }}
    .btn {{
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      background: var(--primary);
      color: #000;
      border: none;
      padding: 0.55rem 1.1rem;
      font-weight: 600;
      font-size: 0.9rem;
      border-radius: 6px;
      cursor: pointer;
      text-decoration: none;
      transition: background 0.15s ease;
    }}
    .btn:hover {{
      background: var(--primary-dark);
      color: #fff;
    }}
    .btn-secondary {{
      background: #1f2937;
      color: #e5e7eb;
      border: 1px solid #374151;
    }}
    .btn-secondary:hover {{
      background: #374151;
      color: #fff;
    }}
    .card {{
      background: var(--card-bg);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 1.5rem;
      margin-bottom: 2rem;
      box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.3);
      overflow-x: auto;
    }}
    .card-header {{
      font-weight: 600;
      margin-bottom: 1rem;
      color: #e5e7eb;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }}
    .mermaid {{
      display: flex;
      justify-content: center;
      padding: 1rem 0;
    }}
    @media print {{
      body {{
        background: #fff;
        color: #000;
        padding: 0;
      }}
      .card {{
        border: none;
        box-shadow: none;
        background: transparent;
      }}
      .actions, .card-header {{
        display: none !important;
      }}
    }}
  </style>
</head>
<body>
  <div class="container">
    <header>
      <div>
        <h1>{html.escape(title)}</h1>
        <p class="subtitle">Entity-Relationship Diagram & Database Specification for Nutridex</p>
      </div>
      <div class="actions">
        <button class="btn btn-secondary" onclick="downloadCurrentSvg()">⬇ Download SVG</button>
        <button class="btn" onclick="window.print()">🖨 Print / PDF</button>
      </div>
    </header>

    <div class="card">
      <div class="card-header">
        <span>Visual Schema Diagram</span>
        <span style="font-size: 0.8rem; color: var(--text-muted);">Rendered client-side via Mermaid.js</span>
      </div>
      <div class="mermaid" id="mermaid-diagram">
{mermaid_code}
      </div>
    </div>
  </div>

  <script>
    mermaid.initialize({{
      startOnLoad: true,
      theme: 'dark',
      securityLevel: 'loose',
      er: {{
        useMaxWidth: true
      }}
    }});

    function downloadCurrentSvg() {{
      const svgEl = document.querySelector('#mermaid-diagram svg');
      let svgData = '';
      if (svgEl) {{
        svgData = new XMLSerializer().serializeToString(svgEl);
      }} else {{
        svgData = `{escaped_svg}`;
      }}
      const blob = new Blob([svgData], {{ type: 'image/svg+xml;charset=utf-8' }});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'er_schema.svg';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }}
  </script>
</body>
</html>
"""
    output_path.write_text(html_content, encoding="utf-8")
    print(f"[✓] Generated HTML documentation: {output_path}")


def main():
    parser = argparse.ArgumentParser(
        description="Render Mermaid ER diagram to HTML and SVG without Kroki or mmdc."
    )
    parser.add_argument(
        "--input",
        "-i",
        default="er_schema.mermaid",
        help="Path to input .mermaid file (default: er_schema.mermaid)",
    )
    parser.add_argument(
        "--output",
        "-o",
        default=None,
        help="Optional custom output path. If omitted, uses <input_stem>.<format>",
    )
    parser.add_argument(
        "--format",
        "-f",
        choices=["html", "svg", "all"],
        default="all",
        help="Target output format: 'html', 'svg', or 'all' (default: all)",
    )

    args = parser.parse_args()

    # Resolve input path
    script_dir = Path(__file__).resolve().parent
    input_path = Path(args.input)
    if not input_path.is_absolute():
        input_path = script_dir / input_path

    if not input_path.exists():
        print(f"[!] Error: Input file not found: {input_path}")
        sys.exit(1)

    mermaid_code = input_path.read_text(encoding="utf-8")
    entities, rels = parse_mermaid_er(mermaid_code)

    svg_content = generate_svg(entities, rels, title="Nutridex ERD Schema")

    # Generate requested formats
    if args.format in ["svg", "all"]:
        if args.output and args.format == "svg":
            out_svg = Path(args.output)
            if not out_svg.is_absolute():
                out_svg = script_dir / out_svg
        else:
            out_svg = input_path.with_suffix(".svg")
        out_svg.write_text(svg_content, encoding="utf-8")
        print(f"[✓] Generated standalone SVG: {out_svg}")

    if args.format in ["html", "all"]:
        if args.output and args.format == "html":
            out_html = Path(args.output)
            if not out_html.is_absolute():
                out_html = script_dir / out_html
        else:
            out_html = input_path.with_suffix(".html")
        generate_html_documentation(mermaid_code, svg_content, out_html)


if __name__ == "__main__":
    main()
