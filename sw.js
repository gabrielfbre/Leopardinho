const CACHE='leopardinho-v43';
const FILES=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png','./icon-maskable-512.png','./apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
// 1.41 (P1): imagens e fonte: cópia guardada primeiro (cada versão tem a sua caixa, então nada fica velho);
// a página e o resto: rede primeiro (pega atualizações), cópia se estiver sem internet.
// Sem internet, só a página em si cai no index.html (antes uma imagem que faltava recebia o index.html).
const ESTATICO=/\/(img|fonts)\//;
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET') return;
  const u=new URL(e.request.url);if(u.origin!==location.origin) return;
  if(ESTATICO.test(u.pathname)){
    e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request).then(r2=>{if(r2.ok){const cp=r2.clone();caches.open(CACHE).then(c=>c.put(e.request,cp));}return r2;})));
    return;}
  e.respondWith(fetch(e.request).then(r=>{if(r.ok){const cp=r.clone();caches.open(CACHE).then(c=>c.put(e.request,cp));}return r;})
    .catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||(e.request.mode==='navigate'?caches.match('./index.html'):Response.error()))));
});
// 1.41 (P1): depois que a página abre, ela pede para guardar o jogo inteiro (lista em arquivos.json), aos poucos, em segundo plano
let baixando=false;
self.addEventListener('message',e=>{if(!e.data||e.data!=='baixaTudo'||baixando)return;baixando=true;
  e.waitUntil(caches.open(CACHE).then(async c=>{try{const r=await fetch('arquivos.json',{cache:'no-store'});const L=await r.json();
    for(const f of L){if(await c.match(f,{ignoreSearch:true}))continue;try{const x=await fetch(f);if(x.ok)await c.put(f,x);}catch(_){}}}catch(_){}baixando=false;}));});
