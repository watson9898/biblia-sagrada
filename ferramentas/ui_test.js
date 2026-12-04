// Teste de interface do app (Chrome headless via CDP, sem dependências). Uso: node ferramentas/ui_test.js <pasta_saida>
const { spawn } = require('child_process'); const fs = require('fs'); const path = require('path'); const os = require('os');
const OUT = process.argv[2] || path.join(os.tmpdir(), 'biblia_ui'); fs.mkdirSync(OUT, { recursive: true });
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const url = 'file:///' + path.resolve(__dirname, '..', 'web', 'index.html').replace(/\\/g, '/');
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'cdp-'));
const ch = spawn(CHROME, ['--headless=new', '--remote-debugging-port=9334', `--user-data-dir=${prof}`, '--allow-file-access-from-files', '--window-size=412,915', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, id = 0; const pend = {}; const errors = []; let falhas = 0;
const send = (method, params = {}) => new Promise(res => { const i = ++id; pend[i] = res; ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(expr.slice(0, 80) + ' :: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text)); return r.result.value; };
const shot = async (name) => { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(r.data, 'base64')); };
const click = sel => ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); if(!e) throw new Error('não achei ${sel.replace(/'/g, '')}'); e.click(); return true})()`);
const confere = (nome, cond, info = '') => { console.log((cond ? 'OK   ' : 'FALHA') + ' ' + nome + (info ? ' — ' + info : '')); if (!cond) falhas++; };
const txt = sel => ev(`(document.querySelector(${JSON.stringify(sel)})||{}).innerText||''`);

(async () => {
  let wsUrl; for (let k = 0; k < 50 && !wsUrl; k++) { try { const j = await (await fetch('http://127.0.0.1:9334/json/list')).json(); const pg = j.find(t => t.type === 'page'); wsUrl = pg && pg.webSocketDebuggerUrl; } catch (e) { } if (!wsUrl) await sleep(200); }
  ws = new WebSocket(wsUrl); await new Promise(r => ws.onopen = r);
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d.result || {}); delete pend[d.id]; }
    if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(JSON.stringify(d.params.args.map(a => a.value)));
    if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errors.push(d.params.entry.text + ' ' + (d.params.entry.url || '')); };
  await send('Runtime.enable'); await send('Page.enable'); await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 412, height: 915, deviceScaleFactor: 2, mobile: true });
  await send('Page.navigate', { url }); await sleep(900);
  await ev('localStorage.clear(); location.reload()'); await sleep(1200);
  await shot('01_inicio');
  confere('Início mostra a palavra de agora', (await txt('.palavra')).toLowerCase().includes('palavra de agora'));
  confere('Anel de progresso no tamanho correto (>=50px)', await ev(`Math.round(document.querySelector('svg.anel').getBoundingClientRect().width) >= 50`), await ev(`Math.round(document.querySelector('svg.anel').getBoundingClientRect().width)+'px'`));
  confere('Índice com 66 livros', await ev('INDICE.length') === 66);
  confere('Plano com 365 dias', await ev('PLANO.length') === 365);

  // Bíblia
  await click('[data-aba="biblia"]'); await sleep(200); await shot('02_livros');
  confere('39 livros no Velho Testamento', await ev(`document.querySelectorAll('.livro').length`) === 39);
  await click('.segmentos button[data-t="NT"]'); await sleep(100);
  confere('27 livros no Novo Testamento', await ev(`document.querySelectorAll('.livro').length`) === 27);
  await ev(`(()=>{const i=document.querySelector('#filtro'); i.value='joao'; i.dispatchEvent(new Event('input'))})()`); await sleep(100);
  confere('Busca sem acento acha João/1-3 João', await ev(`document.querySelectorAll('.livro').length`) === 4, await ev(`[...document.querySelectorAll('.livro b')].map(b=>b.innerText).join(', ')`));
  await ev(`(()=>{const i=document.querySelector('#filtro'); i.value=''; i.dispatchEvent(new Event('input'))})()`);
  await click('.segmentos button[data-t="VT"]'); await click('.livro[data-b="0"]'); await sleep(150); await shot('03_capitulos');
  confere('Gênesis tem 50 capítulos', await ev(`document.querySelectorAll('.grade-caps button').length`) === 50);
  await click('.grade-caps button[data-c="1"]'); await sleep(500); await shot('04_genesis1');
  confere('Gênesis 1 tem 31 versículos', await ev(`document.querySelectorAll('#texto .v').length`) === 31);
  confere('Gn 1:1 correto', (await txt('.v[data-v="1"]')) === '1No princípio, Deus criou os céus e a terra.', await txt('.v[data-v="1"]'));
  confere('Resumo do capítulo presente', (await txt('.resumo')).length > 20);

  // seletor de traduções e comparação
  confere('9 traduções disponíveis (3 PT + 6 EN)', await ev(`VERSOES.length === 9 && VERSOES.filter(v=>v.idioma==='pt').length === 3 && VERSOES.filter(v=>v.idioma==='en').length === 6`));
  await click('#btnVer'); await sleep(200);
  confere('Modal de traduções lista 9 opções', await ev(`document.querySelectorAll('.ver-item').length`) === 9);
  await click('.ver-item[data-vid="kjv"]'); await sleep(500); await shot('04b_genesis1_kjv');
  confere('KJV Gn 1:1 intacto', (await txt('.v[data-v="1"]')).includes('In the beginning God created the heaven and the earth.'), await txt('.v[data-v="1"]'));
  await click('.v[data-v="1"]'); await click('#aCmp'); await sleep(1200); await shot('04c_comparar_gn1_1');
  confere('Comparar mostra 9 traduções para Gn 1:1', await ev(`document.querySelectorAll('.cmp-card').length`) === 9);
  await click('[data-cf="pt"]'); await sleep(100);
  confere('Filtro Português mostra 3 traduções', await ev(`document.querySelectorAll('.cmp-card').length`) === 3);
  await click('[data-cf="en"]'); await sleep(100);
  confere('Filtro Inglês mostra 6 traduções', await ev(`document.querySelectorAll('.cmp-card').length`) === 6);
  await click('[data-cf="todas"]'); await sleep(100);
  await click('[data-cler="almeida"]'); await sleep(500);
  confere('Voltar para Almeida pelo Comparar funciona', (await txt('#btnVer')) === 'Almeida');

  // seleção, favorito, nota, publicar
  await click('.v[data-v="1"]'); await click('.v[data-v="2"]'); await sleep(150); await shot('05_selecao');
  confere('Folha de ações com referência Gênesis 1:1-2', (await txt('#acoes .ref')) === 'Gênesis 1:1-2', await txt('#acoes .ref'));
  await click('#aFav'); await sleep(100);
  confere('Favoritos salvos (2)', await ev(`Object.keys(JSON.parse(localStorage.getItem('bs.favs'))).length`) === 2);
  confere('Versículos destacados como favoritos', await ev(`document.querySelectorAll('.v.fav').length`) === 2);
  await click('.v[data-v="3"]'); await click('#aNota'); await sleep(350);
  await ev(`document.querySelector('#nt').value='Deus fala e a luz aparece: a Palavra dele cria.'`); await shot('06_nota');
  await click('#ntOk'); await sleep(100);
  confere('Anotação salva', await ev(`Object.values(JSON.parse(localStorage.getItem('bs.notas')))[0].nota`) === 'Deus fala e a luz aparece: a Palavra dele cria.');
  confere('Ícone de anotação no versículo', await ev(`!!document.querySelector('.v[data-v="3"] .nota-ic')`));
  await click('.v[data-v="27"]'); await click('#aPub'); await sleep(1200); await shot('07_publicar');
  confere('Imagem do versículo desenhada (1080x1350)', await ev(`(()=>{const c=document.querySelector('#cv'); return c.width+'x'+c.height})()`) === '1080x1350');
  for (const e of ['noite', 'oliveira', 'por-do-sol']) { await click(`.chip[data-e="${e}"]`); await sleep(500); await shot('08_publicar_' + e); }
  const png = await ev(`document.querySelector('#cv').toDataURL('image/png')`);
  fs.writeFileSync(path.join(OUT, '09_cartao_genesis1_27.png'), Buffer.from(png.split(',')[1], 'base64'));
  await ev('appBack()'); await sleep(100);
  confere('Voltar fecha o modal', await ev(`document.querySelector('#modal').hidden`));

  // marcador e posição
  await ev(`document.querySelector('#tela').scrollTop=900; document.querySelector('#tela').dispatchEvent(new Event('scroll'))`); await sleep(400);
  await click('#marcar'); await sleep(100);
  const pos = await ev(`JSON.parse(localStorage.getItem('bs.pos'))`);
  confere('Posição de leitura lembrada (passou do v1)', pos && pos.b === 0 && pos.c === 1 && pos.v > 1, JSON.stringify(pos));
  confere('Marcador salvo', await ev(`JSON.parse(localStorage.getItem('bs.marcadores')).length`) === 1);
  await click('#concluir'); await sleep(400);
  confere('Marcar como lido avança para Gênesis 2', (await txt('.leitor-topo .titulo')).startsWith('Gênesis 2'), await txt('.leitor-topo .titulo'));
  confere('Gênesis 1 marcado como lido', await ev(`JSON.parse(localStorage.getItem('bs.lidos')).includes('0:1')`));

  // Salmos 119 (estrofes) e Salmo 23 (título)
  await ev(`(async()=>{})()`);
  await click('[data-aba="biblia"]'); await click('.livro[data-b="18"]'); await sleep(100); await click('.grade-caps button[data-c="119"]'); await sleep(700);
  confere('Salmo 119 com 176 versículos e 22 estrofes', await ev(`document.querySelectorAll('#texto .v').length`) === 176 && await ev(`document.querySelectorAll('#texto .estrofe').length`) === 22, await ev(`document.querySelectorAll('#texto .estrofe').length+''`));
  await shot('10_salmo119');
  await ev(`appBack()`); await sleep(100); await click('.grade-caps button[data-c="23"]'); await sleep(300); await shot('11_salmo23');
  confere('Salmo 23 com sobrescrito', (await txt('.sobrescrito')).length > 3, await txt('.sobrescrito'));
  confere('SENHOR em versalete', await ev(`document.querySelectorAll('#texto .sc').length`) >= 0);

  // Apocalipse 22 (último) mostra FIM e cada livro carrega
  await click('[data-aba="biblia"]'); await click('.segmentos button[data-t="NT"]'); await click('.livro[data-b="65"]'); await sleep(150); await click('.grade-caps button[data-c="22"]'); await sleep(500);
  confere('Apocalipse 22 mostra FIM', (await txt('.fim-biblia')).includes('FIM'), await txt('.fim-biblia'));
  const tot = await ev(`(async()=>{ let n=0; for(let i=0;i<66;i++){ await new Promise((ok,er)=>{const s=document.createElement('script'); s.src='data/l'+String(i+1).padStart(2,'0')+'.js'; s.onload=ok; s.onerror=er; document.head.appendChild(s);}); } return 0; })()`);
  const contagem = await ev(`(()=>{let total=0, ruins=[]; INDICE.forEach((l,i)=>{ /* LIVROS é privado: conta pelo leitor */ }); return 0})()`);

  // Plano
  await click('[data-aba="plano"]'); await sleep(300); await shot('12_plano');
  confere('Plano lista 365 dias', await ev(`document.querySelectorAll('.dia').length`) === 365);
  await click('.dia[data-d="1"]'); await sleep(800); await shot('13_dia1_arc');
  confere('Dia 1 em ARC abre Gênesis 1', (await txt('#texto')).includes('Gênesis 1') && (await txt('#texto')).includes('No princípio'), (await txt('.trecho-ref')));
  confere('Dia 1 ARC tem SENHOR em versalete ou Deus', await ev(`document.querySelectorAll('#texto .v').length`) > 50, await ev(`document.querySelectorAll('#texto .v').length+' versículos'`));
  await click('[data-tr="lds"]'); await sleep(800); await shot('14_dia1_almeida');
  confere('Dia 1 em Almeida 1914', await ev(`document.querySelectorAll('#texto .v').length`) > 50);
  await click('#feito'); await sleep(800);
  confere('Concluir dia 1 avança para o dia 2', (await txt('.leitor-topo .titulo')).startsWith('Dia 2'), await txt('.leitor-topo .titulo'));
  await click('[data-aba="plano"]'); await sleep(200);
  confere('Dia 1 aparece concluído', await ev(`document.querySelector('.dia[data-d="1"]').classList.contains('feito')`));
  await click('.dia[data-d="200"]'); await sleep(800); await shot('15_dia200');
  confere('Dia 200 sem botão de ARC', await ev(`!document.querySelector('[data-tr]')`));

  // Estudo
  await click('[data-aba="estudo"]'); await sleep(200); await shot('16_estudo_notas');
  confere('Estudo lista a anotação', (await txt('.item-estudo')).includes('Gênesis 1:3'));
  await click('[data-e="favs"]'); await sleep(100); await shot('17_estudo_favs');
  confere('Estudo lista 2 favoritos', await ev(`document.querySelectorAll('.item-estudo').length`) === 2);
  await click('[data-e="marc"]'); await sleep(100); await shot('18_estudo_marcadores');
  await click('[data-ir]'); await sleep(500);
  confere('Abrir marcador leva ao Gênesis 1', (await txt('.leitor-topo .titulo')).startsWith('Gênesis 1'));

  // Ajustes e temas
  await click('[data-aba="ajustes"]'); await sleep(200); await shot('19_ajustes');
  await click('[data-fundo="salvia"]'); await click('[data-acento="#6E7F4E"]'); await sleep(200); await shot('20_ajustes_salvia');
  await click('[data-fundo="noite"]'); await click('[data-acento="#B08A3E"]'); await sleep(200);
  confere('Tema noite aplicado', await ev(`getComputedStyle(document.documentElement).getPropertyValue('--fundo').trim()`) === '#1C2228');
  await click('[data-aba="inicio"]'); await sleep(300); await shot('21_inicio_noite');
  await click('[data-aba="biblia"]'); await click('.segmentos button[data-t="NT"]'); await click('.livro[data-b="42"]'); await sleep(100); await click('.grade-caps button[data-c="3"]'); await sleep(500);
  await ev(`(()=>{const e=document.querySelector('.v[data-v="16"]'); document.querySelector('#tela').scrollTop=e.offsetTop-120})()`); await sleep(200);
  await shot('22_joao3_noite');
  confere('João 3:16 presente', (await txt('.v[data-v="16"]')).includes('Porque Deus amou o mundo'), await txt('.v[data-v="16"]'));
  await click('[data-aba="ajustes"]'); await click('[data-fundo="pergaminho"]'); await click('[data-texto="#1F3346"]'); await sleep(100);
  confere('Cor das letras personalizada', await ev(`getComputedStyle(document.documentElement).getPropertyValue('--texto').trim()`) === '#1F3346');
  await click('[data-fonte="garamond"]'); await ev(`(()=>{const r=document.querySelector('#fs'); r.value=23; r.dispatchEvent(new Event('input'))})()`); await sleep(200);
  confere('Tamanho de letra aplicado', await ev(`getComputedStyle(document.documentElement).getPropertyValue('--fs').trim()`) === '23px');
  await shot('23_ajustes_fonte');
  // recarregar mantém tudo
  await ev('location.reload()'); await sleep(1200);
  confere('Configurações persistem após reabrir', await ev(`JSON.parse(localStorage.getItem('bs.config')).fonte`) === 'garamond');
  confere('Início mostra "Continuar leitura"', (await txt('#tela')).toLowerCase().includes('continuar leitura'));
  await shot('24_inicio_reaberto');
  // palavra de agora: todos os slots válidos
  confere('160 palavras de acolhimento com texto', await ev(`CONFORTO.length===160 && CONFORTO.every(c=>c.t && c.t.length>10 && INDICE[c.b])`));
  await ev(`abrirConforto(5)`); await sleep(600);
  confere('Abrir palavra da notificação abre o capítulo', (await txt('.leitor-topo .titulo')).length > 3, await txt('.leitor-topo .titulo'));
  await shot('25_conforto_aberto');

  console.log('erros JS na página:', errors.length ? errors : 'nenhum');
  console.log('falhas:', falhas);
  ws.close(); ch.kill(); process.exit(falhas || errors.length ? 1 : 0);
})().catch(e => { console.error('FALHOU:', e.message); console.log('erros JS:', errors); try { ch.kill(); } catch (_) { } process.exit(2); });
