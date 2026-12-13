/* Bíblia Sagrada — leitura, plano anual, favoritos, anotações, publicação de versículos e palavras do dia. */
(function () {
  'use strict';

  // ------------------------------------------------------------------ utilidades
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const tela = $('#tela');
  const N = window.Nativo || null; // ponte com o Android (ausente no navegador)
  const LIVROS = {};
  const IDX = {};
  INDICE.forEach((l, i) => { IDX[l.n] = i; });
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const ICON = {
    voltar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    prox: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
    coracao: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z"/></svg>',
    coracaoCheio: '<svg viewBox="0 0 24 24" aria-hidden="true" style="fill:currentColor"><path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z"/></svg>',
    lapis: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 4.5l4 4L9 19H5v-4zM13 7l4 4"/></svg>',
    estrela: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18"/></svg>',
    copiar: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
    enviar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M7.5 7.5 12 3l4.5 4.5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>',
    fita: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v18l-5-4-5 4z"/></svg>',
    fitaCheia: '<svg viewBox="0 0 24 24" aria-hidden="true" style="fill:currentColor"><path d="M7 3h10v18l-5-4-5 4z"/></svg>',
    lixo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    abrir: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    livro: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5zM5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3"/></svg>',
    aa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18l5-12 5 12M4.8 14h6.4M14 18l3.5-8 3.5 8M15.2 15.5h4.6"/></svg>',
    sino: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0"/></svg>',
    lupa: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
    comparar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h10M4 18h16M17 9l3 3-3 3"/></svg>'
  };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // texto puro para copiar, compartilhar e imagens: versalete vira MAIÚSCULAS, como no impresso
  const puro = h => h.replace(/<sc>(.*?)<\/sc>/g, (_, t) => t.toUpperCase()).replace(/<[^>]+>/g, '');
  const html = h => h.replace(/<sc>/g, '<span class="sc">').replace(/<\/sc>/g, '</span>');

  const loja = {
    get(k, d) { try { const v = localStorage.getItem('bs.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { localStorage.setItem('bs.' + k, JSON.stringify(v)); }
  };
  function aviso(msg) {
    const a = $('#aviso'); a.textContent = msg; a.hidden = false;
    clearTimeout(aviso.t); aviso.t = setTimeout(() => { a.hidden = true; }, 2300);
  }
  function dataBR(ts) { const d = new Date(ts); return `${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`; }

  // ------------------------------------------------------------------ temas
  const FUNDOS = [
    { id: 'pergaminho', nome: 'Pergaminho', f: '#F6F0E4', s: '#FCF8F0', t: '#3B3127', m: '#85786A', l: '#E4D9C6' },
    { id: 'areia', nome: 'Areia', f: '#EFE5D5', s: '#F8F2E8', t: '#3D3226', m: '#887966', l: '#DDCFB9' },
    { id: 'salvia', nome: 'Sálvia', f: '#E6ECE2', s: '#F3F6F0', t: '#2E3A2F', m: '#6F7E6F', l: '#D0DACB' },
    { id: 'nevoa', nome: 'Névoa', f: '#E5ECF1', s: '#F3F7FA', t: '#25323D', m: '#6A7B88', l: '#CFDAE2' },
    { id: 'lavanda', nome: 'Lavanda', f: '#ECE8F3', s: '#F7F5FB', t: '#342E43', m: '#7B7390', l: '#DAD3E6' },
    { id: 'rosa', nome: 'Rosa-chá', f: '#F4E8E4', s: '#FBF5F3', t: '#44302B', m: '#8E7770', l: '#E6D3CC' },
    { id: 'branco', nome: 'Branco', f: '#FFFFFF', s: '#F7F7F5', t: '#222222', m: '#777777', l: '#E6E6E2' },
    { id: 'crepusculo', nome: 'Crepúsculo', f: '#2A2420', s: '#352E29', t: '#E6DACA', m: '#A89886', l: '#4A4038', escuro: 1 },
    { id: 'noite', nome: 'Noite', f: '#1C2228', s: '#252C33', t: '#D9D5CD', m: '#8E969C', l: '#353E46', escuro: 1 },
    { id: 'breu', nome: 'Breu', f: '#0D0D0D', s: '#171717', t: '#CFC9BE', m: '#857F76', l: '#2A2A2A', escuro: 1 }
  ];
  const ACENTOS = [
    { nome: 'Dourado', c: '#B08A3E' }, { nome: 'Oliva', c: '#6E7F4E' }, { nome: 'Azul sereno', c: '#4D6D8A' },
    { nome: 'Vinho', c: '#8A3E4E' }, { nome: 'Lavanda', c: '#7A6A9E' }, { nome: 'Terracota', c: '#B0643E' },
    { nome: 'Verde-mar', c: '#3E8A80' }, { nome: 'Rosa', c: '#B5677D' }
  ];
  const CORES_TEXTO = ['auto', '#222222', '#3B3127', '#4A3426', '#1F3346', '#2E3A2F', '#3A2F4D', '#F1EADC', '#D9D5CD', '#BFB8AC'];
  const FONTES = [
    { id: 'literata', nome: 'Literata', css: "'Literata', Georgia, serif" },
    { id: 'garamond', nome: 'Garamond', css: "'Cormorant Garamond', 'Literata', serif" },
    { id: 'sans', nome: 'Sem serifa', css: "system-ui, 'Segoe UI', Roboto, sans-serif" }
  ];
  const cfgPadrao = { fundo: 'pergaminho', acento: '#B08A3E', textoCor: 'auto', fs: 19, lh: 1.75, fonte: 'literata',
    palavras: true, silencio: true, planoModo: 'calendario', planoInicio: null, versao: 'almeida' };
  let cfg = Object.assign({}, cfgPadrao, loja.get('config', {}));
  function salvarCfg() { loja.set('config', cfg); }

  function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function aplicarTema() {
    const f = FUNDOS.find(x => x.id === cfg.fundo) || FUNDOS[0];
    const r = document.documentElement.style;
    r.setProperty('--fundo', f.f); r.setProperty('--superficie', f.s); r.setProperty('--suave', f.m); r.setProperty('--linha', f.l);
    r.setProperty('--texto', cfg.textoCor === 'auto' ? f.t : cfg.textoCor);
    const [a, b, c] = hexRgb(cfg.acento);
    r.setProperty('--acento', cfg.acento);
    r.setProperty('--acento-fraco', `rgba(${a},${b},${c},${f.escuro ? .22 : .15})`);
    r.setProperty('--fs', cfg.fs + 'px'); r.setProperty('--lh', cfg.lh);
    r.setProperty('--fonte', (FONTES.find(x => x.id === cfg.fonte) || FONTES[0]).css);
    if (f.escuro) r.setProperty('--sombra', '0 1px 2px rgba(0,0,0,.3), 0 6px 22px rgba(0,0,0,.25)');
    else r.removeProperty('--sombra');
    if (N && N.corBarras) N.corBarras(f.s, !f.escuro);
    const mt = $('meta[name="theme-color"]'); if (mt) mt.content = f.s;
  }

  // ------------------------------------------------------------------ dados do usuário
  let lidos = new Set(loja.get('lidos', []));       // "b:c" capítulos lidos
  let diasFeitos = new Set(loja.get('plano', []));  // dias do plano concluídos
  let favs = loja.get('favs', {});                  // chave -> {ref, t, b, c, v, trad, ts}
  let notas = loja.get('notas', {});                // chave -> {ref, t, nota, b, c, vs, trad, ts}
  let marcadores = loja.get('marcadores', []);      // [{b, c, v, ts}]
  const salvar = {
    lidos() { loja.set('lidos', [...lidos]); }, plano() { loja.set('plano', [...diasFeitos]); },
    favs() { loja.set('favs', favs); }, notas() { loja.set('notas', notas); }, marcadores() { loja.set('marcadores', marcadores); }
  };

  // ------------------------------------------------------------------ carregamento dos livros e versões
  const LISTA_VERSOES = window.VERSOES || [{ id: 'almeida', sigla: 'Almeida', nome: 'Almeida Revista e Corrigida (1914)', idioma: 'pt', padrao: true }];
  function versaoObj(id = cfg.versao) { return LISTA_VERSOES.find(v => v.id === id) || LISTA_VERSOES[0]; }
  const LIVROS_V = {};
  window.__livro = (i, dados) => { LIVROS[i] = dados; };
  window.__livroV = (ver, i, dados) => { (LIVROS_V[ver] || (LIVROS_V[ver] = {}))[i] = dados; };
  function carregar(i) {
    if (LIVROS[i]) return Promise.resolve(LIVROS[i]);
    return new Promise((ok, erro) => {
      const s = document.createElement('script');
      s.src = `data/l${String(i + 1).padStart(2, '0')}.js`;
      s.onload = () => ok(LIVROS[i]); s.onerror = erro;
      document.head.appendChild(s);
    });
  }
  function carregarVersao(ver, i) {
    if (!ver || ver === 'almeida') return carregar(i);
    if (LIVROS_V[ver] && LIVROS_V[ver][i]) return Promise.resolve(LIVROS_V[ver][i]);
    return new Promise((ok, erro) => {
      const s = document.createElement('script');
      s.src = `data/v/${ver}/l${String(i + 1).padStart(2, '0')}.js`;
      s.onload = () => ok(LIVROS_V[ver][i]); s.onerror = erro;
      document.head.appendChild(s);
    });
  }
  let arcCarregado = null;
  function carregarArc() {
    if (window.ARC365) return Promise.resolve(window.ARC365);
    if (arcCarregado) return arcCarregado;
    arcCarregado = new Promise(ok => { const s = document.createElement('script'); s.src = 'data/arc.js'; s.onload = () => ok(window.ARC365); document.head.appendChild(s); });
    return arcCarregado;
  }

  function refTexto(b, c, vs) {
    vs = [...vs].sort((x, y) => x - y);
    const partes = []; let ini = vs[0], ant = vs[0];
    for (let k = 1; k <= vs.length; k++) {
      if (vs[k] === ant + 1) { ant = vs[k]; continue; }
      partes.push(ini === ant ? `${ini}` : `${ini}-${ant}`);
      ini = ant = vs[k];
    }
    return `${INDICE[b].n} ${c}:${partes.join(',')}`;
  }
  function faixaTexto(r) { // [b,c1,v1,c2,v2]
    const [b, c1, v1, c2, v2] = r, l = INDICE[b];
    const inteiro1 = v1 === 1, inteiroFim = v2 === l.c[c2 - 1];
    if (c1 === c2) return inteiro1 && inteiroFim ? `${l.n} ${c1}` : `${l.n} ${c1}:${v1}-${v2}`;
    if (inteiro1 && inteiroFim) return `${l.n} ${c1}-${c2}`;
    return `${l.n} ${c1}:${v1}–${c2}:${v2}`;
  }

  // ------------------------------------------------------------------ palavra de agora (a cada 3 horas)
  const H3 = 3 * 3600 * 1000;
  function slotAgora(t = Date.now()) {
    const off = -new Date(t).getTimezoneOffset() * 60000;
    return Math.floor((t + off) / H3);
  }
  // mesma fórmula do Android (PalavrasDoDia.kt): (slot * 37 + 11) mod N
  function confortoDoSlot(slot) { const n = CONFORTO.length; return CONFORTO[((slot % n) * 37 + 11) % n]; }
  function proximaHora() {
    const h = new Date().getHours();
    let p = (Math.floor(h / 3) + 1) * 3;
    if (cfg.silencio) { while (p % 24 < 6 || p % 24 > 21) p += 3; }
    return (p % 24) + 'h';
  }

  // ------------------------------------------------------------------ navegação
  const pilha = []; // telas internas abertas (para o botão voltar)
  let abaAtual = 'inicio';
  function irAba(aba, manterPilha) {
    abaAtual = aba; if (!manterPilha) pilha.length = 0;
    $$('#abas button').forEach(b => {
      const ativo = b.dataset.aba === aba;
      b.classList.toggle('ativa', ativo);
      if (ativo) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    fecharFolha();
    ({ inicio: telaInicio, biblia: telaLivros, plano: telaPlano, estudo: telaEstudo, ajustes: telaAjustes })[aba]();
  }
  function abrir(render, ...args) { pilha.push({ render, args }); fecharFolha(); render(...args); }
  window.appBack = function () {
    if (!$('#modal').hidden) { fecharModal(); return true; }
    if (!$('#acoes').hidden) { limparSelecao(); return true; }
    if (pilha.length > 1) { pilha.pop(); const t = pilha[pilha.length - 1]; t.render(...t.args); return true; }
    if (pilha.length === 1) { pilha.pop(); irAba(abaAtual, true); return true; }
    if (abaAtual !== 'inicio') { irAba('inicio'); return true; }
    return false;
  };
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && (!$('#modal').hidden || !$('#acoes').hidden)) {
      e.preventDefault();
      window.appBack();
    }
  });
  $$('#abas button').forEach(b => b.addEventListener('click', () => irAba(b.dataset.aba)));
  function pintar(h) { tela.innerHTML = h; tela.scrollTop = 0; }

  // ------------------------------------------------------------------ INÍCIO
  function anel(pct, tam = 56, txt) {
    const r = tam / 2 - 5, c = 2 * Math.PI * r;
    return `<svg class="anel" width="${tam}" height="${tam}" viewBox="0 0 ${tam} ${tam}" aria-hidden="true"><circle class="fundo-anel" cx="${tam / 2}" cy="${tam / 2}" r="${r}"/>` +
      `<circle class="frente-anel" cx="${tam / 2}" cy="${tam / 2}" r="${r}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct)}" transform="rotate(-90 ${tam / 2} ${tam / 2})"/>` +
      `<text x="50%" y="50%" text-anchor="middle" dominant-baseline="central">${txt != null ? txt : Math.round(pct * 100) + '%'}</text></svg>`;
  }
  function totalCaps() { return INDICE.reduce((s, l) => s + l.c.length, 0); }
  function telaInicio() {
    const h = new Date().getHours();
    const saud = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
    const p = confortoDoSlot(slotAgora());
    const pos = loja.get('pos', null);
    const dia = diaDoPlano();
    const pd = PLANO[dia - 1];
    const hoje = new Date();
    pintar(`
      <div class="saudacao"><h1>${saud}</h1><p>${hoje.getDate()} de ${MESES[hoje.getMonth()]} · Jesus está com você em cada momento</p></div>
      <section class="cartao palavra">
        <div class="rotulo">Palavra de agora</div>
        <blockquote>“${esc(p.t)}”</blockquote>
        <cite>${esc(p.r)}</cite>
        <div class="linha-acoes">
          <button class="pilula" id="pFav">${favs['c:' + p.r] ? ICON.coracaoCheio : ICON.coracao} Guardar</button>
          <button class="pilula" id="pPub">${ICON.estrela} Publicar</button>
          <button class="pilula" id="pLer">${ICON.livro} Ler</button>
        </div>
        <div class="prox">${cfg.palavras ? 'Próxima palavra às ' + proximaHora() : 'Palavras do dia desligadas nos Ajustes'}</div>
      </section>
      ${pos ? `<button type="button" class="cartao cont" id="continuar" style="width:calc(100% - 32px);text-align:left">
        <span class="anel">${anel(INDICE[pos.b].c.filter((_, i) => lidos.has(pos.b + ':' + (i + 1))).length / INDICE[pos.b].c.length, 52)}</span>
        <span style="flex:1"><span class="rotulo">Continuar leitura</span><strong class="cont-tit">${INDICE[pos.b].n} ${pos.c}</strong><p>Você parou no versículo ${pos.v}</p></span>${ICON.prox}</button>` : ''}
      <button type="button" class="cartao cont" id="hoje" style="width:calc(100% - 32px);text-align:left">
        <span>${anel(diasFeitos.has(dia) ? 1 : 0, 52, dia)}</span>
        <span style="flex:1"><span class="rotulo">Leitura de hoje · Dia ${dia}</span><strong class="cont-tit">${diasFeitos.has(dia) ? 'Concluída ✓' : 'Bíblia em um ano'}</strong>
        <p>${faixaTexto(pd.vt)} · ${faixaTexto(pd.nt)} · ${faixaTexto(pd.sl)} · ${faixaTexto(pd.pv)}</p></span>${ICON.prox}</button>
      <div class="numeros">
        <div><b>${diasFeitos.size}</b><span>dias do plano</span></div>
        <div><b>${lidos.size}</b><span>de ${totalCaps()} capítulos</span></div>
        <div><b>${Object.keys(favs).length}</b><span>favoritos</span></div>
      </div>`);
    $('#pFav').onclick = () => { alternarFavConforto(p); telaInicio(); };
    $('#pPub').onclick = () => publicar(p.t, p.r);
    $('#pLer').onclick = () => { irAba('biblia'); abrir(telaLeitor, p.b, p.c, p.v1, [p.v1, p.v2]); };
    if (pos) $('#continuar').onclick = () => { irAba('biblia'); abrir(telaLeitor, pos.b, pos.c, pos.v); };
    $('#hoje').onclick = () => { irAba('plano'); abrir(telaDia, dia); };
  }
  function alternarFavConforto(p) {
    const k = 'c:' + p.r;
    if (favs[k]) { delete favs[k]; aviso('Removido dos favoritos'); }
    else { favs[k] = { ref: p.r, t: p.t, b: p.b, c: p.c, v: p.v1, ts: Date.now() }; aviso('Guardado nos favoritos ♥'); }
    salvar.favs();
  }

  // ------------------------------------------------------------------ BÍBLIA: livros e capítulos
  let testamento = 'VT';
  function telaLivros() {
    const filtro = (telaLivros.f || '').toLowerCase();
    const itens = INDICE.map((l, i) => ({ l, i })).filter(x => filtro ? x.l.n.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(filtro.normalize('NFD').replace(/[̀-ͯ]/g, '')) : x.l.t === testamento);
    pintar(`
      <div class="topo"><h1>Bíblia Sagrada<span class="sub">${INDICE.reduce((s, l) => s + l.c.reduce((a, b) => a + b, 0), 0).toLocaleString('pt-BR')} versículos · 66 livros</span></h1></div>
      <label class="busca">${ICON.lupa}<input id="filtro" aria-label="Procurar livro" placeholder="Procurar livro" value="${esc(telaLivros.f || '')}"></label>
      ${filtro ? '' : `<div class="segmentos"><button data-t="VT" class="${testamento === 'VT' ? 'ativo' : ''}">Velho Testamento</button><button data-t="NT" class="${testamento === 'NT' ? 'ativo' : ''}">Novo Testamento</button></div>`}
      <div class="lista-livros">${itens.map(({ l, i }) => {
        const n = l.c.filter((_, k) => lidos.has(i + ':' + (k + 1))).length;
        return `<button class="livro" data-b="${i}"><b>${esc(l.n)}</b><small>${l.c.length} ${l.c.length > 1 ? 'capítulos' : 'capítulo'}${n ? ' · ' + n + ' lidos' : ''}</small><span class="barra"><i style="width:${100 * n / l.c.length}%"></i></span></button>`;
      }).join('')}</div>`);
    $$('.segmentos button').forEach(b => b.onclick = () => { testamento = b.dataset.t; telaLivros(); });
    $$('.livro').forEach(b => b.onclick = () => abrir(telaCapitulos, +b.dataset.b));
    const inp = $('#filtro');
    inp.oninput = () => { telaLivros.f = inp.value; const pos = inp.selectionStart; telaLivros(); const n = $('#filtro'); n.focus(); n.setSelectionRange(pos, pos); };
  }
  function telaCapitulos(b) {
    const l = INDICE[b], pos = loja.get('pos', null);
    pintar(`
      <div class="topo"><button type="button" class="icone-btn" id="volta" aria-label="Voltar para livros">${ICON.voltar}</button><h1>${esc(l.n)}<span class="sub">${l.c.filter((_, k) => lidos.has(b + ':' + (k + 1))).length} de ${l.c.length} capítulos lidos</span></h1></div>
      ${l.ti ? `<p class="titulo-livro-pdf">${esc(l.ti)}</p>` : ''}
      <div class="grade-caps">${l.c.map((_, k) => `<button data-c="${k + 1}" class="${lidos.has(b + ':' + (k + 1)) ? 'lido' : ''} ${pos && pos.b === b && pos.c === k + 1 ? 'aqui' : ''}">${k + 1}</button>`).join('')}</div>`);
    $('#volta').onclick = window.appBack;
    $$('.grade-caps button').forEach(x => x.onclick = () => abrir(telaLeitor, b, +x.dataset.c, pos && pos.b === b && pos.c === +x.dataset.c ? pos.v : null));
  }

  // ------------------------------------------------------------------ LEITOR
  function versosHtml(b, c, cap, de, ate, trad) {
    let h = '';
    for (let v = de; v <= ate; v++) {
      const item = cap.v[v - 1];
      if (item[2]) h += `<h2 class="estrofe">${esc(item[2].l)}</h2>${item[2].ls ? `<div class="estrofe-resumo">${esc(item[2].ls)}</div>` : ''}`;
      h += versoHtml(b, c, v, item[0], trad);
    }
    return h;
  }
  function chaveV(b, c, v, trad) { return (trad && trad !== 'almeida' ? trad + ':' : '') + b + ':' + c + ':' + v; }
  function temNota(k) { return Object.values(notas).some(n => n.chaves && n.chaves.includes(k)); }
  function versoHtml(b, c, v, t, trad, escapar) {
    const k = chaveV(b, c, v, trad);
    const corpo = escapar ? esc(t) : html(t);
    return `<p class="v${favs[k] ? ' fav' : ''}" data-k="${k}" data-b="${b}" data-c="${c}" data-v="${v}" data-trad="${trad || ''}" tabindex="0" role="button" aria-label="${esc(INDICE[b].n)} ${c}:${v}"><sup>${v}</sup>${corpo}${temNota(k) ? `<span class="nota-ic">${ICON.lapis}</span>` : ''}</p>`;
  }

  async function telaLeitor(b, c, vAlvo, destacar) {
    const ver = versaoObj();
    const ehAlmeida = ver.id === 'almeida';
    const dados = await carregarVersao(ver.id, b);
    const l = INDICE[b], cap = dados[c - 1];
    const marcado = marcadores.some(m => m.b === b && m.c === c);
    const blocoHtml = ehAlmeida
      ? versosHtml(b, c, cap, 1, cap.v.length, '')
      : cap.map(([vn, vt]) => versoHtml(b, c, vn, vt, ver.id, true)).join('');
    pintar(`
      <div class="leitor-topo">
        <button type="button" class="icone-btn" id="volta" aria-label="Voltar">${ICON.voltar}</button>
        <button type="button" class="titulo" id="trocar">${esc(l.n)} ${c}<small>${lidos.has(b + ':' + c) ? 'capítulo lido ✓' : 'toque para escolher outro capítulo'}</small></button>
        <button type="button" class="btn-ver" id="btnVer" title="Trocar tradução" aria-label="Trocar tradução (${esc(ver.sigla)})">${esc(ver.sigla)}</button>
        <button type="button" class="icone-btn ${marcado ? 'on' : ''}" id="marcar" title="Marcador" aria-label="${marcado ? 'Remover marcador' : 'Colocar marcador'}" aria-pressed="${marcado}">${marcado ? ICON.fitaCheia : ICON.fita}</button>
        <button type="button" class="icone-btn" id="aa" title="Aparência" aria-label="Aparência da leitura">${ICON.aa}</button>
      </div>
      <article class="texto" id="texto">
        <h1 class="cap-cabeca"><span class="livro-nome">${esc(l.n)}${ehAlmeida ? '' : ' · ' + esc(ver.sigla)}</span><span class="num">${c}</span></h1>
        ${ehAlmeida && cap.s ? `<p class="resumo">${esc(cap.s)}</p>` : ''}
        ${ehAlmeida && cap.t ? `<p class="sobrescrito">${esc(cap.t)}</p>` : ''}
        ${ehAlmeida ? '' : `<p class="sobrescrito">${esc(ver.nome)}</p>`}
        <div class="bloco">${blocoHtml}</div>
        ${b === 65 && c === l.c.length ? '<div class="fim-biblia"><span class="orn">✦</span><b>FIM</b><small>Fim da Bíblia Sagrada</small></div>' : ''}
        <div class="fim-cap">
          <button class="botao-grande" id="concluir">${lidos.has(b + ':' + c) ? ICON.check + ' Capítulo lido' : ICON.check + ' Marcar como lido e seguir'}</button>
          <div class="nav-cap">
            <button class="botao-grande claro" id="ant" ${b === 0 && c === 1 ? 'disabled style="opacity:.4"' : ''}>${ICON.voltar} Anterior</button>
            <button class="botao-grande claro" id="seg" ${b === 65 && c === l.c.length ? 'disabled style="opacity:.4"' : ''}>Próximo ${ICON.prox}</button>
          </div>
        </div>
      </article>`);
    $('#volta').onclick = window.appBack;
    $('#trocar').onclick = () => abrir(telaCapitulos, b);
    $('#btnVer').onclick = () => modalVersoes(() => telaLeitor(b, c, versoNoTopo() || vAlvo));
    $('#aa').onclick = modalAparencia;
    const prox = () => c < l.c.length ? [b, c + 1] : b < 65 ? [b + 1, 1] : null;
    const ant = () => c > 1 ? [b, c - 1] : b > 0 ? [b - 1, INDICE[b - 1].c.length] : null;
    const ir = (x) => { if (!x) return; pilha[pilha.length - 1] = { render: telaLeitor, args: [x[0], x[1], null] }; telaLeitor(x[0], x[1], null); };
    $('#concluir').onclick = () => {
      lidos.add(b + ':' + c); salvar.lidos();
      aviso(`${l.n} ${c} marcado como lido`);
      const p = prox();
      if (p) ir(p); else telaLeitor(b, c, null);
    };
    $('#seg').onclick = () => { lidos.add(b + ':' + c); salvar.lidos(); ir(prox()); };
    $('#ant').onclick = () => ir(ant());
    $('#marcar').onclick = () => {
      const i = marcadores.findIndex(m => m.b === b && m.c === c);
      if (i >= 0) { marcadores.splice(i, 1); aviso('Marcador removido'); }
      else { marcadores.unshift({ b, c, v: versoNoTopo() || 1, ts: Date.now() }); aviso('Marcador colocado nesta página'); }
      salvar.marcadores(); const on = i < 0; const btn = $('#marcar'); btn.classList.toggle('on', on); btn.innerHTML = on ? ICON.fitaCheia : ICON.fita;
      btn.setAttribute('aria-pressed', String(on)); btn.setAttribute('aria-label', on ? 'Remover marcador' : 'Colocar marcador');
    };
    ligarVersos();
    // marcador de onde parou
    if (vAlvo) {
      const el = $(`.v[data-v="${vAlvo}"]`, $('#texto'));
      if (el) {
        if (destacar) destacar.forEach(v => { const e = $(`.v[data-v="${v}"]`); if (e) e.classList.add('foco'); });
        else { el.classList.add('parou'); el.insertAdjacentHTML('beforebegin', `<div class="marca-parou">${ICON.fitaCheia} Você parou aqui</div>`); }
        requestAnimationFrame(() => { tela.scrollTop = el.offsetTop - 90; });
        if (destacar) setTimeout(() => $$('.v.foco').forEach(e => e.classList.remove('foco')), 2600);
      }
    }
    lembrarPosicao(b, c);
  }
  function versoNoTopo() {
    const topo = tela.getBoundingClientRect().top + 70;
    const vs = $$('#texto .v');
    for (const e of vs) if (e.getBoundingClientRect().bottom > topo) return +e.dataset.v;
    return null;
  }
  function lembrarPosicao(b, c) {
    const guardar = () => { const v = versoNoTopo() || 1; loja.set('pos', { b, c, v, ts: Date.now() }); };
    guardar();
    tela.onscroll = () => { clearTimeout(tela.t); tela.t = setTimeout(() => { if ($('#texto') && $('.leitor-topo')) guardar(); }, 250); };
  }

  // ------------------------------------------------------------------ seleção de versículos e ações
  let selecao = []; // elementos .v
  function ligarVersos() {
    tela.onscroll = null;
    const alternar = e => {
      if (selecao.length && (selecao[0].dataset.b !== e.dataset.b || selecao[0].dataset.c !== e.dataset.c || selecao[0].dataset.trad !== e.dataset.trad)) limparSelecao();
      e.classList.toggle('sel');
      selecao = $$('.v.sel', tela);
      selecao.length ? mostrarFolha() : fecharFolha();
    };
    $$('.v', tela).forEach(e => {
      e.addEventListener('click', () => alternar(e));
      e.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); alternar(e); } });
    });
  }
  function sufTrad(trad) {
    if (!trad || trad === 'almeida') return '';
    if (trad === 'arc') return ' (ARC)';
    return ' (' + versaoObj(trad).sigla + ')';
  }
  function infoSelecao() {
    const e0 = selecao[0], b = +e0.dataset.b, c = +e0.dataset.c, trad = e0.dataset.trad;
    const vs = selecao.map(e => +e.dataset.v).sort((x, y) => x - y);
    const texto = vs.map(v => puro($(`.v[data-v="${v}"][data-c="${c}"][data-b="${b}"][data-trad="${trad}"]`, tela).innerHTML.replace(/<sup>.*?<\/sup>/, '').replace(/<span class="nota-ic">.*?<\/span>/, ''))).join(' ');
    return { b, c, vs, trad, texto, ref: refTexto(b, c, vs) + sufTrad(trad), chaves: vs.map(v => chaveV(b, c, v, trad)) };
  }
  function mostrarFolha() {
    const s = infoSelecao();
    const todosFav = s.chaves.every(k => favs[k]);
    const f = $('#acoes');
    f.innerHTML = `<div class="ref">${esc(s.ref)}</div><div class="botoes">
      <button id="aFav">${todosFav ? ICON.coracaoCheio : ICON.coracao}${todosFav ? 'Remover' : 'Favoritar'}</button>
      <button id="aNota">${ICON.lapis}Anotar</button>
      <button id="aCmp">${ICON.comparar}Comparar</button>
      <button id="aPub">${ICON.estrela}Publicar</button>
      <button id="aCop">${ICON.copiar}Copiar</button>
      <button id="aEnv">${ICON.enviar}Enviar</button></div>`;
    f.hidden = false;
    $('#aFav').onclick = () => {
      s.chaves.forEach((k, i) => {
        if (todosFav) delete favs[k];
        else {
          const el = selecao.find(e => e.dataset.k === k);
          favs[k] = { ref: refTexto(s.b, s.c, [s.vs[i]]) + sufTrad(s.trad), t: puro(el.innerHTML.replace(/<sup>.*?<\/sup>/, '').replace(/<span class="nota-ic">.*?<\/span>/, '')), b: s.b, c: s.c, v: s.vs[i], trad: s.trad, ts: Date.now() };
        }
        const el = $(`.v[data-k="${k}"]`, tela); if (el) el.classList.toggle('fav', !todosFav);
      });
      salvar.favs(); aviso(todosFav ? 'Removido dos favoritos' : 'Guardado nos favoritos ♥'); limparSelecao();
    };
    $('#aNota').onclick = () => { limparSelecao(); modalNota(s); };
    $('#aCmp').onclick = () => { limparSelecao(); compararVersos(s.b, s.c, s.vs); };
    $('#aPub').onclick = () => { limparSelecao(); publicar(s.texto, s.ref); };
    $('#aCop').onclick = () => { copiar(`“${s.texto}” — ${s.ref}`); limparSelecao(); };
    $('#aEnv').onclick = () => { compartilharTexto(`“${s.texto}”\n— ${s.ref}`); limparSelecao(); };
  }
  function fecharFolha() { $('#acoes').hidden = true; }
  function limparSelecao() { $$('.v.sel', tela).forEach(e => e.classList.remove('sel')); selecao = []; fecharFolha(); }
  function copiar(t) {
    if (N && N.copiar) N.copiar(t);
    else if (navigator.clipboard) navigator.clipboard.writeText(t).catch(() => aviso('Não foi possível copiar'));
    aviso('Copiado');
  }
  function compartilharTexto(t) {
    if (N && N.compartilharTexto) N.compartilharTexto(t);
    else if (navigator.share) navigator.share({ text: t }).catch(() => {});
    else copiar(t);
  }

  // ------------------------------------------------------------------ modal
  let _modalRetorno = null;
  let _modalSeq = 0;
  function modal(h) {
    _modalRetorno = document.activeElement;
    const m = $('#modal');
    m.innerHTML = `<div class="janela" role="dialog" aria-modal="true" tabindex="-1"><div class="pega"></div>${h}</div>`;
    m.hidden = false;
    const j = $('.janela', m);
    const tit = $('h2', j);
    if (tit) { tit.id = tit.id || ('modalTit' + (++_modalSeq)); j.setAttribute('aria-labelledby', tit.id); }
    else j.setAttribute('aria-label', 'Janela');
    tela.inert = true; $('#abas').inert = true; $('#acoes').inert = true;
    m.onclick = e => { if (e.target === m) fecharModal(); };
    requestAnimationFrame(() => { if (j.isConnected) j.focus({ preventScroll: true }); });
    return m;
  }
  function fecharModal() {
    const m = $('#modal'); if (m.hidden) return;
    m.hidden = true; m.innerHTML = '';
    tela.inert = false; $('#abas').inert = false; $('#acoes').inert = false;
    const ret = _modalRetorno; _modalRetorno = null;
    if (ret && ret.isConnected && typeof ret.focus === 'function') {
      requestAnimationFrame(() => { if (ret.isConnected) ret.focus({ preventScroll: true }); });
    }
  }

  // ------------------------------------------------------------------ anotações
  function modalNota(s, idExistente) {
    const id = idExistente || s.chaves.join('|');
    const atual = notas[id];
    modal(`<h2>Anotação de estudo</h2>
      <div class="citacao"><b>${esc(s.ref)}</b>${esc(s.texto)}</div>
      <textarea id="nt" aria-label="Anotação de estudo" placeholder="O que este versículo diz ao seu coração? Escreva sua reflexão, uma oração ou o que aprendeu…">${esc(atual ? atual.nota : '')}</textarea>
      <div class="duas" style="margin-top:12px">${atual ? `<button class="botao-grande claro" id="ntDel">${ICON.lixo} Apagar</button>` : ''}<button class="botao-grande" id="ntOk">${ICON.check} Salvar</button></div>`);
    const ta = $('#nt'); setTimeout(() => { if (ta.isConnected) ta.focus(); }, 250);
    $('#ntOk').onclick = () => {
      const txt = ta.value.trim();
      if (!txt) { delete notas[id]; } else notas[id] = { ref: s.ref, t: s.texto, nota: txt, b: s.b, c: s.c, vs: s.vs, trad: s.trad, chaves: s.chaves, ts: atual ? atual.ts : Date.now(), ed: Date.now() };
      salvar.notas(); fecharModal(); aviso(txt ? 'Anotação salva' : 'Anotação apagada');
      s.chaves.forEach(k => { const el = $(`.v[data-k="${k}"]`, tela); if (el && !el.querySelector('.nota-ic') && txt) el.insertAdjacentHTML('beforeend', `<span class="nota-ic">${ICON.lapis}</span>`); });
      if (abaAtual === 'estudo' && !pilha.length) telaEstudo();
    };
    if (atual) $('#ntDel').onclick = () => { delete notas[id]; salvar.notas(); fecharModal(); aviso('Anotação apagada'); if (abaAtual === 'estudo') telaEstudo(); };
  }

  // ------------------------------------------------------------------ publicar versículo (imagem bonita)
  const ESTILOS = [
    { id: 'aurora', g: ['#F8E9D2', '#EDBFA8', '#B98AA0'], t: '#3A2A2E', a: '#8A4E5E' },
    { id: 'pergaminho', g: ['#F7EFDC', '#EBDDBF', '#D9C49A'], t: '#3B3127', a: '#9A7430' },
    { id: 'oliveira', g: ['#2E3A2B', '#46593F', '#6C8061'], t: '#F3EEDF', a: '#D9C88F' },
    { id: 'ceu', g: ['#E4F0F8', '#BFD7EA', '#8FB3D3'], t: '#1E3247', a: '#3D6488' },
    { id: 'noite', g: ['#121A2C', '#1F2A47', '#3A4570'], t: '#F2EADB', a: '#E2C98A', estrelas: 1 },
    { id: 'lavanda', g: ['#F1ECF7', '#D9CCEB', '#B4A0D4'], t: '#33294A', a: '#6E5A9C' },
    { id: 'mar', g: ['#0E3A45', '#1D5F6A', '#3E8A8F'], t: '#F1F5F2', a: '#BFE3D9' },
    { id: 'por-do-sol', g: ['#F7C88F', '#E58A6A', '#8A4D68'], t: '#FFF8EF', a: '#FFE3B8' }
  ];
  let estiloPub = loja.get('estiloPub', 'aurora');
  function quebrar(ctx, texto, larg) {
    const palavras = texto.split(/\s+/), linhas = []; let linha = '';
    for (const p of palavras) { const t = linha ? linha + ' ' + p : p; if (ctx.measureText(t).width > larg && linha) { linhas.push(linha); linha = p; } else linha = t; }
    if (linha) linhas.push(linha); return linhas;
  }
  async function desenharCartao(canvas, texto, ref, est) {
    const W = 1080, H = 1350; canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    try { await Promise.all([document.fonts.load('500 60px "Cormorant Garamond"'), document.fonts.load('italic 500 60px "Cormorant Garamond"'), document.fonts.load('600 30px Literata')]); } catch (e) { }
    const g = ctx.createLinearGradient(0, 0, W * .4, H); est.g.forEach((c, i) => g.addColorStop(i / (est.g.length - 1), c));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // luzes suaves
    [[W * .85, H * .12, 420, .35], [W * .1, H * .9, 520, .25]].forEach(([x, y, r, o]) => {
      const rg = ctx.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, `rgba(255,255,255,${o})`); rg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
    });
    if (est.estrelas) { let s = 7; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
      for (let i = 0; i < 140; i++) { ctx.fillStyle = `rgba(255,250,230,${.25 + rnd() * .6})`; ctx.beginPath(); ctx.arc(rnd() * W, rnd() * H, rnd() * 2.2 + .4, 0, 7); ctx.fill(); } }
    // moldura fina
    ctx.strokeStyle = est.a; ctx.globalAlpha = .45; ctx.lineWidth = 2; ctx.strokeRect(54, 54, W - 108, H - 108); ctx.globalAlpha = 1;
    // aspas decorativas
    ctx.fillStyle = est.a; ctx.globalAlpha = .55; ctx.font = '500 230px "Cormorant Garamond", serif'; ctx.textAlign = 'center';
    ctx.fillText('“', W / 2, 330); ctx.globalAlpha = 1;
    // texto com tamanho que cabe
    const larg = W - 220, topo = 360, base = H - 300;
    let fs = 76, linhas;
    for (; fs >= 30; fs -= 2) { ctx.font = `italic 500 ${fs}px "Cormorant Garamond", serif`; linhas = quebrar(ctx, texto, larg); if (linhas.length * fs * 1.32 <= base - topo) break; }
    ctx.fillStyle = est.t; ctx.textBaseline = 'middle';
    const alt = linhas.length * fs * 1.32; let y = topo + (base - topo - alt) / 2 + fs * .66;
    linhas.forEach(l => { ctx.fillText(l, W / 2, y); y += fs * 1.32; });
    // ornamento e referência
    y = base + 60; ctx.strokeStyle = est.a; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(W / 2 - 90, y); ctx.lineTo(W / 2 - 18, y); ctx.moveTo(W / 2 + 18, y); ctx.lineTo(W / 2 + 90, y); ctx.stroke();
    ctx.save(); ctx.translate(W / 2, y); ctx.rotate(Math.PI / 4); ctx.fillStyle = est.a; ctx.fillRect(-6, -6, 12, 12); ctx.restore();
    ctx.fillStyle = est.a; ctx.font = '600 40px Literata, serif';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '4px';
    ctx.fillText(ref.toUpperCase(), W / 2, y + 70);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '6px';
    ctx.globalAlpha = .6; ctx.fillStyle = est.t; ctx.font = '500 24px Literata, serif'; ctx.fillText('BÍBLIA SAGRADA', W / 2, H - 92); ctx.globalAlpha = 1;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  }
  function publicar(texto, ref) {
    modal(`<h2>Publicar versículo</h2>
      <canvas class="previa" id="cv"></canvas>
      <div class="chips">${ESTILOS.map(e => `<button type="button" class="chip ${e.id === estiloPub ? 'ativo' : ''}" data-e="${e.id}" aria-label="Estilo ${esc(e.id)}" aria-pressed="${e.id === estiloPub}" style="background:linear-gradient(150deg,${e.g.join(',')})"></button>`).join('')}</div>
      <div class="duas"><button class="botao-grande claro" id="pbSalvar">${ICON.livro} Salvar na galeria</button><button class="botao-grande" id="pbEnviar">${ICON.enviar} Compartilhar</button></div>`);
    const cv = $('#cv');
    const desenhar = () => desenharCartao(cv, texto, ref, ESTILOS.find(e => e.id === estiloPub) || ESTILOS[0]);
    desenhar();
    $$('.chip').forEach(c => c.onclick = () => { estiloPub = c.dataset.e; loja.set('estiloPub', estiloPub); $$('.chip').forEach(x => { const on = x === c; x.classList.toggle('ativo', on); x.setAttribute('aria-pressed', String(on)); }); desenhar(); });
    const png = () => cv.toDataURL('image/png').split(',')[1];
    $('#pbEnviar').onclick = () => {
      if (N && N.compartilharImagem) N.compartilharImagem(png(), `“${texto}” — ${ref}`);
      else baixar(cv, ref);
    };
    $('#pbSalvar').onclick = () => {
      if (N && N.salvarImagem) aviso(N.salvarImagem(png()) ? 'Imagem salva na galeria' : 'Não foi possível salvar');
      else baixar(cv, ref);
    };
  }
  function baixar(cv, ref) { const a = document.createElement('a'); a.href = cv.toDataURL('image/png'); a.download = ref.replace(/[^\w]+/g, '_') + '.png'; a.click(); }

  // ------------------------------------------------------------------ seletor de traduções e comparação
  function modalVersoes(onPick) {
    const pt = LISTA_VERSOES.filter(v => v.idioma === 'pt');
    const en = LISTA_VERSOES.filter(v => v.idioma === 'en');
    const item = v => `<button class="ver-item ${cfg.versao === v.id ? 'ativa' : ''}" data-vid="${v.id}">
      <span class="ver-badge">${esc(v.sigla)}</span>
      <span><b>${esc(v.nome)}</b><small>${esc(v.licenca || '')}</small></span>
      ${cfg.versao === v.id ? `<span style="color:var(--acento)">${ICON.check}</span>` : ''}</button>`;
    modal(`<h2>Escolher tradução</h2>
      <div class="grupo" style="margin:6px 0"><h3>Português · ${pt.length}</h3>${pt.map(item).join('')}</div>
      <div class="grupo" style="margin:14px 0 0"><h3>Inglês · ${en.length}</h3>${en.map(item).join('')}</div>`);
    $$('[data-vid]').forEach(btn => btn.onclick = () => {
      cfg.versao = btn.dataset.vid; salvarCfg(); fecharModal();
      aviso('Tradução: ' + versaoObj().sigla);
      if (onPick) onPick(cfg.versao);
    });
  }
  async function compararVersos(b, c, vs) {
    const refBase = refTexto(b, c, vs);
    modal(`<h2>Comparar · ${esc(refBase)}</h2><p class="suave" style="text-align:center;padding:24px 0">Carregando ${LISTA_VERSOES.length} traduções…</p>`);
    const carregados = await Promise.all(LISTA_VERSOES.map(async v => {
      try {
        const dados = await carregarVersao(v.id, b);
        const cap = dados[c - 1];
        let texto = '';
        if (v.id === 'almeida') {
          texto = vs.map(vn => cap.v[vn - 1] ? puro(cap.v[vn - 1][0]) : '').filter(Boolean).join(' ');
        } else {
          const mapa = new Map(cap);
          texto = vs.map(vn => mapa.get(vn) || '').filter(Boolean).join(' ');
        }
        return { v, texto };
      } catch (e) {
        return { v, texto: '' };
      }
    }));
    let filtro = 'todas';
    const renderCmp = () => {
      const lista = carregados.filter(x => filtro === 'todas' || x.v.idioma === filtro);
      const ptN = LISTA_VERSOES.filter(v => v.idioma === 'pt').length;
      const enN = LISTA_VERSOES.filter(v => v.idioma === 'en').length;
      $('.janela').innerHTML = `<div class="pega"></div><h2>Comparar · ${esc(refBase)}</h2>
        <div class="segmentos" style="margin:0 0 12px">
          <button data-cf="todas" class="${filtro === 'todas' ? 'ativo' : ''}">Todas (${LISTA_VERSOES.length})</button>
          <button data-cf="pt" class="${filtro === 'pt' ? 'ativo' : ''}">Português (${ptN})</button>
          <button data-cf="en" class="${filtro === 'en' ? 'ativo' : ''}">Inglês (${enN})</button>
        </div>
        ${lista.map(({ v, texto }) => `<div class="cmp-card">
          <div class="cmp-topo">
            <span class="ver-badge">${esc(v.sigla)}</span>
            <b>${esc(v.nome)}</b>
            ${texto ? `<button type="button" data-ccop="${v.id}" title="Copiar" aria-label="Copiar tradução ${esc(v.sigla)}">${ICON.copiar}</button>` : ''}
            <button type="button" data-cler="${v.id}" title="Ler nesta tradução" aria-label="Ler na tradução ${esc(v.sigla)}">${ICON.abrir}</button>
          </div>
          ${texto ? `<p class="cmp-txt">${esc(texto)}</p>` : `<p class="cmp-txt omit">Versículo omitido nesta tradução.</p>`}
        </div>`).join('')}`;
      $$('[data-cf]').forEach(bt => bt.onclick = () => { filtro = bt.dataset.cf; renderCmp(); });
      $$('[data-ccop]').forEach(bt => bt.onclick = () => {
        const it = carregados.find(x => x.v.id === bt.dataset.ccop);
        if (it && it.texto) copiar(`“${it.texto}” — ${refBase}${sufTrad(it.v.id)}`);
      });
      $$('[data-cler]').forEach(bt => bt.onclick = () => {
        cfg.versao = bt.dataset.cler; salvarCfg(); fecharModal();
        irAba('biblia'); abrir(telaLeitor, b, c, vs[0], vs);
      });
    };
    renderCmp();
  }

  // ------------------------------------------------------------------ aparência rápida no leitor
  function modalAparencia() {
    modal(`<h2>Aparência da leitura</h2>${blocoAparencia(true)}`);
    ligarAparencia();
  }
  function blocoAparencia(compacto) {
    const H = compacto ? 'h3' : 'h2';
    return `
      <div class="grupo"><${H}>Fundo</${H}><div class="amostras com-nome">${FUNDOS.map(f => `<button type="button" class="amostra ${cfg.fundo === f.id ? 'ativa' : ''}" data-fundo="${f.id}" style="background:${f.f};color:${f.t}">Aa<small>${f.nome}</small></button>`).join('')}</div></div>
      <div class="grupo"><${H}>Cor do tema</${H}><div class="cores">${ACENTOS.map(a => `<button type="button" class="cor ${cfg.acento === a.c ? 'ativa' : ''}" data-acento="${a.c}" title="${a.nome}" aria-label="Cor do tema: ${a.nome}" style="background:${a.c}"></button>`).join('')}</div></div>
      <div class="grupo"><${H}>Cor das letras</${H}><div class="cores">${CORES_TEXTO.map(c => c === 'auto' ? `<button type="button" class="cor auto ${cfg.textoCor === 'auto' ? 'ativa' : ''}" data-texto="auto">auto</button>` : `<button type="button" class="cor ${cfg.textoCor === c ? 'ativa' : ''}" data-texto="${c}" aria-label="Cor das letras ${c}" style="background:${c}"></button>`).join('')}</div></div>
      <div class="grupo"><${H}>Letra</${H}>
        <div class="segmentos" style="margin:0 0 10px">${FONTES.map(f => `<button type="button" data-fonte="${f.id}" class="${cfg.fonte === f.id ? 'ativo' : ''}" style="font-family:${f.css.replace(/"/g, "'")}">${f.nome}</button>`).join('')}</div>
        <div class="linha-ajuste"><div><label for="fs">Tamanho</label><input type="range" id="fs" min="14" max="30" step="1" value="${cfg.fs}"></div></div>
        <div class="linha-ajuste"><div><label for="lh">Espaço entre linhas</label><input type="range" id="lh" min="1.4" max="2.2" step="0.05" value="${cfg.lh}"></div></div>
        ${compacto ? '' : `<p class="amostra-texto">Porque Deus amou o mundo de tal maneira que deu o seu Filho unigênito, para que todo aquele que nele crê não pereça, mas tenha a vida eterna.</p>`}
      </div>`;
  }
  function ligarAparencia() {
    const re = () => { salvarCfg(); aplicarTema(); };
    $$('[data-fundo]').forEach(b => b.onclick = () => { cfg.fundo = b.dataset.fundo; const f = FUNDOS.find(x => x.id === cfg.fundo);
      if (cfg.textoCor !== 'auto') { const [r, g, bb] = hexRgb(cfg.textoCor); const claro = (r + g + bb) / 3 > 150; if (!!f.escuro !== claro) cfg.textoCor = 'auto'; }
      re(); $$('[data-fundo]').forEach(x => x.classList.toggle('ativa', x === b)); $$('[data-texto]').forEach(x => x.classList.toggle('ativa', x.dataset.texto === cfg.textoCor)); });
    $$('[data-acento]').forEach(b => b.onclick = () => { cfg.acento = b.dataset.acento; re(); $$('[data-acento]').forEach(x => x.classList.toggle('ativa', x === b)); });
    $$('[data-texto]').forEach(b => b.onclick = () => { cfg.textoCor = b.dataset.texto; re(); $$('[data-texto]').forEach(x => x.classList.toggle('ativa', x === b)); });
    $$('[data-fonte]').forEach(b => b.onclick = () => { cfg.fonte = b.dataset.fonte; re(); $$('[data-fonte]').forEach(x => x.classList.toggle('ativo', x === b)); });
    $('#fs').oninput = e => { cfg.fs = +e.target.value; re(); };
    $('#lh').oninput = e => { cfg.lh = +e.target.value; re(); };
  }

  // ------------------------------------------------------------------ PLANO
  function diaDoAno(d) {
    const ini = new Date(d.getFullYear(), 0, 1);
    let n = Math.floor((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - ini) / 864e5) + 1;
    const bissexto = new Date(d.getFullYear(), 1, 29).getMonth() === 1;
    if (bissexto && n >= 60) n = n === 60 ? 59 : n - 1; // 29/02 repete o dia 28/02
    return n;
  }
  function diaDoPlano() {
    if (cfg.planoModo === 'inicio' && cfg.planoInicio) {
      const n = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(cfg.planoInicio).setHours(0, 0, 0, 0)) / 864e5);
      return ((n % 365) + 365) % 365 + 1;
    }
    return diaDoAno(new Date());
  }
  function dataDoDia(d) {
    if (cfg.planoModo === 'inicio' && cfg.planoInicio) { const x = new Date(cfg.planoInicio); x.setDate(x.getDate() + d - 1); return x; }
    const x = new Date(2025, 0, 1); x.setDate(d); return x; // ano comum
  }
  function telaPlano() {
    const hoje = diaDoPlano();
    let h = `<div class="topo"><h1>Bíblia em um ano<span class="sub">${diasFeitos.size} de 365 dias concluídos · Velho e Novo Testamento, Salmos e Provérbios todo dia</span></h1>${anel(diasFeitos.size / 365, 56)}</div>
      <div class="segmentos"><button data-m="calendario" class="${cfg.planoModo !== 'inicio' ? 'ativo' : ''}">Pelo calendário</button><button data-m="inicio" class="${cfg.planoModo === 'inicio' ? 'ativo' : ''}">Começar hoje do dia 1</button></div>`;
    let mesAnt = -1;
    for (const p of PLANO) {
      const dt = dataDoDia(p.d);
      if (dt.getMonth() !== mesAnt) { mesAnt = dt.getMonth(); h += `<div class="mes">${MESES[mesAnt]}</div>`; }
      h += `<button class="dia ${diasFeitos.has(p.d) ? 'feito' : ''} ${p.d === hoje ? 'hoje' : ''}" data-d="${p.d}" id="d${p.d}">
        <span class="bola">${diasFeitos.has(p.d) ? ICON.check : p.d}</span>
        <span class="info"><b>Dia ${p.d} · ${dt.getDate()} de ${MESES[dt.getMonth()]}${p.d === hoje ? ' · hoje' : ''}</b><span>${faixaTexto(p.vt)} · ${faixaTexto(p.nt)} · ${faixaTexto(p.sl)} · ${faixaTexto(p.pv)}</span></span></button>`;
    }
    pintar(h);
    $$('.dia').forEach(b => b.onclick = () => abrir(telaDia, +b.dataset.d));
    $$('[data-m]').forEach(b => b.onclick = () => {
      cfg.planoModo = b.dataset.m; if (cfg.planoModo === 'inicio') cfg.planoInicio = new Date().toDateString();
      salvarCfg(); telaPlano(); aviso(cfg.planoModo === 'inicio' ? 'Plano começa hoje no dia 1' : 'Plano segue o calendário');
    });
    const alvo = $('#d' + hoje); if (alvo) tela.scrollTop = alvo.offsetTop - 160;
  }
  async function telaDia(d, trad) {
    const p = PLANO[d - 1];
    const temArc = d <= 6;
    trad = temArc ? (trad || loja.get('tradPlano', 'arc')) : '';
    const blocos = [['Velho Testamento', p.vt], ['Novo Testamento', p.nt], ['Salmos', p.sl], ['Provérbios', p.pv]];
    let corpo = '';
    if (trad === 'arc') {
      const arc = await carregarArc();
      const nomes = ['Velho Testamento', 'Novo Testamento', 'Salmos', 'Provérbios'];
      arc[d].forEach((ps, i) => {
        const bk = IDX[ps.ref.split(' ')[0]];
        corpo += `<h2 class="trecho-titulo">${nomes[i]}</h2><div class="trecho-ref">${esc(ps.ref)}</div>${ps.t ? `<p class="sobrescrito">${html(ps.t)}</p>` : ''}<div class="bloco">`;
        ps.v.forEach(([c, v, t], k) => { if (k && v === 1) corpo += `<h3 class="estrofe">Capítulo ${c}</h3>`; corpo += versoHtml(bk, c, v, t, 'arc'); });
        corpo += '</div>';
      });
    } else {
      for (const [nome, r] of blocos) {
        const [b, c1, v1, c2, v2] = r; const dados = await carregar(b);
        corpo += `<h2 class="trecho-titulo">${nome}</h2><div class="trecho-ref">${faixaTexto(r)}</div>`;
        for (let c = c1; c <= c2; c++) {
          const cap = dados[c - 1];
          const de = c === c1 ? v1 : 1, ate = c === c2 ? v2 : cap.v.length;
          if (c !== c1 || c1 !== c2) corpo += `<h3 class="estrofe">${esc(INDICE[b].n)} ${c}</h3>`;
          if (de === 1 && cap.t) corpo += `<p class="sobrescrito">${esc(cap.t)}</p>`;
          corpo += `<div class="bloco">${versosHtml(b, c, cap, de, ate, '')}</div>`;
        }
      }
    }
    const dt = dataDoDia(d);
    pintar(`
      <div class="leitor-topo"><button type="button" class="icone-btn" id="volta" aria-label="Voltar para o plano">${ICON.voltar}</button>
        <h1 class="titulo">Dia ${d}<small>${dt.getDate()} de ${MESES[dt.getMonth()]}</small></h1>
        <button type="button" class="icone-btn" id="aa" aria-label="Aparência da leitura">${ICON.aa}</button></div>
      <article class="texto" id="texto">
        ${temArc ? `<div class="segmentos" style="margin:12px 0 0"><button data-tr="arc" class="${trad === 'arc' ? 'ativo' : ''}">ARC · Bíblia 365</button><button data-tr="lds" class="${trad !== 'arc' ? 'ativo' : ''}">Almeida 1914</button></div>
        <p class="nota-traducao">${trad === 'arc' ? 'Texto do PDF “Bíblia 365” (Almeida Revista e Corrigida, 4ª edição), conferido palavra por palavra. Este PDF traz os dias 1 a 6.' : 'Texto da Bíblia Sagrada completa (Almeida Revista e Corrigida de 1914, revisada).'}</p>` : ''}
        ${corpo}
        <div class="fim-cap"><button class="botao-grande" id="feito">${diasFeitos.has(d) ? ICON.check + ' Dia concluído' : ICON.check + ' Concluir a leitura do dia ' + d}</button>
        <div class="nav-cap"><button class="botao-grande claro" id="dAnt" ${d === 1 ? 'disabled style="opacity:.4"' : ''}>${ICON.voltar} Dia ${d - 1 || ''}</button><button class="botao-grande claro" id="dSeg" ${d === 365 ? 'disabled style="opacity:.4"' : ''}>Dia ${d < 365 ? d + 1 : ''} ${ICON.prox}</button></div></div>
      </article>`);
    $('#volta').onclick = window.appBack;
    $('#aa').onclick = modalAparencia;
    $$('[data-tr]').forEach(b => b.onclick = () => { loja.set('tradPlano', b.dataset.tr); pilha[pilha.length - 1] = { render: telaDia, args: [d, b.dataset.tr] }; telaDia(d, b.dataset.tr); });
    const ir = n => { pilha[pilha.length - 1] = { render: telaDia, args: [n] }; telaDia(n); };
    $('#feito').onclick = () => {
      if (diasFeitos.has(d)) { diasFeitos.delete(d); salvar.plano(); aviso('Dia desmarcado'); telaDia(d, trad); return; }
      diasFeitos.add(d); salvar.plano(); aviso(`Dia ${d} concluído. Deus te abençoe!`); if (d < 365) ir(d + 1); else telaDia(d, trad);
    };
    $('#dAnt').onclick = () => ir(d - 1); $('#dSeg').onclick = () => ir(d + 1);
    ligarVersos();
  }

  // ------------------------------------------------------------------ ESTUDO (favoritos, anotações, marcadores)
  let abaEstudo = 'notas';
  function telaEstudo() {
    const nNotas = Object.keys(notas).length, nFavs = Object.keys(favs).length;
    let h = `<div class="topo"><h1>Estudo bíblico<span class="sub">${nNotas} anotações · ${nFavs} favoritos · ${marcadores.length} marcadores</span></h1></div>
      <div class="segmentos"><button data-e="notas" class="${abaEstudo === 'notas' ? 'ativo' : ''}">Anotações</button><button data-e="favs" class="${abaEstudo === 'favs' ? 'ativo' : ''}">Favoritos</button><button data-e="marc" class="${abaEstudo === 'marc' ? 'ativo' : ''}">Marcadores</button></div>`;
    const ordem = (a, b) => (INDICE[a.b] ? a.b : 99) - (INDICE[b.b] ? b.b : 99) || a.c - b.c || (a.v || (a.vs || [0])[0]) - (b.v || (b.vs || [0])[0]);
    if (abaEstudo === 'notas') {
      const lista = Object.entries(notas).map(([id, n]) => Object.assign({ id }, n)).sort(ordem);
      h += lista.length ? lista.map(n => `<div class="item-estudo"><div class="ref"><span>${esc(n.ref)}</span><span class="mini"><button type="button" data-edit="${esc(n.id)}" aria-label="Editar anotação de ${esc(n.ref)}">${ICON.lapis}</button><button type="button" data-ir="${n.b}|${n.c}|${n.vs[0]}" aria-label="Abrir ${esc(n.ref)} na leitura">${ICON.abrir}</button></span></div>
        <div class="vtxt">${esc(n.t)}</div><div class="ntxt">${esc(n.nota)}</div><div class="data">${dataBR(n.ed || n.ts)}</div></div>`).join('')
        : `<div class="vazio">${ICON.lapis}<br>Toque em um versículo durante a leitura e escolha <b>Anotar</b> para escrever sua reflexão. Suas anotações formam o seu estudo bíblico aqui.</div>`;
    } else if (abaEstudo === 'favs') {
      const lista = Object.entries(favs).map(([k, f]) => Object.assign({ k }, f)).sort(ordem);
      h += lista.length ? lista.map(f => `<div class="item-estudo"><div class="ref"><span>${esc(f.ref)}</span><span class="mini"><button type="button" data-pub="${esc(f.k)}" aria-label="Publicar ${esc(f.ref)}">${ICON.estrela}</button><button type="button" data-ir="${f.b}|${f.c}|${f.v}" aria-label="Abrir ${esc(f.ref)} na leitura">${ICON.abrir}</button><button type="button" data-desfav="${esc(f.k)}" aria-label="Remover ${esc(f.ref)} dos favoritos">${ICON.lixo}</button></span></div><div class="vtxt">${esc(f.t)}</div></div>`).join('')
        : `<div class="vazio">${ICON.coracao}<br>Toque em um versículo e escolha <b>Favoritar</b> para guardar as palavras que tocam seu coração.</div>`;
    } else {
      h += marcadores.length ? marcadores.map((m, i) => `<div class="item-estudo"><div class="ref"><span>${ICON.fitaCheia} ${esc(INDICE[m.b].n)} ${m.c}:${m.v}</span><span class="mini"><button type="button" data-ir="${m.b}|${m.c}|${m.v}" aria-label="Abrir marcador em ${esc(INDICE[m.b].n)} ${m.c}:${m.v}">${ICON.abrir}</button><button type="button" data-desmarc="${i}" aria-label="Remover marcador">${ICON.lixo}</button></span></div><div class="data">Marcado em ${dataBR(m.ts)}</div></div>`).join('')
        : `<div class="vazio">${ICON.fita}<br>Na leitura, toque na fita no alto da página para marcar onde você está. O app também lembra sozinho onde você parou.</div>`;
    }
    pintar(h);
    $$('[data-e]').forEach(b => b.onclick = () => { abaEstudo = b.dataset.e; telaEstudo(); });
    $$('[data-ir]').forEach(b => b.onclick = () => { const [bb, c, v] = b.dataset.ir.split('|').map(Number); irAba('biblia'); abrir(telaLeitor, bb, c, v, [v]); });
    $$('[data-edit]').forEach(b => b.onclick = () => { const n = notas[b.dataset.edit]; modalNota({ ref: n.ref, texto: n.t, b: n.b, c: n.c, vs: n.vs, trad: n.trad, chaves: n.chaves }, b.dataset.edit); });
    $$('[data-desfav]').forEach(b => b.onclick = () => { delete favs[b.dataset.desfav]; salvar.favs(); telaEstudo(); aviso('Removido dos favoritos'); });
    $$('[data-pub]').forEach(b => b.onclick = () => { const f = favs[b.dataset.pub]; publicar(f.t, f.ref); });
    $$('[data-desmarc]').forEach(b => b.onclick = () => { marcadores.splice(+b.dataset.desmarc, 1); salvar.marcadores(); telaEstudo(); });
  }

  // ------------------------------------------------------------------ AJUSTES
  function telaAjustes() {
    const verAtual = versaoObj();
    pintar(`<div class="topo"><h1>Ajustes<span class="sub">Deixe a leitura do seu jeito</span></h1></div>
      <div class="grupo"><h2>Tradução da Bíblia</h2>
        <button class="linha-ajuste" id="ajVer" style="width:100%;text-align:left">
          <span class="ver-badge">${esc(verAtual.sigla)}</span>
          <div><b>${esc(verAtual.nome)}</b><small>${LISTA_VERSOES.length} traduções disponíveis (Português e Inglês) · toque para trocar</small></div>
          ${ICON.prox}
        </button>
      </div>
      <div class="grupo"><h2>Palavras do dia</h2>
        <div class="linha-ajuste"><span style="color:var(--acento)">${ICON.sino}</span><div><b>Um versículo a cada 3 horas</b><small>Uma palavra de Jesus e das Escrituras para te acolher ao longo do dia</small></div><button type="button" role="switch" aria-checked="${!!cfg.palavras}" aria-label="Um versículo a cada 3 horas" class="chave ${cfg.palavras ? 'on' : ''}" id="chPal"></button></div>
        <div class="linha-ajuste"><div><b>Silêncio à noite</b><small>Sem avisos entre 22h e 6h (palavras às 6h, 9h, 12h, 15h, 18h e 21h)</small></div><button type="button" role="switch" aria-checked="${!!cfg.silencio}" aria-label="Silêncio à noite" class="chave ${cfg.silencio ? 'on' : ''}" id="chSil"></button></div>
        <button class="botao-grande claro" id="testar">${ICON.sino} Receber uma palavra agora</button>
      </div>
      ${blocoAparencia(false)}
      <div class="grupo"><h2>Seus dados</h2>
        <div class="duas"><button class="botao-grande claro" id="exp">${ICON.enviar} Guardar cópia</button><button class="botao-grande claro" id="imp">${ICON.abrir} Restaurar</button></div>
        <p class="creditos">A cópia reúne favoritos, anotações, marcadores e progresso. Guarde-a no Drive ou envie para você mesmo.</p></div>
      <div class="grupo"><h2>Sobre</h2><p class="creditos">
        Texto principal: <b>Bíblia Sagrada</b>, Almeida Revista e Corrigida de 1914 revisada — © 2015 Intellectual Reserve, Inc. (transcrita fielmente do PDF do usuário, sem alterações).<br>
        Traduções adicionais em licença aberta / domínio público (via eBible.org): <b>Bíblia Livre (BLT)</b> (CC BY 3.0), <b>Nova Bíblia Viva 2007 (ONBV)</b> (Biblica® Open, CC BY-SA 4.0), <b>KJV</b>, <b>BSB</b> (CC0), <b>WEB</b>, <b>ASV (1901)</b>, <b>YLT98</b> e <b>RV (1885)</b>.<br>
        Plano “Bíblia em um ano” organizado como a <b>Bíblia 365</b> (Editora Mundo Cristão). Dias 1 a 6 com o texto ARC 4ª edição — © 2009 Sociedade Bíblica do Brasil.<br>
        App de uso pessoal, sem anúncios e 100% offline. Fontes Literata e Cormorant Garamond (SIL Open Font License).</p></div>`);
    ligarAparencia();
    $('#ajVer').onclick = () => modalVersoes(() => telaAjustes());
    $('#chPal').onclick = () => { cfg.palavras = !cfg.palavras; salvarCfg(); configurarNativo(true); telaAjustes(); };
    $('#chSil').onclick = () => { cfg.silencio = !cfg.silencio; salvarCfg(); configurarNativo(false); telaAjustes(); };
    $('#testar').onclick = () => { if (N && N.palavraAgora) N.palavraAgora(); else aviso('Disponível no celular'); };
    $('#exp').onclick = () => {
      const dados = JSON.stringify({ app: 'biblia-sagrada', v: 1, ts: Date.now(), config: cfg, lidos: [...lidos], plano: [...diasFeitos], favs, notas, marcadores });
      if (N && N.compartilharArquivo) N.compartilharArquivo(dados, 'biblia-sagrada-copia.json');
      else { const a = document.createElement('a'); a.href = 'data:application/json;charset=utf-8,' + encodeURIComponent(dados); a.download = 'biblia-sagrada-copia.json'; a.click(); }
    };
    $('#imp').onclick = () => {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json,text/plain';
      inp.onchange = () => { const f = inp.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => {
        try { const d = JSON.parse(r.result); if (!d || typeof d !== 'object' || d.app !== 'biblia-sagrada') throw 0;
          const limparMapa = o => (o && typeof o === 'object' && !Array.isArray(o))
            ? Object.fromEntries(Object.entries(o).filter(([k]) => k !== '__proto__' && k !== 'constructor' && k !== 'prototype'))
            : {};
          const cfgSeg = limparMapa(d.config);
          cfg = Object.assign({}, cfgPadrao, cfgSeg);
          lidos = new Set(Array.isArray(d.lidos) ? d.lidos.filter(x => typeof x === 'string') : []);
          diasFeitos = new Set(Array.isArray(d.plano) ? d.plano.filter(x => Number.isInteger(x)) : []);
          favs = limparMapa(d.favs); notas = limparMapa(d.notas);
          marcadores = Array.isArray(d.marcadores) ? d.marcadores.filter(m => m && Number.isInteger(m.b) && Number.isInteger(m.c)) : [];
          salvarCfg(); salvar.lidos(); salvar.plano(); salvar.favs(); salvar.notas(); salvar.marcadores(); aplicarTema(); telaAjustes(); aviso('Cópia restaurada');
        } catch (e) { aviso('Arquivo não reconhecido'); } }; r.readAsText(f); };
      inp.click();
    };
  }
  function configurarNativo(pedirPermissao) {
    if (!N || !N.configurarPalavras) return;
    if (pedirPermissao && cfg.palavras && N.pedirPermissaoNotificacao) N.pedirPermissaoNotificacao();
    N.configurarPalavras(!!cfg.palavras, !!cfg.silencio);
  }

  // ------------------------------------------------------------------ abertura vinda da notificação
  window.abrirConforto = function (i) {
    const p = CONFORTO[i]; if (!p) return;
    fecharModal(); irAba('biblia'); abrir(telaLeitor, p.b, p.c, p.v1, Array.from({ length: p.v2 - p.v1 + 1 }, (_, k) => p.v1 + k));
  };

  // ------------------------------------------------------------------ início
  aplicarTema();
  irAba('inicio');
  if (!loja.get('iniciado', false)) { loja.set('iniciado', true); configurarNativo(true); } else configurarNativo(false);
  const pendente = N && N.conforto ? N.conforto() : -1;
  if (pendente >= 0) window.abrirConforto(pendente);
})();
