'use strict';
/* ============================================================
   MÓDULO: Discos — anéis dos planetas e discos dos buracos negros
   · ANÉIS: milhares de anéis finos por conta (sem imagem): de longe aparecem as faixas grandes, chegando perto surgem os finos e,
     dentro deles, os blocos de gelo. O planeta faz sombra no anel, o anel faz sombra no planeta (planetas.js) e, contra o Sol, a poeira acende.
   · BURACO NEGRO: o caminho da luz é calculado ponto a ponto, curvado pela gravidade. Por isso a parte de trás do disco aparece por cima
     e por baixo da sombra. O lado que gira na sua direção é mais claro e azulado.
   ============================================================ */
const Discos = (() => {
  const { lite, cru, ultra } = Cena, V = (x, y, z) => new THREE.Vector3(x, y, z), uT = { value: 0 };
  const RUI = 'float h1(float n){return fract(sin(n*127.1)*43758.5453);}float n1(float x){float i=floor(x),f=x-i;f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}float h2(vec2 p){vec3 q=fract(vec3(mod(p,1021.).xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}';
  // o: { R raio do planeta, ri, ro, cor, sol (uniforme no mundo), tipo 0 comum · 1 Saturno · 2 tênue, sem semente, op, vis }
  function anel(o) {
    const uSol = { value: V(0, 1, 0) }, uCam = { value: V() }, qi = new THREE.Quaternion(), mi = new THREE.Matrix4();
    const mat = Relat.shader(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, extensions: { derivatives: true },
      uniforms: { uT, uSol, uCam, uFo: Planetas.uFo, uVis: o.vis || { value: 1 }, uCor: { value: new THREE.Color(o.cor) }, uD: { value: new THREE.Vector4(o.R, o.ri, o.ro, o.sem % 97) }, uOp: { value: o.op || 1 } },
      vertexShader: 'varying vec3 vL;void main(){vL=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z-=gl_Position.w*1.5e-6;}', // de tão longe a profundidade não separa o anel do planeta (gomos piscavam): ele vem um fio para a frente e quem o esconde é a conta abaixo
      fragmentShader: `precision highp float;uniform vec3 uSol,uCam,uCor;uniform vec4 uD,uFo;uniform float uT,uVis,uOp;varying vec3 vL;${RUI}
float oit(float x,float f,float w){float k=clamp(1.3-w*f*1.6,0.,1.);return k>0.?(n1(x*f+uD.w*f*.37)-.5)*k:0.;}
void main(){float r=length(vL.xy),x=(r-uD.y)/(uD.z-uD.y);if(x<0.||x>1.)discard;float w=fwidth(x);vec3 E=vL-uCam;float dc=length(E);vec3 D=E/max(dc,1e-3),L=normalize(uSol);{float t=-dot(uCam,D);if(t>0.&&t<dc&&length(uCam+D*t)<uD.x*.9985)discard;} // atrás do planeta
float fi=oit(x,9.,w)*.5+oit(x,27.,w)*.55+oit(x,83.,w)*.6+oit(x,260.,w)*.55${cru ? '' : '+oit(x,900.,w)*.5+oit(x,3100.,w)*.4'},d,to=1.;
${o.tipo === 1 ? `float C=smoothstep(0.,.03,x),B=smoothstep(.25,.285,x),cs=smoothstep(.635,.642,x)*(1.-smoothstep(.71,.722,x)),en=smoothstep(.905,.908,x)*(1.-smoothstep(.915,.918,x)),A=smoothstep(.71,.722,x);
d=mix(.2*C,1.05,B)*(1.+fi*mix(1.1,.75,B));d=mix(d,.62*(1.+fi*.5),A);d*=1.-.93*cs;d*=1.-.9*en;d*=1.-smoothstep(.972,.98,x);d+=.35*smoothstep(.986,.99,x)*(1.-smoothstep(.993,.997,x));to=mix(.72,1.,B)*mix(1.,.86,A)+fi*.22;` :
  o.tipo === 2 ? `float g=n1(x*14.+uD.w);d=(.1+pow(n1(x*31.+uD.w*3.),5.)*1.5+oit(x,160.,w)*.12)*(.4+g)+smoothstep(.86,.89,x)*(1.-smoothstep(.93,.96,x))*.9;d*=smoothstep(0.,.05,x)*smoothstep(1.,.95,x);d=max(d,0.);` :
  `float g=n1(x*5.+uD.w),g2=n1(x*17.+uD.w*2.);d=(.25+1.1*smoothstep(.25,.7,g))*(1.+fi*1.1);d*=1.-.94*smoothstep(.78,.84,g2);d*=smoothstep(0.,.04,x)*(1.-smoothstep(.95,1.,x));to=.8+.4*g+fi*.25;`}
d*=1.-min(uFo.x+uFo.y,1.);if(d<.002)discard; // sem gravidade puxando, o anel se espalhou
// de perto: blocos de gelo e aglomerados que giram com o anel
float pe=1.-smoothstep(${lite ? '900.,3500.' : '1800.,9000.'},dc),br=0.,fp=max(length(dFdx(vL.xy)),length(dFdy(vL.xy)));pe*=1.-smoothstep(5.,22.,fp);if(pe>0.){float a=uT*.0016;vec2 p=mat2(cos(a),-sin(a),sin(a),cos(a))*vL.xy;float m=n2(p*.012)*.6+n2(p*.047)*.4,p2=(1.-smoothstep(120.,900.,dc))*(1.-smoothstep(1.,3.2,fp));d*=1.+(m-.5)*1.3*pe;
 if(p2>0.){vec2 q=p*.16,i=floor(q),f=fract(q)-.5;float s=h2(i),b=smoothstep(.34*s,.1*s,length(f-(vec2(h2(i+7.),h2(i+13.))-.5)*.75))*step(.35,s);d=mix(d,d*(.45+1.5*b),p2);br=b*p2*step(.9,h2(i+3.));}}
float lz=abs(L.z),mu=max(abs(D.z),.06),al=1.-exp(-max(d,0.)*1.7/mu*mix(1.,mu,.55));
float mesmo=step(0.,-D.z*L.z),luz=mix(.16+.5*exp(-d*1.6),1.,mesmo)*(.45+.55*smoothstep(0.,.35,lz)); // do lado escuro só passa a luz que o atravessa
float fw=pow(max(dot(D,L),0.),10.)*exp(-d*1.1)*1.5; // contra o Sol a poeira fina acende
float b=dot(vL,L),h=sqrt(max(dot(vL,vL)-b*b,0.)),so=b<0.?smoothstep(uD.x*.985,uD.x*1.012,h):1.; // sombra do planeta
vec3 c=uCor*to*(luz*1.05+fw)+vec3(1.)*br*.6*mesmo;c=mix(c*vec3(.03,.035,.05),c,so);
${cru ? 'al=mix(al,floor(al*6.+.5)/6.,.7*smoothstep(5000.,40000.,dc));' : ''}gl_FragColor=vec4(c,clamp(al*uOp,0.,1.)*uVis*smoothstep(1.,14.,dc));}` }), 'anel');
    const m = new THREE.Mesh(new THREE.RingGeometry(o.ri, o.ro, lite ? 144 : 256, 1), mat);
    m.onBeforeRender = (r, s, cam) => { m.getWorldQuaternion(qi).invert(); uSol.value.copy(o.sol.value).applyQuaternion(qi); uCam.value.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(mi.copy(m.matrixWorld).invert()); };
    return m;
  }
  // sombra do anel no planeta: m já girado e filho do planeta
  function sombra(mesh, m, ri, ro, k) { const u = mesh.material.uniforms; if (!u.uAnN) return; u.uAnN.value.set(0, 0, 1).applyQuaternion(m.quaternion); u.uAnR.value.set(ri, ro, k); }

  // ---------- buraco negro: luz curvada. Unidade: raio do horizonte (uGW também; uGR em u). th: giro do disco em volta de x
  const RM = 10;
  function buraco(Rh, th) {
    const uCam = { value: V(0, 0, 50) }, mi = new THREE.Matrix4(), PAS = cru ? 26 : lite ? 30 : ultra ? 70 : 46;
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      uniforms: { uT: { value: 0 }, uA: { value: 1 }, uB: { value: 1 }, uCam, uRh: { value: Rh }, uGR: { value: Rh * 3.1 }, uGW: { value: .17 }, uBr: { value: -9 }, uN: { value: V(0, -Math.sin(th), Math.cos(th)) } },
      vertexShader: 'varying vec3 vO;void main(){vO=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=min(gl_Position.z,gl_Position.w*.9999999);}', // a face de trás da bolha: o que está na frente (a nave) cobre o buraco
      fragmentShader: `precision highp float;uniform vec3 uCam,uN;uniform float uT,uA,uB,uRh,uGR,uGW,uBr;varying vec3 vO;${RUI}
// LENTE: o céu de trás, visto pelo raio já desviado. Estica em arcos, dobra em volta da sombra e anda conforme a nave se move
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
vec3 ceu(vec3 d){float a=dot(d,vec3(.36,.8,.48)),g=n2(d.xz*5.+d.y*3.)*.6+n2(d.yx*13.)*.4;vec3 c=vec3(.004,.005,.01)+vec3(.11,.1,.14)*exp(-a*a*9.)*g*g*2.4;
for(int k=0;k<${cru || lite ? 1 : 2};k++){vec3 p=d*(k==0?24.:58.),i=floor(p),f=fract(p)-.5;float h=h3(i);if(h>.66){float q=h3(i+7.)-.5,b=h3(i+3.),t=length(f-q*.5);c+=mix(vec3(1.,.84,.7),vec3(.75,.88,1.),b)*(smoothstep(k==0?.2:.3,.04,t)*(1.+b)+exp(-t*t*26.)*.16)*(k==0?1.7:1.1);}}return c;}
vec3 E1,E2;float nuv(vec2 q,float R,float f){float w=pow(R,-1.5)*f,c=cos(w),s=sin(w);vec2 p=vec2(q.x*c+q.y*s,q.y*c-q.x*s);vec2 g=p/R;return n2(vec2(R*2.6,0.)+g*3.2)*.6+${cru ? '.2' : 'n2(vec2(R*7.,9.)+g*7.)*.4'};}
vec4 disco(vec3 q,vec3 rd,float w){float al=dot(q,uN);q-=uN*al;float R=length(q),k=(R-1.75)/6.25;if(k<0.||k>1.)return vec4(0.);float Ra=R+al*1.7+al*al*6./R;vec2 u=vec2(dot(q,E1),dot(q,E2));
float f=fract(uT*.05),m;m=mix(nuv(u*(1.+al*.5/R),Ra,f*26.+3.),nuv(u*(1.+al*.5/R),Ra,(fract(f+.5))*26.+3.),abs(f*2.-1.)); // vale para todos os níveis: enrolando sem fim, em minutos o gás virava um chiado que parecia girar com a câmera · duas voltas que se revezam: o gás gira sem enrolar para sempre
${cru || lite ? 'float lo=length(uCam),fi=n1(Ra*7.)*.5+mix(.5,n1(Ra*19.),clamp(1.6-lo*.025,0.,1.))*.3+.1' : 'float fi=n1(Ra*7.)*.5+n1(Ra*19.)*.3+n1(Ra*47.)*.2'},d=(.3+1.3*fi)*(.25+1.45*m)*smoothstep(0.,.05,k)*smoothstep(1.,.45,k)*smoothstep(uGW*.6,uGW*1.4,abs(R-uGR/uRh));
float t=pow(1.-k,1.6);vec3 c=mix(vec3(.75,.12,.02),vec3(1.,.5,.14),smoothstep(0.,.45,t));c=mix(c,vec3(1.,.9,.72),smoothstep(.4,.95,t));
if(uBr>-8.){float z=clamp((7.6-R)/4.6,0.,1.),da=mod(atan(u.y,u.x)-uBr-z*4.4+3.1416,6.2832)-3.1416,b=exp(-pow(da*R/(1.25-.5*z),2.))*(1.-z)*smoothstep(8.,7.2,R);d+=b*2.2;c+=vec3(1.,.62,.3)*b*(.5+1.1*m);} // o rio de gás da estrela entra no disco e enrola: aqui dentro ele curva junto com a luz
float be=.6/sqrt(R),D=sqrt(1.-be*be)/(1.-be*dot(cross(uN,q)/R,-rd));c=mix(c,c*vec3(.75,.95,1.45),clamp((D-1.)*1.6,0.,1.));c*=pow(D,3.)*sqrt(1.-1./R)*(.4+1.05*t)*uB*${ultra ? '(.26+.75*m)' : '(.45+1.1*m)'};return vec4(c,1.-exp(-d*1.5*w));}
void main(){E1=vec3(1.,0.,0.);E2=cross(uN,E1);vec3 v=normalize(vO-uCam),p=uCam;if(dot(uCam,uCam)>${(RM * RM * .96).toFixed(1)}){p=vO-v*2.*dot(vO,v);if(dot(vO,v)<0.)discard;}
vec3 h=cross(p,v);float H=dot(h,h),s0=dot(p,uN),tr=1.,cap=0.,mi=99.;vec3 col=vec3(0.);
for(int i=0;i<${PAS};i++){float r=length(p);mi=min(mi,r);if(r<1.03){cap=1.;break;}if(r>${RM.toFixed(1)}*1.01&&dot(p,v)>0.)break;float dt=r*${cru || lite ? '.19' : ultra ? '.085' : '.125'};
 v-=1.5*H*p/(r*r*r*r*r)*dt;vec3 q=p+v*dt;float s1=dot(q,uN);
 // o disco tem espessura, e mais alta por fora: o gás de cada passo é somado de uma vez (conta exata), então não aparecem camadas. Sem isso, de lado ele era um risco de papel
 float H=.025+r*.05;if(r<10.&&(s0*s1<0.||min(abs(s0),abs(s1))<H*3.2)){float lv=length(v)*dt,ad=abs(s1-s0),w=abs(sign(s1)*(1.-exp(-abs(s1)/H))-sign(s0)*(1.-exp(-abs(s0)/H)));
 w=ad>H*.02?w*.5*lv/ad:.5*lv/H*exp(-abs(s0)/H);
 if(w>.03){float tx=mix(.5,clamp(s0/(ad>1e-5?s0-s1:1e-5),0.,1.),smoothstep(H*.3,H*1.5,ad));vec3 z=mix(p,q,tx);vec4 g=disco(z,normalize(v),min(w,6.));col+=tr*g.rgb*g.a;tr*=1.-g.a*.9;}}p=q;s0=s1;}
if(cap<.5&&mi<1.9&&length(p)<3.)cap=1.;if(cap<.5)col+=tr*vec3(1.,.8,.52)*(exp(-abs(mi-1.5)*9.)*.5+exp(-abs(mi-1.5)*2.2)*.1)*uB; // luz que deu a volta quase inteira: o anel fino em torno da sombra
float le=cap>.5?0.:1.-smoothstep(4.5,9.3,sqrt(H));if(le>.0)col+=tr*le*ceu(normalize(v));gl_FragColor=vec4(col*uA,(cap>.5?1.:1.-tr*(1.-le))*min(uA,1.));}` });
    const m = new THREE.Mesh(new THREE.SphereGeometry(RM, 40, 26), mat); m.scale.setScalar(Rh); m.onBeforeRender = (r, s, cam) => uCam.value.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(mi.copy(m.matrixWorld).invert()); return m;
  }
  // disco visto de longe, plano (quasar, pulsar): gás em espiral que gira mais depressa por dentro
  function espiral(r0, r1, dentro, fora) {
    return new THREE.Mesh(new THREE.RingGeometry(r0, r1, 96, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending, uniforms: { uT, uA: { value: 1 }, uC1: { value: new THREE.Color(dentro) }, uC2: { value: new THREE.Color(fora) } },
      vertexShader: 'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `precision highp float;uniform float uT,uA;uniform vec3 uC1,uC2;varying vec2 vP;${RUI}void main(){float r=length(vP),k=(r-${r0.toExponential(4)})/${(r1 - r0).toExponential(4)},l=log(max(k,1e-3)+.05),a=l*3.1-uT*.25,c=cos(a),s=sin(a);vec2 g=vP/r;g=vec2(g.x*c+g.y*s,g.y*c-g.x*s);
float br=pow(.5+.5*(g.x*g.x-g.y*g.y),2.),m=n2(g*3.+l*2.3)*.6+n2(g*8.-l*5.)*.4,f=n1(k*40.)*.5+n1(k*110.)*.5,i=(.18+.9*br)*(.25+1.3*m)*(.6+.7*f)*pow(1.-k,1.8)*smoothstep(0.,.04,k);
vec3 q=mix(uC2,uC1,pow(1.-k,3.));gl_FragColor=vec4((q*i*2.2+vec3(1.)*pow(1.-k,14.)*.7)*uA,1.);}` }));
  }
  return { anel, sombra, buraco, espiral, uT };
})();
