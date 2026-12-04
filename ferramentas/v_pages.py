"""Por pagina: caracteres do corpo do PDF (>= 8,5 pt, sem cabecalho) x texto que o extrator atribuiu a pagina;
e total atribuido x texto final do app (juncao de linhas nao pode perder nem criar letras)."""
import collections, json, re, sys
import pymupdf
sys.stdout.reconfigure(encoding="utf-8")
doc = pymupdf.open("83800_por.pdf")
A = json.load(open("rep/texto_por_pagina.json", encoding="utf-8"))
B = json.load(open("bible.json", encoding="utf-8"))["books"]
IGN = set(" \xa0  \xad-0123456789")
def cnt(t): return collections.Counter(c for c in re.sub(r"</?i>", "", t).replace("ﬁ","fi").replace("ﬂ","fl").lower() if c not in IGN)
ruins = []
tot_as = collections.Counter()
for pn in range(8, 1935):
    c = collections.Counter()
    for b in doc[pn].get_text("rawdict")["blocks"]:
        for l in b.get("lines", []):
            for s in l["spans"]:
                if s["size"] < 8.5 or (s["size"] < 10 and s["origin"][1] < 40) or "BoldItali" in s["font"]: continue
                t = "".join(ch["c"] for ch in s["chars"])
                if re.fullmatch(r"\s*(CAPÍTULO|SALMO) \d+\s*", t): continue
                c += cnt(t)
    a = collections.Counter()
    for t in A.get(str(pn), []): a += cnt(t)
    tot_as += a
    if a != c:
        ruins.append((pn - 7, dict(c - a), dict(a - c)))
for r in ruins: print("pagina", r[0], "so PDF:", r[1], "so app:", r[2])
print("paginas diferentes:", len(ruins))
fin = collections.Counter()
for bk in B:
    fin += cnt(bk["title_pdf"])
    for ch in bk["chapters"]:
        fin += cnt(ch["summary"] or "")
        for v in ch["verses"]:
            fin += cnt(v["t"]) + cnt(v.get("label", "")) + cnt(v.get("label_summary", ""))
print("juncao: so atribuido:", dict(tot_as - fin), "so final:", dict(fin - tot_as))
