/* =====================================================================
 * 26-leitor-codigo.js  ·  Leitor de código de barras (window.LEITOR)
 * Extraído do antigo módulo Equipamentos (removido na 2.96.107): mantém só o
 * leitor usado por "Buscar XML pela chave" (js/72). Motor: zxing-wasm via CDN.
 * Modal próprio no documento (sem Shadow DOM, sem dados, sem Firestore).
 * ===================================================================== */
(function(){
"use strict";
const q=s=>document.querySelector(s);
let SS=null,fin=null,ov=null;
function abrirModal(h){fechar(true);ov=document.createElement('div');ov.id='leitor-codigo-overlay';ov.style.cssText='position:fixed;inset:0;z-index:10002;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:16px';ov.innerHTML='<div style="background:var(--bg-secondary,#fff);color:var(--text-dark,#1d1d1f);border-radius:14px;padding:16px;width:100%;max-width:440px;max-height:92vh;overflow:auto">'+h+'</div>';ov.addEventListener('mousedown',e=>{if(e.target===ov)fechar()});document.body.appendChild(ov)}
function fechar(mantem){stopScan();if(ov){ov.remove();ov=null}}
/* câmera / código de barras (2.95.0: leitor próprio sobre o ZXing em WebAssembly — zxing-wasm 3.1.8, IIFE via CDN. O ZXing em JavaScript puro era lento demais no iPhone, onde o navegador não tem leitor nativo; o motor é o mesmo ZXing, compilado para WASM, e lê o mesmo código bem mais rápido. Recortes, código invertido, lanterna e foto como alternativa. A decodificação roda na thread principal com a guarda `ocupado`: cada tentativa leva ~1-25 ms no WASM, então não trava a tela. Um Worker via CDN foi avaliado e descartado — o ganho seria desprezível e o carregamento do WASM dentro de Worker é mais frágil no Safari. 2.96.7: além de tirar foto, dá para subir uma foto da galeria (EQP.lerFoto, input sem capture) — a decodificação é a mesma da foto tirada na hora.) */
function stopScan(){if(SS){clearInterval(SS.t);clearTimeout(SS.h);try{SS.r&&SS.r.reset()}catch(e){}SS.s&&SS.s.getTracks().forEach(t=>t.stop());SS=null}}
// --- Leitor WASM (zxing-wasm) ---
const WASM_VER='3.1.8';
// Build IIFE (script comum, global ZXingWASM) do pacote "reader" — só decodificação, sem o gerador. O .wasm (~950 KB) vem do jsDelivr por padrão; se o script vier do unpkg, o .wasm vem do unpkg também (ver loadWasm).
const WASMURLS=['https://cdn.jsdelivr.net/npm/zxing-wasm@3.1.8/dist/iife/reader/index.js','https://unpkg.com/zxing-wasm@3.1.8/dist/iife/reader/index.js'];
// Formatos do loop ao vivo: só os 1D que o app usa, Code 128 em primeiro (a chave da DANFE é Code 128; patrimônio/série dos equipamentos também são 1D). Sem os 2D — custam tempo em todo quadro e não aparecem aqui.
const FORMATOS_AO_VIVO=['Code128','Code39','Code93','EAN13','EAN8','UPCA','UPCE','ITF','Codabar'];
// Foto como alternativa: conjunto amplo (os 1D + QR, DataMatrix, PDF417, Aztec).
const FORMATOS_FOTO=['Code128','Code39','Code93','EAN13','EAN8','UPCA','UPCE','ITF','Codabar','QRCode','DataMatrix','PDF417','Aztec'];
// Câmera pedida em 1280x720: o suficiente para ler Code 128 e bem mais leve que Full HD.
const CAM_CONSTRAINTS={video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}},audio:false};
let wasmOrigem=null; // 'jsdelivr' | 'unpkg' — de onde o script do leitor veio
function loadWasm(){return new Promise((ok,no)=>{if(window.ZXingWASM&&ZXingWASM.readBarcodes)return ok();let i=0;const tenta=()=>{if(i>=WASMURLS.length)return no(new Error('biblioteca'));const url=WASMURLS[i++],e=document.createElement('script');e.src=url;e.onload=()=>{if(!(window.ZXingWASM&&ZXingWASM.readBarcodes))return tenta();wasmOrigem=url.indexOf('unpkg.com')>=0?'unpkg':'jsdelivr';if(wasmOrigem==='unpkg'&&ZXingWASM.prepareZXingModule){try{ZXingWASM.prepareZXingModule({overrides:{locateFile:path=>'https://unpkg.com/zxing-wasm@'+WASM_VER+'/dist/reader/'+path}})}catch(err){}}ok()};e.onerror=()=>{e.remove();tenta()};document.head.appendChild(e)};tenta()})}
const ehIOS=()=>/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
// Lê um ImageData com o WASM. `tentarMais` (foto) liga tryHarder/tryRotate/tryInvert; no vídeo ao vivo fica tudo desligado para ser rápido — o giro e a inversão já têm tentativa própria abaixo. Devolve o texto ou null.
async function wasmLer(imgData,formatos,tentarMais){try{const r=await ZXingWASM.readBarcodes(imgData,{formats:formatos,tryHarder:!!tentarMais,tryRotate:!!tentarMais,tryInvert:!!tentarMais,maxNumberOfSymbols:1});return(r&&r.length&&r[0].text)?String(r[0].text):null}catch(e){return null}}
// Inverte os pixels (código branco no fundo preto). O WASM não lê 1D invertido nem com tryInvert (testado na 3.1.8: só 2D invertido lê) — por isso a inversão manual continua, como no ZXing JS de antes; só custa uma segunda tentativa quando a primeira não achou nada. Devolve {data,width,height}, que o readBarcodes aceita como ImageData.
function inverterImageData(imgData){const d=new Uint8ClampedArray(imgData.data);for(let i=0;i<d.length;i+=4){d[i]=255-d[i];d[i+1]=255-d[i+1];d[i+2]=255-d[i+2];d[i+3]=255}return{data:d,width:imgData.width,height:imgData.height}}
// Um quadro do vídeo: desenha (inteiro nos passos pares, recorte central nos ímpares — mais pixels por barra) e tenta ler; se não achar, tenta com os pixels invertidos.
async function wasmQuadro(v,cv,passo){const w=v.videoWidth,h=v.videoHeight;if(!w||!h)return null;
 let sx=0,sy=0,sw=w,sh=h;if(passo%2===1){sw=Math.round(w*.7);sh=Math.round(h*.5);sx=Math.round((w-sw)/2);sy=Math.round((h-sh)/2)} // quadros ímpares: recorte central, mais pixels por barra
 const tw=Math.min(sw,1280),th=Math.round(sh*tw/sw);cv.width=tw;cv.height=th;const cx=cv.getContext('2d',{willReadFrequently:true});cx.drawImage(v,sx,sy,sw,sh,0,0,tw,th);
 const img=cx.getImageData(0,0,tw,th);
 return(await wasmLer(img,FORMATOS_AO_VIVO,false))||(await wasmLer(inverterImageData(img),FORMATOS_AO_VIVO,false))}
// Uma foto: tenta inteiro e recorte central, normal e invertido (o giro fica com o WASM: tryRotate).
async function wasmImagem(img){const W=img.naturalWidth||img.width,H=img.naturalHeight||img.height;if(!W||!H)return null;const esc=Math.min(1,1800/Math.max(W,H)),w=Math.round(W*esc),h=Math.round(H*esc);
 const tmp=document.createElement('canvas');tmp.width=w;tmp.height=h;tmp.getContext('2d').drawImage(img,0,0,w,h);
 const cv=document.createElement('canvas'),cx=cv.getContext('2d',{willReadFrequently:true});
 for(const crop of [0,1]){let sw=w,sh=h,sx=0,sy=0;if(crop){sw=Math.round(w*.8);sh=Math.round(h*.5);sx=Math.round((w-sw)/2);sy=Math.round((h-sh)/2)}
  cv.width=sw;cv.height=sh;cx.drawImage(tmp,sx,sy,sw,sh,0,0,sw,sh);
  const dado=cx.getImageData(0,0,sw,sh);
  const t=(await wasmLer(dado,FORMATOS_FOTO,true))||(await wasmLer(inverterImageData(dado),FORMATOS_FOTO,true));if(t)return t}
 return null}
// Lê o código de um arquivo de foto (tirada na hora ou da galeria): cb(texto) ou cb(null, motivo).
// motivo: 'biblioteca' (o leitor não carregou), 'abrir' (a foto não abriu) ou 'sem-codigo' (foto legível, sem código).
async function lerFoto(file,cb){
 if(!file){cb(null);return}
 try{await loadWasm()}catch(e){cb(null,"biblioteca");return}
 const url=URL.createObjectURL(file),img=new Image();
 img.onload=async()=>{const t=await wasmImagem(img);URL.revokeObjectURL(url);cb(t||null,t?"":"sem-codigo")};
 img.onerror=()=>{URL.revokeObjectURL(url);cb(null,"abrir")};
 img.src=url;
}
// Config do leitor, para os testes automáticos (js/70) e diagnóstico.
function leitorInfo(){return{motor:'zxing-wasm',versao:WASM_VER,urls:WASMURLS.slice(),formatosAoVivo:FORMATOS_AO_VIVO.slice(),formatosFoto:FORMATOS_FOTO.slice(),uploadFoto:true,camera:{largura:CAM_CONSTRAINTS.video.width.ideal,altura:CAM_CONSTRAINTS.video.height.ideal},origem:wasmOrigem}}
async function scan(cb){
 abrirModal(`<h2>Ler código de barras</h2><div style="position:relative"><video id="vid" playsinline muted autoplay style="width:100%;aspect-ratio:4/3;object-fit:cover;background:#000;border-radius:12px;display:block"></video><div style="position:absolute;left:10%;right:10%;top:28%;bottom:28%;border:2px solid rgba(255,255,255,.9);border-radius:10px;box-shadow:0 0 0 999px rgba(0,0,0,.28);pointer-events:none"></div></div><div id="leitor-se" style="margin:8px 0;font-size:13px;color:var(--text-light)">Aponte a câmera para o código e mantenha-o dentro do quadro…</div><div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:8px"><label class="actions-button is-neutral" style="cursor:pointer">📷 Tirar foto<input id="foto" type="file" accept="image/*" capture="environment" style="display:none"></label><label class="actions-button is-neutral" style="cursor:pointer">🖼️ Foto da galeria<input id="fotoGaleria" type="file" accept="image/*" style="display:none"></label><button id="lant" type="button" class="actions-button is-neutral" style="display:none">🔦 Lanterna</button></div><div style="margin-bottom:8px"><label style="display:block;font-size:13px;margin-bottom:4px">Ou digite / bipe com o leitor</label><input id="man" style="width:100%;box-sizing:border-box;padding:10px;border:1px solid var(--border-color);border-radius:8px;font:inherit" placeholder="Código" onkeydown="if(event.key=='Enter')LEITOR.fin(this.value)"></div><div style="display:flex;gap:8px"><button type="button" class="actions-button is-neutral" onclick="LEITOR.fechar()">Cancelar</button></div>`);
 SS={};const st=t=>{const e=q("#leitor-se");if(e)e.textContent=t};
 const done=v=>{try{navigator.vibrate&&navigator.vibrate(60)}catch(e){}fechar();if(v)cb(String(v).trim())};fin=done;
 const meu=SS; // se a janela fechar e abrir de novo, não mexe na leitura nova
 const aoFoto=ev=>{const f=ev.target.files&&ev.target.files[0];ev.target.value="";if(!f)return;st("Lendo a foto…");
  lerFoto(f,(t,motivo)=>{if(t)done(t);else st(motivo==="biblioteca"?"Não consegui carregar a biblioteca de leitura (sem internet?). Digite o código abaixo.":motivo==="abrir"?"Não consegui abrir a foto. Digite o código abaixo.":"Não consegui ler essa foto. Tente de novo mais perto, com boa luz e o código reto; ou digite abaixo.")})};
 q("#foto").addEventListener("change",aoFoto);
 q("#fotoGaleria").addEventListener("change",aoFoto);
 try{const v=q("#vid");
  const pedir=async()=>{try{return await navigator.mediaDevices.getUserMedia(CAM_CONSTRAINTS)}catch(e){if(e&&(e.name==="NotAllowedError"||e.name==="SecurityError"))throw e;return await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false})}};
  const stream=await pedir();if(SS!==meu){stream.getTracks().forEach(t=>t.stop());return}SS.s=stream;
  v.srcObject=stream;await v.play();
  try{const tr=stream.getVideoTracks()[0],cap=tr.getCapabilities?tr.getCapabilities():{};
   if(cap.focusMode&&cap.focusMode.indexOf("continuous")>=0)tr.applyConstraints({advanced:[{focusMode:"continuous"}]}).catch(()=>{});
   if(cap.torch){const b=q("#lant");b.style.display="";let on=false;b.onclick=()=>{on=!on;tr.applyConstraints({advanced:[{torch:on}]}).catch(()=>{})}}}catch(e){}
  SS.h=setTimeout(()=>st("Dica: afaste ou aproxime até o código ficar nítido, use boa luz, segure firme. Se não ler, use “Tirar foto” ou “Foto da galeria”."),7000);
  let nativo=null;
  if(!ehIOS()&&"BarcodeDetector" in window){try{nativo=new BarcodeDetector();const f=BarcodeDetector.getSupportedFormats?await BarcodeDetector.getSupportedFormats():[1];if(!f.length)nativo=null}catch(e){nativo=null}}
  if(nativo){SS.t=setInterval(async()=>{try{const r=await nativo.detect(v);if(r.length)done(r[0].rawValue)}catch(e){}},200)}
  else{await loadWasm();if(SS!==meu)return;const cv=document.createElement("canvas");let passo=0,ocupado=false;
   SS.t=setInterval(async()=>{if(ocupado||v.readyState<2)return;ocupado=true;try{const t=await wasmQuadro(v,cv,passo++);if(t)done(t)}catch(e){}finally{ocupado=false}},140)}
 }catch(e){const nome=e&&e.name||"erro";
  st(nome==="NotAllowedError"?"A câmera foi bloqueada. Permita o acesso à câmera nos Ajustes do navegador, ou use “Tirar foto” ou “Foto da galeria” / digite o código abaixo.":nome==="Error"&&/biblioteca/.test(e.message||"")?"Não consegui carregar a biblioteca de leitura (sem internet?). Use “Tirar foto” ou “Foto da galeria” ou digite o código abaixo.":"Câmera indisponível aqui ("+nome+"). Use “Tirar foto” ou “Foto da galeria” ou digite o código abaixo.");
  const m=q("#man");if(m)m.focus()}
}

const LEITOR=window.LEITOR=window.LEITOR||{};
LEITOR.scan=scan;LEITOR.lerFoto=lerFoto;LEITOR.leitor=leitorInfo;LEITOR.fechar=()=>fechar();
LEITOR.fin=v=>{if(fin)fin(v)};
/* leandromendonssa */
})();
/* ARQ_V */ (window.ARQ_V = window.ARQ_V || {})['js/26-leitor-codigo.js'] = '2.96.107';
