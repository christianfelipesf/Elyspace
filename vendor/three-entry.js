import * as T from 'three';
T.ColorManagement.enabled = false; // mantém o visual do r128 (sem conversão sRGB automática)
const o = {}; for (const k in T) o[k] = T[k];
window.THREE = o;
