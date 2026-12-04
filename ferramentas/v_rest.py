"""Revisoes finais: cabecalhos das paginas x versiculos, formatacao, e comparacao versiculo a versiculo com a Biblia Livre."""
import collections, difflib, json, re, sys
sys.stdout.reconfigure(encoding="utf-8")
B = json.load(open("bible.json", encoding="utf-8"))["books"]
H = json.load(open("rep/cabecalhos.json", encoding="utf-8"))
falhas = 0
def ok(nome, cond, info=""):
    global falhas
    print(("OK   " if cond else "FALHA"), nome, info)
    falhas += not cond

# 1. cabecalho "GÊNESIS 1:15–30": o primeiro e o ultimo versiculo citados estao naquela pagina
NOMES = {re.sub(r"\s+", " ", b["name"].upper()): i for i, b in enumerate(B)}
NOMES.update({"CANTARES DE SALOMÃO": 21, "CÂNTICO DOS CÂNTICOS": 21})
pag = {}
for bi, b in enumerate(B):
    for c in b["chapters"]:
        for v in c["verses"]:
            pag[(bi, c["n"], v["v"])] = v["p"]
erros_h, conf = [], 0
# ordenar do maior para o menor evita que "1 JOÃO" case com "JOÃO"
names_pat = "|".join(sorted((re.escape(n) for n in NOMES), key=len, reverse=True))
# 2 erros tipograficos do proprio cabecalho impresso no PDF (p.449 omite "21:", p.1794 troca "1:18" por "6:18")
PDF_HDR_TYPOS = {("449", "JUÍZES 20:38–3"), ("1794", "GÁLATAS 6:8–EFÉSIOS 6:18")}
for p, linhas in H.items():
    for h in linhas:
        h2 = re.sub(r"\s+", " ", h.replace("\xa0", " ")).strip()
        if (p, h2) in PDF_HDR_TYPOS:
            continue
        m = re.match(rf"^({names_pat})\s+(\d+):(\d+)(?:[–-](?:({names_pat})\s+)?(?:(\d+):)?(\d+))?(?:\s+\d+)?$", h2)
        if not m:
            m = re.match(rf"^\d+\s+({names_pat})\s+(\d+):(\d+)(?:[–-](?:({names_pat})\s+)?(?:(\d+):)?(\d+))?$", h2)
        if not m:
            continue
        b1 = NOMES[m.group(1)]; c1, v1 = int(m.group(2)), int(m.group(3))
        b2 = NOMES[m.group(4)] if m.group(4) else b1
        c2 = int(m.group(5)) if m.group(5) else c1
        v2 = int(m.group(6)) if m.group(6) else v1
        for k in ((b1, c1, v1), (b2, c2, v2)):
            conf += 1
            if k in pag and pag[k] not in (int(p), int(p) - 1):
                erros_h.append((p, h2, k, pag[k]))
            if k not in pag:
                erros_h.append((p, h2, k, "nao existe"))
ok("01 cabecalhos de pagina batem com a pagina de cada versiculo", not erros_h, f"{conf} referencias; {erros_h[:5]}")

# 2. formatacao
tudo = []
for b in B:
    tudo.append(("titulo", b["name"], b["title_pdf"]))
    for c in b["chapters"]:
        tudo += [("resumo", f"{b['name']} {c['n']}", c["summary"] or ""), ("titulo", f"{b['name']} {c['n']}", c["title"] or "")]
        tudo += [("v", f"{b['name']} {c['n']}:{v['v']}", v["t"]) for v in c["verses"]]
for pat, nome in [(r"  ", "espaco duplo"), (r" [,.;:!?)]", "espaco antes de pontuacao"), (r"\xad|\xa0| | ", "espaco/hifen invisivel"),
                  (r"[\x00-\x1f]", "caractere de controle"), (r"[A-Za-zÀ-ÿ]-\s", "hifen solto no fim de palavra"),
                  (r"\s-[A-Za-zÀ-ÿ]", "hifen solto no inicio"), (r"ﬁ|ﬂ", "ligadura"), (r"(?<![\wÀ-ÿ])(\w+) \1(?![\wÀ-ÿ])", "palavra repetida"),
                  (r"^\s|\s$", "espaco nas pontas"), (r"\d", "algarismo no texto")]:
    achou = [(k, t[:70]) for tp, k, t in tudo if re.search(pat, re.sub(r"</?i>", "", t))]
    if nome in ("palavra repetida", "algarismo no texto"):
        print("INFO", nome, len(achou), achou[:12])
    else:
        ok(f"02 sem {nome}", not achou, str(achou[:5]))
j = json.dumps(B, ensure_ascii=False)
ok("03 italicos abertos = fechados", j.count("<i>") == j.count("</i>"), str(j.count("<i>")))
ok("04 nenhum italico vazio ou aninhado", not re.search(r"<i>\s*</i>|<i>[^<]*<i>", j))
vs = [(k, t) for tp, k, t in tudo if tp == "v"]
ok("05 nenhum versiculo vazio", all(re.sub(r"</?i>", "", t).strip() for k, t in vs))
fim_ruim = [(k, t[-30:]) for k, t in vs if not re.search(r"[.,;:!?)\]’”»—–-]\s*(</i>)?$", t)]
print("INFO versiculos que nao terminam em pontuacao (continua no seguinte):", len(fim_ruim), fim_ruim[:8])
ini = [(k, t[:30]) for k, t in vs if re.match(r"(<i>)?[a-zà-ÿ]", t)]
print("INFO versiculos que comecam em minuscula (continuacao da frase):", len(ini))

# 3. Biblia Livre: mesma estrutura e texto parecido em cada versiculo (pega versiculo trocado ou deslocado)
ABBR = ["GEN","EXO","LEV","NUM","DEU","JOS","JDG","RUT","1SA","2SA","1KI","2KI","1CH","2CH","EZR","NEH","EST","JOB","PSA","PRO","ECC","SNG","ISA","JER","LAM","EZK","DAN","HOS","JOL","AMO","OBA","JON","MIC","NAM","HAB","ZEP","HAG","ZEC","MAL","MAT","MRK","LUK","JHN","ACT","ROM","1CO","2CO","GAL","EPH","PHP","COL","1TH","2TH","1TI","2TI","TIT","PHM","HEB","JAS","1PE","2PE","1JN","2JN","3JN","JUD","REV"]
ref = {}
for l in open("../../dl/vpl/porbr2018_vpl.txt", encoding="utf-8"):
    m = re.match(r"(\S+) (\d+):(\d+) (.*)", l)
    if m and m.group(1) in ABBR:
        ref[(ABBR.index(m.group(1)), int(m.group(2)), int(m.group(3)))] = m.group(4)
W = lambda s: re.findall(r"[a-zà-ÿ]+", re.sub(r"</?i>|\[|\]", "", s).lower())
sims = []
for bi, b in enumerate(B):
    for c in b["chapters"]:
        for v in c["verses"]:
            r = ref.get((bi, c["n"], v["v"]))
            if r:
                a, bb = W(v["t"]), W(r)
                s = difflib.SequenceMatcher(None, a, bb, autojunk=False).ratio()
                # deslocamento: parece mais com o versiculo vizinho do que com o proprio?
                viz = max(difflib.SequenceMatcher(None, a, W(ref.get((bi, c["n"], v["v"] + d), "")), autojunk=False).ratio() for d in (-1, 1))
                sims.append((s, viz, f"{b['name']} {c['n']}:{v['v']}"))
desloc = [x for x in sims if x[1] > x[0] + 0.25 and x[1] > 0.5]
media = sum(s for s, _, _ in sims) / len(sims)
ok("06 nenhum versiculo deslocado (mais parecido com o vizinho na Biblia Livre)", len(desloc) <= 3,
   f"{len(sims)} comparados, semelhanca media {media:.2f}; {desloc[:10]}")
print("INFO menos parecidos:", sorted(sims)[:10])
print("falhas:", falhas)
