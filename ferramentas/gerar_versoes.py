"""Gera os dados multi-versao do app (web/data/versoes.js e web/data/v/<id>/l01..l66.js)
a partir dos arquivos VPL oficiais do eBible.org, mantendo a Almeida original 100% intacta.

Uso: python -I ferramentas/gerar_versoes.py
"""
import json
import os
import re
import sys

sys.stdout.reconfigure(encoding="utf-8")

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EBIBLE = os.path.join(BASE, "ferramentas", "dados_extraidos", "ebible")
OUT_DATA = os.path.join(BASE, "web", "data")
OUT_V = os.path.join(OUT_DATA, "v")

VPL_BOOKS = [
    "GEN", "EXO", "LEV", "NUM", "DEU", "JOS", "JDG", "RUT", "1SA", "2SA", "1KI", "2KI", "1CH", "2CH", "EZR", "NEH",
    "EST", "JOB", "PSA", "PRO", "ECC", "SOL", "ISA", "JER", "LAM", "EZE", "DAN", "HOS", "JOE", "AMO", "OBA", "JON",
    "MIC", "NAH", "HAB", "ZEP", "HAG", "ZEC", "MAL", "MAT", "MAR", "LUK", "JOH", "ACT", "ROM", "1CO", "2CO", "GAL",
    "EPH", "PHI", "COL", "1TH", "2TH", "1TI", "2TI", "TIT", "PHM", "HEB", "JAM", "1PE", "2PE", "1JO", "2JO", "3JO",
    "JUD", "REV"
]
BOOK_IDX = {code: i for i, code in enumerate(VPL_BOOKS)}

# Catalogo completo (Almeida original do PDF + 8 traducoes oficiais abertas/dominio publico do eBible.org)
VERSOES = [
    {"id": "almeida", "sigla": "Almeida", "nome": "Almeida Revista e Corrigida (1914)", "idioma": "pt",
     "licenca": "Edição do PDF do usuário (Almeida 1914 revisada)", "padrao": True},
    {"id": "blt", "sigla": "BLT", "nome": "Bíblia Livre (2018)", "idioma": "pt",
     "licenca": "CC BY 3.0 · eBible.org (porbr2018)", "vpl": "porbr2018_vpl.txt"},
    {"id": "onbv", "sigla": "ONBV", "nome": "Nova Bíblia Viva (2007)", "idioma": "pt",
     "licenca": "Biblica® Open · CC BY-SA 4.0 · eBible.org (poronbv)", "vpl": "poronbv_vpl.txt"},
    {"id": "kjv", "sigla": "KJV", "nome": "King James Version (1769)", "idioma": "en",
     "licenca": "Public Domain · eBible.org (eng-kjv2006)", "vpl": "eng-kjv2006_vpl.txt"},
    {"id": "bsb", "sigla": "BSB", "nome": "Berean Standard Bible", "idioma": "en",
     "licenca": "Public Domain (CC0) · eBible.org (engbsb)", "vpl": "engbsb_vpl.txt"},
    {"id": "web", "sigla": "WEB", "nome": "World English Bible", "idioma": "en",
     "licenca": "Public Domain · eBible.org (engwebp)", "vpl": "engwebp_vpl.txt"},
    {"id": "asv", "sigla": "ASV", "nome": "American Standard Version (1901)", "idioma": "en",
     "licenca": "Public Domain · eBible.org (eng-asv)", "vpl": "eng-asv_vpl.txt"},
    {"id": "ylt", "sigla": "YLT98", "nome": "Young's Literal Translation (1898)", "idioma": "en",
     "licenca": "Public Domain · eBible.org (engylt)", "vpl": "engylt_vpl.txt"},
    {"id": "rv", "sigla": "RV", "nome": "Revised Version (1885)", "idioma": "en",
     "licenca": "Public Domain · eBible.org (eng-rv)", "vpl": "eng-rv_vpl.txt"},
]

# Confere contagem de capitulos usando biblia_completa.json (Almeida original)
almeida = json.load(open(os.path.join(BASE, "ferramentas", "dados_extraidos", "biblia_completa.json"), encoding="utf-8"))["books"]
EXPECTED_CHAPS = [len(b["chapters"]) for b in almeida]
assert len(EXPECTED_CHAPS) == 66 and sum(EXPECTED_CHAPS) == 1189

LINE_RE = re.compile(r"^(\S+)\s+(\d+):(\d+)\s*(.*)$")

for ver in VERSOES:
    if ver.get("padrao"):
        continue
    vid = ver["id"]
    vpl_path = os.path.join(EBIBLE, ver["vpl"])
    books = {bi: {} for bi in range(66)}
    total_v = 0
    skipped_empty = 0

    with open(vpl_path, encoding="utf-8-sig") as f:
        for lineno, raw in enumerate(f, 1):
            line = raw.rstrip("\r\n")
            if not line.strip():
                continue
            m = LINE_RE.match(line)
            if not m:
                raise SystemExit(f"[{vid}] linha invalida {lineno}: {line[:80]!r}")
            code, ch_s, vs_s, text = m.groups()
            if code not in BOOK_IDX:
                continue  # ignora deuterocanonicos se houver
            bi = BOOK_IDX[code]
            ch = int(ch_s)
            vs = int(vs_s)
            txt = text.strip()
            if not txt:
                skipped_empty += 1
                continue
            ch_map = books[bi].setdefault(ch, {})
            if vs in ch_map:
                raise SystemExit(f"[{vid}] versiculo duplicado {code} {ch}:{vs}")
            ch_map[vs] = txt
            total_v += 1

    # Valida 66 livros, 1189 capitulos e ordem estrita dos versiculos
    ver_dir = os.path.join(OUT_V, vid)
    os.makedirs(ver_dir, exist_ok=True)
    total_chaps = 0
    for bi in range(66):
        ch_nums = sorted(books[bi].keys())
        expected = list(range(1, EXPECTED_CHAPS[bi] + 1))
        if ch_nums != expected:
            raise SystemExit(f"[{vid}] capitulos divergentes em {VPL_BOOKS[bi]}: got {len(ch_nums)} vs {EXPECTED_CHAPS[bi]}")
        total_chaps += len(ch_nums)
        caps_out = []
        for c in expected:
            vs_sorted = sorted(books[bi][c].keys())
            assert vs_sorted == sorted(set(vs_sorted)) and len(vs_sorted) > 0, (vid, VPL_BOOKS[bi], c)
            caps_out.append([[v, books[bi][c][v]] for v in vs_sorted])
        fn = os.path.join(ver_dir, f"l{bi + 1:02d}.js")
        with open(fn, "w", encoding="utf-8", newline="\n") as out:
            out.write(f"window.__livroV({json.dumps(vid)},{bi},{json.dumps(caps_out, ensure_ascii=False, separators=(',', ':'))});\n")

    assert total_chaps == 1189
    print(f"OK {vid:5s} ({ver['sigla']:5s}) | 66 livros | {total_chaps} caps | {total_v} versiculos (vazios omitidos: {skipped_empty})")

# Salva catalogo publico de versoes (sem campo interno 'vpl')
pub = [{k: v for k, v in x.items() if k != "vpl"} for x in VERSOES]
with open(os.path.join(OUT_DATA, "versoes.js"), "w", encoding="utf-8", newline="\n") as f:
    f.write("window.VERSOES=" + json.dumps(pub, ensure_ascii=False, separators=(",", ":")) + ";\n")
print("versoes.js gerado com", len(pub), "traducoes.")
