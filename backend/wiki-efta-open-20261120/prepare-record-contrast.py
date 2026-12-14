"""Keep the legacy archive theme off source records with their own responsive stylesheet."""
from pathlib import Path
import sys

source, output = map(Path, sys.argv[1:])
text = source.read_text()
guard = "                !archiveHtml.includes('GROK_ARCHIVE_POLISH_V2') &&"
assert text.count(guard) == 1
text = text.replace(guard, guard + """
                !archiveHtml.includes('<main id="dossier-main">') &&""")
style = "function archiveEvidenceDossierStyleV2() {"
assert text.count(style) == 1
start = text.index(style)
end = text.index("    '</style>'", start)
rules = """
#dossier-main{color:#171717;overflow-wrap:anywhere}
#dossier-main a{color:#064f69;text-underline-offset:3px}
#dossier-main .access-links a{color:#fff;background:#064f69;border-radius:8px;padding:10px 16px}
#dossier-main a:focus-visible{outline:3px solid currentColor;outline-offset:3px}
#dossier-main .access-links a:focus-visible{outline-color:#087498}
#dossier-main .dossier-table{table-layout:fixed}
@media(prefers-color-scheme:dark){
  #dossier-main{color:#f4f0e6}
  #dossier-main a{color:#91deff}
  #dossier-main .dossier-kicker{color:#f4d68b}
  #dossier-main .access-links a{background:#96e0ff;color:#102332}
  #dossier-main .access-links a:focus-visible{outline-color:#96e0ff}
}
"""
text = text[:end] + "    `" + rules + "`,\n" + text[end:]
with output.open('x') as handle:
    handle.write(text)
