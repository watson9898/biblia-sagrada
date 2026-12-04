"""Extrai as leituras diarias (dias 1-6) do PDF Biblia-365-ARC.pdf para JSON.
Uso: python -I extract.py <pdf> <saida.json> <hifens.txt>
"""
import json
import re
import sys

import pymupdf

pdf, out, hyph_out = sys.argv[1:4]
doc = pymupdf.open(pdf)

days = []
cur_day = None
cur_pass = None
cur_verse = None
pending_title = []
hyphen_joins = []  # (pagina, antes, depois) para revisar

REF_RE = re.compile(r"^(?P<book>(?:[1-3])?[A-Za-zÀ-ú]+) (?P<c1>\d+)\.(?P<v1>\d+)(?:[-–](?:(?P<c2>\d+)\.)?(?P<v2>\d+))?$")


def add_text(txt, italic):
    global cur_verse
    if cur_verse is None:
        raise SystemExit(f"texto sem versiculo: {txt!r}")
    if italic and txt.strip():
        lead = txt[: len(txt) - len(txt.lstrip())]
        trail = txt[len(txt.rstrip()):]
        txt = lead + "<i>" + txt.strip() + "</i>" + trail
    cur_verse["raw"].append(txt)


SHY, NL, NBSP, SC_ON, SC_OFF = chr(0xAD), chr(10), chr(0xA0), chr(1), chr(2)
SC = {"MetaSerifPro-Book": {94, 102, 100, 101, 99, 98, 97, 96, 95, 93, 91, 90},
      "MetaSerifPro-BookItalic": {77, 75, 76, 74, 73}}


def sc_positions(page):
    pos = set()
    for sp in page.get_texttrace():
        for c in sp["chars"]:
            if c[1] in SC.get(sp["font"], ()):
                pos.add((round(c[2][0], 1), round(c[2][1], 1)))
    return pos


for pno in range(12, doc.page_count):
    page = doc[pno]
    scpos = sc_positions(page)
    for b in page.get_text("rawdict")["blocks"]:
        for line in b.get("lines", []):
            spans = line["spans"]
            for s_ in spans:
                out_ = []
                for c in s_["chars"]:
                    ch = c["c"]
                    if (round(c["origin"][0], 1), round(c["origin"][1], 1)) in scpos:
                        ch = SC_ON + ch + SC_OFF
                    out_.append(ch)
                s_["text"] = "".join(out_).replace(SC_OFF + SC_ON, "")
            x0 = line["bbox"][0]
            fonts = {s["font"] for s in spans}
            text = "".join(s["text"] for s in spans)
            # cabecalho/rodape
            if "LucernaNwPS" in fonts:
                continue
            if "Clavo-Regular" in fonts:
                if text.replace(" ", "").startswith("JANEIRO"):
                    pass
                if any(s["font"] == "Clavo-Regular" and round(s["size"]) == 7 for s in spans):
                    continue  # "reflexoes do dia"
                big = [s["text"].strip() for s in spans if s["font"] == "Clavo-Bold" and round(s["size"]) == 12]
                if "DIA" in text and big:
                    n = int(big[-1])
                    if cur_day is None or cur_day["day"] != n:
                        cur_day = {"day": n, "date": f"Janeiro {n}", "passages": []}
                        days.append(cur_day)
                continue
            # titulo de passagem
            if all(s["font"] == "Clavo-Bold" and round(s["size"]) == 10 for s in spans if s["text"].strip()):
                ref = text.strip().replace("—", "–").replace("--", "–")
                m = REF_RE.match(ref)
                if not m:
                    raise SystemExit(f"referencia nao reconhecida p{pno}: {ref!r}")
                cur_pass = {"ref": ref, "book": m["book"], "title": None, "verses": []}
                cur_day["passages"].append(cur_pass)
                cur_verse = None
                pending_title = []
                continue
            # sobrescrito de salmo (italico 9)
            if spans and all((s["font"] == "MetaSerifPro-BookItalic" and round(s["size"]) == 9) or not s["text"].strip() for s in spans):
                pending_title.append(text.strip())
                continue
            first_in_line = True
            for s in spans:
                t = s["text"]
                if s["font"] == "Clavo-Bold" and round(s["size"]) == 6:
                    num = t.strip()
                    if "." in num:
                        c, v = map(int, num.split("."))
                    else:
                        v = int(num)
                        c = cur_verse["c"] if cur_verse else int(REF_RE.match(cur_pass["ref"])["c1"])
                    if pending_title:
                        cur_pass["title"] = " ".join(pending_title)
                        pending_title = []
                    cur_verse = {"c": c, "v": v, "raw": [], "p": bool(first_in_line), "page": pno + 1 - 10}
                    cur_pass["verses"].append(cur_verse)
                    first_in_line = False
                    continue
                if t == "\xa0" or (round(s["size"]) == 3):
                    continue
                if not t:
                    continue
                if s["font"] not in ("MetaSerifPro-Book", "MetaSerifPro-BookItalic"):
                    raise SystemExit(f"fonte inesperada p{pno}: {s['font']} {t!r}")
                add_text(t, s["font"].endswith("Italic"))
                if t.strip():
                    first_in_line = False
            # fim da linha: marca quebra
            if cur_verse is not None and cur_verse["raw"]:
                cur_verse["raw"].append("\n")

# junta linhas, resolve hifenizacao
CLITICS = {"me", "te", "se", "nos", "vos", "lhe", "lhes", "o", "a", "os", "as", "lo", "la", "los", "las",
           "no", "na", "nas", "mo", "ma", "to", "ta", "lho", "lha", "lhos", "lhas", "ei", "ás", "á", "emos",
           "eis", "ão", "ia", "ias", "íamos", "íeis", "iam", "mos"}



for d in days:
    for p in d["passages"]:
        for v in p["verses"]:
            raw = "".join(v["raw"]).replace(SHY + NL, "-" + NL).replace(NBSP, " ")
            assert SHY not in raw, raw
            parts = raw.split("\n")
            txt = parts[0]
            for nxt in parts[1:]:
                if not nxt:
                    continue
                if txt.endswith("-") and not txt.endswith(" -"):
                    left = re.search(r"(\S+)-$", txt).group(1)
                    right = re.match(r"(\S+)", nxt).group(1)
                    hyphen_joins.append((v["page"], f'{p["book"]} {v["c"]}.{v["v"]}', left, right))
                    txt = txt + "\u0000" + nxt  # marcador decidido depois
                else:
                    txt = txt.rstrip() + " " + nxt.lstrip()
            v["text"] = re.sub(r"[ \t]+", " ", txt).strip()
            del v["raw"]

json.dump(days, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
with open(hyph_out, "w", encoding="utf-8") as f:
    for h in hyphen_joins:
        f.write("\t".join(map(str, h)) + "\n")
print("dias", len(days), "passagens", sum(len(d["passages"]) for d in days),
      "versiculos", sum(len(p["verses"]) for d in days for p in d["passages"]), "hifens", len(hyphen_joins))
