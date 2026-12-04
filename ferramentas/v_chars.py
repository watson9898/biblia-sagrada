"""Revisao: contagem exata de cada caractere do corpo do PDF (tamanho >= 10) contra o texto do app, por pagina impressa."""
import collections, json, re, sys
import pymupdf
sys.stdout.reconfigure(encoding="utf-8")
doc = pymupdf.open("83800_por.pdf")
B = json.load(open("bible.json", encoding="utf-8"))["books"]
IGN = set(" \xa0 \xad-0123456789")

def letters(t):
    t = re.sub(r"</?i>", "", t)
    return collections.Counter(c for c in t.lower() if c not in IGN)

pdf = collections.Counter()
heads = collections.Counter()
for pn in range(8, 1935):
    for b in doc[pn].get_text("rawdict")["blocks"]:
        for l in b.get("lines", []):
            for s in l["spans"]:
                if s["size"] < 8.5 or (s["size"] < 10 and s["origin"][1] < 40):
                    continue
                t = "".join(c["c"] for c in s["chars"])
                if re.fullmatch(r"\s*(CAPÍTULO|SALMO) \d+\s*", t):
                    heads[t.split()[0]] += 1
                    continue
                pdf.update(c for c in t.replace("ﬁ", "fi").replace("ﬂ", "fl").lower() if c not in IGN)

app = collections.Counter()
for bk in B:
    app += letters(bk["title_pdf"])
    for c in bk["chapters"]:
        app += letters(c["summary"] or "")
        for v in c["verses"]:
            app += letters(v["t"]) + letters(v.get("label", "")) + letters(v.get("label_summary", ""))
d1, d2 = pdf - app, app - pdf
print("cabecalhos CAPITULO/SALMO ignorados:", dict(heads))
print("total caracteres PDF:", sum(pdf.values()), "app:", sum(app.values()))
print("so no PDF:", dict(d1))
print("so no app:", dict(d2))
json.dump({"pdf_total": sum(pdf.values()), "app_total": sum(app.values()), "so_pdf": d1, "so_app": d2},
          open("rep/v_chars.json", "w", encoding="utf-8"), ensure_ascii=False)
