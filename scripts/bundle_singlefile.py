"""
Empacotador Single-File Offline-First para a rota dedicada /grupo-vip-b/
Lê C:\spe-landing\grupo-vip-b\{index.html, style.css, app.js} e gera
C:\spe-landing\dist\grupo-vip-b\index.html totalmente autocontido (CSS + JS inline),
ideal para upload direto em qualquer servidor Apache/WordPress/Nginx/CDN.
"""

from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent.parent
SRC_DIR = ROOT / "grupo-vip-b"
OUT_FILE = ROOT / "dist" / "grupo-vip-b" / "index.html"


def build_singlefile() -> Path:
    html = (SRC_DIR / "index.html").read_text(encoding="utf-8")
    css = (SRC_DIR / "style.css").read_text(encoding="utf-8")
    js = (SRC_DIR / "app.js").read_text(encoding="utf-8")

    html = re.sub(
        r'<link\s+rel=["\']stylesheet["\']\s+href=["\']style\.css["\']\s*/?>',
        lambda _: f"<style>\n{css}\n</style>",
        html,
        count=1,
    )

    html = re.sub(
        r'<script\s+src=["\']app\.js["\']\s*></script>',
        lambda _: f"<script>\n{js}\n</script>",
        html,
        count=1,
    )

    OUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    OUT_FILE.write_text(html, encoding="utf-8")
    return OUT_FILE


if __name__ == "__main__":
    out = build_singlefile()
    size_kb = out.stat().st_size / 1024
    print(f"[OK] Bundle single-file gerado em: {out} ({size_kb:.1f} KB)")
