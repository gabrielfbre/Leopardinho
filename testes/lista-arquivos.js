// Gera arquivos.json: a lista de imagens e fontes que o site guarda para funcionar sem internet (sw.js, 1.41).
// Uso: node testes/lista-arquivos.js   (a verificação automática avisa se a lista ficou velha)
const fs=require('fs'),path=require('path');const RAIZ=path.resolve(__dirname,'..');
function lista(){const L=[];const anda=d=>{for(const n of fs.readdirSync(path.join(RAIZ,d)).sort()){const r=d+'/'+n;if(fs.statSync(path.join(RAIZ,r)).isDirectory())anda(r);else if(/\.(webp|png|jpg|woff2)$/.test(n))L.push(r);}};anda('img');anda('fonts');return L;}
module.exports={lista};
if(require.main===module){const L=lista();fs.writeFileSync(path.join(RAIZ,'arquivos.json'),JSON.stringify(L)+'\n');console.log(L.length+' arquivos em arquivos.json');}
