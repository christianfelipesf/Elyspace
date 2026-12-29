'use strict';
/* ============================================================
   MÓDULO: Luz no ar — feixe com volume nas luzes da noite (só no ULTRA)
   Farol da costa, holofote, farol de carro e farol de pouso acendem o ar por onde passam; os postes perto ganham um halo. Com chuva ou neblina o ar segura mais luz.
   Cada luz é um cone. Em 1/4 da tela, o raio de cada ponto é cortado contra o cone (conta exata) e soma a luz só naquele pedaço, até o chão, a nave ou o prédio:
   por isso o feixe passa por trás das coisas. brilho.js soma na imagem olhando a profundidade, igual aos feixes do Sol (feixes.js).
   ============================================================ */
const LuzAr = (() => {
  if (!Traco.pode) return { passar: () => null, soltar() {}, info: () => 'desligado' };
  const { ren } = Cena, N = 12, V = () => new THREE.Vector3(), v4 = n => Array.from({ length: n }, () => new THREE.Vector4());
  const U = { uA: { value: v4(N) }, uD: { value: v4(N) }, uC: { value: v4(N) }, uN: { value: 0 }, uPo: Emissao.u.uPo, uPq: Emissao.u.uPq, uPk: { value: 0 }, uP: { value: new THREE.Vector4() }, tD: { value: null }, uQ: { value: 0 }, t: { value: null }, uPx: { value: new THREE.Vector2() } };
  const alvo = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }), rt = [alvo(), alvo()];
  const mk = fs => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: U, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'precision highp float;varying vec2 vUv;' + fs });
  const mRaio = mk(`uniform vec4 uA[${N}],uD[${N}],uC[${N}],uPo[12],uP;uniform float uN,uPq,uPk,uQ;uniform sampler2D tD; // A: ponta e alcance · D: rumo e cosseno da borda · C: cor e raio da lâmpada
void main(){float d0=texture2D(tD,vUv).r,z=uP.z/max(1.-d0*(1.-uP.z/uP.w),uP.z*1e-6);vec3 e=vec3((vUv*2.-1.)*uP.xy,-1.);float l=length(e),fim=min(z*l,3e4),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec3 d=e/l,s=vec3(0.);
for(int i=0;i<${N};i++){if(float(i)>=uN)break;vec3 A=uA[i].xyz,D=uD[i].xyz;float al=uA[i].w,c2=uD[i].w*uD[i].w,tc=dot(A,d),h2=dot(A,A)-tc*tc;if(h2>al*al)continue;
 float r=sqrt(al*al-h2),t0=max(tc-r,0.),t1=min(tc+r,fim),dD=dot(d,D),oD=-dot(A,D),a=dD*dD-c2,b=2.*(dD*oD+tc*c2),c=oD*oD-dot(A,A)*c2;
 float q=b*b-4.*a*c; // raio contra cone: entre as duas raízes quando cruza de lado; de uma raiz em diante quando olha ao longo dele
 if(abs(a)<1e-6)a=-1e-6;if(q<=0.){if(a<0.)continue;}else{q=sqrt(q);float x=(-b-q)/(2.*a),y=(-b+q)/(2.*a),mi=min(x,y),ma=max(x,y);if(a<0.){t0=max(t0,mi);t1=min(t1,ma);}else if(dD>0.)t0=max(t0,ma);else t1=min(t1,mi);}
 if(t1<=t0)continue;float dt=(t1-t0)/8.,v=0.;for(int k=0;k<8;k++){vec3 p=d*(t0+dt*(float(k)+j))-A;float g=length(p),ca=dot(p,D)/max(g,1e-3);if(ca<=0.)continue;float rb=1.-g/al;v+=smoothstep(uD[i].w,mix(uD[i].w,1.,.75),ca)*max(rb,0.)*rb/(uC[i].w+g*g*.004);}
 float m=dot(d,-D);s+=uC[i].rgb*min(v*dt,60.)*(.55+1.6*pow(max(m,0.),6.));} // de frente para a luz o ar brilha mais
for(int i=0;i<12;i++){if(float(i)>=uPq||uPk<=0.)break;vec3 A=uPo[i].xyz;float tc=dot(A,d),h=sqrt(max(dot(A,A)-tc*tc,.01));s+=vec3(1.,.74,.4)*uPo[i].w*uPk*(atan((min(fim,tc+40.)-tc)/h)+atan(min(tc,40.)/h))/(h+.5)*smoothstep(26.,4.,h)*step(-1.,tc);}
if(ruim(s))s=vec3(0.);gl_FragColor=vec4(s,min(z,3e4));}`);
  const mBorra = mk(`uniform sampler2D t;uniform vec2 uPx;void main(){vec4 c=texture2D(t,vUv);vec3 s=c.rgb;float w=1.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){if(x==0&&y==0)continue;vec4 o=texture2D(t,vUv+vec2(x,y)*uPx);float k=.7*max(0.,1.-abs(o.a-c.a)/(c.a*.15+1.));s+=o.rgb*k;w+=k;}gl_FragColor=vec4(s/w,c.a);}`);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mRaio); quad.frustumCulled = false; const cq = new THREE.Scene(); cq.add(quad); const camQ = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const passo = (m, a) => { quad.material = m; ren.setRenderTarget(a); ren.render(cq, camQ); };
  const up = V(), a = V(), b = V(), sol = V(); let n = 0, inv = null, ar = 1, dens = 0;
  // uma luz: P e rumo em coordenadas do mundo · ang: meia abertura · al: alcance · k: força
  const por = (P, D, ang, al, r, g, bl, k) => { if (n >= N || k < .004) return; a.copy(P).applyMatrix4(inv); if (a.length() > al + 9000) return; b.copy(D).transformDirection(inv); U.uA.value[n].set(a.x, a.y, a.z, al); U.uD.value[n].set(b.x, b.y, b.z, Math.cos(ang)); U.uC.value[n].set(r * k * dens, g * k * dens, bl * k * dens, 1); n++; };
  function passar(prof, cam, w, h) {
    n = 0; const m = Traco.corpo(); if (!Cena.op.luzAr || !m || !prof) return null; const c = Clima.nivel(); ar = Traco.ar(); if (ar <= .02) return null; // no vácuo não há o que acender
    up.copy(cam.position).sub(m.position).normalize(); sol.copy(Astros.atual.pos).sub(cam.position).normalize(); const noite = 1 - Utils.suave(-.1, .08, up.dot(sol)), mol = Math.min(1, Math.max(c.chuva || 0, (c.neve || 0) * .8));
    if (noite < .02) return null; inv = cam.matrixWorldInverse; dens = noite * ar * (1 + 1.6 * mol) * Cena.op.luzAr; // tempo limpo: um fio de luz; na chuva, quase o triplo
    const fp = Miudezas.farolPouso; if (fp > .01) { a.set(0, -.5, -1.3); Heroi.grupo.localToWorld(a); sol.copy(a); b.set(0, -.1, -1).normalize().transformDirection(Heroi.grupo.matrixWorld); por(sol, b.clone(), .16, 70, 1, .94, .8, .05 * fp); }
    if (m === Espaco.terra) { Paisagem.fachosPerto(cam.position, por); Mar.fachosPerto(cam.position, por); } Veiculos.fachosPerto(cam.position, por);
    U.uPk.value = .022 * dens * (.35 + mol); if (!n && !(U.uPq.value > 0)) return null;
    const W = Math.max(1, w >> 2), A = Math.max(1, h >> 2); if (rt[0].width !== W || rt[0].height !== A) for (const r of rt) r.setSize(W, A);
    const e = cam.projectionMatrix.elements; U.uP.value.set(1 / e[0], 1 / e[5], cam.near, cam.far); U.tD.value = prof; U.uN.value = n; U.uPx.value.set(1 / W, 1 / A); passo(mRaio, rt[0]); U.t.value = rt[0].texture; passo(mBorra, rt[1]); return rt[1].texture;
  }
  return { passar, soltar() { for (const r of rt) r.dispose(); }, info: () => ({ n, dens: +dens.toFixed(2), postes: U.uPq.value }) };
})();
