"""Revisao por OCR (Windows OCR sobre a imagem de cada pagina, maiusculas diferenciadas):
toda palavra do app tem de aparecer nas paginas do livro lidas pelo OCR."""
import collections, json, re, sys
sys.stdout.reconfigure(encoding="utf-8")
B = json.load(open("bible.json", encoding="utf-8"))["books"]
WRE = re.compile(r"[A-Za-zÀ-ÖØ-öø-ÿ]+")


def ocr_tokens(pages):
    c = collections.Counter()
    for pn in pages:
        try:
            t = open(f"ocrfull/p{pn:04d}.txt", encoding="utf-8-sig").read()
        except FileNotFoundError:
            continue
        t = t.replace("ﬁ", "fi").replace("ﬂ", "fl")
        # quebra de linha com hifen: vale junto e separado
        for m in re.finditer(r"([A-Za-zÀ-ÿ]+)-\n([A-Za-zÀ-ÿ]+)", t):
            c[m.group(1) + m.group(2)] += 1
        c.update(WRE.findall(t))
    return c


def app_text(bk):
    yield bk["title_pdf"]
    for ch in bk["chapters"]:
        yield ch["summary"] or ""
        yield ch["title"] or ""
        for v in ch["verses"]:
            yield v["t"]
            yield v.get("label", "")
            yield v.get("label_summary", "")


tot_app = tot_miss = 0
falta = []
for bk in B:
    ps = [v["p"] for ch in bk["chapters"] for v in ch["verses"]]
    pages = range(min(ps) + 7 - 2, max(ps) + 7 + 2)
    oc = ocr_tokens(pages)
    vocab = set(oc)
    ap = collections.Counter()
    for t in app_text(bk):
        ap.update(WRE.findall(re.sub(r"</?i>", "", t)))
    tot_app += sum(ap.values())
    for w, n in ap.items():
        have = oc[w]
        if have >= n:
            continue
        # tolerancias do OCR: letra de nota colada ("aluminar"), numero do versiculo lido como letra,
        # maiusculas/minusculas, acento perdido
        extra = sum(cnt for o, cnt in oc.items() if len(o) == len(w) + 1 and o[1:] == w and o[0] in "abcdefghijIlZGJ")
        extra += sum(cnt for o, cnt in oc.items() if o != w and o.lower() == w.lower())
        if have + extra >= n:
            continue
        miss = n - have - extra
        tot_miss += miss
        falta.append((bk["name"], w, n, have, extra))
print(f"palavras do app: {tot_app}; sem par no OCR: {tot_miss} ({100 * tot_miss / tot_app:.3f}%)")
json.dump(falta, open("rep/v_ocr_falta.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
# o que mais importa: palavras que nao existem em lugar nenhum do OCR nem da Biblia Livre
REF = set()
for line in open("../../dl/vpl/porbr2018_vpl.txt", encoding="utf-8"):
    REF.update(w.lower() for w in WRE.findall(line))
allocr = set()
import glob
for f in glob.glob("ocrfull/p*.txt"):
    allocr.update(w.lower() for w in WRE.findall(open(f, encoding="utf-8-sig").read().replace("ﬁ", "fi").replace("ﬂ", "fl")))
estranhas = sorted({w for _, w, *_ in falta if w.lower() not in REF and w.lower() not in allocr})
print("palavras sem par no OCR que tambem nao existem na Biblia Livre nem em nenhuma pagina do OCR:", len(estranhas))
print(estranhas)
