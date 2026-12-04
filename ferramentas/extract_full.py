import collections
"""Extrai o texto biblico (versiculos + resumos de capitulo + titulos de salmo) do PDF 83800_por.pdf.
Ignora notas de rodape e letras de chamada. Uso: python -I extract_full.py pdf saida.json relatorio_dir
"""
import json
import re
import sys
from collections import Counter

import pymupdf

PDF, OUT, REP = sys.argv[1:4]
REFVOCAB = sys.argv[4]
doc = pymupdf.open(PDF)
FIRST, LAST = 8, 1934  # paginas (0-based) do texto biblico

BOOKS = ["Gênesis", "Êxodo", "Levítico", "Números", "Deuteronômio", "Josué", "Juízes", "Rute", "1 Samuel",
         "2 Samuel", "1 Reis", "2 Reis", "1 Crônicas", "2 Crônicas", "Esdras", "Neemias", "Ester", "Jó", "Salmos",
         "Provérbios", "Eclesiastes", "Cantares de Salomão", "Isaías", "Jeremias", "Lamentações", "Ezequiel",
         "Daniel", "Oseias", "Joel", "Amós", "Obadias", "Jonas", "Miqueias", "Naum", "Habacuque", "Sofonias",
         "Ageu", "Zacarias", "Malaquias", "Mateus", "Marcos", "Lucas", "João", "Atos", "Romanos", "1 Coríntios",
         "2 Coríntios", "Gálatas", "Efésios", "Filipenses", "Colossenses", "1 Tessalonicenses",
         "2 Tessalonicenses", "1 Timóteo", "2 Timóteo", "Tito", "Filemom", "Hebreus", "Tiago", "1 Pedro",
         "2 Pedro", "1 João", "2 João", "3 João", "Judas", "Apocalipse"]

LIG = {"ﬀ": "ff", "ﬁ": "fi", "ﬂ": "fl", "ﬃ": "ffi", "ﬄ": "ffl"}
NBSP, NNBSP, SHY = "\xa0", " ", "\xad"
VERSE_RE = re.compile(r"^(\d+)(?:" + NBSP + r"\s*|$)")
FLAGS = pymupdf.TEXTFLAGS_DICT | pymupdf.TEXT_INHIBIT_SPACES
errata = []
assigned = collections.defaultdict(list)
stray_small = []
tiny_log = []
label_summary = []
CHAP_RE = re.compile(r"^(CAPÍTULO|SALMO) (\d+)$")


def clean(t):
    for k, v in LIG.items():
        t = t.replace(k, v)
    return t


def is_marker(s):
    return "BoldItali" in s["font"]


book_i = -1
books = []          # [{name, intro, chapters:[{n, summary, title, verses:[{v, t, label?}]}]}]
chap = None
verse = None
state = None        # 'summary' | 'text'
pending_title = []
pending_label = None
dropcap = ""
log = []
page_of = {}        # (book, c, v) -> pagina impressa
page_lines = {}     # pagina -> cabecalho


def new_book():
    global book_i, chap, verse
    book_i += 1
    books.append({"name": BOOKS[book_i], "chapters": []})
    chap = None
    verse = None


def new_chapter(n):
    global chap, verse, state, pending_title, pending_label
    b = books[-1]
    chap = {"n": n, "summary": [], "title": None, "verses": []}
    b["chapters"].append(chap)
    verse = None
    state = "summary"
    pending_title = []
    pending_label = None


def start_verse(n, pno):
    global verse, pending_label, pending_title, state
    if pending_title:
        chap["title"] = pending_title[:]
        pending_title = []
    verse = {"v": n, "parts": []}
    if pending_label:
        verse["label"] = pending_label
        pending_label = None
    if label_summary:
        verse["label_summary"] = label_summary[:]
        label_summary.clear()
    chap["verses"].append(verse)
    page_of[(book_i, chap["n"], n)] = pno
    state = "text"


title_buf = []
for pno in range(FIRST, LAST + 1):
    page = doc[pno]
    lines = []
    for b in page.get_text("dict", flags=FLAGS)["blocks"]:
        for l in b.get("lines", []):
            sp = [s for s in l["spans"] if s["text"].strip() != "" or (s["text"] != "" and s["size"] >= 1)]
            # digito minusculo (0,1 pt) antes do numero do versiculo: guardado a parte
            tiny = ""
            while sp and sp[0]["size"] < 1:
                tiny += sp[0]["text"].strip()
                sp = sp[1:]
            if tiny and sp:
                sp[0] = dict(sp[0], tiny=tiny)
            if not sp:
                continue
            lines.append((l["bbox"], sp))
    # cabecalho
    is_hdr = lambda bb, sp: bb[1] < 30 and all(s["size"] < 10 for s in sp)
    hdr = ["".join(s["text"] for s in sp) for bb, sp in lines if is_hdr(bb, sp)]
    page_lines[pno] = hdr
    lines = [(bb, sp) for bb, sp in lines if not is_hdr(bb, sp)]
    # topo das notas de rodape: linha com numero de capitulo em negrito 9.2 ou "N a" em 7.9
    ft = 10_000
    for bb, sp in lines:
        if any("Bold" in s["font"] and "Ital" not in s["font"] and 8.5 < s["size"] < 9.6 for s in sp):
            ft = min(ft, bb[1])
        txt = "".join(s["text"] for s in sp)
        if all(s["size"] < 8.5 for s in sp) and re.match(r"^\s*\d+\s+[a-z]\s", txt) and bb[0] in range(28, 260):
            ft = min(ft, bb[1])
    body = [(bb, sp) for bb, sp in lines if bb[1] < ft - 1]
    # faixas separadas por titulos de livro (largura total, fonte grande ou Light)
    def is_title(sp):
        return any((s["size"] >= 10.7 and "Italic" not in s["font"] and len(s["text"].strip()) > 1)
                   or "Light" in s["font"] for s in sp) and \
            not any(s["size"] >= 20 and len(s["text"].strip()) == 1 for s in sp)
    titles = sorted([bb[1] for bb, sp in body if is_title(sp)])
    bands = []
    if titles:
        top, bot = min(titles), max(titles)
    def key(item):
        bb, sp = item
        y = bb[1]
        if titles and is_title(sp):
            return (1, 0, y, bb[0])
        band = 0 if not titles or y < top else 2
        col = 0 if bb[0] < 190 else 1
        return (band, col, round(y, 0), bb[0])
    body.sort(key=key)
    in_title = False
    for bb, sp in body:
        txt = clean("".join(s["text"] for s in sp))
        if titles and is_title(sp):
            if not in_title:
                title_buf.append([])
                in_title = True
            title_buf[-1].append(txt.strip())
            assigned[pno].append(txt)
            if "TESTAMENTO" in txt and "VELHO" not in txt and "NOVO" not in txt:
                pass
            continue
        if in_title:
            in_title = False
            if not any("TESTAMENTO" in t and len(t) < 20 for t in title_buf[-1]):
                new_book()
                books[-1]["title_pdf"] = re.sub(r"\s+", " ", " ".join(title_buf[-1]).replace(NBSP, " ").replace(NNBSP, " ").replace(SHY, "")).strip()
            title_buf[-1] = None
        # letra capitular
        big = [s for s in sp if s["size"] >= 20 and not is_marker(s)]
        if big:
            dropcap = "".join(s["text"] for s in big).strip()
            rest = [s for s in sp if s not in big and not is_marker(s) and s["text"].strip()]
            if rest:
                raise SystemExit(f"capitular com texto p{pno}: {txt!r}")
            if chap is None:  # livro sem cabecalho de capitulo
                new_chapter(1)
            continue
        m = CHAP_RE.match(txt.strip())
        if m and all(9.9 < s["size"] < 10.7 for s in sp):
            new_chapter(int(m.group(2)))
            continue
        # cabecalho hebraico do salmo 119
        if re.search(r"[֐-׿]", txt):
            pending_label = re.sub(r"\s+", " ", txt).strip()
            assigned[pno].append(txt)
            state = "stanza"
            continue
        # titulo de salmo (fonte pequena acima das notas)
        if all(s["size"] < 9 for s in sp if s["text"].strip()):
            # so Salmos tem titulo, e ele vem antes do versiculo 1; o resto e nota de rodape que escapou
            if books[-1]["name"] == "Salmos" and chap is not None and not chap["verses"]:
                pending_title.append(clean("".join(s["text"] for s in sp if not is_marker(s))).strip())
            else:
                stray_small.append((books[-1]["name"], chap["n"] if chap else 0, pno - 7, txt.strip()))
            continue
        text_spans = [s for s in sp if not is_marker(s)]
        if not text_spans:
            continue
        all_italic = all("Italic" in s["font"] for s in text_spans if s["text"].strip())
        if chap is None:
            new_chapter(1)
        if state == "stanza" and all_italic:
            label_summary.append(txt.replace(NBSP, " "))
            assigned[pno].append(txt)
            continue
        if chap is None and not dropcap:
            books[-1]["title_pdf"] += " " + txt.strip()
            assigned[pno].append(txt)
            continue
        if state == "summary" and all_italic and not dropcap:
            chap["summary"].append(txt.replace(NBSP, " "))
            assigned[pno].append(txt)
            continue
        # texto do versiculo
        first = text_spans[0]["text"]
        mv = VERSE_RE.match(first) if "Italic" not in text_spans[0]["font"] else None
        if mv:
            n = int(mv.group(1))
            prev = verse["v"] if (verse is not None and chap["verses"]) else 0
            tiny = text_spans[0].get("tiny", "")
            if tiny:
                if int(tiny + mv.group(1)) == prev + 1:
                    n = prev + 1
                tiny_log.append((books[-1]["name"], chap["n"], tiny, mv.group(1), n, pno - 7))
            if n != prev + 1 and n % 100 == prev + 1:
                errata.append((books[-1]["name"], chap["n"], n, prev + 1, pno - 7))
                n = prev + 1
            start_verse(n, pno)
            text_spans = [dict(text_spans[0], text=first[mv.end():])] + text_spans[1:]
        elif state != "text":
            start_verse(1, pno)
        if dropcap:
            # capitular + resto da primeira palavra
            text_spans[0] = dict(text_spans[0], text=dropcap + text_spans[0]["text"])
            verse["dropcap"] = True
            dropcap = ""
        out = []
        for s in text_spans:
            t = clean(s["text"])
            if "Italic" in s["font"] and t.strip():
                lead = t[: len(t) - len(t.lstrip())]
                trail = t[len(t.rstrip()):]
                t = lead + "<i>" + t.strip() + "</i>" + trail
            out.append(t)
        verse["parts"].append("".join(out))
        assigned[pno].append("".join(out))

# junta linhas e resolve hifenizacao ---------------------------------------------------------
WORD = r"[A-Za-zÀ-ÖØ-öø-ÿ]+"
plain_words = Counter()
for b in books:
    for c in b["chapters"]:
        for v in c["verses"]:
            for p in v["parts"]:
                core = re.sub(r"</?i>", "", p.replace(NBSP, " "))
                toks = core.split()
                if toks and toks[-1].endswith("-"):
                    toks = toks[:-1]
                if toks:
                    toks = toks[1:]  # 1a palavra pode ser fim de quebra
                for w in toks:
                    plain_words[w.strip(".,;:!?()\"'“”‘’—").lower()] += 1
        for p in c["summary"]:
            for w in p.split()[1:-1]:
                plain_words[w.strip(".,;:!?()\"'“”‘’—").lower()] += 1

CLITICS = {"me", "te", "se", "nos", "vos", "lhe", "lhes", "o", "a", "os", "as", "lo", "la", "los", "las",
           "no", "na", "nas", "lho", "lha", "lhos", "lhas"}
# vocabulario de referencia (Biblia Livre, Almeida 1819 atualizada): tokens inteiros, com hifens internos
REFV = Counter()
for _l in open(REFVOCAB, encoding="utf-8"):
    for _w in _l.split()[2:]:
        _w = _w.strip(".,;:!?()\"'“”‘’—[]").lower()
        if _w:
            REFV[_w] += 1
            for _part in _w.split("-"):
                REFV[_part] += 0
decisions = []
OVERRIDES = {  # (esquerda, direita) -> manter hifen?
    ("alho", "poró"): True, ("cantor", "mor"): True, ("traze", "mos"): True,
    ("is-bose", "te"): False, ("sete-estre", "lo"): False, ("manas", "se"): False,
    ("ajuntas", "te"): False, ("confrontas", "te"): False,
    ("músico", "mor"): True, ("shoshanim-edu", "te"): False,
}


def join_lines(parts, where):
    txt = ""
    for p in parts:
        # letra de nota de rodape impressa no tamanho do texto, seguida de espaco fino (so Gn 1:2 no PDF todo)
        for m in re.finditer(r"(?<= )([a-z])" + NNBSP, p):
            errata.append((where, "nota de rodape impressa no texto", m.group(1) + " " + NNBSP.encode("unicode_escape").decode(), "removida"))
        p = re.sub(r"(?<= )[a-z]" + NNBSP, "", p)
        p = p.replace(NBSP, " ").replace("\u2009", " ").replace(SHY, "").replace(NNBSP, "").replace("</i><i>", "")
        if not txt:
            txt = p
            continue
        # palavra em italico partida na linha: "<i>es-</i>" + "<i>tavam" ou "rogamos<i>-</i>" + "<i>lhe,"
        if re.search(r"(?:[A-Za-zÀ-ÿ]|<i>)-</i>\s*$", txt) and re.match(r"\s*<i>", p):
            txt = re.sub(r"</i>\s*$", "", txt)
            p = re.sub(r"^\s*<i>", "", p)
        if re.search(r"[A-Za-zÀ-ÿ>]-\s*$", txt) and not txt.rstrip().endswith(" -"):
            t0 = txt.rstrip()
            mleft = re.search(r"([\wÀ-ÿ<>/-]+)-$", t0)
            mright = re.match(r"\s*([\wÀ-ÿ<>/-]+)", p)
            left = re.sub(r"</?i>", "", mleft.group(1)) if mleft else ""
            right = re.sub(r"</?i>", "", mright.group(1)) if mright else ""
            lw = left.split("-")[-1]
            rw = re.match(r"[\wÀ-ÿ]*", right).group(0)
            rfull = right.strip("-").lower()
            rfirst = rw.lower()
            # 1) palavra inteira (com o resto hifenizado) vista no PDF ou na Biblia Livre
            jf, hf = (lw + rfull).lower(), (lw + "-" + rfull).lower()
            cj = plain_words[jf] + REFV[jf]
            ch = plain_words[hf] + REFV[hf]
            if cj == ch:
                # 2) so o primeiro pedaco
                js, hs = (lw + rw).lower(), (lw + "-" + rw).lower()
                cj, ch = plain_words[js] + REFV[js], plain_words[hs] + REFV[hs]
            if ch > cj:
                keep = True
            elif cj > ch:
                keep = False
            elif rw[:1].isupper() and lw[:1].isupper():
                keep = True  # nome proprio composto (Reobote-Ir)
            else:
                keep = rfirst in CLITICS or \
                    bool(re.match(r"^(á|ás|ão|ei|emos|eis|ia|ias|íamos|íeis|iam)$", rfirst) and "-" in left)
            # regras revisadas a mao (ver rep/ambiguos.txt)
            if lw.lower().endswith("men") and rfirst == "te":
                keep = False                      # gostosamente, fraudulosamente
            if lw.lower() in ("bem", "mal") and re.match(r"(aventur|amad)", rfirst):
                keep = True                       # bem-aventurança, bem-amada
            ov = OVERRIDES.get((left.lower(), right.lower().rstrip(".,;:!?)")))
            if ov is not None:
                keep = ov
            decisions.append((where, left, right, "HIFEN" if keep else "JUNTA", cj, ch))
            txt = t0 + p.lstrip() if keep else t0[:-1] + p.lstrip()
        else:
            txt = txt.rstrip() + " " + p.lstrip()
    txt = re.sub(r" {2,}", " ", txt).strip()
    txt = txt.replace("</i><i>", "").replace("</i> <i>", " ")
    return txt


# grafia de referencia (maiuscula/minuscula) para nomes proprios: forma mais frequente na Biblia Livre
_CASE = Counter()
for _l in open(REFVOCAB, encoding="utf-8"):
    _toks = re.findall(r"[A-Za-zÀ-ÖØ-öø-ÿ]+|[.!?:;—“\"(]", " ".join(_l.split()[2:]))
    for _i, _w in enumerate(_toks):
        # so conta no meio da frase: maiuscula ali indica nome proprio
        if _i > 0 and _w[0].isalpha() and _toks[_i - 1][0].isalpha():
            _CASE[_w] += 1


def cased(w, first):
    """palavra em caixa alta tipografica -> grafia normal."""
    parts = w.split("-")
    out = []
    for i, p in enumerate(parts):
        low, cap = p.lower(), p[:1] + p[1:].lower()
        if i == 0 and first:
            out.append(cap)
        elif _CASE[cap] > _CASE[low]:
            out.append(cap)  # nome proprio
        else:
            out.append(low)
    return "-".join(out)


CAPTOK = re.compile(r"(<i>)?([A-ZÀ-ÖØ-Ý]+(?:-(?:</?i>)?[A-ZÀ-ÖØ-Ý]+)*)")
KEEP = {"SENHOR", "DEUS"}


def fix_caps(t):
    """O 1o versiculo do capitulo comeca em caixa alta tipografica: a 1a palavra (e a 2a, quando a 1a tem uma letra).
    ASSIM -> Assim; E ACONTECEU -> E aconteceu; E ADÃO -> E Adão; ESUCEDEU (capitular colada) -> E sucedeu."""
    orig = t
    m = CAPTOK.match(t)
    if not m or m.group(2) in KEEP:
        return t, None
    w = m.group(2)
    plain = re.sub(r"</?i>", "", w)
    # capitular de uma letra colada na palavra seguinte (E+SUCEDEU, O+PESO, E+O)
    if len(plain) > 1 and plain[0] in "EOA" and REFV[plain.lower()] == 0 and REFV[plain[1:].lower()] > 0 \
            and "-" not in plain[:2]:
        t = t[: m.start(2)] + w[0] + " " + w[1:] + t[m.end(2):]
        m = CAPTOK.match(t)
        w = m.group(2)
    tags = lambda s: re.sub(r"[A-ZÀ-ÖØ-Ý]+", lambda x: cased(x.group(0), True) if x.start() == 0 else cased(x.group(0), False), s)
    nw = tags(w) if len(re.sub(r"</?i>", "", w)) > 1 or w in "EOA" else w
    t = t[: m.start(2)] + nw + t[m.end(2):]
    # E ACONTECEU, A TI, E AO ANJO: as palavras seguintes em caixa alta tambem sao tipograficas (para em SENHOR/DEUS)
    pos = m.start(2) + len(nw)
    nxt = re.compile(r"\s+(<i>)?([A-ZÀ-ÖØ-Ý]+(?:-(?:</?i>)?[A-ZÀ-ÖØ-Ý]+)*)(?![a-zà-ÿ])")
    while True:
        m2 = nxt.match(t, pos)
        if not m2 or m2.group(2) in KEEP or (len(m2.group(2)) == 1 and m2.group(2) not in "AEO"):
            break
        w2 = m2.group(2)
        nw2 = re.sub(r"[A-ZÀ-ÖØ-Ý]+", lambda x: cased(x.group(0), False), w2)
        t = t[: m2.start(2)] + nw2 + t[m2.end(2):]
        pos = m2.start(2) + len(nw2)
    return (t, (orig[:30], t[:30])) if t != orig else (t, None)

caps_log = []
for bi, b in enumerate(books):
    for c in b["chapters"]:
        c["summary"] = join_lines(c["summary"], f"{b['name']} {c['n']} resumo") if c["summary"] else ""
        if c["title"]:
            c["title"] = re.sub(r"\s+", " ", join_lines(c["title"], f"{b['name']} {c['n']} titulo")).strip()
        for v in c["verses"]:
            t = join_lines(v.pop("parts"), f"{b['name']} {c['n']}:{v['v']}")
            if v["v"] == 1:
                t2, ch = fix_caps(t)
                if ch:
                    caps_log.append((b["name"], c["n"], ch[0], ch[1]))
                    t = t2
            v["t"] = t
            if "label_summary" in v:
                v["label_summary"] = join_lines(v["label_summary"], f"{b['name']} {c['n']}:{v['v']} estrofe")
            v.pop("dropcap", None)
            v["p"] = page_of[(bi, c["n"], v["v"])] - 7  # numero da pagina impressa

json.dump({"books": books}, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
with open(f"{REP}/hifens.tsv", "w", encoding="utf-8") as f:
    for d in decisions:
        f.write("\t".join(map(str, d)) + "\n")
with open(f"{REP}/errata.tsv", "w", encoding="utf-8") as f:
    for d in errata:
        f.write("\t".join(map(str, d)) + "\n")
with open(f"{REP}/fonte_pequena_descartada.tsv", "w", encoding="utf-8") as f:
    for d in stray_small:
        f.write("\t".join(map(str, d)) + "\n")
json.dump(assigned, open(f"{REP}/texto_por_pagina.json", "w", encoding="utf-8"), ensure_ascii=False)
with open(f"{REP}/caixa_alta.tsv", "w", encoding="utf-8") as f:
    for d in caps_log:
        f.write("\t".join(map(str, d)) + "\n")
with open(f"{REP}/cabecalhos.json", "w", encoding="utf-8") as f:
    json.dump({p - 7: h for p, h in page_lines.items()}, f, ensure_ascii=False)
nv = sum(len(c["verses"]) for b in books for c in b["chapters"])
print("livros", len(books), "capitulos", sum(len(b["chapters"]) for b in books), "versiculos", nv,
      "hifens", len(decisions))
with open(f"{REP}/digitos_minusculos.tsv", "w", encoding="utf-8") as f:
    for d in tiny_log:
        f.write("\t".join(map(str, d)) + "\n")
with open(f"{REP}/titulos_livros.tsv", "w", encoding="utf-8") as f:
    for b in books:
        f.write(b["name"] + "\t" + b.get("title_pdf", "") + "\n")
