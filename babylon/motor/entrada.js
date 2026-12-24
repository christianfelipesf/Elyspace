// ENTRADA: escolhe o motor (WebGPU → WebGL2), publica o THREE com o renderizador do Babylon e só então carrega os arquivos do jogo, na ordem.
import * as T from 'three';
import { N } from './nucleo.js';
T.ColorManagement.enabled = false; const o = {}; for (const k in T) o[k] = T[k]; window.THREE = o; window.Motor = N;
const q = new URLSearchParams(location.search), api = q.get('api');
async function gpu() {
  if (api === 'webgl' || !navigator.gpu) return; const m = await import('./gpu.js'); await m.ligar();
}
try { if (api === 'webgpu') await gpu(); } catch (e) { console.warn('WebGPU não abriu, usando WebGL2:', e); }
const lista = [...document.querySelectorAll('script[type="elyspace"]')]; for (const s of lista) { const n = document.createElement('script'); n.src = s.dataset.src; n.async = false; await new Promise((k, f) => { n.onload = k; n.onerror = f; document.body.appendChild(n); }); }
try { if (!Cena.ren) throw 0; } catch (e) { document.getElementById('sem3d').hidden = false; }
