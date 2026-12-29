'use strict';
/* ============================================================
   MÓDULO: Cidades — a planta das cidades e vilarejos da Terra
   A MESMA conta em JS (onde ficam os prédios: paisagem.js) e em GLSL (as ruas pintadas no chão: planetas.js).
   1. AVENIDAS: seguem as linhas dos campos (campos.js). Por isso as rodovias, a ferrovia e as estradas de terra entram na cidade como avenidas.
   2. BAIRROS: cada quadra grande (1150 u) se parte em 4 bairros de tamanhos diferentes, com ruas próprias, em grade: cada rua atravessa o bairro, de avenida a avenida (desencontradas, davam em lugar nenhum).
   3. ZONAS: a indústria fica junto da rodovia e da ferrovia; bairros ricos e pobres se agrupam em regiões; o resto é centro e classe média.
   Tudo se repete a cada 253000 u (220 quadras), como o resto do chão.
   ============================================================ */
const Cidades = (() => {
  const { Q, H, by, mod, lugar } = Campos, N = 220, CENTRO = 0, MEDIO = 1, RICO = 2, POBRE = 3, INDUSTRIA = 4, VILA = 5;
  //            centro medio rico pobre indústria vilarejo
  const LX = [64, 90, 122, 60, 172, 210], LY = [54, 52, 76, 35, 120, 132], HW = [4, 3.6, 3.4, 2.5, 5, 2.1], AV = 8, AS = 6, CALC = 3, LONGE = Cena.ultra ? 2300 : Cena.lite ? 1060 : 1500; // quarteirão, meia largura da rua, avenidas. As ruas são todas RETAS (em curva, vistas do alto, pareciam ondas)
  function bairro(ci, cj, id, vila) {
    const i = mod(ci, N), j = mod(cj, N), n = H(i, j, 201), sx = Q * (.36 + .28 * by(n, 0)), sy = Q * (.34 + .32 * by(n, id & 1 ? 16 : 8)), m = H(i, j, 210 + id), m2 = H(i, j, 220 + id), a = i % 10, b = j % 10;
    const faixa = a === 9 || a === 0 || a === 4 || a === 5 || b === 4 || b === 5, ren = .6 * by(H(i >> 1, j >> 1, 230), 0) + .4 * by(m, 8), tp = vila ? VILA : by(m, 0) < (faixa ? .3 : .04) ? INDUSTRIA : ren < .3 ? POBRE : ren > .7 ? RICO : by(m, 16) < .42 ? CENTRO : MEDIO;
    const x0 = id & 1 ? sx : 0, x1 = id & 1 ? Q : sx, y0 = id & 2 ? sy : 0, y1 = id & 2 ? Q : sy;
    return { ci, cj, id, tp, ren, x0, x1, y0, y1, xm: (x0 + x1) / 2, ym: (y0 + y1) / 2, co: 1, si: 0, s: m & 1023, lx: LX[tp] * (.85 + .4 * by(m2, 0)), ly: LY[tp], hw: HW[tp] };
  }
  // ponto (u, v) da planta do bairro -> posição local na quadra grande
  const o = [0, 0];
  function local(D, u, v) { o[0] = D.xm + u * D.co + v * D.si; o[1] = D.ym - u * D.si + v * D.co; return o; }
  // folga até a calçada das avenidas em volta do bairro (negativo: na avenida ou fora)
  const folga = (D, x, y) => D.tp === VILA ? Math.min(x - D.x0, D.x1 - x, y - D.y0, D.y1 - y) - 3 - CALC : Math.min(x - D.x0 - (D.id & 1 ? AS : AV), D.x1 - x - (D.id & 1 ? AV : AS), y - D.y0 - (D.id & 2 ? AS : AV), D.y1 - y - (D.id & 2 ? AV : AS)) - CALC;
  const fil = (D, j) => H(j, D.s, 231), borda = (D, j) => (j + (by(fil(D, j), 0) - .5) * .36) * D.ly;
  // quarteirões do bairro a menos de r de (x, y): [x0, x1, y0, y1, sorteio, rua de terra?], já sem rua nem calçada
  function* quadras(D) {
    const r = Math.hypot(D.x1 - D.x0, D.y1 - D.y0) / 2, m = Math.ceil(r / D.ly) + 1;
    for (let j = -m; j <= m; j++) { const lx = D.lx, sh = .5, y0 = borda(D, j), y1 = borda(D, j + 1), n = Math.ceil(r / lx) + 1;
      for (let i = -n; i <= n; i++) { const g = D.hw + CALC, B = { i, j, x0: (i - sh) * lx + g, x1: (i + 1 - sh) * lx - g, y0: y0 + g, y1: y1 - g, h: H(i + j * 131, D.s, 232) }; const p = local(D, (B.x0 + B.x1) / 2, (B.y0 + B.y1) / 2); if (folga(D, p[0], p[1]) > -(B.x1 - B.x0) / 2) yield B; } }
  }
  const f = v => { const s = String(+(+v).toFixed(6)); return /\./.test(s) ? s : s + '.'; }, W1 = 6.283185307 / 11500, W2 = 6.283185307 / 2300, tab = (n, t) => `const float ${n}[6]=float[6](${t.map(f).join()});`;
  // praças e campinhos (também no JS): sorteio do quarteirão
  const PRACA = .07, CAMPO = .11;
  // cidP(g, vila): preenche o que as pinturas precisam. cC: distância do meio-fio para dentro do quarteirão (negativa: rua) · cD: até o meio da rua
  // cW: meia largura · cS: ao longo da rua · cO: até o meio-fio da outra rua · cL: lado · cN: número da rua · cT: zona · cH: sorteios do quarteirão · cR: da rua · cAv: avenida · cQ: ponto na planta
  const GLSL = `${tab('cLX', LX)}${tab('cLY', LY)}${tab('cHW', HW)}
float cC=0.,cD=0.,cW=4.,cS=0.,cO=9.,cL=1.,cN=0.,cAv=0.;int cT=0;vec3 cH=vec3(0.);float cR=0.,cAs=0.;vec2 cQ=vec2(0.),cDi=vec2(1.,0.);vec4 cBl=vec4(0.);
void cidP(vec2 g,bool vila){vec2 w=g+70.*sin(g.yx*${f(W1)}+vec2(0.,2.))+20.*sin(g.yx*${f(W2)}+vec2(1.,0.)),cf=floor(w/${f(Q)}),p=w-cf*${f(Q)};ivec2 c=fM(ivec2(cf),${N});
 uint n=fH(c,201);int id=0;vec2 p0=vec2(0.),p1=vec2(${f(Q)});float sx=${f(Q)}*(.36+.28*fB(n,0u));if(p.x>sx){p0.x=sx;id=1;}else p1.x=sx;float sy=${f(Q)}*(.34+.32*fB(n,id==1?16u:8u));if(p.y>sy){p0.y=sy;id+=2;}else p1.y=sy;
 uint m=fH(c,210+id),m2=fH(c,220+id);int a=c.x%10,b=c.y%10;bool fx=a==9||a==0||a==4||a==5||b==4||b==5;float ren=.6*fB(fH(c/2,230),0u)+.4*fB(m,8u);
 cT=vila?5:fB(m,0u)<(fx?.3:.04)?4:ren<.3?3:ren>.7?2:fB(m,16u)<.42?0:1;
 float ly=cLY[cT],hw=cHW[cT];int s=int(m&1023u);
 vec2 l=p-(p0+p1)*.5,q=l;cQ=q;
 int j=int(floor(q.y/ly));
#define CJ(k) ((float(k)+(fB(fH(ivec2(k,s),231),0u)-.5)*.36)*ly)
 float y0=CJ(j),y1=CJ(j+1);if(q.y<y0){j-=1;y1=y0;y0=CJ(j);}else if(q.y>y1){j+=1;y0=y1;y1=CJ(j+1);}
 float lx=cLX[cT]*(.85+.4*fB(m2,0u)),x=q.x/lx+.5;int i=int(floor(x));x=(x-float(i))*lx;
 uint hb=fH(ivec2(i+j*131,s),232);cH=vec3(fB(hb,0u),fB(hb,8u),fB(hb,16u));cBl=vec4(x-lx*.5,q.y-(y0+y1)*.5,lx*.5,(y1-y0)*.5);
 vec2 e=vec2(min(x,lx-x),min(q.y-y0,y1-q.y)),b0=p-p0,b1=p1-p,eb=min(b0,b1),wb=vec2((b0.x<b1.x)==(id%2==0)?${f(AV)}:${f(AS)},(b0.y<b1.y)==(id<2)?${f(AV)}:${f(AS)});if(vila)wb=vec2(3.);
 vec4 d=vec4(e-hw,eb-wb);float dm=min(min(d.x,d.y),min(d.z,d.w));cC=dm;cAv=0.;cW=hw;cDi=vec2(0.,1.);
 if(dm==d.x){cD=e.x;cS=q.y;cO=min(d.y,min(d.z,d.w));cL=x<lx*.5?1.:-1.;cN=float(i+(cL<0.?1:0))+400.;}
 else if(dm==d.y){cDi=vec2(1.,0.);cD=e.y;cS=q.x;cO=min(d.x,min(d.z,d.w));cL=q.y-y0<y1-q.y?1.:-1.;cN=float(j+(cL<0.?1:0))+.5;}
 else if(dm==d.z){cDi=vec2(0.,1.);cD=eb.x;cW=wb.x;cS=w.y;cO=min(min(d.x,d.y),d.w);cL=b0.x<b1.x?1.:-1.;cN=900.+float(id);cAv=1.;}
 else{cDi=vec2(1.,0.);cD=eb.y;cW=wb.y;cS=w.x;cO=min(min(d.x,d.y),d.z);cL=b0.y<b1.y?1.:-1.;cN=950.+float(id);cAv=1.;}
 cR=fB(fH(ivec2(int(cN*2.),s),233),0u);}
`;
  // pintura das ruas e dos quarteirões. ck: quanto é cidade; na beira o asfalto vira terra, afina e some (nada de asfalto que acaba na grama)
  const CHAO = `float ck=abs(vCid);vec3 cr0=carro;if(uK<.5&&ck>.045&&slope<.09&&rdv.a<.99){
 vec3 Pg=vD-uOm+uOc-N*vA,an=abs(N),e0,e1;vec2 g;if(an.x>=an.y&&an.x>=an.z){g=Pg.yz;e0=vec3(0,1,0);e1=vec3(0,0,1);}else if(an.y>=an.z){g=Pg.zx;e0=vec3(0,0,1);e1=vec3(1,0,0);}else{g=Pg.xy;e0=vec3(1,0,0);e1=vec3(0,1,0);}
 float aw=max(px/max(abs(dot(normalize(vNm),V)),.12),.03);bool vi=vCid<0.;cidP(g,vi);
#define LI(x) clamp((x)/aw+.5,0.,1.)
#define FX(x,w) (LI((w)-abs(x))*min(1.,2.*(w)/aw))
 float t=smoothstep(.16,.24,ck),bo=vf(Pr*.5,.5)-.5,gr=vf(Pr*.09+5.,.09),w2=1.-smoothstep(9.,30.,aw),pd=1.-smoothstep(1.,6.,aw),sl=(1.-smoothstep(.04,.065,slope))*(1.-rdv.a),mL=smoothstep(.2,.3,ck)*sl,lz=0.;
 float mR=cAv>.5?smoothstep(.05,.1,ck)*(1.-smoothstep(.06,.085,slope))*(1.-rdv.a):smoothstep(.13,.2,ck)*(1.-smoothstep(.05,.075,slope))*(1.-rdv.a);vec3 terra=mix(vec3(.5,.39,.26),vec3(.62,.51,.35),gr),lo,ru;float rua,calc=0.;
 if(vi){ // VILAREJO: estrada de terra, terreiro em volta das casas e, atrás delas, as roças compridas de cada família
  cC+=bo*1.5;rua=LI(-cC);ru=terra;mR*=.92;float te2=smoothstep(.45,.7,gr+.22*(1.-smoothstep(4.,16.,cC)))*.6;
  float nn=floor(cQ.x/24.);uint hr=fH(ivec2(int(nn),int(cH.z*255.)),7);float kr=fB(hr,0u),ln=mix(.5,smoothstep(.3,.7,abs(fract(cQ.y/2.4)-.5)*2.),clamp(.9/aw-.3,0.,1.));
  vec3 pl=mix(vec3(.42,.32,.2),kr<.3?vec3(.74,.62,.27):kr<.75?vec3(.33,.47,.17):vec3(.5,.6,.25),ln)*(.9+.2*fB(hr,8u));lo=mix(col,terra,te2);
  lo=mix(lo,mix(pl,col*.8,FX(abs(cQ.x/24.-nn-.5)*24.-12.,.6)),LI(cC-27.)*step(.2,kr)*.9);lz=.75*exp(-(pow(cC-7.,2.)+pow((fract(cS/22.)-.5)*22.,2.))*.035)*step(128.,float(fH(ivec2(int(floor(cS/22.)),int(cN*2.)),8)&255u))*(1.-cAv)*smoothstep(4.,14.,cO-cC); /* o poste de cada luz está em paisagem.js (mesmo sorteio); some antes da esquina: ali a emenda das duas ruas cortava o círculo em linha reta */ ru=mix(ru,ru*.8,FX(abs(cD)-.8,.25)*pd);
 }else{
  bool pob=cT==3,ind=cT==4;float tr=cAv>.5?1.-smoothstep(.1,.22,ck):1.-t; // tr: rua de terra, só onde a cidade já acabou. Dentro dela é tudo asfalto e toda rua vai de avenida a avenida
  cC+=(1.-smoothstep(.08,.26,ck))*cW*.55+tr*bo*1.6;rua=LI(-cC);calc=(LI(${f(CALC)}-cC)-rua)*(1.-tr)*(pob?.55:1.);
  vec3 as=(cAv>.5?vec3(.235,.24,.255):vec3(.265,.27,.28))*(.88+.24*gr);
  if(pd>0.){float re2=fB(fH(ivec2(int(floor(cS/6.5)),int(cN*2.)),7),0u),bx=step(.12,fract(cS/6.5))*step(cD,cW*(.3+re2));as=mix(as,as*(re2<.12?.72:1.22),pd*bx*step(re2,.24)*(1.-cAv)); // remendos
   as*=1.-.2*smoothstep(1.1,.2,abs(abs(cD-cW*.525)-.75))*pd;if(pob)as=mix(as,vec3(.3,.25,.2),smoothstep(.2,.3,bo)*.8*pd);} // trilho dos pneus e buracos
  vec3 br=vec3(.86);float lv=smoothstep(3.4,3.8,cO);if(cW>3.5&&!pob){as=mix(as,cAv>.5&&cW>7.?mix(vec3(.27,.42,.17),as,1.-lv):vec3(.86,.68,.2),cAv>.5&&cW>7.?FX(cD,1.)*lv:FX(cD,.13)*lv*step(fract(cS/7.),.55)*.8);
   if(cAv>.5&&cW>7.)as=mix(as,br,FX(cD-4.5,.1)*step(fract(cS/9.),.45)*lv*.8);
   as=mix(as,br,step(.7,cO)*step(cO,2.9)*smoothstep(0.,.1,.25-abs(fract(cD/1.15)-.5))*pd*.8);} // faixas, canteiro da avenida e faixa de pedestre
  ru=mix(as,terra*(1.-.18*FX(cD-.9,.4)*pd),tr);
  float cen=smoothstep(.5,.78,ck);vec3 con=mix(vec3(.5,.48,.45),vec3(.42,.41,.39),cH.y);
  lo=cT==0?mix(con,mix(col,con,.6),1.-t):cT==1?mix(mix(col,vec3(.56,.51,.43),.42+.25*gr),con,cen*.6):cT==2?mix(col,vec3(.36,.53,.2)*(.9+.2*gr),.6):pob?mix(vec3(.55,.45,.35),vec3(.46,.42,.38),gr):mix(vec3(.5,.49,.46),vec3(.36,.36,.36),step(.5,cH.y))*(.86+.3*gr);
  if(!ind&&cH.x<${f(PRACA)}&&cC>3.){vec2 q=abs(cBl.xy);float ca=max(max(LI(1.3-q.x),LI(1.3-q.y)),LI(5.-length(q))),ag=LI(2.6-length(q));lo=mix(mix(col,vec3(.33,.5,.19),.5),vec3(.72,.66,.55),ca);lo=mix(lo,vec3(.3,.52,.6),ag);}
  else if((pob||cT==1)&&cH.x<${f(CAMPO)}&&cC>3.){vec2 q=abs(cBl.xy)-(cBl.zw-vec2(cHW[cT]+5.));float dq=max(q.x,q.y);vec3 gm=pob?terra*1.08:vec3(.27,.53,.2)*(.93+.14*step(.5,fract(cBl.x/9.)));gm=mix(gm,vec3(.93),max(FX(dq+.8,.2),max(FX(cBl.x,.2),FX(length(cBl.xy)-4.,.2)))*step(dq,0.));lo=mix(lo,gm,LI(-dq));} // campinho
  else if(cT==2&&cDi.x>.7&&cAv<.5){float lw=2.*cBl.z-13.,lt=lw/max(1.,floor(lw/26.)),u=cBl.x+lw*.5;if(abs(cBl.x)<lw*.5)lo=mix(lo,vec3(.62,.6,.56),FX(fract(u/lt)*lt-lt*.5,1.4)*LI(9.-cC)*pd);} // entrada de carro
  { // TELHADOS: longe demais para haver casas de verdade, elas são pintadas no lugar certo; a cidade não fica vazia vista do alto
   float lg=(pob?smoothstep(${f(LONGE * .2)},${f(LONGE * .42)},dist):smoothstep(${f(LONGE * .45)},${f(LONGE * .8)},dist))*(1.-smoothstep(14.,40.,aw))*mL;if(lg>0.&&cH.x>=(cT==1||pob?${f(CAMPO)}:ind?-1.:${f(PRACA)})){float hx=cBl.z-cHW[cT]-3.,hy=cBl.w-cHW[cT]-3.,lt=ind?58.:cT==2?26.:pob?4.5:14.;lt=2.*hx/max(1.,floor(2.*hx/lt+.4));float u=(cBl.x+hx)/lt,k=floor(u),fu=(u-k-.5)*lt,am=pob?5.:ind?hy*.38:cT==2?6.:min(6.,hy*.5-1.),v=abs(cBl.y)-(ind?hy*.5:hy-am-(cT==2?7.:1.5));
    uint ht=fH(ivec2(int(k)+int(cH.y*255.)*64,int(cH.z*255.)+(cBl.y>0.?1:0)),5);float z=fB(ht,0u),mx=ind?lt*.36:cT==2?6.5:pob?2.1:cT==0?6.3:4.6;if(fB(ht,8u)<.55+ck*.4&&abs(cBl.x)<hx){vec3 te=ind?(z<.3?vec3(.74,.76,.78):z<.55?vec3(.5,.58,.66):z<.8?vec3(.68,.62,.54):vec3(.6,.3,.24)):cT==0?(z<.5?vec3(.7,.68,.63):vec3(.5,.53,.57)):z<.55?vec3(.6,.27,.17):z<.8?vec3(.36,.35,.37):vec3(.74,.68,.58);
     lo=mix(lo,te*(v*sign(cBl.y)*(ind?0.:1.)>0.?.78:1.05),lg*LI(mx-abs(fu))*LI(am-abs(v)));}}}
  lo=mix(lo,vec3(.62,.6,.565)*(.9+.2*gr),calc);lo*=1.-.35*FX(cC-.12,.12)*pd;
  if(!ind&&cT!=2)lo=mix(lo,lo*.72,FX(cC-3.2,.14)*pd); // muros
  float ap=step(.12,fract(sin(floor(cS/15.33)*3.7+cN*9.1)*437.5)),poca=exp(-(pow(cC-.9,2.)+pow((fract(cS/15.33)-.5)*15.33,2.))*.05)*(pob?ap*.7:ind?1.15:1.)*smoothstep(0.,3.,cO-cC);
  lz=mix(poca*(.62-.3*rua)+rua*.05,rua*(cAv>.5?.3:.42)+.08+.16*cH.z*cH.z,smoothstep(1.,5.,aw))*(1.-smoothstep(5.,40.,aw)*.45)*max(mL,mR*rua);
  // TRÂNSITO: cada carro na sua faixa, farol branco na frente e lanterna vermelha atrás; de longe viram rios de luz (branco vem, vermelho vai)
  carro=vec3(0.);if(rua>0.&&aw<14.&&tr<.5&&cC<0.){bool lg=cAv>.5&&cW>7.;float nf=lg?floor(clamp((cD-1.)/3.5,0.,1.)):0.,mx=lg?2.8+nf*3.5:cW*.525,hr=fract(sin(cN*17.3+cL*5.1+nf*3.3)*917.3),sv=cL*cS-uT*.001*(cAv>.5?14.+9.*hr:6.+5.*hr)+hr*400.,pa=cAv>.5?21.:30.,cn=floor(sv/pa);uint hc=fH(ivec2(int(cn),int(cN*2.)+int(cL)*7+int(nf)*3),9);float ex=fB(hc,0u),q=(fract(sv/pa)-.5)*pa+(fB(hc,8u)-.5)*7.;
   float quer=clamp((cAv>.5?.3:cT==0?.5:pob?.8:.64)+(cR-.5)*.9,.05,.97);if(ex>quer&&dist>${f(Campos.PERTO * .6)}){float la=abs(abs(cD-mx)-.62),sg=.2+aw*.55,am=.04/(sg*sg)*(1.+aw*2.4),fa=exp(-(la*la+(q-2.)*(q-2.))/(2.*sg*sg)),lt=exp(-(la*la+(q+2.)*(q+2.))/(2.*sg*sg)),pf=exp(-(q-8.)*(q-8.)/22.-(cD-mx)*(cD-mx)/1.6)*step(2.,q);
    carro=(vec3(1.,.95,.85)*fa*9.+vec3(1.,.04,.02)*lt*9.)*am+vec3(1.,.9,.72)*pf*.4;carro*=smoothstep(9.,4.,aw);
    float cx=LI(2.1-abs(q))*LI(.85-abs(cD-mx))*(1.-smoothstep(1.,3.,aw)),cz=fB(hc,16u);ru=mix(ru,cz<.35?vec3(.9):cz<.55?vec3(.12,.13,.16):cz<.7?vec3(.7,.12,.1):cz<.85?vec3(.5,.52,.56):vec3(.15,.3,.58),cx);
    float la2=abs(cD-mx);ru=mix(ru,ru*.6,cx*LI(la2-.66));ru=mix(ru,vec3(.07,.09,.12),cx*LI(.62-la2)*max(LI(.3-abs(q-.62)),LI(.24-abs(q+1.18))));} // de perto: lateral mais escura, para-brisa e vidro de trás (era um retângulo chapado)
   vec2 dg=cDi*cL;carro+=(dot(e0*dg.x+e1*dg.y,V)>0.?vec3(1.,.86,.62):vec3(1.,.1,.05))*smoothstep(1.5,6.,aw)*(cAv>.5?1.1:.45*(1.-quer))*(.65+.35*sin(sv*.21));
   carro*=rua*mR*(1.-agua);}
  float mm=1.-w2;vec3 mc=lo*.86;lo=mix(lo,mc,mm);ru=mix(ru,mix(lo,ru,.45),mm);
 }
 cb=max(mL,mR*rua);col=mix(mix(col,lo,mL*(vi?w2*.7+.3:.94)*(1.-rua)),ru,rua*mR);lights=max(lights,(vi?mL:1.)*lz*(1.-agua));acende=vf(Pr*.004+3.,.004);cAs=rua*mR;carro+=cr0;
#ifdef PBR
 if(uPbr>0.&&nearF>0.&&!vi){vec3 q1=Pr/7.;pt(10.,q1,W,dX/7.,dY/7.,rua*mR*re);pt(11.,Pr/5.2,W,dX/5.2,dY/5.2,calc*mL*re);re*=1.-max(rua*mR,calc*mL);}
#endif
}`;
  return { CENTRO, MEDIO, RICO, POBRE, INDUSTRIA, VILA, AV, AS, CALC, PRACA, CAMPO, bairro, local, folga, quadras, lugar, Q, GLSL, CHAO };
})();
