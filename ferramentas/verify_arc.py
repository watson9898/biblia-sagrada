"""Revisoes independentes do texto ARC (Biblia 365, dias 1-7) contra o PDF Biblia-365-ARC.pdf."""
import collections
import difflib
import glob
import json
import re
import subprocess
import sys

import pymupdf

sys.stdout.reconfigure(encoding="utf-8")
d = json.load(open("arc365.json", encoding="utf-8"))
doc = pymupdf.open("Biblia-365-ARC.pdf")
res = []


def ok(name, cond, info=""):
    res.append((name, bool(cond), info))
    print(("OK   " if cond else "FALHA"), name, info)


def vis(t):  # texto como aparece impresso (versalete -> maiusculas)
    t = re.sub(r"<sc>(.*?)</sc>", lambda m: m.group(1).upper(), t)
    return re.sub(r"</?i>", "", t)


def plain(t):
    return re.sub(r"</?(i|sc)>", "", t)


seq, raw = [], ""
for day in d:
    for p in day["passages"]:
        if p["title"]:
            seq.append(vis(p["title"]))
            raw += plain(p["title"])
        for v in p["verses"]:
            seq.append(vis(v["text"]))
            raw += plain(v["text"])
mine = " ".join(seq)
verses = [(p, v) for day in d for p in day["passages"] for v in p["verses"]]

# 01-02 multiconjunto de caracteres do corpo do PDF == do texto extraido
pdfchars = collections.Counter()
for i in range(12, 30):
    for b in doc[i].get_text("rawdict")["blocks"]:
        for l in b.get("lines", []):
            for s in l["spans"]:
                if s["font"].startswith("MetaSerif") and s["size"] > 8:
                    for c in s["chars"]:
                        if c["c"] not in " \xa0\xad-":
                            pdfchars[c["c"]] += 1
minechars = collections.Counter(c for c in raw if c not in " -")
diff = (pdfchars - minechars) + (minechars - pdfchars)
ok("01 mesmas letras e sinais (contagem exata de cada caractere)", not diff, str(dict(diff))[:200])
for k, label in [(";", "ponto e virgula"), (",", "virgulas"), (".", "pontos"), (":", "dois-pontos"),
                 ("?", "interrogacoes"), ("!", "exclamacoes"), ("(", "parenteses"), (")", "fecha parenteses")]:
    ok(f"02 quantidade de {label}", pdfchars[k] == minechars[k], f"{pdfchars[k]} no PDF / {minechars[k]} no app")

# 03 outra ferramenta (pdftotext): mesma sequencia de letras
txt = subprocess.run(["pdftotext", "-raw", "-f", "13", "-l", "30", "-enc", "UTF-8", "Biblia-365-ARC.pdf", "-"],
                     capture_output=True).stdout.decode("utf-8")
t2 = re.sub(r"(?m)^(J ?A ?N ?E ?I ?R ?O.*|DIA \d+.*|Janeiro \d+.*\|.*|\d+|r ?e ?f ?l ?e ?x.*)$", "", txt)
t2 = re.sub(r"(?m)^(Gênesis|Mateus|Salmos|Provérbios) \d+\.\d+\S*", "", t2)
t2 = re.sub(r"[^\n]*DIA \d+ \| Janeiro \d+[^\n]*|[^\n]*Janeiro \d+ \| DIA \d+[^\n]*", "", t2)
L = lambda s: re.sub(r"[^A-Za-zÀ-ÿ]", "", s.lower())
A, Bs = L(mine), L(t2)
sm = difflib.SequenceMatcher(None, A, Bs, autojunk=False)
dif = [(op, A[a1:a2], Bs[b1:b2]) for op, a1, a2, b1, b2 in sm.get_opcodes() if op != "equal"]
ok("03 sequencia de letras identica a do pdftotext (outra ferramenta)", not dif, f"{len(A)} letras; {dif[:8]}")

# 04 OCR da imagem (maiusculas diferenciadas)
o = ""
for f in sorted(glob.glob("ocr/p*.txt")):
    o += open(f, encoding="utf-8-sig").read() + "\n"
o = re.sub(r"(\w)-\n(\w)", r"\1\2", o)
mw = collections.Counter(re.findall(r"[A-Za-zÀ-ÿ]+", mine))
toks = []
for w in re.findall(r"[A-Za-zÀ-ÿ0-9]+", o):
    w = re.sub(r"^[0-9]+", "", w)
    if w and w not in mw:  # numero de versiculo colado lido como I, l, Z, G (IOE, IIE, ISENHOR)
        w2 = re.sub(r"^[IlZGJi]{1,3}", "", w)
        if w2 in mw:
            w = w2
    if w and w not in mw and "O" + w in mw:  # OCR perde o O inicial depois do numero
        w = "O" + w
    toks.append(w)
ocrw = collections.Counter(toks)
nf = {w: c - ocrw[w] for w, c in mw.items() if c > ocrw[w]}
ok("04 OCR (leitura da imagem, com maiusculas): palavras do app vistas na pagina", sum(nf.values()) <= 12,
   f"{sum(nf.values())} sem par: " + str(sorted(nf.items(), key=lambda x: -x[1])))

# 05-06 versalete
alljson = json.dumps(d, ensure_ascii=False)
sc = collections.Counter(re.findall(r"<sc>(.*?)</sc>", alljson))
ok("05 SENHOR em versalete = 118 (108 inteiros + 10 partidos na linha)", sc["Senhor"] == 118, str(dict(sc)))
ok("06 OCR viu SENHOR em maiusculas", ocrw["SENHOR"] >= 108, str(ocrw["SENHOR"]))

# 07 sequencia de versiculos
REF = re.compile(r"(\d+)\.(\d+)(?:[–-](?:(\d+)\.)?(\d+))?$")
bad = []
for day in d:
    for p in day["passages"]:
        m = REF.search(p["ref"])
        c1, v1 = int(m[1]), int(m[2])
        c2 = int(m[3] or m[1])
        v2 = int(m[4]) if m[4] else v1
        vs = [(v["c"], v["v"]) for v in p["verses"]]
        if vs[0] != (c1, v1):
            bad.append((p["ref"], "inicio", vs[0]))
        if day["day"] < 7 and vs[-1] != (c2, v2):
            bad.append((p["ref"], "fim", vs[-1]))
        for (ca, va), (cb, vb) in zip(vs, vs[1:]):
            if not ((cb == ca and vb == va + 1) or (cb == ca + 1 and vb == 1)):
                bad.append((p["ref"], ca, va, cb, vb))
ok("07 versiculos em sequencia e faixas do titulo completas (dias 1-6)", not bad, str(bad))

# 08-12 marcas e espacos
for pat, label in [("  ", "espaco duplo"), (" ,", "espaco antes de virgula"), (" ;", "espaco antes de ;"),
                   (" .", "espaco antes de ponto"), ("­", "hifen invisivel"), (" ", "espaco fixo"),
                   ("\\u0000", "marcador interno"), ("\\u0001", "marcador de versalete")]:
    ok(f"08 sem {label}", pat not in alljson)
ok("09 italicos balanceados", alljson.count("<i>") == alljson.count("</i>"), str(alljson.count("<i>")))
ok("10 versalete balanceado", alljson.count("<sc>") == alljson.count("</sc>"))
itp = sum(1 for i in range(12, 30) for b in doc[i].get_text("dict")["blocks"] for l in b.get("lines", [])
          for s in l["spans"] if s["font"] == "MetaSerifPro-BookItalic" and s["size"] > 9.5 and s["text"].strip())
ok("11 trechos em italico: app <= PDF (no PDF, italico partido na linha conta 2)",
   alljson.count("<i>") <= itp, f"app {alljson.count('<i>')} / PDF {itp}")
json.dump(res, open("verify_arc_result.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("falhas:", sum(1 for r in res if not r[1]))
