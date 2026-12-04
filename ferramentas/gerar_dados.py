"""Gera os arquivos de dados do app (web/data) a partir do texto extraido dos PDFs.

Uso: python -I ferramentas/gerar_dados.py
Entradas: ferramentas/dados_extraidos/biblia_completa.json e arc365.json
Saidas:   web/data/indice.js, web/data/l01.js..l66.js, web/data/plano.js, web/data/arc.js,
          web/data/conforto.js e web/data/conforto.json (lido tambem pelo Android para as notificacoes)
"""
import json
import os
import re
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(BASE, "ferramentas", "dados_extraidos")
OUT = os.path.join(BASE, "web", "data")
os.makedirs(OUT, exist_ok=True)

bible = json.load(open(os.path.join(SRC, "biblia_completa.json"), encoding="utf-8"))["books"]
arc = json.load(open(os.path.join(SRC, "arc365.json"), encoding="utf-8"))
NAMES = [b["name"] for b in bible]
IDX = {n: i for i, n in enumerate(NAMES)}
ABBR = ["Gn", "Êx", "Lv", "Nm", "Dt", "Js", "Jz", "Rt", "1Sm", "2Sm", "1Rs", "2Rs", "1Cr", "2Cr", "Ed", "Ne", "Et",
        "Jó", "Sl", "Pv", "Ec", "Ct", "Is", "Jr", "Lm", "Ez", "Dn", "Os", "Jl", "Am", "Ob", "Jn", "Mq", "Na", "Hc",
        "Sf", "Ag", "Zc", "Ml", "Mt", "Mc", "Lc", "Jo", "At", "Rm", "1Co", "2Co", "Gl", "Ef", "Fp", "Cl", "1Ts",
        "2Ts", "1Tm", "2Tm", "Tt", "Fm", "Hb", "Tg", "1Pe", "2Pe", "1Jo", "2Jo", "3Jo", "Jd", "Ap"]


def js(name, obj):
    return f"window.{name}=" + json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + ";\n"


def write(fn, content):
    with open(os.path.join(OUT, fn), "w", encoding="utf-8", newline="\n") as f:
        f.write(content)


# ---------------------------------------------------------------- livros
indice = []
for i, b in enumerate(bible):
    caps = []
    for c in b["chapters"]:
        assert [v["v"] for v in c["verses"]] == list(range(1, len(c["verses"]) + 1)), (b["name"], c["n"])
        caps.append(len(c["verses"]))
    indice.append({"n": b["name"], "a": ABBR[i], "t": "VT" if i < 39 else "NT", "c": caps,
                   "ti": b.get("title_pdf", "").strip()})
    livro = []
    for c in b["chapters"]:
        cap = {"s": c["summary"], "v": []}
        if c.get("title"):
            cap["t"] = c["title"]
        for v in c["verses"]:
            item = [v["t"], v["p"]]
            if v.get("label"):
                item.append({"l": v["label"], "ls": v.get("label_summary", "")})
            cap["v"].append(item)
        livro.append(cap)
    write(f"l{i + 1:02d}.js", f"window.__livro({i}," + json.dumps(livro, ensure_ascii=False, separators=(",", ":")) + ");\n")
write("indice.js", js("INDICE", indice))


def nverses(b, c):
    return indice[b]["c"][c - 1]


def verse_list(b, c1=1, v1=1, c2=None, v2=None):
    c2 = c2 or len(indice[b]["c"])
    v2 = v2 or nverses(b, c2)
    out = []
    for c in range(c1, c2 + 1):
        for v in range(v1 if c == c1 else 1, (v2 if c == c2 else nverses(b, c)) + 1):
            out.append((b, c, v))
    return out


def split_even(vs, ndays):
    """Divide a lista de versiculos em ndays partes de tamanho parecido, preferindo cortar no fim de capitulo."""
    parts, start, total = [], 0, len(vs)
    for k in range(1, ndays + 1):
        if k == ndays:
            end = total
        else:
            target = round(k * total / ndays)
            win = max(1, round(total / ndays * 0.2))
            best = target
            for e in range(max(start + 1, target - win), min(total - 1, target + win) + 1):
                if vs[e][1] != vs[e - 1][1]:  # comeca capitulo novo em e
                    if abs(e - target) < abs(best - target) or vs[best][1] == vs[best - 1][1]:
                        best = e
            end = max(best, start + 1)
        parts.append(vs[start:end])
        start = end
    assert start == total and all(parts), "divisao do plano"
    return parts


def rng(seg):
    (b, c1, v1), (_, c2, v2) = seg[0], seg[-1]
    return [b, c1, v1, c2, v2]


# ---------------------------------------------------------------- plano de 365 dias (estrutura da Biblia 365)
# dia de inicio de cada livro, conforme o sumario do PDF "Biblia 365" (1Samuel: 7 de maio = dia 127)
VT_START = [("Gênesis", 1), ("Êxodo", 25), ("Levítico", 47), ("Números", 62), ("Deuteronômio", 82),
            ("Josué", 100), ("Juízes", 113), ("Rute", 125), ("1 Samuel", 127), ("2 Samuel", 142),
            ("1 Reis", 157), ("2 Reis", 172), ("1 Crônicas", 186), ("2 Crônicas", 201), ("Esdras", 217),
            ("Neemias", 223), ("Ester", 230), ("Jó", 233), ("Eclesiastes", 245), ("Cantares de Salomão", 249),
            ("Isaías", 251), ("Jeremias", 276), ("Lamentações", 302), ("Ezequiel", 305), ("Daniel", 329),
            ("Oseias", 339), ("Joel", 343), ("Amós", 344), ("Obadias", 347), ("Jonas", 348), ("Miqueias", 349),
            ("Naum", 351), ("Habacuque", 352), ("Sofonias", 353), ("Ageu", 354), ("Zacarias", 355),
            ("Malaquias", 364)]
NT_START = [("Mateus", 1), ("Marcos", 46), ("Lucas", 72), ("João", 120), ("Atos", 154), ("Romanos", 193),
            ("1 Coríntios", 216), ("2 Coríntios", 238), ("Gálatas", 257), ("Efésios", 265), ("Filipenses", 272),
            ("Colossenses", 277), ("1 Tessalonicenses", 282), ("2 Tessalonicenses", 286), ("1 Timóteo", 289),
            ("2 Timóteo", 295), ("Tito", 299), ("Filemom", 302), ("Hebreus", 303), ("Tiago", 321),
            ("1 Pedro", 326), ("2 Pedro", 331), ("1 João", 334), ("2 João", 340), ("3 João", 341),
            ("Judas", 342), ("Apocalipse", 343)]
# faixas exatas dos dias 1-7 lidas no PDF Biblia 365
FIXED = {
    "vt": {1: ("Gênesis", 1, 1, 2, 25), 2: ("Gênesis", 3, 1, 4, 26), 3: ("Gênesis", 5, 1, 7, 24),
           4: ("Gênesis", 8, 1, 10, 32), 5: ("Gênesis", 11, 1, 13, 6), 6: ("Gênesis", 13, 7, 15, 21),
           7: ("Gênesis", 16, 1, 18, 15)},
    "nt": {1: ("Mateus", 1, 1, 2, 12), 2: ("Mateus", 2, 13, 3, 12), 3: ("Mateus", 3, 13, 4, 11),
           4: ("Mateus", 4, 12, 4, 25), 5: ("Mateus", 5, 1, 5, 26), 6: ("Mateus", 5, 27, 5, 48),
           7: ("Mateus", 6, 1, 6, 24)},
    "sl": {d: ("Salmos", d, 1, d, None) for d in range(1, 8)},
    "pv": {1: ("Provérbios", 1, 1, 1, 6), 2: ("Provérbios", 1, 7, 1, 9), 3: ("Provérbios", 1, 10, 1, 19),
           4: ("Provérbios", 1, 20, 1, 23), 5: ("Provérbios", 1, 24, 1, 28), 6: ("Provérbios", 1, 29, 1, 33)},
}


def fixed_range(spec):
    name, c1, v1, c2, v2 = spec
    b = IDX[name]
    return verse_list(b, c1, v1, c2, v2 if v2 else nverses(b, c2))


def build_track(starts, key, end_day=365):
    plan = {}
    for k, (name, s) in enumerate(starts):
        e = starts[k + 1][1] - 1 if k + 1 < len(starts) else end_day
        b = IDX[name]
        vs = verse_list(b)
        days = list(range(s, e + 1))
        fixed_days = [d for d in days if d in FIXED[key]]
        for d in fixed_days:
            seg = fixed_range(FIXED[key][d])
            plan[d] = [rng(seg)]
            vs = vs[len(seg):] if vs[:len(seg)] == seg else vs
        rest = [d for d in days if d not in fixed_days]
        if rest:
            for d, seg in zip(rest, split_even(vs, len(rest))):
                plan[d] = [rng(seg)]
    return plan


vt = build_track(VT_START, "vt")
nt = build_track(NT_START, "nt")
sl = build_track([("Salmos", 1)], "sl", 183)
ps_all = verse_list(IDX["Salmos"])
for d, seg in zip(range(184, 366), split_even(ps_all, 182)):
    sl[d] = [rng(seg)]
pv = build_track([("Provérbios", 1)], "pv", 365)
plano = []
for d in range(1, 366):
    plano.append({"d": d, "vt": vt[d][0], "nt": nt[d][0], "sl": sl[d][0], "pv": pv[d][0]})
# conferencias do plano: cada trilha cobre seus livros inteiros, sem repetir nem pular
def covered(track, days):
    out = []
    for d in days:
        b, c1, v1, c2, v2 = plano[d - 1][track]
        out += verse_list(b, c1, v1, c2, v2)
    return out
assert covered("vt", range(1, 366)) == [x for n, _ in VT_START for x in verse_list(IDX[n])]
assert covered("nt", range(1, 366)) == [x for n, _ in NT_START for x in verse_list(IDX[n])]
assert covered("sl", range(1, 184)) == ps_all and covered("sl", range(184, 366)) == ps_all
assert covered("pv", range(1, 366)) == verse_list(IDX["Provérbios"])
write("plano.js", js("PLANO", plano))

# ---------------------------------------------------------------- texto ARC (Biblia 365, dias 1-7)
arcout = {}
for day in arc:
    parts = []
    for p in day["passages"]:
        parts.append({"ref": p["ref"], "t": p["title"],
                      "v": [[v["c"], v["v"], v["text"]] for v in p["verses"]]})
    arcout[day["day"]] = parts
write("arc.js", js("ARC365", arcout))

# ---------------------------------------------------------------- versiculos de acolhimento (palavras do dia)
CONFORTO = """
João 3:16; Mateus 11:28-30; João 14:27; João 14:1-3; João 16:33; Mateus 28:20; João 10:27-28; João 6:37;
João 8:12; João 11:25-26; João 15:9; Lucas 12:32; Marcos 5:36; Mateus 14:27; Apocalipse 3:20; Mateus 6:33-34;
João 14:18; João 10:11; João 6:35; João 14:6; Mateus 5:4; Mateus 7:7; Lucas 1:37; Mateus 6:26; Lucas 12:7;
Salmos 23:1-4; Isaías 41:10; Filipenses 4:6-7; Filipenses 4:13; Romanos 8:28; Romanos 8:38-39; Jeremias 29:11;
Salmos 46:1; Salmos 91:1-2; Salmos 121:1-2; Josué 1:9; Isaías 40:31; Provérbios 3:5-6; 2 Coríntios 12:9;
1 Pedro 5:7; Salmos 34:18; Salmos 55:22; Hebreus 13:5; Salmos 27:1; Salmos 37:5; Lamentações 3:22-23;
Sofonias 3:17; Isaías 43:2; Isaías 26:3; Salmos 4:8; Salmos 30:5; Romanos 15:13; 2 Timóteo 1:7;
Deuteronômio 31:8; Neemias 8:10; Salmos 16:8; Salmos 18:2; Salmos 103:2-4; Salmos 145:18; Salmos 147:3;
Isaías 54:10; João 15:5; Romanos 5:8; Romanos 12:12; Gálatas 6:9; Efésios 3:20; Colossenses 3:15;
1 Tessalonicenses 5:16-18; 2 Tessalonicenses 3:16; Tiago 1:5; 1 João 4:18; 1 João 4:19; Apocalipse 21:4;
Salmos 119:105; Salmos 28:7; Salmos 31:24; Salmos 32:8; Salmos 42:11; Salmos 56:3; Salmos 73:26;
Salmos 84:11; Salmos 94:19; Salmos 118:24; Isaías 12:2; Isaías 41:13; Isaías 49:15-16; Isaías 58:11;
Jeremias 31:3; Naum 1:7; Romanos 8:1; Romanos 8:31; 2 Coríntios 4:16-17; 2 Coríntios 5:17; Filipenses 1:6;
Hebreus 4:16; Hebreus 11:1; 1 João 1:9; Salmos 9:9-10; Salmos 25:4-5; Salmos 40:1-2; Salmos 62:1-2;
Salmos 63:7-8; Salmos 86:5; Salmos 100:4-5; Salmos 107:1; Salmos 116:1-2; Salmos 138:8; Salmos 139:23-24;
Isaías 9:6; Isaías 53:5; Isaías 61:1; Isaías 30:15; Miqueias 7:7; Habacuque 3:18-19; Mateus 5:14-16;
Mateus 18:20; Lucas 15:7; João 1:12; João 13:34-35; João 20:29; Atos 2:21; Romanos 10:13; 1 Coríntios 10:13;
1 Coríntios 13:4-7; 2 Coríntios 1:3-4; Efésios 2:8; Filipenses 4:19; Colossenses 3:23; Hebreus 12:1-2;
Tiago 4:8; 1 Pedro 2:24; 1 João 3:1; Apocalipse 22:20; Salmos 3:3; Salmos 5:11-12; Salmos 23:6;
Salmos 27:14; Salmos 34:8; Salmos 36:7; Salmos 37:23-24; Salmos 46:10; Salmos 57:1; Salmos 61:2-3;
Salmos 68:19; Salmos 90:1-2; Salmos 91:11; Salmos 121:7-8; Salmos 126:5; Provérbios 16:3; Provérbios 18:10;
Isaías 40:29; Isaías 43:1; Isaías 46:4; Isaías 55:6; Jeremias 17:7; Ezequiel 36:26; Oseias 6:3; Joel 2:13;
Zacarias 4:6; Malaquias 4:2
"""


# carrega os livros em memoria para montar o texto dos versiculos de acolhimento
books_text = {i: [[v["t"] for v in c["verses"]] for c in b["chapters"]] for i, b in enumerate(bible)}
conforto = []
for ref in [r.strip() for r in CONFORTO.replace("\n", " ").split(";") if r.strip()]:
    m = re.match(r"^(.+) (\d+):(\d+)(?:-(\d+))?$", ref)
    name, c, v1, v2 = m[1], int(m[2]), int(m[3]), int(m[4] or m[3])
    b = IDX[name]
    vs = books_text[b][c - 1]
    assert v2 <= len(vs), ref
    texto = " ".join(re.sub(r"</?i>", "", vs[v - 1]) for v in range(v1, v2 + 1))
    conforto.append({"r": ref, "b": b, "c": c, "v1": v1, "v2": v2, "t": texto})
assert len({c["r"] for c in conforto}) == len(conforto), "referencia repetida"
write("conforto.js", js("CONFORTO", conforto))
with open(os.path.join(OUT, "conforto.json"), "w", encoding="utf-8", newline="\n") as f:
    json.dump(conforto, f, ensure_ascii=False, separators=(",", ":"))

print("livros", len(indice), "versiculos", sum(sum(x["c"]) for x in indice), "dias", len(plano),
      "acolhimento", len(conforto))
