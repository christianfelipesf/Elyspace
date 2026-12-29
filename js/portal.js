'use strict';
/* ============================================================
   MÓDULO: Portal — a viagem cinematográfica (tecla 1 com um mundo mirado)
   · portal = JANELA: o disco mostra uma foto do outro lado (tirada uma vez, na abertura), com paralaxe conforme a câmera anda;
     a borda ondula, e em volta há uma coroa de filamentos de energia e faíscas que são sugadas para dentro.
     O disco escreve profundidade: a nave some de verdade ao cruzar o plano;
   · túnel: tubo que serpenteia entre os dois portais, com a boca de saída crescendo na frente;
   · faixas de cinema (letterbox), título do destino e dica de pular.
   abrir(p, dir, cor, raio, estilo, { up, cor2, img }) · fechar() · foto(...) devolve a textura do lugar pedido.
   ============================================================ */
const Portal = (() => {
  const { scene, ren, coarse, ultra, cru } = Cena, V = () => new THREE.Vector3();
  const RUIDO = `float hP(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float nP(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hP(i),hP(i+vec3(1,0,0)),f.x),mix(hP(i+vec3(0,1,0)),hP(i+vec3(1,1,0)),f.x),f.y),mix(mix(hP(i+vec3(0,0,1)),hP(i+vec3(1,0,1)),f.x),mix(hP(i+vec3(0,1,1)),hP(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fP(vec3 p){return nP(p)*.6+nP(p*2.13+7.)*.28${cru ? '+.06' : '+nP(p*4.4+3.)*.14'};}`;
  const VS = 'varying vec3 vL;void main(){vL=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
  // cor da parede do túnel num ponto (direção q em volta do eixo, z ao longo). Usada pela parede de verdade e pela boca vista da cabine: as duas têm de dar a MESMA imagem
  const TUN = `vec3 tunCor(vec2 q,float z,float prof,float t,vec3 k1,vec3 k2){float tw=z*.006+t*.5;float ca=cos(tw),sa=sin(tw);q=mat2(ca,-sa,sa,ca)*q;
float n=fP(vec3(q*2.1,z*.011)),m=fP(vec3(q*6.5,z*.0042+4.)),e=nP(vec3(q*26.,z*.006));
float nuv=smoothstep(.38,.85,n),fio=pow(1.-abs(2.*m-1.),9.),risco=pow(e,11.)*3.2;
vec3 c=k1*(.035+.5*nuv*nuv)+mix(k1,k2,.55)*fio*.95+(k2+.25)*risco;
float an=fract(z/210.);c+=k2*pow(1.-abs(2.*an-1.),26.)*(.35+.9*n); // aros de luz que passam
return mix(c,(k2*.75+.35),prof*.9);}`; // prof: a saída clareia lá no fundo
  const tunT = { value: 0 }, COMP = 900, RT = 34; // relógio da parede, comprimento e raio do túnel
  // a janela: foto do outro lado + borda que ondula; uAb: 0 só o vórtice de energia, 1 a janela limpa
  const FS_J = `precision highp float;uniform float uT,uA,uAb,uTem,uTT;uniform vec3 uC,uC2,uCam;uniform sampler2D uImg;varying vec3 vL;${RUIDO}${TUN}
void main(){vec2 p=vL.xy;float r=length(p);if(r>1.)discard;vec2 q=p/max(r,1e-4);
float giro=(1.-uAb)*4.*(1.-r)+uT*.5;float ca=cos(giro),sa=sin(giro);vec2 pr=mat2(ca,-sa,sa,ca)*p;
float n=fP(vec3(pr*2.6,uT*.35)),b=smoothstep(.5,1.,r);
vec3 d=normalize(vL-uCam);vec2 par=clamp(d.xy/max(abs(d.z),.3),-1.,1.);
vec2 uv=p*.4+par*.17;uv+=q*sin(r*24.-uT*6.)*.006*(1.-b*.5)+q*(n-.5)*.22*b*b;uv+=q*b*b*b*.1; // onda na superfície e lente na borda
vec3 neb=mix(uC*.18,uC2,pow(n,2.2))*(.5+.9*n)+vec3(1.)*pow(max(0.,1.-r),6.)*.5; // sem foto (espaço profundo, estação): nuvem de energia
vec4 ft=texture2D(uImg,.5+vec2(-uv.x,uv.y));vec2 ce=uv*70.;float hs=hP(vec3(floor(ce),3.)),es=step(.93,hs)*smoothstep(.22,.0,length(fract(ce)-.5-(vec2(fract(hs*91.),fract(hs*57.))-.5)*.5))*fract(hs*131.);
vec3 im=uTem>.5?ft.rgb+(uTem>1.5?(vec3(es)*1.3+uC*.12*pow(n,3.))*(1.-clamp(ft.a,0.,1.)):vec3(0.)):neb;
if(uTem>2.5){vec3 dv=vL-uCam;float A=max(dot(dv.xy,dv.xy),1e-7),B=dot(p,dv.xy),t=(-B+sqrt(max(B*B-A*(r*r-1.),0.)))/A,z=t*abs(dv.z)*34.;vec2 h=p+dv.xy*t; // visto da cabine: um furo de verdade. O raio do olho segue até a parede do túnel que está atrás
 if(z<900.)im=tunCor(normalize(h+1e-5),z,smoothstep(.45,1.,z/900.),uTT,uC,uC2);else{vec2 g=clamp(dv.xy/max(abs(dv.z),1e-3)*.5,-.49,.49);im=texture2D(uImg,.5+vec2(-g.x,g.y)).rgb;}}
float esp=pow(.5+.5*sin(atan(pr.y,pr.x)*5.+log(r+.03)*8.-uT*5.),2.);vec3 vor=mix(uC*.25,uC2*1.2,esp*n*1.6)+vec3(1.)*exp(-r*r*9.)*.9;
float rev=smoothstep(0.,.35,uAb*1.45-r+(n-.5)*.35); // a janela se abre do centro para a borda, com contorno rasgado
vec3 c=mix(vor,im,rev);c+=uC2*(smoothstep(0.,.5,rev)*(1.-smoothstep(.5,1.,rev)))*1.1;
c+=uC*pow(r,9.)*(.35+.8*n)+uC2*pow(r,40.)*.9;
gl_FragColor=vec4(c,uA*(1.-smoothstep(.985,1.,r)));}`;
  // coroa de energia em volta do aro
  const FS_C = `precision highp float;uniform float uT,uA,uF;uniform vec3 uC,uC2;varying vec3 vL;${RUIDO}
void main(){vec2 p=vL.xy;float r=length(p);if(r<.9||r>1.7)discard;vec2 q=p/r;float x=r-1.;
float n=fP(vec3(q*3.2,x*3.-uT*1.1)),m=fP(vec3(q*9.,x*5.-uT*2.3));
float fil=pow(1.-abs(2.*m-1.),7.)*exp(-max(x,0.)*7.),halo=exp(-abs(x)*(9.-4.*n)),linha=exp(-abs(x+.004)*90.);
float fim=1.-smoothstep(.35,.7,x);vec3 c=uC*halo*(.35+.7*n)+mix(uC,uC2,.6)*fil*1.5*uF+(uC2*.7+.5)*linha*1.7;
gl_FragColor=vec4(c*uA*fim,1.);}`;
  const gDisco = new THREE.CircleGeometry(1.01, 96), gCoroa = new THREE.RingGeometry(.88, 1.72, 96, 1), gOnda = new THREE.RingGeometry(.93, 1.05, 72, 1), NF = cru ? 60 : 130;
  const branco = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); branco.needsUpdate = true;
  function criar() {
    const g = new THREE.Group(); g.visible = false; scene.add(g);
    const u = { uT: { value: 0 }, uA: { value: 0 }, uAb: { value: 0 }, uF: { value: 1 }, uTem: { value: 0 }, uTT: tunT, uImg: { value: branco }, uC: { value: new THREE.Color() }, uC2: { value: new THREE.Color() }, uCam: { value: V() } };
    const disco = new THREE.Mesh(gDisco, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS_J, uniforms: u, transparent: true, side: THREE.DoubleSide, fog: false }));
    disco.onBeforeRender = (r, sc, c) => { u.uCam.value.setFromMatrixPosition(c.matrixWorld); disco.worldToLocal(u.uCam.value); };
    const coroa = new THREE.Mesh(gCoroa, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS_C, uniforms: u, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -40, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
    const mo = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), onda = new THREE.Mesh(gOnda, mo);
    const fp = new Float32Array(NF * 3), fa = Array.from({ length: NF }, () => [Math.random() * 6.283, 1 + Math.random() * .9, .5 + Math.random() * 1.4, (Math.random() - .5) * .5]), fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
    const pts = new THREE.Points(fg, new THREE.PointsMaterial({ size: coarse ? 2.4 : 2, sizeAttenuation: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    disco.renderOrder = 3; coroa.renderOrder = onda.renderOrder = pts.renderOrder = 4;
    for (const o of [disco, coroa, onda, pts]) { o.frustumCulled = false; if (ultra) o.layers.set(1); g.add(o); }
    let tA = 0, estado = 'fechado', raio = 40, est = 0;
    return {
      g, u, disco, get raio() { return raio; },
      abrir(p, dir, cor, r, e, op = {}) { g.position.copy(p); g.up.copy(op.up || THREE.Object3D.DEFAULT_UP); g.lookAt(p.clone().add(dir)); g.rotation.z += 0; raio = r || 40; est = e || 0; u.uC.value.set(cor || 0x5fd8ff); u.uC2.value.set(op.cor2 || 0xe6f8ff); mo.color.copy(u.uC.value); pts.material.color.copy(u.uC2.value);
        u.uTem.value = op.furo ? 3 : op.img ? op.espaco ? 2 : 1 : 0; u.uImg.value = op.img || branco; u.uAb.value = op.pronto ? 1 : 0; estado = op.pronto ? 'aberto' : 'abrindo'; tA = op.pronto ? 9 : op.adianta || 0; onda.visible = false; disco.visible = !op.vazado; g.visible = true; },
      fechar(ja) { if (ja) { estado = 'fechado'; g.visible = false; } else if (estado !== 'fechado') { estado = 'fechando'; tA = 0; } },
      atualizar(dt, t) {
        if (!g.visible) return; tA += dt; let s = 1, sx = 1, sy = 1; u.uF.value = 1;
        if (estado === 'abrindo') {
          const k = Math.min(1, tA / (est === 2 ? .95 : .7));
          if (est === 1) { sx = Math.max(.03, Utils.suave(.25, 1, k)); sy = Utils.suave(0, .4, k); } // fenda: um risco de luz em pé que se alarga
          else { s = Utils.suave(0, .75, k) * (1 + Math.sin(k * Math.PI) * .12); } // cresce, passa um pouco do tamanho e assenta
          u.uF.value = 1 + (1 - k) * 2.2; if (k >= 1) estado = 'aberto';
        } else if (estado === 'fechando') { const k = Math.min(1, tA / .5); s = 1 - k * k * k; if (est === 1) sx = Math.max(.02, 1 - k * 1.1); u.uF.value = 1 + k * 3; if (k >= 1) { estado = 'fechado'; g.visible = false; return; } }
        else s = 1 + .008 * Math.sin(t * 5);
        u.uAb.value = estado === 'fechando' ? 1 - Math.min(1, tA / .4) : Math.max(u.uAb.value, Utils.suave(.35, 1.35, tA));
        g.scale.set(Math.max(.001, s * sx) * raio, Math.max(.001, s * sy) * raio, Math.max(.001, s) * raio);
        const ko = estado === 'fechando' ? 1 : tA / (est === 3 ? 1.2 : .8); onda.visible = ko < 1; if (ko < 1) { onda.scale.setScalar(1 + ko * (est === 3 ? 4 : 2.2)); mo.opacity = (1 - ko) * (1 - ko) * .7; } // onda de choque
        u.uT.value = t % 1000; u.uA.value = Math.min(1, s * 1.4);
        const P = fg.attributes.position; // faíscas: nascem longe, giram cada vez mais rápido e são engolidas pela borda
        for (let i = 0; i < NF; i++) { const f = fa[i]; f[1] -= dt * f[2] * (.25 + .5 / f[1]); f[0] += dt * f[2] * 1.6 / f[1]; f[3] *= 1 - dt * .9; if (f[1] < .93) { f[1] = 1.35 + Math.random() * .6; f[3] = (Math.random() - .5) * .7; } P.setXYZ(i, Math.cos(f[0]) * f[1], Math.sin(f[0]) * f[1], f[3]); }
        P.needsUpdate = true; pts.material.opacity = .85 * Math.min(1, s);
      },
      get aberto() { return g.visible; },
    };
  }
  const A = criar(), B = criar(), boca = criar();
  // ---------- FOTO do outro lado: desenha a cena uma vez, pequena, de um lugar qualquer. O que anda junto da câmera (céu, estrelas) vai junto
  const corA = new THREE.Color(), LADO = cru ? 256 : coarse ? 384 : 768, fotos = {}, camF = new THREE.PerspectiveCamera(90, 1, 1, Config.camLonge);
  function foto(nome, p, dir, up, corpo, camJogo) {
    const rt = fotos[nome] || (fotos[nome] = new THREE.WebGLRenderTarget(LADO, LADO, { depthBuffer: true })), ant = ren.getRenderTarget(), jx = [], vis = [], us = [], fundo = scene.background, nev = scene.fog, ca = ren.getClearAlpha(); ren.getClearColor(corA);
    camF.near = camJogo.near; camF.far = camJogo.far; camF.position.copy(p); camF.up.copy(up); camF.lookAt(V().copy(p).add(dir)); camF.layers.mask = camJogo.layers.mask; camF.updateProjectionMatrix(); camF.updateMatrixWorld();
    try {
      for (const o of scene.children) if (o !== camJogo && o.position.distanceToSquared(camJogo.position) < 1e-2) { jx.push([o, o.position.clone()]); o.position.copy(p); }
      for (const o of [A.g, B.g, boca.g, tubo, Terreno.eu]) { vis.push([o, o.visible]); o.visible = false; }
      vis.push([Heroi.g, Heroi.g.visible]); Heroi.g.visible = false;
      if (corpo) { // destino: só o mundo (e sua atmosfera), sem o céu do lugar de onde se sai; as estrelas são do shader da janela
        for (const o of corpo.parent === scene ? scene.children : [...scene.children, ...corpo.parent.children]) { if (o === corpo.parent) continue; const dele = o.position.distanceToSquared(corpo.position) < 4; if (!dele && !o.isLight) { vis.push([o, o.visible]); o.visible = false; continue; }
          o.traverse(x => { const u = x.material && x.material.uniforms; if (u && u.uVis) { us.push([u.uVis, u.uVis.value]); u.uVis.value = 1; } }); if (o === corpo || (o.material && o.material.uniforms && o.material.uniforms.uEspA)) { vis.push([o, o.visible]); o.visible = o === corpo || o.material.uniforms.uInt.value > 0; } }
        us.push([Planetas.uHazeK, Planetas.uHazeK.value]); Planetas.uHazeK.value = 0; us.push([{ set value(v) { Massa.u.uMsB.value.w = v; } }, Massa.u.uMsB.value.w]); Massa.u.uMsB.value.w = 0; camF.near = 10; camF.updateProjectionMatrix(); ren.setClearColor(0, 0); scene.background = null; scene.fog = null;
      }
      Planetas.recortar(Espaco.terra, camF); ren.setRenderTarget(rt); ren.clear(); ren.render(scene, camF);
    } catch (e) { Debug.er && Debug.er('foto do portal: ' + e.message); return null; }
    finally { ren.setRenderTarget(ant); for (const [o, q] of jx) o.position.copy(q); for (const [o, v] of vis.reverse()) o.visible = v; for (const [x, v] of us.reverse()) x.value = v; ren.setClearColor(corA, ca); scene.background = fundo; scene.fog = nev; Planetas.recortar(Espaco.terra, camJogo); }
    return rt.texture;
  }
  // ---------- TÚNEL: tubo opaco em volta da nave (esconde o resto do mundo). A nave fica parada; quem corre é o desenho da parede
  const L = COMP, uTu = { uT: tunT, uZ: { value: 0 }, uCv: { value: 1 }, uFp: { value: 0 }, uV: { value: 0 }, uA: { value: 1 }, uC: { value: new THREE.Color() }, uC2: { value: new THREE.Color() } };
  const gT = new THREE.CylinderGeometry(RT, RT, L + 90, cru ? 28 : 48, cru ? 26 : 60, true); gT.rotateX(Math.PI / 2); gT.translate(0, 0, L / 2 - 45);
  const CURVA = 'uniform float uZ,uCv;vec2 curva(float z,float t){z-=uZ;float k=clamp(z/900.,0.,1.);k*=k*uCv;return vec2(sin(z*.0062+t*.9),cos(z*.0049+t*.7))*95.*k;}' /* a curva é sempre à frente da nave: perto dela o tubo é reto */;
  const tubo = new THREE.Mesh(gT, new THREE.ShaderMaterial({ side: THREE.BackSide, fog: false, uniforms: uTu,
    vertexShader: `uniform float uT;varying vec3 vL;${CURVA}void main(){vL=position;vec3 p=position;p.xy+=curva(p.z,uT);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `precision highp float;uniform float uT,uV,uA,uZ,uFp;uniform vec3 uC,uC2;varying vec3 vL;${RUIDO}${TUN}
void main(){if(uFp>.5&&vL.z>900.)discard; // da cabine a ponta do túnel é aberta: por ela se vê o mundo de verdade
float pf=smoothstep(.45,1.,clamp(vL.z/900.,0.,1.))*(uFp>.5?mix(1.,.3,smoothstep(0.,700.,uZ)):1.);vec3 c=tunCor(normalize(vL.xy),vL.z+uV,pf,uT,uC,uC2);
gl_FragColor=vec4(c*uA,1.);}` })); tubo.frustumCulled = false; tubo.visible = false; tubo.renderOrder = -1; if (ultra) tubo.layers.set(1); scene.add(tubo);
  const eixo = V(), acima = V(), ladoT = V();
  const tunel = {
    abrir(p, dir, up, cores, img) { uTu.uZ.value = 0; uTu.uCv.value = 1; uTu.uFp.value = 0; eixo.copy(dir); acima.copy(up); ladoT.crossVectors(up, dir).normalize(); tubo.position.copy(p); tubo.up.copy(up); tubo.lookAt(V().copy(p).add(dir)); uTu.uC.value.set(cores[0]); uTu.uC2.value.set(cores[1]); uTu.uT.value = Math.random() * 20; uTu.uV.value = 0; tubo.visible = true;
      boca.abrir(p.clone().addScaledVector(dir, L), dir, cores[0], 32, 0, { up, cor2: cores[1], img, espaco: true, pronto: true }); },
    // k: 0..1 do trajeto; a boca vem do fundo e engole a nave
    passo(dt, k) { uTu.uT.value += dt; uTu.uV.value += dt * (380 + 520 * k); uTu.uA.value = .35 + .65 * Math.min(1, k * 6); const z = L * Math.pow(1 - Utils.suave(.15, 1, k), 1.25) + 6, w = Math.min(1, z / 900) ** 2, t = uTu.uT.value;
      boca.g.position.copy(tubo.position).addScaledVector(eixo, z).addScaledVector(ladoT, Math.sin(z * .0062 + t * .9) * 95 * w).addScaledVector(acima, Math.cos(z * .0049 + t * .7) * 95 * w); },
    seguir(p) { boca.g.position.sub(tubo.position).add(p); tubo.position.copy(p); }, // o mundo de destino anda na órbita: o túnel vai junto
    // DA CABINE: o tubo fica parado, com a ponta aberta no lugar da saída, e é a nave que voa por dentro dele. z: posição da nave no eixo (0 = entrada, COMP = saída)
    abrirFp(p, dir, up, cores) { eixo.copy(dir); acima.copy(up); ladoT.crossVectors(up, dir).normalize(); tubo.up.copy(up); tubo.position.copy(p); tubo.lookAt(V().copy(p).add(dir)); uTu.uC.value.set(cores[0]); uTu.uC2.value.set(cores[1]); uTu.uV.value = 0; uTu.uA.value = 1; uTu.uFp.value = 1; uTu.uCv.value = 0; tubo.visible = true;
      boca.abrir(p, dir, cores[1], RT, 0, { up, cor2: cores[1], pronto: true, vazado: true }); this.passoFp(p, 0, 0); },
    passoFp(p, z, cv) { // p: ponto da saída (anda com o mundo)
      uTu.uZ.value = z; uTu.uCv.value = cv; tubo.position.copy(p).addScaledVector(eixo, -L); const f = L - z, w = Math.min(1, Math.max(0, f / 900)) ** 2 * cv, t = uTu.uT.value;
      boca.g.position.copy(p).addScaledVector(ladoT, Math.sin(f * .0062 + t * .9) * 95 * w).addScaledVector(acima, Math.cos(f * .0049 + t * .7) * 95 * w); },
    relogio(dt) { uTu.uT.value = (uTu.uT.value + dt) % 500; },
    fechar() { tubo.visible = false; boca.fechar(true); }, get ativo() { return tubo.visible; },
  };
  // faixas de cinema e título
  const ui = document.createElement('div'); ui.id = 'cenaUI';
  ui.innerHTML = '<div class="lbT"></div><div class="lbB"><span></span><small></small></div>';
  document.body.appendChild(ui);
  const titulo = ui.querySelector('.lbB span'), pula = ui.querySelector('.lbB small');
  return {
    A, B, tunel, foto, COMP, RT,
    atualizar(dt, t) { A.atualizar(dt, t); B.atualizar(dt, t); boca.atualizar(dt, t); },
    cinema(on, txt) { if (on) { const s = Controle.diz('Espaço pula', 'toque para pular', 'A pula'); if (pula.textContent !== s) pula.textContent = s; } document.body.classList.toggle('cena', !!on); if (txt !== undefined) titulo.textContent = txt; },
  };
})();
