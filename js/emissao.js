'use strict';
/* ============================================================
   MÓDULO: Emissão — coisas que brilham iluminam o que está em volta (só no ULTRA, dentro do path tracing)
   Junta as luzes do quadro: jato dos motores, plasma da reentrada, luzes de navegação, pilotos perto e os 3 anéis mais próximos.
   Cada uma é um segmento (A→B) ou um círculo, na forma real; a luz cai com o quadrado da distância e pega a cor da superfície.
   De dia a câmera está regulada para o Sol: elas quase somem. À noite, na sombra e dentro da cidade, aparecem.
   ============================================================ */
const Emissao = (() => {
  const N = 10, M = 3, Q = 12, v4 = n => Array.from({ length: n }, () => new THREE.Vector4()), v3 = n => Array.from({ length: n }, () => new THREE.Vector3());
  const u = { uEa: { value: v4(N) }, uEb: { value: v3(N) }, uEc: { value: v3(N) }, uAp: { value: v4(M) }, uAn: { value: v4(M) }, uAc: { value: v3(M) }, uEn: { value: 0 }, uEm: { value: 0 }, uNa: { value: new THREE.Vector3() }, uPo: { value: v4(Q) }, uPq: { value: 0 }, uCim: { value: new THREE.Vector3(0, 1, 0) } }, luzP = []; // Ea.w: força (u²) · Ap.w: raio · An.w: força
  const a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(), sol = new THREE.Vector3(), c = new THREE.Color(), perto = [];
  let n = 0, ligado = true, inv = null, exp = 1;
  // pontos em coordenadas do mundo; forca em u² (vale 1 a √forca de distância)
  const por = (A, B, cor, forca, sempre, livre) => { if (n >= N || !(forca > .01)) return; u.uEa.value[n].set(...a.copy(A).applyMatrix4(inv).toArray(), forca * (sempre ? .4 + .6 * exp : exp) * (livre ? -1 : 1)); /* negativo: luz por fora do casco, que nada tampa */ u.uEb.value[n].copy(B).applyMatrix4(inv); u.uEc.value[n].set(cor.r, cor.g, cor.b); n++; };
  return {
    u,
    GLSL: `uniform vec4 uEa[${N}],uAp[${M}],uAn[${M}];uniform vec3 uEb[${N}],uEc[${N}],uAc[${M}];uniform float uEn,uEm,uPq;uniform vec4 uPo[${Q}];uniform vec3 uCim;uniform vec3 uNa;
float cai(vec3 L,vec3 n,float k){float d2=dot(L,L);return k/(d2+k)*smoothstep(.0015,.006,k/(d2+k))*max(0.,(dot(n,L)*inversesqrt(d2+1e-6)+.15)/1.15);}
// a luz chega até p? anda pela tela de p até perto da fonte (folga: o que fica junto dela não conta). Só com a opção "Sombra das luzes"
float chega(vec3 p,vec3 n,vec3 L,float folga){float l=length(L);if(uSl<.5||l<folga+.5)return 1.;vec3 d=L/l,o=p+n*(.05-p.z*.002);float j=fract(ru(gl_FragCoord.xy)+uQ*.618034);l-=folga;
for(int i=0;i<12;i++){vec3 q=o+d*l*(float(i)+j)/12.;if(q.z>-.6)break;vec2 u=tela(q);if(fora(u))break;float dz=-q.z-zD(u);if(dz>.06-q.z*.002&&dz<2.5-q.z*.01&&!marcador(u))return .12;}return 1.;}
vec3 emite(vec3 p,vec3 n,float agua,vec3 on){vec3 s=vec3(0.),V=normalize(p);float pr=mix(.12,1.,smoothstep(3.8,7.,length(p-uNa))); // a própria nave: a nacele e o casco tampam quase toda a luz do jato
for(int i=0;i<${N};i++){if(float(i)>=uEn)break;vec3 A=uEa[i].xyz,e=uEb[i]-A,L=A+e*clamp(dot(p-A,e)/max(dot(e,e),1e-5),0.,1.)-p;float k=abs(uEa[i].w),f=cai(L,n,k)*(uEa[i].w<0.?1.:pr);
 if(agua>.02)f=mix(f,f*.15+k/(dot(L,L)+k)*pow(max(dot(normalize(normalize(L)-V),on),0.),28.)*1.5,agua);if(f>.04)f*=chega(p,n,L,4.);s+=uEc[i]*f;} // na água: o brilho espelhado, partido pelas ondas
for(int i=0;i<${M};i++){if(float(i)>=uEm)break;vec3 w=p-uAp[i].xyz,h=w-uAn[i].xyz*dot(w,uAn[i].xyz);vec3 L=h*(uAp[i].w/max(length(h),1e-3))-w;s+=uAc[i]*cai(L,n,uAn[i].w)*(1.-smoothstep(12.,65.,length(L)))*(1.-agua*.85);}
for(int i=0;i<${Q};i++){if(float(i)>=uPq)break;vec3 L=uPo[i].xyz-p;float d2=dot(L,L),f=40./(d2+40.);if(f<.03)continue;float h=dot(L,uCim); // POSTES: luz para baixo, em parede, árvore, carro e nave; o chão já tem o círculo pintado (cidades.js)
 s+=vec3(1.,.74,.4)*2.8*uPo[i].w*f*smoothstep(.03,.1,f)*max(0.,(dot(n,L)*inversesqrt(d2+1e-4)+.2)/1.2)*smoothstep(-1.,1.5,h)*(1.-smoothstep(.85,.97,dot(n,uCim))*smoothstep(3.,4.2,h))*(1.-agua)*(f>.12?chega(p,n,L,1.):1.);}
return s;}
`,
    testar(v) { const k = ligado; ligado = v; return () => { ligado = k; }; },
    // chamado depois de desenhar a cena: as posições já são as deste quadro
    juntar(cam, mesh, ar) {
      n = 0; u.uEm.value = u.uPq.value = 0; inv = cam.matrixWorldInverse;
      if (ligado) {
        let dia = .5; if (mesh) { up.copy(cam.position).sub(mesh.position).normalize(); sol.copy(Astros.atual.pos).sub(cam.position).normalize(); dia = Utils.clamp((up.dot(sol) + .05) / .35, 0, 1); }
        exp = 1 - .8 * dia * (.6 + .4 * ar);
        u.uNa.value.copy(Heroi.grupo.position).applyMatrix4(inv); Raios.emissores(por); Heroi.emissores(por); Visita.emissores(por);
        perto.length = 0; for (const o of Bots.bots) if (o.glow.visible && o.mesh.visible) { const d = o.pos.distanceTo(cam.position); if (d < 400) perto.push([d, o]); }
        perto.sort((x, y) => x[0] - y[0]); for (const [, o] of perto.slice(0, 2)) por(o.pos, o.pos, c.set(o.cor), 60);
        perto.length = 0; for (const r of Aneis.lista) if (r.m.visible && r.escAtual > .05) { const d = r.m.position.distanceTo(cam.position); if (d < 700) perto.push([d, r]); }
        perto.sort((x, y) => x[0] - y[0]); let m = 0;
        for (const [, r] of perto.slice(0, M)) {
          a.copy(r.m.position).applyMatrix4(inv); b.set(0, 0, 1).transformDirection(r.m.matrixWorld).transformDirection(inv);
          u.uAp.value[m].set(a.x, a.y, a.z, r.m.scale.x * (Config.anelRaio - 2)); u.uAn.value[m].set(b.x, b.y, b.z, 70 * exp * (r.m.material.transparent ? .5 : 1)); c.copy(r.m.material.color); u.uAc.value[m].set(c.r, c.g, c.b); m++;
        }
        u.uEm.value = m;
        const noite = mesh ? 1 - Utils.suave(-.1, .1, up.dot(sol)) : 0; if (noite > .02) { // o ponto de busca fica um pouco à frente de quem olha; o último da fila entra apagado, para nenhum acender de estalo
          b.set(0, 0, -30).applyMatrix4(cam.matrixWorld); Paisagem.postesPerto(b, Q, luzP); const lim = luzP.length > Q ? luzP[Q][0] : 200; let k = 0;
          for (const [d, x, y, z] of luzP) { if (k >= Q) break; a.set(x, y, z).applyMatrix4(inv); u.uPo.value[k++].set(a.x, a.y, a.z, noite * (1 - Utils.suave(lim * .75, lim, d))); } u.uPq.value = k; u.uCim.value.copy(up).transformDirection(inv); }
      }
      u.uEn.value = n; return n + u.uEm.value + u.uPq.value;
    },
  };
})();
