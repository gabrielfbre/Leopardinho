// Verificação automática do Leopardinho.
// Uso: node testes/verifica.js   (precisa do Playwright instalado: npm i -D playwright && npx playwright install chromium)
// Abre o jogo num navegador sem janela, joga cada fase e cada modo por alguns segundos
// e falha se aparecer erro no console, erro de JavaScript ou imagem/arquivo que não carregou.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');

const RAIZ = path.resolve(__dirname, '..');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png',
  '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg' };
const FASES = ['floresta', 'praia', 'savana', 'neve', 'mistica', 'doces'];
const MODOS = [['mCo', 'Corrida'], ['mCh', 'Chuva de frutas'], ['mIn', 'Corrida sem fim'], ['mBa', 'Balão'], ['mCa', 'Casinha']];
const SEGUNDOS = +(process.env.SEGUNDOS || 4);

const problemas = [];
let etapa = 'abrir o jogo';
const anota = (tipo, txt) => { const l = `[${etapa}] ${tipo}: ${txt}`; if (!problemas.includes(l)) problemas.push(l); };

function servidor() {
  return http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(RAIZ, path.normalize(p));
    if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  }).listen(0);
}

function verificaArquivos() {
  etapa = 'arquivos';
  const html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
  // toda imagem citada no index.html precisa existir
  const refs = new Set([...html.matchAll(/(?:img|fonts)\/[A-Za-z0-9_\-\/]+\.(?:webp|png|jpg|woff2?|ttf)/g)].map(m => m[0]));
  for (const r of refs) if (!fs.existsSync(path.join(RAIZ, r))) anota('arquivo faltando', r);
  // versão do jogo e cache do sw.js andam juntos (versão 1.33 -> leopardinho-v33)
  const v = html.match(/versão 1\.(\d+)/), sw = fs.readFileSync(path.join(RAIZ, 'sw.js'), 'utf8').match(/leopardinho-v(\d+)/);
  if (!v || !sw) anota('versão', 'não achei "versão 1.NN" no index.html ou "leopardinho-vNN" no sw.js');
  else if (v[1] !== sw[1]) anota('versão', `index.html diz 1.${v[1]} mas o CACHE do sw.js é leopardinho-v${sw[1]}`);
  // os blocos que saem da versão da loja precisam estar fechados
  for (const b of ['DEV', 'WEB']) {
    const a = (html.match(new RegExp(b + '-INICIO', 'g')) || []).length, f = (html.match(new RegExp(b + '-FIM', 'g')) || []).length;
    if (a !== f) anota('blocos', `${a} ${b}-INICIO e ${f} ${b}-FIM`);
  }
  // 1.41: arquivos.json (o que o site guarda para funcionar sem internet) tem que bater com as imagens da pasta
  try { const L = JSON.parse(fs.readFileSync(path.join(RAIZ, 'arquivos.json'), 'utf8')), A = require('./lista-arquivos').lista();
    if (JSON.stringify(L) !== JSON.stringify(A)) anota('arquivos.json', 'lista velha: rode node testes/lista-arquivos.js'); }
  catch (e) { anota('arquivos.json', 'não consegui ler: ' + e.message); }
  console.log(`✓ arquivos: ${refs.size} imagens citadas, versão 1.${v && v[1]}`);
}

async function canvasDesenhado(page) {
  // o canvas do jogo não pode estar todo de uma cor só (tela preta/vazia)
  return page.evaluate(() => {
    const c = document.querySelector('canvas'); if (!c || !c.width) return false;
    const t = document.createElement('canvas'); t.width = 40; t.height = 24;
    const x = t.getContext('2d'); x.drawImage(c, 0, 0, 40, 24);
    const d = x.getImageData(0, 0, 40, 24).data, cores = new Set();
    for (let i = 0; i < d.length; i += 4) cores.add(d[i] >> 4 << 8 | d[i + 1] >> 4 << 4 | d[i + 2] >> 4);
    return cores.size > 8;
  });
}

async function joga(page, nome, comeca) {
  etapa = nome;
  await comeca();
  // 1.41: nas fases e modos o botão Início saiu do canto; a partida começou quando aparece o Início (Casinha) ou o Pausar
  await page.waitForFunction(() => ['home', 'pauseBtn'].some(id => getComputedStyle(document.getElementById(id)).display !== 'none'), null, { timeout: 8000 })
    .catch(() => anota('não começou', 'o botão de voltar ao menu não apareceu'));
  const fim = Date.now() + SEGUNDOS * 1000;
  while (Date.now() < fim) { await page.keyboard.press('Space'); await page.waitForTimeout(450); }
  if (!(await canvasDesenhado(page))) anota('tela', 'o canvas parece vazio');
  await page.screenshot({ path: path.join(__dirname, 'telas', nome.replace(/\W+/g, '_') + '.png') });
  // volta ao menu (fecha resultado/pausa se tiverem aberto)
  await page.evaluate(() => { for (const id of ['resHome', 'home']) { const b = document.getElementById(id); if (b && b.offsetParent) { b.click(); return; } }
    const p = document.getElementById('pauseBtn'); if (p && p.offsetParent) { p.click(); const s = document.getElementById('pausaMenu'); if (s) s.click(); } });
  await page.waitForFunction(() => document.getElementById('menu').classList.contains('on'), null, { timeout: 5000 })
    .catch(() => anota('menu', 'não voltou para o menu'));
  console.log(`✓ ${nome}`);
}

(async () => {
  verificaArquivos();
  fs.mkdirSync(path.join(__dirname, 'telas'), { recursive: true });
  const srv = servidor(), url = `http://localhost:${srv.address().port}/index.html`;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 450 }, reducedMotion: 'reduce' }); // celular deitado; sem animação no menu para os cliques funcionarem
  // progresso salvo com todas as fases liberadas, como um jogador que já passou de tudo
  await page.addInitScript(() => {
    if (!localStorage.getItem('leopardinho-v1')) localStorage.setItem('leopardinho-v1', JSON.stringify({ total: 0, fasesOk: 6, nomeSkip: true }));
  });
  page.on('console', m => { if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) anota('erro no console', m.text()); });
  page.on('pageerror', e => anota('erro de JavaScript', e.message));
  page.on('requestfailed', r => anota('não carregou', r.url().replace(url.replace('index.html', ''), '') + ' (' + (r.failure() || {}).errorText + ')'));
  page.on('response', r => { if (r.status() >= 400) anota('não carregou', r.url().replace(url.replace('index.html', ''), '') + ' (' + r.status() + ')'); });

  etapa = 'menu';
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  const nFases = await page.locator('#fases .fase').count();
  if (nFases !== FASES.length) anota('fases', `o menu mostra ${nFases} fases, esperava ${FASES.length}`);
  console.log(`✓ menu abriu com ${nFases} fases`);

  for (const id of FASES) {
    await joga(page, 'Aventura ' + id, async () => {
      await page.click(`#fases .fase[data-id="${id}"]`, { force: true });
      if (!(await page.locator(`#fases .fase[data-id="${id}"].on`).count())) anota('fase', 'não ficou selecionada');
      await page.click('#mAv', { force: true });
    });
  }
  for (const [bt, nome] of MODOS) await joga(page, nome, () => page.click('#' + bt, { force: true }));

  await browser.close(); srv.close();
  if (problemas.length) {
    console.log(`\n✗ ${problemas.length} problema(s):`); for (const p of problemas) console.log('  - ' + p);
    process.exit(1);
  }
  console.log('\nTudo certo! Fotos de cada fase em testes/telas/');
})().catch(e => { console.error(e); process.exit(1); });
