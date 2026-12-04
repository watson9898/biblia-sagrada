import collections, json, re, sys
import pymupdf
sys.stdout.reconfigure(encoding="utf-8")
doc = pymupdf.open("83800_por.pdf")
B = json.load(open("bible.json", encoding="utf-8"))["books"]
IGN = set(" \xa0  \xad-0123456789")
def cnt(t): return collections.Counter(c for c in re.sub(r"</?i>","",t).lower() if c not in IGN)
pagec = {}
for pn in range(8, 1935):
    c = collections.Counter()
    for b in doc[pn].get_text("rawdict")["blocks"]:
        for l in b.get("lines", []):
            for s in l["spans"]:
                if s["size"] < 8.5 or (s["size"] < 10 and s["origin"][1] < 40): continue
                t = "".join(ch["c"] for ch in s["chars"])
                if re.fullmatch(r"\s*(CAPÍTULO|SALMO) \d+\s*", t): continue
                c.update(ch for ch in t.replace("ﬁ","fi").replace("ﬂ","fl").lower() if ch not in IGN)
    pagec[pn - 7] = c
# app por pagina: versiculo na pagina onde comeca
appc = collections.defaultdict(collections.Counter)
for bk in B:
    p0 = bk["chapters"][0]["verses"][0]["p"]
    appc[p0] += cnt(bk["title_pdf"])
    for c in bk["chapters"]:
        appc[c["verses"][0]["p"]] += cnt(c["summary"] or "")
        for v in c["verses"]:
            appc[v["p"]] += cnt(v["t"]) + cnt(v.get("label","")) + cnt(v.get("label_summary",""))
# janelas de 3 paginas: diferenca liquida acumulada
cum = 0; prev = 0
for p in range(1, 1928):
    a = sum(appc[p].values()); d = sum(pagec.get(p, {}).values())
    cum += a - d
    if abs(cum - prev) > 0 and abs(cum) > 0:
        pass
    prev = cum
    if p % 1 == 0 and abs(cum) > 0 and abs(cum) < 0: print(p)
# acha onde o acumulado muda de patamar e fica
vals = []
cum = 0
for p in range(1, 1928):
    cum += sum(appc[p].values()) - sum(pagec.get(p, {}).values()); vals.append(cum)
# patamar: valor medio de 5 paginas apos p menos 5 antes
for i in range(5, len(vals) - 5):
    before = sorted(vals[i-5:i])[2]; after = sorted(vals[i:i+5])[2]
    if before != after and abs(after - before) >= 1:
        print("pagina", i + 1, "patamar", before, "->", after)
