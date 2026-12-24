"use strict";
/* The universe side of the app: what is played and how it is drawn.
   Everything about sound, MIDI, Ableton, looping and the score lives in index.html and is
   shared by both worlds. This file provides the pieces ("chains" of galaxies or of planet
   crossings) in the shape that engine expects:
     P.items[i]  the galaxy or planet that plays at step i
     P.CA        positions in space, scaled so that a typical neighbour is about 8 units away
     P.ss        H dense knot, E filament, C in between   (planets: H small, C middling, E giant)
     P.plddt     how firmly a step is held; under 70 it drifts (lonely galaxies, eccentric orbits) */

const GAL=window.GALAXIES.g, GM=window.GALAXIES.meta, PLA=window.PLANETS.g, PM=window.PLANETS.meta;
let WK="g";                                   // which world is loaded: "g" galaxies, "p" planets
const pick2=(g,p)=>WK==="g"?g:p;
const CAT={g:GAL,p:PLA}, META={g:GM,p:PM};
const lg=v=>v>0?Math.log10(v):null, D2R=Math.PI/180;
const gIdx=new Map(GAL.id.map((s,k)=>[s,k])), pIdx=new Map(PLA.n.map((s,k)=>[s,k]));
const SYS=new Map(); PLA.s.forEach((s,k)=>{ if(PLA.P[k]) (SYS.get(s)||SYS.set(s,[]).get(s)).push(k); });
for(const L of SYS.values()) L.sort((a,b)=>PLA.P[a]-PLA.P[b]);

/* ---------- items ---------- */
function item(w,k){
  if(w==="g"){ const G=GAL, m=G.m[k], nm=G.nm[k];
    return {w,k,id:G.id[k],n:m||G.n[k],long:nm?nm+(k===gIdx.get("MW")?"":" ("+(m||G.n[k])+")"):m?m+" ("+G.n[k]+")":G.n[k],x:G.x[k],y:G.y[k],z:G.zz[k],T:G.T[k],bar:G.bar[k],h:G.h[k],BK:G.BK[k],MB:G.MB[k],kpc:G.kpc[k],SB:G.SB[k],ba:G.ba[k],pa:G.pa[k],d:G.d[k],ds:G.ds[k],ra:G.ra[k],de:G.de[k],con:G.con[k],c:G.c[k]}; }
  const p=PLA; return {w,k,id:p.n[k],n:p.n[k].replace(p.s[k]+" ",""),long:p.n[k],s:p.s[k],P:p.P[k],a:p.a[k],R:p.R[k],M:p.M[k],Te:p.Te[k],Ts:p.Ts[k],e:p.e[k],w0:p.w[k],t0:p.t0[k],tp:p.tp[k],L:p.L[k],d:p.d[k],yr:p.yr[k],me:p.me[k],ak:p.ak[k],tk:p.tk[k],c:p.c[k]};
}
/* the measured quantities used to say how alike two things are */
const FEAT={
  g:[["Type",o=>o.T,v=>typeName(v)],["Colour",o=>o.BK,v=>"B\u2212K "+v.toFixed(1)],["Brightness",o=>o.MB,v=>fmtSun(Math.pow(10,0.4*(5.44-v)))],["Size",o=>lg(o.kpc),v=>Math.round(Math.pow(10,v)*3.262)+" kly"]],
  p:[["Radius",o=>lg(o.R),v=>fx(Math.pow(10,v))+" Earth"],["Mass",o=>lg(o.M),v=>fx(Math.pow(10,v))+" Earth"],["Orbit",o=>lg(o.P),v=>fmtDays(Math.pow(10,v))],["Heat",o=>lg(o.Te),v=>Math.round(Math.pow(10,v))+" K"]]};
const fx=v=>v>=100?Math.round(v).toLocaleString("en"):v>=10?v.toFixed(0):v>=1?v.toFixed(1):v.toFixed(2);
const fmtDays=d=>d>=1000?fx(d/365.25)+" yr":d<2?fx(d*24)+" h":fx(d)+" d";
const fmtSun=L=>L>=1e9?fx(L/1e9)+" bn Suns":L>=1e6?fx(L/1e6)+" m Suns":Math.round(L).toLocaleString("en")+" Suns";
const typeName=T=>T==null?"Not classified":T<=-4?"Elliptical":T<0?"Lenticular":T<1?"Lenticular to spiral":T<3?"Tight spiral":T<5?"Spiral":T<8?"Open spiral":T<9.5?"Loose spiral":"Irregular";
function vec(o){ return o._f||(o._f=FEAT[o.w].map(([,f],i)=>{ const v=f(o),m=META[o.w]; return v==null||!isFinite(v)?null:Math.max(-3.5,Math.min(3.5,(v-m.mu[i])/m.sd[i])); })); }
function fdist(a,b){ const x=vec(a),y=vec(b); let s=0,c=0; for(let i=0;i<4;i++) if(x[i]!=null&&y[i]!=null){ s+=(x[i]-y[i])**2; c++; } return c<2?null:Math.sqrt(s*4/c); }
const RANDPAIR={};
function alike(a,b){ // share of random pairs in the catalogue that differ more than this pair does
  const d=fdist(a,b); if(d==null) return null; const w=a.w; let R=RANDPAIR[w];
  if(!R){ const ks=CAT[w].c.map((c,k)=>c>=0?k:-1).filter(k=>k>=0), r=rng32(7); R=[]; for(let i=0;i<6000;i++) R.push(fdist(FI(w,ks[Math.floor(r()*ks.length)]),FI(w,ks[Math.floor(r()*ks.length)]))); R.sort((x,y)=>x-y); RANDPAIR[w]=R; }
  let lo=0,hi=R.length; while(lo<hi){ const m=(lo+hi)>>1; if(R[m]<=d) lo=m+1; else hi=m; } return 1-lo/R.length;
}
const FIC={g:[],p:[]}; const FI=(w,k)=>FIC[w][k]||(FIC[w][k]=item(w,k));
const pct=v=>v==null?"not comparable":Math.round(v*100)+"% alike";
function lookAlikes(o,N,skip){ const w=o.w,out=[]; for(let k=0;k<CAT[w].c.length;k++){ if(CAT[w].c[k]<0||(k===o.k)||(skip&&skip.has(k))) continue; const d=fdist(o,FI(w,k)); if(d!=null) out.push([d,k]); } out.sort((a,b)=>a[0]-b[0]); return out.slice(0,N); }

/* ---------- pitch orders ---------- */
const RATIO="Orbit speed: true ratios (slow low)";
const ORDS={
  g:{"Size (large low)":[o=>o.kpc==null?null:-o.kpc,v=>Math.round(-v*3.262)+" kly"],
     "Brightness (bright low)":[o=>o.MB,v=>v.toFixed(1)],
     "Colour (blue low, red high)":[o=>o.BK,v=>v.toFixed(2)],
     "Type (elliptical low, irregular high)":[o=>o.T,v=>["E","E","E","E-S0","S0","S0","S0-a","Sa","Sab","Sb","Sbc","Sc","Scd","Sd","Sdm","Sm","Irr"][Math.round(v)+6]||"?"],
     "Distance from us (near low)":[o=>o.d,v=>fx(v*3.262)+" Mly"]},
  p:{[RATIO]:[o=>o.P==null?null:-o.P,v=>fmtDays(-v)],
     "Planet size (large low)":[o=>o.R==null?null:-o.R,v=>fx(-v)+" R\u2295"],
     "Mass (heavy low)":[o=>o.M==null?null:-o.M,v=>fx(-v)+" M\u2295"],
     "Temperature (cold low)":[o=>o.Te,v=>Math.round(v)+" K"]}};
let ORDERS=ORDS.g; const QT={};
function quant(w,o){ const k=w+o; if(QT[k]) return QT[k]; const f=ORDS[w][o][0]; return QT[k]=CAT[w].c.map((_,i)=>f(FI(w,i))).filter(v=>v!=null&&isFinite(v)).sort((a,b)=>a-b); }
// galaxies and walks are ranked within the piece, so every piece uses the whole keyboard; planets of a system are ranked against all known planets
function scaleOf(P,o){ if(P.sys) return quant(P.w,o); const k="_q"+o; if(!P[k]) P[k]=P.items.map(ORDS[P.w][o][0]).filter(v=>v!=null&&isFinite(v)).sort((a,b)=>a-b); return P[k].length>7?P[k]:quant(P.w,o); }
const orderOf=P=>ORDS[P.w][S.order]?S.order:Object.keys(ORDS[P.w])[0];
function stepFor(w,o,it,Q){ const v=ORDS[w][o][0](it); if(v==null||!isFinite(v)) return 10; let lo=0,hi=Q.length; while(lo<hi){const m=(lo+hi)>>1; if(Q[m]<v) lo=m+1; else hi=m;} let hi2=lo; while(hi2<Q.length&&Q[hi2]===v) hi2++; return Math.max(0,Math.min(19,Math.floor((lo+hi2)/2/Q.length*20))); }
function stepOf(P,i){
  const key=S.order+"|"+S.scale+"|"+S.root; if(P._sk!==key){ P._sk=key;
    P._st=(P.sys&&S.order===RATIO)?ratioSteps(P):P.items.map(o=>stepFor(P.w,orderOf(P),o,scaleOf(P,orderOf(P)))); if(P.ev&&P.sys&&P.sys.nb) P._st=P._st.map((v,i)=>P.ev[i].step??v); }
  return P._st[i]??10;
}
function duetStep(B,j){ return cur.sys&&B.sys?stepOf(B,j):stepFor(cur.w,orderOf(cur),B.items[j],scaleOf(cur,orderOf(cur))); } // the second piece, on the first one's keyboard
function ratioSteps(P){ // real intervals: each planet sits as far below the innermost one as its orbit is slower, folded into range, and rises when it speeds up near its star
  const pin=P.sys.pl[0].P, top=pitch[16], low=pitch[4];
  return P.ev.map(e=>{ const o=P.sys.pl[e.p]; let t=top-12*Math.log2(o.P/pin); while(t<low) t+=12; t+=Math.max(-14,Math.min(14,12*Math.log2(e.v))); if(e.step!=null) return e.step; let b=0,bd=1e9; for(let k=0;k<20;k++){ const d=Math.abs(pitch[k]-t); if(d<bd){bd=d;b=k;} } return b; });
}

/* ---------- a path through a set of points: short hops, starting at the seed ---------- */
function pathThrough(X,start){
  const n=X.length, D=(a,b)=>Math.hypot(X[a][0]-X[b][0],X[a][1]-X[b][1],X[a][2]-X[b][2]), left=new Set(X.keys()), T=[start]; left.delete(start);
  while(left.size){ const a=T[T.length-1]; let b=-1,bd=1e99; for(const j of left){ const d=D(a,j); if(d<bd){bd=d;b=j;} } T.push(b); left.delete(b); }
  for(let pass=0,go=true;go&&pass<30;pass++){ go=false; // untangle crossings (2-opt)
    for(let i=0;i<n-2;i++) for(let j=i+2;j<n;j++){ const a=T[i],b=T[i+1],c=T[j],d=j+1<n?T[j+1]:-1;
      if(D(a,c)+(d<0?0:D(b,d))+1e-9<D(a,b)+(d<0?0:D(c,d))){ for(let x=i+1,y=j;x<y;x++,y--){const t=T[x];T[x]=T[y];T[y]=t;} go=true; } } }
  return T;
}
/* ---------- how crowded each place is, compared with other places equally far from us ---------- */
let SPACING=null;
function near6(x,y,z,N,self){ const G=GAL, best=[]; for(let k=0;k<G.x.length;k++){ if(G.x[k]==null||k===self) continue; const dx=G.x[k]-x,dy=G.y[k]-y,dz=G.zz[k]-z,d=dx*dx+dy*dy+dz*dz; if(best.length<N||d<best[best.length-1][0]){ let q=best.length; while(q>0&&best[q-1][0]>d) q--; best.splice(q,0,[d,k]); if(best.length>N) best.pop(); } } return best; }
function spacing(d){ if(!SPACING){ const ks=GAL.d.map((v,k)=>v!=null&&v>0?k:-1).filter(k=>k>=0).sort((a,b)=>GAL.d[a]-GAL.d[b]), nb=14; SPACING=[]; for(let b=0;b<nb;b++){ const r=[],dm=[]; for(let q=0;q<30;q++){ const k=ks[Math.floor((b+(q+0.5)/30)/nb*ks.length)]; r.push(Math.sqrt(near6(GAL.x[k],GAL.y[k],GAL.zz[k],6,k)[5][0])); dm.push(GAL.d[k]); } r.sort((a,c)=>a-c); SPACING.push([dm[15],r[15]]); } }
  const Q=SPACING; if(d<=Q[0][0]) return Q[0][1]; for(let i=1;i<Q.length;i++) if(d<=Q[i][0]){ const f=(d-Q[i-1][0])/(Q[i][0]-Q[i-1][0]); return Q[i-1][1]*(1-f)+Q[i][1]*f; } return Q[Q.length-1][1]*(d/Q[Q.length-1][0]); }
const ENV={};
function envOf(o){ if(o.env) return o.env; const ck=o.moved?null:o.k; if(ck!=null&&ENV[ck]) return ENV[ck];
  const nb=near6(o.x,o.y,o.z,12,o.k), rel=Math.sqrt(nb[5][0])/spacing(Math.hypot(o.x,o.y,o.z)), m=[0,0,0]; for(const [,k] of nb){m[0]+=GAL.x[k];m[1]+=GAL.y[k];m[2]+=GAL.zz[k];} for(let a=0;a<3;a++) m[a]/=12;
  const C=[0,0,0,0,0,0]; for(const [,k] of nb){ const a=GAL.x[k]-m[0],b=GAL.y[k]-m[1],c=GAL.zz[k]-m[2]; C[0]+=a*a;C[1]+=b*b;C[2]+=c*c;C[3]+=a*b;C[4]+=a*c;C[5]+=b*c; }
  let v=[1,0.7,0.4]; for(let t=0;t<40;t++){ const u=[C[0]*v[0]+C[3]*v[1]+C[4]*v[2],C[3]*v[0]+C[1]*v[1]+C[5]*v[2],C[4]*v[0]+C[5]*v[1]+C[2]*v[2]],l=Math.hypot(...u)||1; v=u.map(q=>q/l); v.l=l; }
  const e={rel,lin:v.l/((C[0]+C[1]+C[2])||1)}; if(ck!=null) ENV[ck]=e; return e; }

/* supergalactic axes: the frame maps of the local universe are drawn in. Most nearby structure lies in its X-Y plane. */
const SGM=(()=>{ const u=(ra,de)=>[Math.cos(de*D2R)*Math.cos(ra*D2R),Math.cos(de*D2R)*Math.sin(ra*D2R),Math.sin(de*D2R)], z=u(283.7542,15.7089), x0=u(42.3105,59.5283), d=x0[0]*z[0]+x0[1]*z[1]+x0[2]*z[2], x1=x0.map((v,i)=>v-d*z[i]), l=Math.hypot(...x1), x=x1.map(v=>v/l); return [x,[z[1]*x[2]-z[2]*x[1],z[2]*x[0]-z[0]*x[2],z[0]*x[1]-z[1]*x[0]],z]; })();
const toSG=a=>SGM.map(m=>m[0]*a[0]+m[1]*a[1]+m[2]*a[2]);

/* ---------- finishing a piece: everything the shared engine reads ---------- */
function finish(P){
  const n=P.items.length; P.n=n; P._sk=null; P.menv=null;
  if(P.sys) finishSystem(P); else {
    const X=P.pos||(P.pos=P.items.map(o=>P.like?PC(o):[o.x,o.y,o.z]));
    const r6=X.map((a,i)=>{ const d=X.map((b,j)=>j===i?1e99:Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])).sort((p,q)=>p-q); return d[Math.min(5,n-2)]; }).sort((a,b)=>a-b)[n>>1]||1;
    P.unit=r6/8; P.CA=Float32Array.from((P.like?X:X.map(toSG)).flat(),v=>v/P.unit); P.CB=P.CA;
    if(P.like){ const seed=P.items[0]; const f=o=>P.w==="g"?o.BK:o.Te, V=P.items.map(f).filter(v=>v!=null).sort((a,b)=>a-b), lo=V[Math.floor(V.length/3)], hi=V[Math.floor(V.length*2/3)]; P.ss=P.items.map(o=>f(o)==null?"C":f(o)>=hi?"H":f(o)<lo?"E":"C"); P.plddt=P.items.map(o=>{const d=fdist(seed,o); return d==null||d>1.6?55:Math.round(100-18*d);}); }
    else { const E0=P.items.map(envOf), mr=med(E0.map(e=>e.rel))||1, E=E0.map(e=>({rel:e.rel/Math.sqrt(mr),lin:e.lin})); // half against the whole catalogue, half against this piece
      P.ss=E.map(e=>e.rel<0.6?"H":e.lin>0.62?"E":"C"); P.plddt=E.map(e=>e.rel<=1.9?Math.round(100-15*e.rel):Math.round(Math.max(20,69-14*(e.rel-1.9))));
      const s=P.ss.slice(); for(let i=1;i<n-1;i++) if(s[i-1]===s[i+1]&&s[i]!==s[i-1]) P.ss[i]=s[i-1]; } // a single odd one out does not break a stretch
    P.hot=P.items.map(o=>P.w==="g"?o.BK!=null&&o.BK>3.7:o.R>6); P.cool=P.items.map(o=>P.w==="g"?o.BK!=null&&o.BK<3.2:o.R<2); P.open=P.items.map(o=>P.w==="g"?o.bar===2:o.e>0.15);
  }
  const c=contactsFor(P,8,6); let h=0,e=0,d=0,cs=0; for(let i=0;i<n;i++){ if(P.ss[i]==="H")h++; else if(P.ss[i]==="E")e++; if(P.plddt[i]<70)d++; cs+=c.n[i]; }
  P.fh=h/n; P.fe=e/n; P.fd=d/n; P.cpr=cs/n; P.thumb=c; return P;
}
function PC(o){ if(o.k!=null&&CAT[o.w].p[0][o.k]!=null) return [0,1,2].map(a=>CAT[o.w].p[a][o.k]); return vec(o).slice(0,3).map(v=>v||0); }
function dist(A,i,j){const a=i*3,b=j*3,x=A[a]-A[b],y=A[a+1]-A[b+1],z=A[a+2]-A[b+2];return Math.sqrt(x*x+y*y+z*z);}
function contactsFor(P,cut,sep){
  const n=P.n,list=new Array(n),cnt=new Uint16Array(n);
  if(P.sys){ const win=cut*3*D2R; // planets lined up as seen from the star when this one crosses
    for(let i=0;i<n;i++){ const e=P.ev[i], l=[]; for(let q=0;q<P.sys.pl.length;q++){ if(q===e.p) continue; let d=Math.abs(e.th[q]-e.th[e.p])%(2*Math.PI); if(d>Math.PI) d=2*Math.PI-d; if(d>win) continue;
        let b=-1; for(let k=0;k<n;k++) if(P.ev[k].p===q&&Math.abs(k-i)>=sep&&(b<0||Math.abs(k-i)<Math.abs(b-i))) b=k; if(b>=0) l.push([d,b]); }
      l.sort((a,b)=>a[0]-b[0]); list[i]=l.map(x=>x[1]); cnt[i]=l.length*2; } return {list,n:cnt}; }
  for(let i=0;i<n;i++){ const l=[]; for(let j=0;j<n;j++){ if(Math.abs(i-j)<sep) continue; const d=dist(P.CB,i,j); if(d<cut) l.push([d,j]); } l.sort((a,b)=>a[0]-b[0]); list[i]=l.map(x=>x[1]); cnt[i]=l.length; }
  return {list,n:cnt};
}

/* ---------- planetary systems: every crossing of a marker is one step ---------- */
const LINE=Math.PI/2; // the marker line; for transiting planets this is the direction of Earth
const eOf=o=>Math.min(0.97,o.e||0), wOf_=o=>(o.w0||0)*D2R;
/* markers: where on its orbit a planet plays. Automatic unless the player has set them, and remembered per star:
   {line: turn of the whole marker line in degrees, p: {planet: {n: how many markers, 0 for silent, off: turn in degrees}}} */
let MARKS=STORE_GET("marks",{}); function STORE_GET(k,d){ try{ const v=localStorage.getItem("mots."+k); return v?JSON.parse(v):d; }catch(e){ return d; } }
const markOf=(P,o)=>((MARKS[P.sys.star]||{}).p||{})[o.n]||{}, lineOf=P=>((MARKS[P.sys.star]||{}).line||0)*D2R;
const gateAt=(P,o,g)=>LINE+lineOf(P)+(markOf(P,o).off||0)*D2R+2*Math.PI*g/o.gates;
function meanAt(o,th){ const e=eOf(o),f=th-wOf_(o),E=2*Math.atan2(Math.sqrt(1-e)*Math.sin(f/2),Math.sqrt(1+e)*Math.cos(f/2)); return E-e*Math.sin(E); }
function angleAt(o,t){ const e=eOf(o); let M=(o.M0+2*Math.PI*t/o.P)%(2*Math.PI),E=M+e*Math.sin(M)*(e>0.7?1.2:1); for(let k=0;k<14;k++) E-=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E)); const f=2*Math.atan2(Math.sqrt(1+e)*Math.sin(E/2),Math.sqrt(1-e)*Math.cos(E/2)); return {th:f+wOf_(o),r:(1-e*e)/(1+e*Math.cos(f)),v:Math.pow(1+e*Math.cos(f),2)/Math.pow(1-e*e,1.5)}; }
function buildSystem(P){
  const pl=P.sys.pl, ref=(()=>{ const t=pl.map(o=>o.t0||o.tp).filter(Boolean).sort((a,b)=>a-b); return t.length?t[t.length>>1]:2451545; })(); P.sys.ref=ref; P.sys.free=0;
  for(const o of pl){ if(o.M0fix!=null) o.M0=o.M0fix; else if(o.L!=null) o.M0=(o.L-(o.w0||0))*D2R+2*Math.PI*((ref-2451545)/o.P%1); else if(o.t0) o.M0=meanAt(o,LINE)+2*Math.PI*(((ref-o.t0)/o.P)%1); else if(o.tp) o.M0=2*Math.PI*(((ref-o.tp)/o.P)%1); else { o.M0=meanAt(o,LINE); P.sys.free++; } }
  let live=pl.filter(o=>markOf(P,o).n!==0); if(!live.length) live=[pl[0]]; P.first=pl.indexOf(live[0]); P.last=pl.indexOf(live[live.length-1]);
  const pin=live[0].P, solo=pl.length===1, auto=o=>{ if(solo) return 8; let m=1; while(o.P/m>pin*3.2) m*=2; return m; }; // automatic: one marker, doubled until the planet is heard at least every 3.2 orbits of the fastest one
  for(const o of pl){ o.auto=auto(o); o.gates=live.includes(o)?markOf(P,o).n||o.auto:0; }
  P.sys.beat=solo?pin/8:pin; const ev=[], beats=solo?64:Math.max(24,Math.min(96,240/live.reduce((q,o)=>q+o.gates*pin/o.P,0))), span=beats*P.sys.beat;
  pl.forEach((o,p)=>{ const m=o.gates; for(let g=0;g<m;g++){ let t=((meanAt(o,gateAt(P,o,g))-o.M0)/(2*Math.PI))%1; if(t<-1e-6) t+=1; if(t<0) t=0; for(t*=o.P;t<span;t+=o.P) ev.push({t,p,g,m}); } });
  ev.sort((a,b)=>a.t-b.t||b.p-a.p); if(ev.length>280) ev.length=280;
  for(const e of ev){ e.b=Math.round(e.t/P.sys.beat*12)/12; const A=pl.map(o=>angleAt(o,e.t)); e.th=A.map(a=>a.th); e.v=A[e.p].v; }
  const b0=ev[0].b; for(const e of ev) e.b-=b0; P.ev=ev; P.items=ev.map(e=>pl[e.p]); return P;
}
function orbitR(P,p,r){ const A=P.sys.pl.map(o=>o.a||Math.pow(o.P/365.25,2/3)), a0=A[0], a1=A[A.length-1]; const base=A.length<2?16:7+17*Math.log(A[p]/a0)/Math.log(Math.max(a1/a0,1.2)); return base*(r||1); }
function finishSystem(P){
  const n=P.n, ev=P.ev, vN=P.sys.nb&&new THREE.Vector3(); P.unit=1; const X=ev.map(e=>{ if(vN) return nbAt(P,P.sys.pl[e.p].b,e.t,vN).toArray(); const o=P.sys.pl[e.p],a=angleAt(o,e.t),r=orbitR(P,e.p,a.r); return [r*Math.cos(a.th),0,-r*Math.sin(a.th)]; });
  P.CA=Float32Array.from(X.flat()); P.CB=P.CA; P.ss=P.items.map(o=>o.R==null?"C":o.R<2?"H":o.R>6?"E":"C"); P.plddt=P.items.map(o=>eOf(o)>0.2?Math.round(70-30*eOf(o)):Math.round(100-60*eOf(o)));
  P.beats=ev.map((e,i)=>i+1<n?ev[i+1].b-e.b:P.tail||0.5); const last=P.last, first=P.first;
  P.nd=ev.map((e,i)=>{ let j=i+1; while(j<n&&ev[j].p!==e.p) j++; return Math.max(0.2,Math.min(2.5,j<n?ev[j].b-e.b:1)); });
  P.segs=[]; let a=0; for(let i=1;i<n;i++) if(ev[i].p===last&&ev[i].g===0||(P.sys.pl.length===1&&ev[i].g===0)){ if(i-a>1){P.segs.push([a,i-1]);a=i;} } P.segs.push([a,n-1]);
  P.hot=P.items.map(o=>o.R>6); P.cool=P.items.map(o=>o.R!=null&&o.R<2); P.open=ev.map(e=>e.p===last&&last!==first); P.onset=ev.map(e=>e.p===first&&e.g===0&&Math.round(e.b)%2===1);
}
function ratioNear(r){ let b=null; for(const [a,c] of [[2,1],[3,2],[4,3],[5,4],[6,5],[5,3],[8,5],[3,1],[5,2],[7,3],[4,1],[7,4],[7,5]]){ const d=Math.abs(Math.log(r/(a/c))); if(!b||d<b.d) b={a,c,d,off:(r/(a/c)-1)*100}; } return b; }

/* ---------- specs: a short description that rebuilds a piece ---------- */
const GCLS=["Near us","Groups","Clusters","Compact groups","Colliding galaxies","Spiral country","Red crowds","Strands","Empty places","Look-alike walks","Yours"], PCLS=["Home","Resonant chains","Near whole ratios","Duets","Many planets","Peas in a pod","Fast and slow","Racing planets","Mild worlds","Red dwarf families","Nearest to us","Giants","Eccentric","Three-body solutions","From fiction","Look-alike walks","Made by you","Yours"];
let CLASSES=GCLS; const CLSC={"Near us":"#ffe600","Groups":"#00d5ff","Clusters":"#ff8c42","Look-alike walks":"#b592f0","Yours":"#ffffff","Made by you":"#39ff88","Three-body solutions":"#ffc93c","From fiction":"#ff3bd4","Home":"#ffe600","Resonant chains":"#00d5ff","Many planets":"#7bd35a","Giants":"#ff8c42","Eccentric":"#ff3bd4","Compact groups":"#ff5d8f","Colliding galaxies":"#ff2a1a","Spiral country":"#39a9ff","Red crowds":"#c9643c","Strands":"#5cc8c0","Empty places":"#8c8c8c","Near whole ratios":"#5cc8c0","Duets":"#39a9ff","Peas in a pod":"#c9a26b","Fast and slow":"#e9e6df","Racing planets":"#ff2a1a","Mild worlds":"#39ff88","Red dwarf families":"#c9643c","Nearest to us":"#ff5d8f"};
const clsCol=c=>CLSC[c]||"#d0d0d0";
const PICKS={
 g:[["localgroup","The Local Group","Near us",{t:"nb",k:"MW",N:96,R:1.6},"The Milky Way, Andromeda, Triangulum and the dwarf galaxies around them. Every distance here is measured, not inferred from speed. Most are faint dwarfs whose colour and type are not in the catalogues, so they are drawn as plain smudges."],
  ["m81","Bode's Galaxy group","Near us",{t:"nb",k:"NGC3031",N:40,R:1.6},"M81, the starburst galaxy M82 and their companions, about 12 million light years away."],
  ["sculptor","Sculptor group","Near us",{t:"nb",k:"NGC0253",N:36,R:2.2},"A loose, stretched-out group around NGC 253, one of the nearest beyond the Local Group."],
  ["cena","Centaurus A and M83","Near us",{t:"nb",k:"NGC5128",N:48,R:2.5},"Two neighbouring groups, one around a giant lenticular that swallowed a spiral, one around a barred spiral."],
  ["m101","Pinwheel group","Near us",{t:"nb",k:"NGC5457",N:40,R:4},"The open spiral M101 and what lies around it."],
  ["leo1","Leo I group","Groups",{t:"nb",k:"NGC3379",N:56,R:4},"Ellipticals and spirals mixed together around M105 and M96."],
  ["m51","Around the Whirlpool","Groups",{t:"nb",k:"NGC5194",N:48,R:6},"The Whirlpool, the galaxy it is interacting with, and the spirals of Canes Venatici."],
  ["uma","Ursa Major","Groups",{t:"nb",k:"NGC3992",N:80,R:6},"A gathering made almost entirely of spirals, with no dominant centre."],
  ["dorado","Dorado group","Groups",{t:"nb",k:"NGC1553",N:48,R:5},"A southern group around the lenticular pair NGC 1549 and NGC 1553."],
  ["eridanus","Eridanus","Groups",{t:"nb",k:"NGC1407",N:80,R:7},"Several groups falling together on the way to becoming a cluster."],
  ["leo2","Leo Triplet and beyond","Groups",{t:"nb",k:"NGC3627",N:48,R:5},"M65, M66 and NGC 3628, then outward into the Leo spur."],
  ["stephan","Around Stephan's Quintet","Groups",{t:"nb",k:"NGC7318A",N:56,R:20},"The famous compact group, and the thinly filled space it sits in."],
  ["virgo","Virgo Cluster","Clusters",{t:"nb",k:"NGC4486",N:140,R:4},"The nearest large cluster, centred on M87. The densest knot in our part of the universe."],
  ["fornax","Fornax Cluster","Clusters",{t:"nb",k:"NGC1399",N:64,R:4},"Small, round and compact: the second nearest rich cluster, centred on NGC 1399."],
  ["hydra","Hydra Cluster","Clusters",{t:"nb",k:"NGC3311",N:72,R:8},"Abell 1060, centred on a pair of giant ellipticals."],
  ["centaurus","Centaurus Cluster","Clusters",{t:"nb",k:"NGC4696",N:80,R:9},"Abell 3526, part of the flow toward the Great Attractor."],
  ["antlia","Antlia Cluster","Clusters",{t:"nb",k:"NGC3268",N:64,R:7},"Two groups in the act of merging, each with its own giant elliptical."],
  ["perseus","Perseus Cluster","Clusters",{t:"nb",k:"NGC1275",N:100,R:10},"One end of the Perseus-Pisces wall, a filament hundreds of millions of light years long."],
  ["pisces","Perseus-Pisces filament","Clusters",{t:"nb",k:"NGC0507",N:140,R:22},"A long stretch of the wall around NGC 507 and NGC 383."],
  ["coma","Coma Cluster","Clusters",{t:"nb",k:"NGC4889",N:120,R:10},"A very rich cluster, almost all ellipticals and lenticulars. Few spirals survive inside."],
  ["leocl","Leo Cluster","Clusters",{t:"nb",k:"NGC3842",N:90,R:10},"Abell 1367. Together with Coma it forms the core of the Great Wall."],
  ["hercules","Hercules Cluster","Clusters",{t:"nb",k:"NGC6045",N:72,R:16},"Abell 2151, young and irregular, unusually rich in spirals."],
  ["likem87","From M87 outward","Look-alike walks",{t:"like",k:"NGC4486",N:72},"Starts at a giant elliptical and moves to ever less similar galaxies, wherever they are in space."],
  ["likem31","From Andromeda outward","Look-alike walks",{t:"like",k:"NGC0224",N:72},"The galaxies most like Andromeda, best match first."],
  ["likem51","From the Whirlpool outward","Look-alike walks",{t:"like",k:"NGC5194",N:72},"Galaxies like the Whirlpool, best match first."],
  ["likem104","From the Sombrero outward","Look-alike walks",{t:"like",k:"NGC4594",N:72},"Galaxies like the Sombrero, best match first."],
  ["likem33","From Triangulum outward","Look-alike walks",{t:"like",k:"NGC0598",N:72},"Modest blue spirals like Triangulum, best match first."]],
 p:[["sun","Solar System","Home",{t:"sys",s:"Sun"},"Our eight planets. Their orbits are far apart, so the outer ones are heard at evenly spaced markers along the way rather than once per orbit."],
  ["rocky","The four rocky planets","Home",{t:"sys",s:"Sun",only:["Mercury","Venus","Earth","Mars"]},"Mercury, Venus, Earth and Mars alone. One beat is a year on Mercury, 88 days."],
  ["outer","The four giants","Home",{t:"sys",s:"Sun",only:["Jupiter","Saturn","Uranus","Neptune"]},"Jupiter, Saturn, Uranus and Neptune alone. One beat is a year on Jupiter, nearly 12 of ours."],
  ["earthvenus","Earth and Venus","Home",{t:"sys",s:"Sun",only:["Venus","Earth"]},"Thirteen years on Venus take almost exactly eight on Earth, so the two keep meeting at the same five places."],
  ["jupsat","Jupiter and Saturn","Home",{t:"sys",s:"Sun",only:["Jupiter","Saturn"]},"Close to 5:2. The slow near-miss is what eighteenth-century astronomers called the great inequality."],
  ["naked","The planets Kepler knew","Home",{t:"sys",s:"Sun",only:["Mercury","Venus","Earth","Mars","Jupiter","Saturn"]},"The six known in 1619, when Johannes Kepler wrote down a melody for each of them."],
  ["trappist","TRAPPIST-1","Resonant chains",{t:"sys",s:"TRAPPIST-1"},"Seven Earth-sized planets whose orbits keep near-whole-number ratios from one to the next, the longest such chain known."],
  ["toi178","TOI-178","Resonant chains",{t:"sys",s:"TOI-178"},"Six planets, five of them locked in a chain of resonances."],
  ["hd110067","HD 110067","Resonant chains",{t:"sys",s:"HD 110067"},"Six planets in step: three pairs at 3:2, then two at 4:3."],
  ["k2138","K2-138","Resonant chains",{t:"sys",s:"K2-138"},"Five inner planets, each close to 3:2 with the next. A stack of fifths."],
  ["k80","Kepler-80","Resonant chains",{t:"sys",s:"Kepler-80"},"Six planets squeezed into orbits shorter than 15 days."],
  ["k223","Kepler-223","Resonant chains",{t:"sys",s:"Kepler-223"},"Four planets near 8:6:4:3."],
  ["toi1136","TOI-1136","Resonant chains",{t:"sys",s:"TOI-1136"},"A young chain of six, still in the resonances it formed with."],
  ["gj876","GJ 876","Resonant chains",{t:"sys",s:"GJ 876"},"Three outer planets close to 4:2:1, an octave apart each time."],
  ["k90","Kepler-90","Many planets",{t:"sys",s:"KOI-351"},"Eight known planets, as many as the Solar System, small ones inside and giants outside."],
  ["k11","Kepler-11","Many planets",{t:"sys",s:"Kepler-11"},"Six low-density planets, five of them inside the orbit of Mercury."],
  ["hd10180","HD 10180","Many planets",{t:"sys",s:"HD 10180"},"Six planets spread evenly across a wide range of orbits."],
  ["hd219134","HD 219134","Many planets",{t:"sys",s:"HD 219134"},"Six planets around a star 21 light years away."],
  ["k20","Kepler-20","Many planets",{t:"sys",s:"Kepler-20"},"Small and larger planets alternating."],
  ["cnc55","55 Cancri","Many planets",{t:"sys",s:"55 Cnc"},"From a planet with an 18-hour year to a giant with one of about 14 years."],
  ["hr8799","HR 8799","Giants",{t:"sys",s:"HR 8799"},"Giants on very wide orbits, seen directly in images."],
  ["ups","Upsilon Andromedae","Giants",{t:"sys",s:"ups And"},"The first system of several planets found around a Sun-like star."],
  ["hd80606","HD 80606","Eccentric",{t:"sys",s:"HD 80606"},"One giant on an extreme ellipse. It races past its star and crawls far from it, so its single voice swoops."],
  ["hd20782","HD 20782","Eccentric",{t:"sys",s:"HD 20782"},"One of the most stretched planetary orbits known."],
  ["likeearth","From Earth outward","Look-alike walks",{t:"like",k:"Earth",N:64},"The known planets most like Earth in size, mass, orbit and warmth, best match first."],
  ["likejup","From Jupiter outward","Look-alike walks",{t:"like",k:"Jupiter",N:64},"The known planets most like Jupiter, best match first."],
  ["like51peg","From 51 Pegasi b outward","Look-alike walks",{t:"like",k:"51 Peg b",N:64},"Hot Jupiters, starting with the first planet found around a Sun-like star."]]};
const idxOf=(w,id)=>(w==="g"?gIdx:pIdx).get(w==="g"?String(id).replace(/^(NGC|IC)0+/,"$1"):id);
function build(w,spec,meta){
  const P=Object.assign(meta||{},{w,spec}); let seed;
  if(spec.t==="nb"){ const k=idxOf("g",spec.k), G=GAL, R=spec.R||1e9; seed=item("g",k);
    const L=near6(G.x[k],G.y[k],G.zz[k],spec.N-1,k).filter(q=>q[0]<R*R).map(q=>q[1]); const K=[k,...L], X=K.map(j=>[G.x[j],G.y[j],G.zz[j]]);
    P.items=pathThrough(X,0).map(i=>item("g",K[i])); P.name=P.name||"Around "+seed.long; P.reach=Math.max(...X.map(x=>Math.hypot(x[0]-X[0][0],x[1]-X[0][1],x[2]-X[0][2]))); }
  else if(spec.t==="like"){ const k=idxOf(w,spec.k); seed=item(w,k); P.like=true; P.items=[seed,...lookAlikes(seed,spec.N-1).map(q=>item(w,q[1]))]; P.name=P.name||"Like "+seed.long; }
  else if(spec.t==="sys"){ const K=(SYS.get(spec.s)||[]).filter(k=>!spec.only||spec.only.includes(PLA.n[k])); P.sys={star:spec.s,pl:K.map(k=>item("p",k))}; if(spec.mod) spec.mod.forEach((m,i)=>Object.assign(P.sys.pl[i],m)); buildSystem(P); P.name=P.name||(spec.s==="Sun"?"Solar System":spec.s); }
  else if(spec.t==="list"){ const K=spec.ids.map(i=>idxOf(w,i)).filter(k=>k!=null&&(w==="p"?PLA.c[k]>=0:GAL.x[k]!=null)); P.like=w==="p"; let it=K.map(k=>item(w,k)); if(!spec.keep) it=pathThrough(it.map(o=>P.like?PC(o):[o.x,o.y,o.z]),0).map(i=>it[i]); P.items=it; }
  else if(spec.t==="rawsys"){ P.sys={star:spec.star,pl:spec.pl.map(([id,m])=>Object.assign(item("p",idxOf("p",id)),m))}; buildSystem(P); }
  else if(spec.t==="made"){ nbBuild(P); P.name=P.name||spec.sys.name; } // a system from the Build tab, see editor.js
  else if(spec.t==="raw"){ P.items=spec.items.map(([id,m])=>Object.assign(item(w,idxOf(w,id)),m)); P.like=spec.like; }
  if(!P.sys&&w==="p") for(const o of P.items) o.n=o.long; // planets of different stars need their full name
  P.id=P.id||JSON.stringify(spec); P.cls=P.cls||(P.like?"Look-alike walks":w==="g"?"Neighbourhood":"System");
  if(!P.note) P.note=spec.t==="nb"?"The "+P.items.length+" catalogued galaxies nearest to "+seed.long+(P.reach?", out to "+fx(P.reach*3.262)+" million light years.":"."):spec.t==="like"?"The "+P.items.length+" catalogued "+(w==="g"?"galaxies":"planets")+" most like "+seed.long+", best match first, wherever they are.":"";
  return finish(P);
}
/* library entries are light until they are wanted: need() builds one the first time it is played, drawn or compared */
const LIBS={}; function libOf(w){ return LIBS[w]||(LIBS[w]=window.LIBRARY[w].map(e=>({w,id:e.id,name:e.name,cls:e.cls,also:e.also||[],spec:e.spec,note:e.note,lib:true,n:e.n,np:e.np,_xy:e.xy})).concat(w==="p"?[...knownAll(),...madeAll()]:[])); }
function need(P){ if(P&&!P.items){ const xy=P._xy; build(P.w,P.spec,P); P._xy=xy; } return P; }

/* ---------- 3D view ---------- */
let deco=null, pinned=null; const TEX={};
function galTint(o){ const v=o.BK; if(v==null) return "#c9c4bd"; const t=Math.max(0,Math.min(1,(v-2.2)/2.4)), a=[[130,175,255],[235,238,255],[255,205,140],[255,150,85]], x=t*3,i=Math.min(2,Math.floor(x)),f=x-i; return "rgb("+a[i].map((c,k)=>Math.round(c+(a[i+1][k]-c)*f)).join(",")+")"; }
function heatTint(o){ if(o.tint) return o.tint; if(o.star) return "#"+starCol(o.Te).toString(16).padStart(6,"0"); const v=o.Te; if(v==null) return "#b4b4b4"; const a=[[90,140,255],[125,205,215],[225,205,150],[255,150,75],[255,70,40]], t=Math.max(0,Math.min(1,(Math.log10(v)-1.9)/1.45)), x=t*4,i=Math.min(3,Math.floor(x)),f=x-i; return "rgb("+a[i].map((c,k)=>Math.round(c+(a[i+1][k]-c)*f)).join(",")+")"; }
function galArt(o){ // a white drawing of the galaxy's catalogued type, tinted later by its real colour
  const T=o.T, b=o.bar||0, key=T==null?"x":(T<=-4?"E":T<0?"S0":T>=9.5?"Irr":"S"+Math.max(1,Math.round(T))+"b"+b); if(TEX[key]) return TEX[key];
  const cv=document.createElement("canvas"),n=160,g=cv.getContext("2d"); cv.width=cv.height=n; const c=n/2, blob=(x,y,r,a)=>{ const q=g.createRadialGradient(x,y,0,x,y,r); q.addColorStop(0,"rgba(255,255,255,"+a+")"); q.addColorStop(0.4,"rgba(255,255,255,"+a*0.42+")"); q.addColorStop(1,"rgba(255,255,255,0)"); g.fillStyle=q; g.fillRect(x-r,y-r,2*r,2*r); }, r=rng32(hash(key));
  if(key==="x") blob(c,c,c,0.45);
  else if(key==="E"){ blob(c,c,c,0.85); blob(c,c,c*0.4,1); }
  else if(key==="S0"){ blob(c,c,c,0.5); blob(c,c,c*0.8,0.35); blob(c,c,c*0.32,1); }
  else if(key==="Irr"){ for(let i=0;i<46;i++){ const a=r()*6.28,d=Math.sqrt(r())*c*0.7; blob(c+d*Math.cos(a),c+d*0.75*Math.sin(a),5+r()*17,0.16+r()*0.32); } }
  else { const t=Math.max(1,T), wind=11-t*1.0, bulge=0.36-0.035*t; blob(c,c,c*0.96,0.26); blob(c,c,c*bulge,1); blob(c,c,c*bulge*0.5,1);
    if(b){ g.save(); g.translate(c,c); g.scale(1,0.24); g.translate(-c,-c); blob(c,c,c*(b===2?0.52:0.4),1); blob(c,c,c*(b===2?0.45:0.34),0.8); g.restore(); }
    const r0=b===2?0.36:b?0.28:0.14; for(let arm=0;arm<2;arm++) for(let i=0;i<150;i++){ const u=i/150, R=c*(r0+(0.9-r0)*u), a=arm*Math.PI+u*wind*0.62; blob(c+R*Math.cos(a)+(r()-0.5)*t*1.5,c+R*Math.sin(a)+(r()-0.5)*t*1.5,(9-t*0.35)*(1.05-0.45*u),(0.42-0.24*u)*(0.6+r()*0.6)); } }
  return TEX[key]=cv;
}
function planetArt(o){ // surface drawn from size alone: bands for giants, haze for mid-size, mottled for small. Not a photograph.
  const kind=o.R==null?"mid":o.R<2?"rock":o.R>6?"gas":"mid", key="p"+kind+(o.k%3); if(TEX[key]) return TEX[key];
  const cv=document.createElement("canvas"); cv.width=256; cv.height=128; const g=cv.getContext("2d"), r=rng32(hash(key)); g.fillStyle="#d8d8d8"; g.fillRect(0,0,256,128);
  if(kind==="gas") for(let y=0;y<128;){ const h=4+r()*13,v=Math.round(150+r()*105); g.fillStyle="rgb("+v+","+v+","+v+")"; g.fillRect(0,y,256,h); y+=h; }
  else if(kind==="mid") for(let y=0;y<128;y+=8){ const v=Math.round(200+r()*30); g.fillStyle="rgb("+v+","+v+","+v+")"; g.fillRect(0,y,256,8); }
  else for(let i=0;i<260;i++){ const v=Math.round(95+r()*150),x=r()*256,y=r()*128,q=2+r()*15; g.fillStyle="rgba("+v+","+v+","+v+",.38)"; for(const s of [0,256,-256]){ g.beginPath(); g.ellipse(x+s,y,q,q*0.6,0,0,7); g.fill(); } }
  return TEX[key]=cv;
}
const TX={}; const tex3=cv=>{ for(const k in TEX) if(TEX[k]===cv) return TX[k]||(TX[k]=new THREE.CanvasTexture(cv)); return new THREE.CanvasTexture(cv); };
const galSize=o=>Math.max(1.1,Math.min(13,(o.kpc||3)/26*6)), plSize=o=>Math.max(0.42,Math.min(2.6,0.66*Math.sqrt(o.R||2)));
/* The survey look, after the way research maps draw this data: galaxies as points of light,
   all the other catalogued galaxies around them as faint specks, a glow for how densely they
   crowd (a Gaussian smoothing of their positions, weighted by light), and thin strands from
   each galaxy to its two nearest neighbours. Only galaxies are measured; the glow is not gas. */
const survey=()=>S.look!=="portrait"; let LIGHT=null,SOFT=null;
function dotTex(stops){ const c=document.createElement("canvas"); c.width=c.height=128; const g=c.getContext("2d"),q=g.createRadialGradient(64,64,0,64,64,64); for(const [t,a] of stops) q.addColorStop(t,"rgba(255,255,255,"+a+")"); g.fillStyle=q; g.fillRect(0,0,128,128); return new THREE.CanvasTexture(c); }
const lightTex=()=>LIGHT||(LIGHT=dotTex([[0,1],[0.07,1],[0.13,0.62],[0.24,0.2],[0.5,0.045],[1,0]])), softTex=()=>SOFT||(SOFT=dotTex([[0,0.5],[0.3,0.28],[0.65,0.07],[1,0]]));
const lumOf=o=>o.w==="g"?Math.max(0,Math.min(1,((o.MB==null?(o.kpc>6?-17.5:-13):o.MB)+12)/-10)):Math.max(0.1,Math.min(1,0.25+0.6*(lg(o.R||2)||0)));
function textSprite(t,col){ const c=document.createElement("canvas"),g=c.getContext("2d"),f="500 26px "+css("--mono"); g.font=f; const w=Math.ceil(g.measureText(t).width)+8; c.width=w; c.height=34; g.font=f; g.fillStyle=col||"#cfcfcf"; g.fillText(t,4,25); const m=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,depthTest:false,opacity:0.85,sizeAttenuation:false})); m.scale.set(w/34*0.022,0.022,1); m.center.set(0,0.5); m.userData.own=1; return m; }
function addSurvey(P,root,c,rmax){
  const C=CAT[P.w],R=rmax*2.1,ks=[],mine=new Set(P.items.map(o=>o.k)),moved=!!P.base,pt=[],lum=[],col=[],q=new THREE.Color(); // everything else in the catalogue that falls inside the view
  if(!moved) for(let k=0;k<C.c.length;k++){ if(mine.has(k)) continue; let a; if(P.like){ if(C.p[0][k]==null) continue; a=[C.p[0][k],C.p[1][k],C.p[2][k]]; } else { if(C.x[k]==null) continue; a=toSG([C.x[k],C.y[k],C.zz[k]]); } a=a.map((v,i)=>v/P.unit-c[i]); if(Math.hypot(...a)>R) continue; const o=FI(P.w,k); pt.push(a); ks.push(k); lum.push(lumOf(o)); q.set(P.w==="g"?galTint(o):heatTint(o)); col.push(q.r,q.g,q.b); }
  const nb=pt.length; deco.specks={ks,at:pt.slice()}; if(nb){ const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.BufferAttribute(Float32Array.from(pt.flat()),3)); g.setAttribute("color",new THREE.BufferAttribute(Float32Array.from(col,(v,i)=>v*(0.22+0.5*lum[Math.floor(i/3)])),3)); const m=new THREE.Points(g,new THREE.PointsMaterial({size:rmax*0.055,map:lightTex(),vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending})); m.frustumCulled=false; root.add(m); }
  P.pts.forEach((v,i)=>{ pt.push([v.x,v.y,v.z]); lum.push(lumOf(P.items[i])); });
  const N=46,cell=2*R/N,h=Math.max(cell*0.85,rmax*0.062),D=new Float32Array(N*N*N),w=Math.ceil(2.6*h/cell); pt.forEach((a,n)=>{ const g=a.map(v=>(v+R)/cell-0.5),b=g.map(Math.round),W=0.25+lum[n]; for(let x=Math.max(0,b[0]-w);x<=Math.min(N-1,b[0]+w);x++) for(let y=Math.max(0,b[1]-w);y<=Math.min(N-1,b[1]+w);y++) for(let z=Math.max(0,b[2]-w);z<=Math.min(N-1,b[2]+w);z++) D[(x*N+y)*N+z]+=W*Math.exp(-((x-g[0])**2+(y-g[1])**2+(z-g[2])**2)*cell*cell/(2*h*h)); });
  const nz=Float32Array.from(D.filter(v=>v>0.12)).sort(), top=nz[Math.floor(nz.length*0.985)]||1, soft=Math.min(1,0.45+0.12*top**-0.5+(nb>250?0.35:0)), dp=[],dc=[],rnd=rng32(5), stop=[[26,14,58],[62,28,120],[128,46,150],[226,110,120],[255,214,160]];
  for(let x=0;x<N;x++)for(let y=0;y<N;y++)for(let z=0;z<N;z++){ const d=D[(x*N+y)*N+z]; if(d<0.12) continue; const X=(x+0.5)*cell-R,Y=(y+0.5)*cell-R,Z=(z+0.5)*cell-R,rr=Math.hypot(X,Y,Z)/R; if(rr>1) continue; const t=Math.min(1,Math.pow(d/top,0.5)), f=soft*(1-Math.pow(rr,3))*(0.05+0.34*t*t), u=t*4,i=Math.min(3,Math.floor(u)),e=u-i; if(f<0.012) continue; dp.push(X+(rnd()-0.5)*cell,Y+(rnd()-0.5)*cell,Z+(rnd()-0.5)*cell); for(let a=0;a<3;a++) dc.push((stop[i][a]+(stop[i+1][a]-stop[i][a])*e)/255*f); }
  if(dp.length){ const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.BufferAttribute(Float32Array.from(dp),3)); g.setAttribute("color",new THREE.BufferAttribute(Float32Array.from(dc),3)); const m=new THREE.Points(g,new THREE.PointsMaterial({size:cell*3.4,map:softTex(),vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending})); m.frustumCulled=false; m.renderOrder=-2; root.add(m); }
  const seg=[],sc=[],lim=rmax*0.42,thin=Math.min(1,Math.sqrt(260/pt.length)); pt.forEach((a,n)=>{ const B=[[1e9,-1],[1e9,-1]]; for(let j=0;j<pt.length;j++){ if(j===n) continue; const b=pt[j],d=(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2; if(d<B[0][0]){B[1]=B[0];B[0]=[d,j];} else if(d<B[1][0]) B[1]=[d,j]; } for(const [d2,j] of B){ if(j<0) continue; const d=Math.sqrt(d2); if(d>lim) continue; const v=0.5*thin*(1-d/lim); seg.push(...a,...pt[j]); sc.push(0.62*v,0.42*v,v,0.62*v,0.42*v,v); } });
  if(seg.length){ const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.BufferAttribute(Float32Array.from(seg),3)); g.setAttribute("color",new THREE.BufferAttribute(Float32Array.from(sc),3)); const m=new THREE.LineSegments(g,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending})); m.renderOrder=-1; root.add(m); }
  [...P.items.keys()].filter(i=>P.items[i].MB!=null||P.w==="p"||P.items[i].id==="MW").sort((a,b)=>(P.items[b].id==="MW")-(P.items[a].id==="MW")||lumOf(P.items[b])-lumOf(P.items[a])).reduce((L,i)=>{ if(L.length<7&&L.every(j=>P.pts[i].distanceTo(P.pts[j])>rmax*0.2)) L.push(i); return L; },[]).forEach(i=>{ const t=textSprite("  "+P.items[i].n); t.position.copy(P.pts[i]); root.add(t); });
  if(!P.like){ const L=rmax*0.9,ax=[["#ff5a4d","SGX"],["#5fd97a","SGY"],["#5aa2ff","SGZ"]], o=new THREE.Vector3(-rmax*1.32,-rmax*0.56,0); ax.forEach(([c1,t],a)=>{ const e=o.clone(); e.setComponent(a,e.getComponent(a)+L*0.28); root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([o,e]),new THREE.LineBasicMaterial({color:c1}))); const l=textSprite(t,c1); l.position.copy(e); root.add(l); });
    const us=new THREE.Vector3(-c[0],-c[1],-c[2]); if(!mine.has(gIdx.get("MW"))&&us.length()>rmax){ us.normalize(); const a=us.clone().multiplyScalar(rmax*1.12),b=us.clone().multiplyScalar(rmax*1.4); root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([a,b]),new THREE.LineBasicMaterial({color:0xffffff,transparent:true,opacity:0.7}))); const l=textSprite(" to Earth","#ffffff"); l.position.copy(b); root.add(l); } }
}
function lightFor(o,rmax,room){ const m=new THREE.Sprite(new THREE.SpriteMaterial({map:lightTex(),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending})), s=rmax*(0.05+0.27*Math.pow(lumOf(o),2.2))*(room==null?0.8:Math.max(0.2,Math.min(1,room/(rmax*0.17)))); m.scale.set(s,s,1); m.userData.s=[s,s]; return m; }
function scaleBar(){ const B=$("scaleBar"),P=cur,on=deco&&!P.sys&&!P.like&&survey(); B.hidden=!on; if(!on) return; const d=camera.position.distanceTo(controls.target),px=renderer.domElement.clientHeight/(2*Math.tan(camera.fov/2*D2R)*d), mly=P.unit*3.262/px*120, p10=Math.pow(10,Math.floor(Math.log10(mly))), n=[1,2,5,10].reverse().find(v=>v*p10<=mly)*p10; B.firstElementChild.style.width=(n/(P.unit*3.262)*px).toFixed(1)+"px"; const t=fx(n)+" million light years"; if(B.lastElementChild.textContent!==t) B.lastElementChild.textContent=t; }
const tailDim=(i,at)=>{ const d=at-i; return Math.max(S.path?0.2:0,d>=0&&d<14?0.95*Math.pow(1-d/14,1.4):0); }; // the last few steps glow, older ones fade
function clearDeco(){ if(deco){ scene.remove(deco.root); deco.root.traverse(m=>{ if(m.isSprite||m.isMesh||m.isLine||m.isPoints){ if(m.userData.own) m.material.map.dispose(); m.material.dispose(); if(!m.isSprite) m.geometry.dispose(); } }); deco=null; } }
function build3d(){
  const P=cur,n=P.n; if(sw.active) endSweep(); if(tube){scene.remove(tube);scene.remove(ghost);tube.geometry.dispose();} clearDeco();
  let c=[0,0,0]; if(!P.sys){ for(let i=0;i<n;i++) for(let a=0;a<3;a++) c[a]+=P.CA[i*3+a]/n; } P.cen=c;
  P.pts=[]; let rs=[]; for(let i=0;i<n;i++){ const v=new THREE.Vector3(P.CA[i*3]-c[0],P.CA[i*3+1]-c[1],P.CA[i*3+2]-c[2]); P.pts.push(v); rs.push(v.length()); }
  rs.sort((a,b)=>a-b); const rmax=Math.max(8,P.sys?rs[n-1]:rs[Math.floor(n*0.95)]);
  // the path the music follows, as a thin line of the same kind the fold used to be
  const N2=P.sys?2:(n-1)*SUB+1, posA=new Float32Array(N2*RAD*3), nor=new Float32Array(N2*RAD*3); tubeCol=new Float32Array(N2*RAD*3); resOfVert=new Uint16Array(N2); const idx=[];
  if(!P.sys){ const T=new THREE.Vector3(),N=new THREE.Vector3(1,0,0),B=new THREE.Vector3(),p=new THREE.Vector3(),a=new THREE.Vector3(),b=new THREE.Vector3(),th=Math.max(0.05,rmax*0.0022);
    for(let s=0;s<N2;s++){ const fi=s/SUB,i0=Math.min(n-1,Math.floor(fi)),i1=Math.min(n-1,i0+1),fr=fi-i0; p.copy(P.pts[i0]).lerp(P.pts[i1],fr); a.copy(P.pts[i1]).sub(P.pts[i0]); if(a.lengthSq()>1e-9) T.copy(a).normalize(); N.addScaledVector(T,-N.dot(T)); if(N.lengthSq()<1e-6) N.set(T.y,-T.x,0.01); N.normalize(); B.crossVectors(T,N); resOfVert[s]=Math.min(n-1,Math.round(fi));
      for(let k=0;k<RAD;k++){ const g=k/RAD*Math.PI*2,x=Math.cos(g),y=Math.sin(g),o=(s*RAD+k)*3; for(let q=0;q<3;q++){ const v=N.getComponent(q)*x+B.getComponent(q)*y; nor[o+q]=v; posA[o+q]=p.getComponent(q)+v*th; } if(s<N2-1){const k2=(k+1)%RAD,A=s*RAD+k,Bq=s*RAD+k2,C=(s+1)*RAD+k,D=(s+1)*RAD+k2; idx.push(A,C,Bq,Bq,C,D);} } } }
  const geo=new THREE.BufferGeometry(); geo.setAttribute("position",new THREE.BufferAttribute(posA,3)); geo.setAttribute("normal",new THREE.BufferAttribute(nor,3)); geo.setAttribute("color",new THREE.BufferAttribute(tubeCol,3)); geo.setIndex(idx);
  const sv=survey()&&!P.sys; tube=new THREE.Mesh(geo,new THREE.MeshBasicMaterial(sv?{vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}:{vertexColors:true})); ghost=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:0x666666,transparent:true,opacity:0.25,depthWrite:false})); ghost.visible=false; tube.visible=!P.sys; scene.add(tube); scene.add(ghost);
  heat=new Float32Array(n); baseCol=new Float32Array(n*3);
  deco={P,survey:sv,root:new THREE.Group(),b:[],pl:[],hits:[]}; scene.add(deco.root); const big=Math.max(1,rmax/30);
  if(P.sys){ addSystem(P,deco.root,deco.pl,0); deco.hits=deco.pl.map(m=>m.mesh); }
  else P.items.forEach((o,i)=>{ const m=sv?lightFor(o,rmax,P.pts.map(q=>q.distanceTo(P.pts[i])).sort((a,b)=>a-b)[Math.min(4,n-1)]):bodyFor(o,big); m.position.copy(P.pts[i]); m.userData.i=i; deco.root.add(m); deco.b.push(m); }); if(!P.sys){ deco.hits=deco.b; if(sv) addSurvey(P,deco.root,c,rmax); }
  const far=rmax*(sv?2.45:2.75); if(P.sys) camera.position.set(0,far*0.62,far*0.72); else camera.position.set(0,0,far); controls.target.set(0,0,0); controls.minDistance=rmax*0.12; controls.maxDistance=far*4; controls.update();
  const sc=Math.max(1,rmax/26); deco.sc=sc; curBall.visible=false; glow.scale.set((sv?6:9)*sc,(sv?6:9)*sc,1); pBalls.forEach(m=>m.scale.setScalar((sv?0.12:0.22)*sc)); scaleBar(); recolorBase();
}
function bodyFor(o,big){ // galaxies as tinted portraits with their real shape on the sky; planets as shaded balls
  if(o.w==="g"){ const m=new THREE.Sprite(new THREE.SpriteMaterial({map:tex3(galArt(o)),transparent:true,depthWrite:false,opacity:0.95,rotation:((o.pa||0)+90)*D2R})), s=galSize(o)*big; m.scale.set(s,s*Math.max(0.16,o.ba||0.8),1); m.userData.s=[m.scale.x,m.scale.y]; return m; }
  const m=new THREE.Mesh(new THREE.SphereGeometry(plSize(o)*big,22,16),new THREE.MeshLambertMaterial({map:tex3(planetArt(o))})); m.userData.s=[1,1]; return m; }
function addSystem(P,root,out,ox,scale){ if(P.sys.nb) return addMade(P,root,out,ox,scale);
  const G=new THREE.Group(); G.position.x=ox||0; if(scale) G.scale.setScalar(scale); root.add(G); const st=P.sys.pl[0].Ts, star=new THREE.Mesh(new THREE.SphereGeometry(2.1,24,16),new THREE.MeshBasicMaterial({color:st==null?0xffe9c0:st<3900?0xff9a5a:st<5300?0xffc987:st<6100?0xfff0cf:0xdfe8ff})); G.add(star);
  const sp_=new THREE.Sprite(new THREE.SpriteMaterial({map:glow.material.map,color:star.material.color,transparent:true,opacity:0.55,depthWrite:false})); sp_.scale.set(11,11,1); G.add(sp_);
  P.sys.pl.forEach((o,p)=>{ const pts=[]; for(let k=0;k<=180;k++){ const th=k/180*2*Math.PI,e=eOf(o),r=orbitR(P,p,(1-e*e)/(1+e*Math.cos(th-wOf_(o)))); pts.push(new THREE.Vector3(r*Math.cos(th),0,-r*Math.sin(th))); }
    const ring=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0x555555})); G.add(ring); const mesh=bodyFor(o,1); mesh.material.color.set(heatTint(o)); mesh.userData.p=p; G.add(mesh);
    for(let g=0;g<Math.min(32,o.gates);g++){ const th=gateAt(P,o,g),e=eOf(o),r=orbitR(P,p,(1-e*e)/(1+e*Math.cos(th-wOf_(o)))),d=new THREE.Mesh(new THREE.SphereGeometry(g?0.2:0.3,10,8),new THREE.MeshBasicMaterial({color:g?0x8c8c8c:0xffffff})); d.position.set(r*Math.cos(th),0,-r*Math.sin(th)); G.add(d); d.userData={p,g}; (out.marks||(out.marks=[])).push(d); }
    out.push({mesh,ring,o,p,P}); });
  const LA=LINE+lineOf(P), l=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(2.5*Math.cos(LA),0,-2.5*Math.sin(LA)),new THREE.Vector3(27*Math.cos(LA),0,-27*Math.sin(LA))]),new THREE.LineBasicMaterial({color:0xff2a1a,transparent:true,opacity:0.6})); G.add(l); const k=new THREE.Mesh(new THREE.SphereGeometry(0.5,14,10),new THREE.MeshBasicMaterial({color:0xff2a1a})); k.position.set(27*Math.cos(LA),0,-27*Math.sin(LA)); k.userData={line:1}; G.add(k); (out.marks||(out.marks=[])).push(k); return G;
}
function sysTime(P){ const i=resAt(pos), e=P.ev[i], q=P.ev[Math.min(P.n-1,i+1)], w=startBeat[i+1]-startBeat[i]; return e.t+(w>0?(q.t-e.t)*Math.min(1,Math.max(0,(pos-startBeat[i])/w)):0); }
function placePlanets(L,t){ if(L[0]&&L[0].P.sys.nb){ placeMade(L,t); return; } for(const m of L){ const a=angleAt(m.o,t),r=orbitR(m.P,m.p,a.r); m.mesh.position.set(r*Math.cos(a.th),0,-r*Math.sin(a.th)); m.mesh.rotation.y=t/m.o.P*9; } }
function viewFrame(){ // called every frame by the shared loop
  if(!deco||deco.P!==cur) return; const P=cur; scaleBar();
  if(P.sys){ const t=sysTime(P); placePlanets(deco.pl,t); if(ghostB) placePlanets(ghostB.pl,t/P.sys.beat*cmp.B.sys.beat); const i=resAt(pos),h=new Float32Array(deco.pl.length); for(let j=Math.max(0,i-12);j<Math.min(P.n,i+13);j++) h[P.ev[j].p]=Math.max(h[P.ev[j].p],heat[j]);
    deco.pl.forEach((m,p)=>{ const s=1+0.55*h[p]; m.mesh.scale.setScalar(s); m.ring.material.color.setScalar(0.25+0.75*h[p]); }); const q=P.pts[i]; if(!sw.active){ const m=deco.pl[P.ev[i].p].mesh.position; curBall.position.copy(playing?q:m); glow.position.copy(curBall.position); } return; }
  const played=resAt(pos); deco.b.forEach((m,i)=>{ const h=heat[i],s=1+(deco.survey?1.1:0.7)*h; if(m.isSprite){ m.scale.set(m.userData.s[0]*s,m.userData.s[1]*s,1); m.material.opacity=Math.min(1,(sw.active||i<=played?0.95:0.72)+h*0.3); } else m.scale.setScalar(s); });
}
const diffCol=v=>{ if(v==null) return "#4a4a4a"; const a=[[255,42,26],[200,120,110],[225,225,225],[57,255,136]],x=Math.max(0,Math.min(1,v))*3,i=Math.min(2,Math.floor(x)),f=x-i; return "rgb("+a[i].map((c,k)=>Math.round(c+(a[i+1][k]-c)*f)).join(",")+")"; };
const GRPCOL=["#39a9ff","#ffc93c","#ff5d8f","#7bd35a","#ff8c42","#b592f0","#5cc8c0","#c9a26b","#e9e6df"]; const grpCol=c=>c==null||c<0?"#5a5a5a":GRPCOL[c%9];
function bodyCol(P,i){ const o=P.items[i]; if(P.mutSet&&P.mutSet.has(i)) return css("--mut"); switch(S.color){
  case "ss": return P.plddt[i]<70?css("--dis"):{H:css("--helix"),E:css("--strand"),C:"#c8c8c8"}[P.ss[i]];
  case "grp": return grpCol(o.c); case "diff": return diffCol(pinned&&pinned.w===o.w?alike(pinned,o):null); case "pitch": return pitchHue(stepOf(P,i)); default: return o.w==="g"?galTint(o):heatTint(o); } }
function recolorBase(){
  if(!cur||!baseCol) return; const P=cur;
  for(let i=0;i<P.n;i++){ _c.set(P.plddt[i]<70?css("--dis"):{H:css("--helix"),E:css("--strand"),C:css("--coil")}[P.ss[i]]); baseCol[i*3]=_c.r*0.75;baseCol[i*3+1]=_c.g*0.75;baseCol[i*3+2]=_c.b*0.75; }
  if(deco&&deco.P===P){ if(P.sys) for(const m of deco.pl){ const i=P.ev.findIndex(e=>e.p===m.p); if(i>=0) m.mesh.material.color.set(bodyCol(P,i)); } else deco.b.forEach((m,i)=>m.material.color.set(bodyCol(P,i))); }
  const g=WK==="g", K=P.like?(g?["Redder third of the walk","Bluer third","In between","Far from the start"]:["Hotter third of the walk","Cooler third","In between","Far from the start"]):P.sys?["Under 2 Earth radii","Over 6 Earth radii","In between","Eccentric orbit"]:["Dense knot","Filament","In between","Lonely"];
  const items=S.color==="ss"?[[K[0],css("--helix")],[K[1],css("--strand")],[K[2],"#c8c8c8"],[K[3],css("--dis")]]:S.color==="grp"?META[WK].names.map((t,c)=>[t,grpCol(c)]):S.color==="diff"?[["Very alike",diffCol(1)],["Typical",diffCol(0.6)],["Very different from "+(pinned?pinned.n:"the pinned one"),diffCol(0)]]:S.color==="pitch"?[["Low note",pitchHue(0)],["Middle",pitchHue(10)],["High note",pitchHue(19)]]:g?[["Blue: young stars",galTint({BK:2.2})],["White",galTint({BK:3})],["Red: old stars",galTint({BK:4.6})],["Colour not measured",galTint({})]]:[["Cold",heatTint({Te:90})],["Earth-like warmth",heatTint({Te:260})],["Hot",heatTint({Te:1100})],["Scorching",heatTint({Te:2300})]];
  if(P.mutSet&&P.mutSet.size) items.push(["Changed by you",css("--mut")]);
  const L=$("legend3d"); L.textContent=""; for(const [t,c] of items){const s=document.createElement("span"),d=document.createElement("i");d.style.background=c;s.append(d,t);L.append(s);} if(deco&&deco.survey){ const n=document.createElement("span"); n.textContent=(P.base?"":"Faint specks: the rest of the catalogue. ")+"Violet glow: how densely they crowd. Strands: nearest neighbours."; L.append(n); } paintTube(true); }
function mark3d(i){
  const P=cur,p=P.sys?null:P.pts[i], ps=partners[i]||[], arr=lines.geometry.attributes.position.array; _c.set(pitchHue(stepOf(P,i))); glow.material.color.copy(_c);
  const at=j=>{ if(!P.sys) return P.pts[j]; if(P.sys.nb) return nbAt(P,P.sys.pl[P.ev[j].p].b,P.ev[i].t); const e=P.ev[i],o=P.sys.pl[P.ev[j].p],a=angleAt(o,e.t),r=orbitR(P,P.ev[j].p,a.r); return new THREE.Vector3(r*Math.cos(a.th),0,-r*Math.sin(a.th)); }, q0=p||P.pts[i];
  curBall.position.copy(q0); glow.position.copy(q0);
  pBalls.forEach((m,k)=>{ if(k<ps.length){const q=at(ps[k]);m.visible=true;m.position.copy(q);arr.set([q0.x,q0.y,q0.z,q.x,q.y,q.z],k*6);}else m.visible=false; });
  lines.geometry.setDrawRange(0,Math.min(5,ps.length)*2); lines.geometry.attributes.position.needsUpdate=true;
}
function pick(e){
  if(!deco) return -1; const r=renderer.domElement.getBoundingClientRect(),v=new THREE.Vector3(),mx=e.clientX-r.left,my=e.clientY-r.top; let b=-1,bd=20;
  deco.hits.forEach((m,q)=>{ v.setFromMatrixPosition(m.matrixWorld).project(camera); if(v.z>1) return; const d=Math.hypot((v.x+1)/2*r.width-mx,(1-v.y)/2*r.height-my); if(d<bd){bd=d;b=q;} });
  if(b<0||!cur.sys) return b; const i0=resAt(pos); for(let k=0;k<cur.n;k++){ const j=(i0+k)%cur.n; if(cur.ev[j].p===b) return j; } return -1;
}

function speckAt(e){ // the faint galaxy or planet under the pointer, if any
  if(!deco||!deco.specks) return -1; const r=renderer.domElement.getBoundingClientRect(),v=new THREE.Vector3(),mx=e.clientX-r.left,my=e.clientY-r.top; let b=-1,bd=9; deco.specks.at.forEach((a,q)=>{ v.set(a[0],a[1],a[2]).project(camera); if(v.z>1) return; const d=Math.hypot((v.x+1)/2*r.width-mx,(1-v.y)/2*r.height-my); if(d<bd){bd=d;b=deco.specks.ks[q];} }); return b; }
function speckGo(e){ const k=speckAt(e); if(k<0) return false; playSpec(specFor(k,cur.like?"like":"place")); return true; }
/* ---------- moving the markers ---------- */
function markHit(e){ if(!deco||!cur.sys||sw.active||!deco.pl.marks) return null; const r=renderer.domElement.getBoundingClientRect(),v=new THREE.Vector3(),mx=e.clientX-r.left,my=e.clientY-r.top; let b=null,bd=10; for(const m of deco.pl.marks){ v.setFromMatrixPosition(m.matrixWorld).project(camera); const d=Math.hypot((v.x+1)/2*r.width-mx,(1-v.y)/2*r.height-my); if(d<bd){bd=d;b=m;} } return b; }
const deg180=d=>((Math.round(d)%360)+540)%360-180;
function markSet(o,ch){ const M=MARKS[cur.sys.star]||(MARKS[cur.sys.star]={}); if(o){ M.p=M.p||{}; M.p[o.n]=Object.assign({},M.p[o.n],ch); } else M.line=ch.line; regate(); }
function regate(){ // rebuild the score from the markers without losing the place, the loop or the camera
  const P=cur, t=sysTime(P), at=region?[P.ev[region[0]].t,P.ev[region[1]].t]:null, cam=camera.position.clone(), tg=controls.target.clone(), had=cmp; STORE.set("marks",MARKS);
  buildSystem(P); finish(P); const near=x=>{ let i=0; while(i<P.n-1&&P.ev[i+1].t<=x) i++; return i; }; if(at){ const a=near(at[0]),b=near(at[1]); region=b>a?[a,b]:null; $("btnLoopClear").hidden=!region; $("btnLoopSeg").textContent=region?"Looping "+(a+1)+" to "+(b+1):"Loop this segment"; }
  if(had){ cmp=null; cmp={B:had.B,res:alignP(P,had.B)}; } pos=0; compose(); const i=near(t),w=startBeat[i+1]-startBeat[i],q=P.ev[i+1]; pos=Math.min(total-0.01,startBeat[i]+(q&&w>0?w*Math.max(0,Math.min(0.99,(t-P.ev[i].t)/((q.t-P.ev[i].t)||1))):0.001)); if(region&&S.loop&&(pos<loopBegin()||pos>=loopEnd())) pos=loopBegin()+0.001;
  resync(); lastRes=-1; build3d(); if(had) showGhostB(); camera.position.copy(cam); controls.target.copy(tg); controls.update(); showStats(); drawAll(); gateUI(); }
let mdrag=null; function initMarks(){
  const el=renderer.domElement, ang=e=>{ const r=el.getBoundingClientRect(),h=new THREE.Vector3(); mouse.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height*2-1)); ray.setFromCamera(mouse,camera); return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),0),h)?Math.atan2(-h.z,h.x)/D2R:null; };
  $("view3d").addEventListener("pointerdown",e=>{ if(e.target!==el) return; const m=markHit(e); if(!m) return; mdrag=m.userData.line?{line:1}:{o:cur.sys.pl[m.userData.p],g:m.userData.g}; mdrag.x=e.clientX; mdrag.y=e.clientY; controls.enabled=false; el.setPointerCapture(e.pointerId); },true);
  el.addEventListener("pointermove",e=>{ if(!mdrag||(!mdrag.on&&Math.hypot(e.clientX-mdrag.x,e.clientY-mdrag.y)<4)) return; mdrag.on=1; el.style.cursor="grabbing"; if(performance.now()-(mdrag.t||0)<45) return; mdrag.t=performance.now(); const a=ang(e); if(a==null) return;
    if(mdrag.line) markSet(null,{line:deg180(a-90)}); else markSet(mdrag.o,{off:deg180(a-90-lineOf(cur)/D2R-360*mdrag.g/mdrag.o.gates)}); });
  const up=()=>{ if(mdrag){ mdrag=null; controls.enabled=true; el.style.cursor=""; } }; el.addEventListener("pointerup",up); el.addEventListener("pointercancel",up);
}
let gateFor=null; function gateUI(){ // one row per planet: how many markers, and how far they are turned
  const B=$("gatePanel"); const own=!cur.sys||!!cur.sys.nb; $("btnGates").hidden=own; if($("btnGates")._q) $("btnGates")._q.hidden=own; $("btnCopy").hidden=!cur.sys; if($("btnCopy")._q) $("btnCopy")._q.hidden=!cur.sys; const T=document.querySelector('[data-p^="The plane crosses"]'); if(T&&cur.sys) T.textContent=cur.sys.nb?"The plane crosses your view from left to right and plays each place where a note fell. Red lines and circles are what triggers notes; change them in the Build tab. Click a body to jump to its next note.":T.dataset.p; $("btnCopy").textContent=cur.sys&&cur.sys.nb?"Open in Build":"Edit a copy"; B.hidden=own||!S.gates; $("btnGates").setAttribute("aria-expanded",String(!B.hidden)); if(B.hidden) return; const P=cur,R=$("gateRows"),key=P.id+P.sys.pl.map(o=>o.n);
  if(gateFor!==key){ gateFor=key; R.textContent=""; P.sys.pl.forEach((o,p)=>{ const d=document.createElement("div"),i=document.createElement("i"),n=document.createElement("b"),s=document.createElement("select"),t=document.createElement("input"),u=document.createElement("output"); d.className="gRow"; i.style.background=heatTint(o); n.textContent=o.n; n.title=o.long; s.setAttribute("aria-label","Markers for "+o.n); t.type="range"; t.min=-180; t.max=180; t.step=1; t.setAttribute("aria-label","Turn the markers of "+o.n);
      s.addEventListener("change",()=>{ const q=cur.sys.pl[p]; if(s.value==="0"&&cur.sys.pl.filter(x=>x.gates>0).length<2&&q.gates>0){ $("gateMsg").textContent="At least one planet has to play."; gateUI(); return; } $("gateMsg").textContent=""; markSet(q,{n:s.value===""?undefined:+s.value}); }); t.addEventListener("input",()=>markSet(cur.sys.pl[p],{off:+t.value})); d.append(i,n,s,t,u); R.append(d); }); }
  P.sys.pl.forEach((o,p)=>{ const [,,s,t,u]=R.children[p].children,m=markOf(P,o); s.textContent=""; s.add(new Option("Auto ("+o.auto+")","")); s.add(new Option("Silent","0")); const opts=[1,2,3,4,5,6,7,8,9,10,12,16,24,32]; if(m.n&&!opts.includes(m.n)) opts.push(m.n); for(const v of opts) s.add(new Option(String(v),String(v))); s.value=m.n==null?"":String(m.n); t.value=m.off||0; u.textContent=(m.off||0)+"\u00b0"; t.disabled=o.gates===0; });
  const l=Math.round(lineOf(P)/D2R); $("rngLine").value=l; $("outLine").textContent=l+"\u00b0"; }
function gateAll(f){ const M={line:0,p:{}}; for(const o of cur.sys.pl) M.p[o.n]=f(o); MARKS[cur.sys.star]=M; $("gateMsg").textContent=""; regate(); }

function speckTip(e){ const T=$("v3tip"); if(e.buttons){T.hidden=true;return;} const mk=markHit(e); if(mk){ const r=renderer.domElement.getBoundingClientRect(),d=mk.userData; renderer.domElement.style.cursor="grab"; T.hidden=false; T.textContent=d.line?"Marker line \u00b7 drag to turn it":cur.sys.pl[d.p].n+", marker "+(d.g+1)+" of "+cur.sys.pl[d.p].gates+" \u00b7 drag to move"; T.style.left=(e.clientX-r.left+12)+"px"; T.style.top=(e.clientY-r.top+14)+"px"; return; } const i=pick(e),k=i<0?speckAt(e):-1; renderer.domElement.style.cursor=i>=0||k>=0?"pointer":""; T.hidden=i<0&&k<0; if(T.hidden) return; const r=renderer.domElement.getBoundingClientRect(); T.textContent=i>=0?cur.items[i].long:FI(WK,k).long+" \u00b7 click to go there"; T.style.left=(e.clientX-r.left+12)+"px"; T.style.top=(e.clientY-r.top+14)+"px"; }

/* ---------- pinned against playing: how much two of them differ ---------- */
function portrait(cv,o,span){ // both portraits share one scale, so size differences are real
  const d=Math.min(devicePixelRatio||1,2),n=108; if(cv.width!==n*d){cv.width=cv.height=n*d;} const g=cv.getContext("2d"); g.setTransform(d,0,0,d,0,0); g.clearRect(0,0,n,n); const c=n/2;
  if(o.w==="g"){ const s=Math.max(3,(o.kpc||1)/span*n), t=document.createElement("canvas"); t.width=t.height=160; const q=t.getContext("2d"); q.drawImage(galArt(o),0,0); q.globalCompositeOperation="source-atop"; q.globalAlpha=0.75; q.fillStyle=galTint(o); q.fillRect(0,0,160,160); g.save(); g.translate(c,c); g.rotate(-((o.pa||0)+90)*D2R); g.scale(1,Math.max(0.16,o.ba||0.8)); g.drawImage(t,-s/2,-s/2,s,s); g.restore(); return; }
  const r=Math.max(1.5,(o.R||1)/span*n/2); g.save(); g.beginPath(); g.arc(c,c,r,0,7); g.clip(); g.drawImage(planetArt(o),0,0,128,128,c-r,c-r,2*r,2*r); g.globalCompositeOperation="multiply"; g.fillStyle=heatTint(o); g.fillRect(c-r,c-r,2*r,2*r); const q=g.createRadialGradient(c-r*0.35,c-r*0.35,r*0.1,c,c,r*1.05); q.addColorStop(0,"#fff"); q.addColorStop(0.6,"#aaa"); q.addColorStop(1,"#111"); g.fillStyle=q; g.fillRect(c-r,c-r,2*r,2*r); g.restore();
}
const photoURL=(o,span)=>{ if(o.w!=="g"||o.ra==null||!o.d) return null; const fov=Math.min(12,span/1000/o.d/D2R); return "https://alasky.cds.unistra.fr/hips-image-services/hips2fits?hips=CDS%2FP%2FDSS2%2Fcolor&width=216&height=216&projection=TAN&coordsys=icrs&format=jpg&fov="+fov.toFixed(5)+"&ra="+o.ra+"&dec="+o.de; };
let duelT=0, duelNow=null;
function duel(o){
  duelNow=o; const D=$("duel"); D.hidden=S.duel===false; if(D.hidden||!o) return; if(!pinned||pinned.w!==o.w) pinned=cur.items[0]; const A=pinned,B=o, same=A.k===B.k&&A.w===B.w&&A.id===B.id;
  const span=1.35*(o.w==="g"?Math.max(A.kpc||1,B.kpc||1):Math.max(A.R||1,B.R||1)); portrait($("duA"),A,span); portrait($("duB"),B,span); $("duAn").textContent=A.long; $("duBn").textContent=B.long; $("duAn").title=A.long; $("duBn").title=B.long;
  const v=alike(A,B); $("duPct").textContent=same?"the same "+(A.star?"star":pick2("galaxy","planet")):pct(v); $("duPct").style.color=same?"":diffCol(v); $("duPct").title="Share of random pairs in the catalogue that differ more than these two do";
  const R=$("duRows"); if(!R.childElementCount||R.dataset.w!==o.w){ R.dataset.w=o.w; R.textContent=""; for(const [t] of FEAT[o.w]){ const d=document.createElement("div"); d.className="duRow"; d.innerHTML="<span></span><div class='tr'><u></u><i></i><b></b></div><em></em>"; d.firstChild.textContent=t; R.append(d); } }
  const va=vec(A),vb=vec(B),X=z=>(z+3.5)/7*100; FEAT[o.w].forEach(([,f,fmt],i)=>{ const d=R.children[i],[,tr,em]=d.children,[u,a,b]=tr.children, xa=va[i]==null?null:X(va[i]), xb=vb[i]==null?null:X(vb[i]); a.style.left=(xa??0)+"%"; a.hidden=xa==null; b.style.left=(xb??0)+"%"; b.hidden=xb==null; const ok=xa!=null&&xb!=null; u.hidden=!ok; if(ok){u.style.left=Math.min(xa,xb)+"%";u.style.width=Math.abs(xa-xb)+"%";} em.textContent=xb==null?"not measured":fmt(f(B)); em.title=xa==null?"":"Pinned: "+fmt(f(A)); });
  for(const [id,q] of [["phA",A],["phB",B]]){ const im=$(id); if(im.dataset.k!==q.w+q.id+span.toFixed(1)){ im.hidden=true; im.dataset.k=""; } }
  clearTimeout(duelT); if(S.photos!==false&&o.w==="g") duelT=setTimeout(()=>{ for(const [id,q] of [["phA",A],["phB",B]]){ const im=$(id),k=q.w+q.id+span.toFixed(1),u=photoURL(q,span); if(!u||im.dataset.k===k) continue; im.dataset.k=k; im.onload=()=>{ if(im.dataset.k===k){ im.hidden=false; $("duSrc").textContent="Photos: DSS2 via CDS, same scale"; } }; im.onerror=()=>{ im.hidden=true; }; im.src=u; } },350);
  $("duSrc").textContent=o.w==="g"?($("phB").hidden?"Drawn from its type, colour and tilt, same scale":"Photos: DSS2 via CDS, same scale"):"Drawn from size and heat, true relative size";
}
let pinUser=false; function pinIt(o){ pinUser=true; pinned=o||(cur&&cur.items[resAt(pos)]); duel(duelNow||pinned); recolorBase(); if(typeof spPaint==="function"&&$("selSpColor").value==="diff") spPaint(); }

/* ---------- link map ---------- */
function buildCmap(){
  const P=cur,n=P.n,im=document.createElement("canvas"); im.width=im.height=n; const g=im.getContext("2d"),d=g.createImageData(n,n),hx=v=>{const c=new THREE.Color(css(v).trim());return [c.r*255,c.g*255,c.b*255];},CH=hx("--helix"),CE=hx("--strand"),CW=[255,255,255];
  const put=(i,j,c,a)=>{ const o=(i*n+j)*4; d.data[o]=c[0];d.data[o+1]=c[1];d.data[o+2]=c[2];d.data[o+3]=a; }, colr=(i,j)=>P.ss[i]==="H"&&P.ss[j]==="H"?CH:P.ss[i]==="E"&&P.ss[j]==="E"?CE:CW;
  if(P.sys){ for(let i=0;i<n;i++)for(let j=0;j<n;j++){ let s=0; const a=P.ev[i].th,b=P.ev[j].th; for(let q=0;q<a.length;q++){ let x=Math.abs(a[q]-b[q])%(2*Math.PI); if(x>Math.PI) x=2*Math.PI-x; s+=x*x; } const r=Math.sqrt(s/a.length)/1.81, v=Math.max(0,1-r); put(i,j,[190,190,190],Math.round(190*v*v)); }
    partners.forEach((l,i)=>{ for(const j of l){ put(i,j,colr(i,j),255); put(j,i,colr(i,j),255); } }); }
  else for(let i=0;i<n;i++)for(let j=0;j<n;j++){ const ds=dist(P.CB,i,j),used=ds<S.cut&&Math.abs(i-j)>=S.sep,v=ds<S.cut?1:Math.max(0,1-(ds-S.cut)/14)*0.35,q=70+v*90; put(i,j,used?colr(i,j):[q,q,q],Math.round(255*(used?1:v*0.9))); }
  g.putImageData(d,0,0); cmapImg=im;
}
const cutLabel=()=>!cur?S.cut:cur.sys?S.cut*3+"\u00b0":cur.like?(S.cut*cur.unit).toFixed(2):fx(S.cut*cur.unit*3.262)+" Mly";

/* ---------- keyboard, readout, stats ---------- */
function buildKeys(){
  const K=$("keys"); K.textContent=""; keyEls={}; const w=cur.w,o=orderOf(cur),Q=scaleOf(cur,o),f=ORDS[w][o][1], who=cur.sys?k=>[...new Set(cur.ev.map((e,i)=>stepOf(cur,i)===k?cur.sys.star==="Sun"?cur.sys.pl[e.p].n.slice(0,2):cur.sys.pl[e.p].n:null).filter(Boolean))]:null;
  for(let k=0;k<20;k++){ const b=document.createElement("button"); b.className="key"; b.style.setProperty("--kc",pitchHue(k)); b.style.borderBottomColor=pitchHue(k); const l=document.createElement("b"),s1=document.createElement("span"),s2=document.createElement("span"); l.textContent=noteName(pitch[k]); const lo=f(Q[Math.floor(k/20*Q.length)]);
    s1.textContent=who&&o===RATIO?(who(k).join(" ")||"\u00b7"):lo; s2.textContent=k===0?"lowest":k===19?"highest":"step "+(k+1); b.append(l,s1,s2); b.title=noteName(pitch[k])+(who&&o===RATIO?"":" plays "+o.split(" (")[0].toLowerCase()+" from "+lo); b.addEventListener("click",()=>{audio();ctx.resume();voice(pitch[k],ctx.currentTime+0.01,0.5,0.8,0,false);}); K.append(b); keyEls[k]=b; }
}
const placeName=(P,i)=>P.items[i].star?"star":P.plddt[i]<70?(P.sys?"eccentric orbit":P.like?"far from the start":"lonely"):P.like?(P.w==="g"?{H:"redder than most here",E:"bluer than most here",C:"middling colour"}:{H:"hotter than most here",E:"cooler than most here",C:"middling heat"})[P.ss[i]]:P.sys?{H:"small planet",E:"giant planet",C:"mid-size planet"}[P.ss[i]]:{H:"dense knot",E:"filament",C:"in between"}[P.ss[i]];
function onResidue(i){
  const P=cur; for(const a in keyEls) keyEls[a].className="key"; if(typeof mutTol==="function"&&mut.P0&&!$("mutSec").classList.contains("tabhide")) try{ mutTol(i); }catch(e){}
  for(const j of partners[i]||[]) keyEls[stepOf(P,j)]?.classList.add("co"); const st=stepOf(P,i),o=P.items[i]; keyEls[st]?.classList.add("on");
  $("rdRes").textContent=o.n+"  \u00b7  "+noteName(pitch[st]); $("rdRes").style.color=pitchHue(st); const ps=partners[i]||[];
  $("rdSub").textContent=(P.w==="g"?[typeName(o.T)+(o.bar===2?", barred":""),placeName(P,i),o.d?fx(o.d*3.262)+" million light years":o.d===0?"you are here":""]:[placeName(P,i),o.P?"year of "+fmtDays(o.P):"",P.sys&&P.ev[i].m>1?"marker "+(P.ev[i].g+1)+" of "+P.ev[i].m:""]).filter(Boolean).join(" \u00b7 ")+(ps.length?" \u00b7 "+(P.sys?"lined up with ":P.like?"like ":"near ")+[...new Set(ps.map(j=>P.items[j].n))].join(", "):"");
  if(heat){heat[i]=1; for(const j of ps) heat[j]=Math.max(heat[j],P.sys?0.45:0.7); tubeDirty=true;} mark3d(i); duel(o); if(sp.pts&&!$("spaceSec").classList.contains("tabhide")) spMark(o.k);
}
function med(a){ a=a.filter(v=>v!=null&&isFinite(v)).sort((x,y)=>x-y); return a.length?a[a.length>>1]:null; }
function showStats(){
  const P=cur,St=$("stats"); St.textContent=""; const chord=partners.filter(p=>p.length).length/P.n, L=Math.round(total*spb())+" s", pc=v=>Math.round(v*100)+"%", rows=[];
  if(P.sys&&P.sys.nb){ const pl=P.sys.pl,b=pl.slice(1).map((o,i)=>{ const q=o.P/pl[i].P; return q<1.02?{a:1,c:1,d:Math.abs(Math.log(q))}:ratioNear(q); }).sort((a,c)=>a.d-c.d)[0],B=P.sys.def.bodies; rows.push([B.filter(b=>b.star).length,"stars"],[P.np,"planets"],[P.n,"notes"],[b?b.a+":"+b.c:"\u2013","closest whole ratio"],[fmtDays(P.sys.beat),"one beat"],[pc(chord),"notes with a chord"],[L,"length"],[P.sys.nb.log.length||"none","lost on the way"]); }
  else if(P.sys){ const pl=P.sys.pl,r=pl.slice(1).map((o,i)=>o.P/pl[i].P), b=r.map(ratioNear).sort((a,c)=>a.d-c.d)[0]; rows.push([pl.length,"planets"],[P.n,"crossings"],[b?b.a+":"+b.c:"\u2013","closest whole ratio"],[b?(b.off>=0?"+":"")+b.off.toFixed(2)+"%":"\u2013","off by"],[fmtDays(P.sys.beat),"one beat"],[pc(chord),"notes with a chord"],[L,"length"],[Math.max(...pl.map(o=>o.e||0)).toFixed(2),"highest eccentricity"]); }
  else if(P.w==="g") rows.push([P.n,"galaxies"],[pc(P.fh),P.like?"redder third":"in dense knots"],[pc(P.fe),P.like?"bluer third":"in filaments"],[pc(P.fd),P.like?"far from the start":"lonely"],[pc(chord),"notes with a chord"],[P.cpr.toFixed(1),"links per galaxy"],[L,"length"],[P.like?new Set(P.items.map(o=>o.con)).size:fx(2*(P.reach||0)*3.262)+" Mly",P.like?"constellations":"across"]);
  else rows.push([P.n,"planets"],[pc(P.items.filter(o=>o.R<2).length/P.n),"under 2 Earth radii"],[pc(P.items.filter(o=>o.R>6).length/P.n),"giants"],[pc(P.fd),"far from the start"],[pc(chord),"notes with a chord"],[P.cpr.toFixed(1),"links per planet"],[L,"length"],[new Set(P.items.map(o=>o.s)).size,"different stars"]);
  for(const [v,l] of rows){const d=document.createElement("div"),b=document.createElement("b"),s=document.createElement("span");b.textContent=v;s.textContent=l;d.append(b,s);St.append(d);} $("outCut").textContent=cutLabel();
}

/* ---------- library ---------- */
const inCls=(P,c)=>c==="All"?!!P.lib:P.cls===c||(P.also||[]).includes(c);
function buildAtlas(){
  const C=$("chips"); C.textContent=""; for(const c of ["All",...CLASSES.filter(c=>LIB.some(p=>inCls(p,c)))]){ const b=document.createElement("button"); b.className="chip"; b.setAttribute("aria-pressed",String(S.cls===c)); const q=LIB.filter(P=>inCls(P,c)).length; if(c==="All") b.append("Everything "+q); else {const d=document.createElement("i");d.style.background=clsCol(c);b.append(d,c+" "+q);} b.addEventListener("click",()=>{S.cls=c;buildAtlas();drawScatter();}); C.append(b); }
  const G=$("cards"); G.textContent=""; if(buildAtlas.io) buildAtlas.io.disconnect(); const io=buildAtlas.io=new IntersectionObserver(E=>E.forEach(e=>{ if(e.isIntersecting){ io.unobserve(e.target); const P=e.target._P; setTimeout(()=>{ if(e.target.isConnected) try{ thumb(e.target.firstChild,need(P)); }catch(x){} },0); } }),{root:G,rootMargin:"150px"});
  for(const P of LIB){ if(!inCls(P,S.cls)) continue; const b=document.createElement("button"); b.className="card"; b._P=P; const me=cur&&P.id===cur.id; b.setAttribute("aria-current",String(!!me)); b.title=P.note||""; const cv=document.createElement("canvas"); cv.width=cv.height=88; const t=document.createElement("div"),n=document.createElement("b"),s=document.createElement("span"); n.textContent=P.name; const np=P.sys?P.sys.pl.length:P.np; s.textContent=P.kn?P.kn.sub:(np?np+" planet"+(np>1?"s":""):P.n+" "+(P.w==="g"?"galaxies":"planets"))+" \u00b7 "+P.cls; t.append(n,s); b.append(cv,t); if(me) b.dataset.now="1"; b.addEventListener("click",()=>load(P,true)); G.append(b); io.observe(b); }
}
function atlasFocus(){ if(!cur) return; const here=LIB.find(P=>P.id===cur.id); if(here&&!inCls(here,S.cls)){ S.cls=here.lib?"All":here.cls; buildAtlas(); drawScatter(); } const b=$("cards").querySelector('[data-now="1"]'); if(b) b.scrollIntoView({block:"nearest"}); }
function thumb(cv,P){ // a small portrait of the piece: galaxies where they are, or the orbits
  const g=cv.getContext("2d"); if(P.sys&&P.sys.nb){ const v=new THREE.Vector3(),T=P.sys.nb.T,e=(P.sys.nb.per||T[T.length-1])*YR; P.sys.def.bodies.forEach((b,i)=>{ const c=b.tint?b.tint:b.star?"#"+starCol(starT(b.M)).toString(16).padStart(6,"0"):"#8a8a8a"; g.strokeStyle=c; g.globalAlpha=0.5; g.beginPath(); for(let k=0;k<=1200;k++){ nbAt(P,i,e*k/1200,v); k?g.lineTo(44+v.x*1.55,44+v.z*1.55):g.moveTo(44+v.x*1.55,44+v.z*1.55); } g.stroke(); g.globalAlpha=1; nbAt(P,i,0,v); g.fillStyle=c; g.beginPath(); g.arc(44+v.x*1.55,44+v.z*1.55,b.star?3.6:2.2,0,7); g.fill(); }); return; }
  if(P.sys){ g.translate(44,44); P.sys.pl.forEach((o,p)=>{ g.strokeStyle="#666"; g.lineWidth=1; g.beginPath(); g.arc(0,0,orbitR(P,p)*1.6,0,7); g.stroke(); const a=angleAt(o,0).th; g.fillStyle=heatTint(o); g.beginPath(); g.arc(orbitR(P,p)*1.6*Math.cos(a),-orbitR(P,p)*1.6*Math.sin(a),1.5+1.4*Math.sqrt(plSize(o)),0,7); g.fill(); }); g.fillStyle="#fff"; g.beginPath(); g.arc(0,0,3.5,0,7); g.fill(); return; }
  const X=[],Y=[]; for(let i=0;i<P.n;i++){X.push(P.CA[i*3]);Y.push(P.CA[i*3+1]);} const mx=med(X),my=med(Y),r=X.map((x,i)=>Math.max(Math.abs(x-mx),Math.abs(Y[i]-my))).sort((a,b)=>a-b)[Math.floor(P.n*0.93)]||1; for(let i=0;i<P.n;i++){ g.fillStyle=P.w==="g"?galTint(P.items[i]):heatTint(P.items[i]); g.beginPath(); g.arc(44+(X[i]-mx)/r*38,44-(Y[i]-my)/r*38,1.5+(P.w==="g"?galSize(P.items[i])*0.35:plSize(P.items[i])*0.9),0,7); g.fill(); }
}
let scPts=[], scHover=null;
function scXY(P){ if(P._xy) return P._xy; if(P.w==="g"){ const k=P.items.filter(o=>o.BK!=null); return P._xy=[k.length?k.filter(o=>o.BK>3.7).length/k.length:0,(med(P.items.map(o=>lg(o.kpc)))||0)]; } return P._xy=[med(P.items.map(o=>lg(o.P)))||0,med((P.sys?P.sys.pl:P.items).map(o=>lg(o.R)))||0]; }
function drawScatter(){
  const [g,w,h]=fit($("scatter")); g.clearRect(0,0,w,h); const gx=WK==="g",x0=gx?0:-0.1,x1=gx?1:3.7,y0=gx?0:-0.1,y1=gx?1.8:1.2,L=52,B=34,R=30,T=26,X=v=>L+(v-x0)/(x1-x0)*(w-L-R),Y=v=>h-B-(v-y0)/(y1-y0)*(h-B-T); g.font="11px "+css("--mono"); g.fillStyle=css("--mute"); g.strokeStyle=css("--line"); g.lineWidth=1;
  for(const [v,t] of gx?[[0,"0%"],[0.25,"25%"],[0.5,"50%"],[0.75,"75%"],[1,"100%"]]:[[0,"1 d"],[1,"10 d"],[2,"100 d"],[3,"1,000 d"]]){g.beginPath();g.moveTo(X(v),T);g.lineTo(X(v),h-B);g.stroke();g.fillText(t,X(v)-12,h-B+14);}
  for(const [v,t] of gx?[[0,"3 kly"],[0.5,"10"],[1,"33"],[1.5,"103"]]:[[0,"1 R\u2295"],[0.5,"3.2"],[1,"10"]]){g.beginPath();g.moveTo(L,Y(v));g.lineTo(w-R,Y(v));g.stroke();g.fillText(t,6,Y(v)+4);}
  g.fillText(gx?"red galaxies \u2192":"year length \u2192",w-R-100,h-5); g.fillText(gx?"\u2191 typical galaxy size":"\u2191 typical planet size",6,14); scPts=[];
  for(const P of LIB){ const [a,b]=scXY(P),x=Math.max(L,Math.min(w-R,X(a))),y=Math.max(T,Math.min(h-B,Y(b))),r=P.np||P.sys?1.5+(P.np||P.sys.pl.length):2+Math.sqrt(P.n)/2.6,o=inCls(P,S.cls); g.globalAlpha=o?0.85:0.18; g.fillStyle=clsCol(P.cls); g.beginPath(); g.arc(x,y,r,0,7); g.fill(); if(cur&&cur.id===P.id){g.globalAlpha=1;g.strokeStyle="#fff";g.lineWidth=2;g.beginPath();g.arc(x,y,r+2,0,7);g.stroke();} g.globalAlpha=1; scPts.push({P,x,y,r}); }
  const lab=scHover||(cur&&scPts.find(q=>q.P.id===cur.id)); if(lab){const t=lab.P.name; g.font="600 12px "+css("--body"); const tw=g.measureText(t).width,tx=Math.min(w-tw-10,Math.max(L,lab.x-tw/2)); let ty=lab.y-lab.r-9; if(ty<16) ty=lab.y+lab.r+16; g.fillStyle="rgba(0,0,0,.88)"; g.fillRect(tx-4,ty-12,tw+8,16); g.fillStyle=css("--ink"); g.fillText(t,tx,ty);}
}
function scPick(ev){const r=$("scatter").getBoundingClientRect(),x=ev.clientX-r.left,y=ev.clientY-r.top;let best=null,bd=18;for(const q of scPts){const d=Math.hypot(q.x-x,q.y-y)-q.r;if(d<bd){bd=d;best=q;}}return best;}
function findOne(q){ q=q.trim().toLowerCase().replace(/\s+/g," "); if(!q) return null; const z=q.replace(/ /g,"");
  if(WK==="g"){ let m=/^(ngc|ic)0*(\d+)(.*)$/.exec(z), c=GAL; for(let k=0;k<c.id.length;k++){ if(c.x[k]==null) continue; if(m?c.n[k].toLowerCase().replace(" ","")===m[1]+m[2]+m[3]:(c.m[k].toLowerCase()===z.replace(/^messier/,"m")||c.n[k].toLowerCase()===q)) return k; } for(let k=0;k<c.id.length;k++) if(c.x[k]!=null&&(c.nm[k].toLowerCase().includes(q)||c.n[k].toLowerCase().includes(q))) return k; return null; }
  if(q==="solar system"||q==="sun") return pIdx.get("Earth"); for(let k=0;k<PLA.n.length;k++) if(PLA.n[k].toLowerCase()===q) return k; for(let k=0;k<PLA.n.length;k++) if(PLA.s[k].toLowerCase()===q||PLA.n[k].toLowerCase().replace(/ /g,"").includes(z)) return k; return null; }
function specFor(k,mode){ mode=mode||S.walk||"place"; if(mode==="like"){ if(CAT[WK].c[k]>=0) return {t:"like",k:WK==="g"?GAL.id[k]:PLA.n[k],N:64}; } return WK==="g"?{t:"nb",k:GAL.id[k],N:64}:{t:"sys",s:PLA.s[k]}; }
function playSpec(spec,meta){ const id=JSON.stringify(spec); let P=LIB.find(p=>p.id===id)||(spec.t==="sys"&&LIB.find(p=>p.spec.t==="sys"&&p.spec.s===spec.s&&!p.spec.mod&&!p.spec.only)); if(!P){ P=build(WK,spec,meta); if(!P.n) return null; P.cls="Yours"; LIB.push(P); if(LIB.filter(p=>!p.lib&&!p.made).length>40) LIB.splice(LIB.findIndex(p=>!p.lib&&!p.made),1); } load(P,true); return P; }
function addCustom(name,text){ // a text file with one galaxy or planet name per line, played in that order
  const ids=[]; for(const l of text.split(/\r?\n/)){ const t=l.split(/[,;\t]/)[0].trim(); if(!t||t[0]==="#") continue; const k=findOne(t); if(k!=null) ids.push(WK==="g"?GAL.id[k]:PLA.n[k]); } if(ids.length<8) throw new Error("Only "+ids.length+" of those names are in the catalogue. At least 8 are needed.");
  const P=build(WK,{t:"list",ids:ids.slice(0,400),keep:1},{name:name.replace(/\.[^.]+$/,""),cls:"Yours",note:ids.length+" "+pick2("galaxies","planets")+" from your list, in your order."}); P.cls="Yours"; LIB.push(P); S.cls="Yours"; load(P,true); }

/* ---------- comparing two pieces ---------- */
function alignP(A,B){ // systems are scored planet by planet, so a planet that plays often does not count more than once
  const r=alignSteps(A,B); if(!A.sys&&!B.sys) return r; const u=P=>P.sys?{items:P.sys.pl,n:P.sys.pl.length}:P, q=alignSteps(u(A),u(B)); return {tm:q.tm,seqid:q.seqid,nali:r.nali,a2b:r.a2b}; }
function alignSteps(A,B){ // walk both pieces side by side, matching each step to a similar one further along
  const n=A.n,m=B.n,sc=new Float32Array(n*m),W=m+1,V=new Float32Array((n+1)*W); for(let i=0;i<n;i++)for(let j=0;j<m;j++){ const d=fdist(A.items[i],B.items[j]); sc[i*m+j]=d==null?0:1/(1+d*d); }
  for(let i=1;i<=n;i++)for(let j=1;j<=m;j++) V[i*W+j]=Math.max(V[(i-1)*W+j-1]+sc[(i-1)*m+j-1],V[(i-1)*W+j],V[i*W+j-1]);
  const a2b=new Int16Array(n).fill(-1); let i=n,j=m,s=0,c=0,same=0; while(i&&j){ const x=sc[(i-1)*m+j-1]; if(x>0&&Math.abs(V[i*W+j]-V[(i-1)*W+j-1]-x)<1e-5){ if(x>0.2){a2b[i-1]=j-1;s+=x;c++; if(A.items[i-1].c>=0&&A.items[i-1].c===B.items[j-1].c) same++;} i--;j--; } else if(V[(i-1)*W+j]>=V[i*W+j-1]) i--; else j--; }
  const g=Math.sqrt(n*m); return {tm:s/g,a2b,nali:c,seqid:same/g};
}
let cmp=null, ghostB=null, rank=null, rankPts=[], rankHover=null;
function dropGhost(){ if(ghostB&&scene) scene.remove(ghostB.root); ghostB=null; }
function clearCmp(){ cmp=null; dropGhost(); $("cmpOut").textContent="Pick a second piece and press Compare."; $("lgB").hidden=true; drawStrips(); }
function cmpNear(){ drawRank(); drawStrips(); }
function fillCmp(){ const sel=$("selCmp"),keep=sel.value; sel.textContent=""; for(const P of LIB) if(P!==cur) sel.add(new Option(P.name+" ("+P.cls+")",P.id)); if([...sel.options].some(o=>o.value===keep)) sel.value=keep; }
function showGhostB(){ // the second piece stands beside the first
  dropGhost(); if(!cmp||!renderer||S.ghostB===false||!cur.pts) return; const B=cmp.B, root=new THREE.Group(), pl=[]; const ra=Math.max(...cur.pts.map(p=>p.length())), cb=[0,0,0]; if(!B.sys) for(let i=0;i<B.n;i++) for(let a=0;a<3;a++) cb[a]+=B.CA[i*3+a]/B.n;
  const pts=[]; for(let i=0;i<B.n;i++) pts.push(new THREE.Vector3(B.CA[i*3]-cb[0],B.CA[i*3+1]-cb[1],B.CA[i*3+2]-cb[2])); const rb=Math.max(1,...pts.map(p=>p.length())); let k=1; if(S.trueScale&&!B.sys&&!cur.sys&&!B.like&&!cur.like) k=B.unit/cur.unit; else k=ra/rb; const ox=ra+rb*k+ra*0.12;
  if(B.sys) addSystem(B,root,pl,ox,k); else { const G=new THREE.Group(); G.position.x=ox; G.scale.setScalar(k); B.items.forEach((o,i)=>{ const m=survey()?lightFor(o,rb):bodyFor(o,Math.max(1,rb/30)); m.position.copy(pts[i]); m.material.color.set(S.color==="grp"?grpCol(o.c):S.color==="diff"?diffCol(pinned?alike(pinned,o):null):o.w==="g"?galTint(o):heatTint(o)); G.add(m); }); G.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0x777777,transparent:true,opacity:survey()?0.25:1}))); root.add(G); }
  scene.add(root); ghostB={root,pl}; const mid=(ox+rb*k-ra)/2, half=(ra*2+rb*k*2+ra*0.12)/2, z=Math.max(ra,half/Math.max(0.5,camera.aspect))*2.9; const off=S.duel===false?0:half*0.42, zz=z*(S.duel===false?1:1.3); controls.target.set(mid+off,0,0); if(cur.sys) camera.position.set(mid+off,zz*0.62,zz*0.72); else camera.position.set(mid+off,0,zz); controls.maxDistance=z*4; controls.update();
}
function runCompare(id){
  const B=need(LIB.find(p=>p.id===id)); if(!B||B===cur) return; const res=alignP(cur,B); cmp={B,res}; $("selCmp").value=id; const v=res.tm>0.65?"Very alike.":res.tm>0.45?"Quite alike.":res.tm>0.28?"More different than alike.":"Very different.";
  $("cmpOut").textContent=cur.name+" and "+B.name+": likeness "+res.tm.toFixed(2)+" on a scale from 0 to 1. "+res.nali+" steps have a similar counterpart, and "+Math.round(res.seqid*100)+"% of members pair up within the same similarity group. "+v; $("lgB").hidden=false; $("lgBname").textContent=B.name; recompose(); showGhostB(); drawRank(); drawStrips();
}
async function runRank(){ const me=cur,out=[]; let t1=0; $("btnRank").disabled=true; for(const B of LIB){ if(B===me||!B.lib||B.kn) continue; if(cur!==me) break; $("rankMsg").textContent="Comparing with "+B.name+"\u2026"; if(performance.now()-t1>30){ await new Promise(r=>setTimeout(r,0)); t1=performance.now(); } const r=alignP(me,need(B)); out.push({B,tm:r.tm,id:r.seqid}); } $("btnRank").disabled=false; if(cur!==me) return; out.sort((a,b)=>b.tm-a.tm); rank=out; $("rankMsg").textContent="Most like "+me.name+", best first."; const L=$("cmpList"); L.textContent=""; for(const r of out.slice(0,14)){const b=document.createElement("button"),n=document.createElement("b"),s=document.createElement("span");n.textContent=r.B.name;s.textContent="likeness "+r.tm.toFixed(2)+" \u00b7 "+Math.round(r.id*100)+"% same group";b.append(n,s);b.addEventListener("click",()=>runCompare(r.B.id));L.append(b);} drawRank(); }
function drawRank(){
  const [g,w,h]=fit($("cmpPlot")); g.clearRect(0,0,w,h); const L=44,B=34,R=14,T=14,X=v=>L+v*(w-L-R),Y=v=>h-B-v*(h-B-T); g.font="11px "+css("--mono"); g.strokeStyle=css("--line"); g.lineWidth=1; g.fillStyle=css("--mute");
  for(let v=0;v<=1.001;v+=0.25){g.beginPath();g.moveTo(L,Y(v));g.lineTo(w-R,Y(v));g.stroke();g.fillText(v.toFixed(2),8,Y(v)+4);g.beginPath();g.moveTo(X(v),T);g.lineTo(X(v),h-B);g.stroke();g.fillText(Math.round(v*100)+"%",X(v)-8,h-B+14);} g.fillText("steps from the same similarity group \u2192",L+4,h-5); g.fillText("\u2191 likeness",L+4,T+10); rankPts=[]; if(!rank) return;
  for(const r of rank){const x=X(r.id),y=Y(r.tm),sel=cmp&&cmp.B===r.B; g.fillStyle=clsCol(r.B.cls); g.globalAlpha=0.9; g.beginPath(); g.arc(x,y,5.5,0,7); g.fill(); g.globalAlpha=1; if(sel){g.strokeStyle="#fff";g.lineWidth=2;g.beginPath();g.arc(x,y,8,0,7);g.stroke();} rankPts.push({B:r.B,x,y});}
  const labs=new Set(rank.slice(0,4).map(r=>r.B)); if(cmp) labs.add(cmp.B); if(rankHover) labs.add(rankHover.B); g.font="600 12px "+css("--body"); g.fillStyle=css("--ink"); for(const q of rankPts) if(labs.has(q.B)){const tw=g.measureText(q.B.name).width; g.fillText(q.B.name,Math.min(w-tw-6,q.x+9),q.y+4);}
}
function rankPick(ev){const r=$("cmpPlot").getBoundingClientRect(),x=ev.clientX-r.left,y=ev.clientY-r.top;let best=null,bd=14;for(const q of rankPts){const d=Math.hypot(q.x-x,q.y-y);if(d<bd){bd=d;best=q;}}return best;}
function drawStrips(){ // every member of both pieces on each measured scale
  const cv=$("cmpStrips"); if(!cv||!cur) return; const [g,w,h]=fit(cv); if(!w) return; g.clearRect(0,0,w,h); const F=FEAT[cur.w],m=META[cur.w],rh=h/4,L=96,X=z=>L+(z+3)/6*(w-L-20); g.font="11px "+css("--mono");
  F.forEach(([t,,fmt],i)=>{ const y=rh*(i+0.5); g.fillStyle=css("--mute"); g.fillText(t,4,y+4); g.strokeStyle=css("--line"); g.beginPath(); g.moveTo(L,y); g.lineTo(w-20,y); g.stroke(); for(const [P,c,dy] of [[cur,"#ffffff",-8],...(cmp?[[cmp.B,"#ff2a1a",8]]:[])]){ const V=(P.sys?P.sys.pl:P.items).map(o=>vec(o)[i]).filter(v=>v!=null); g.fillStyle=c; g.globalAlpha=0.5; for(const v of V){g.beginPath();g.arc(X(Math.max(-3,Math.min(3,v))),y+dy,3,0,7);g.fill();} g.globalAlpha=1; const md=med(V); if(md!=null){ g.fillRect(X(Math.max(-3,Math.min(3,md)))-1,y+dy-8,2.5,16); g.fillText(fmt(md*m.sd[i]+m.mu[i]),Math.min(w-120,X(Math.max(-3,Math.min(3,md)))+7),y+dy+(dy<0?-6:14)); } } }); }

/* ---------- the map of everything ---------- */
const sp={off:new Set(),sel:-1,hover:-1,k:[],xyz:null};
const SPCOL={g:[["grp","Similarity group"],["diff","Difference from the pinned one"],["T","Galaxy type"],["real","Real colour"],["MB","Brightness"],["kpc","Size"],["d","Distance from us"]],p:[["grp","Similarity group"],["diff","Difference from the pinned one"],["real","Temperature"],["R","Radius"],["M","Mass"],["P","Year length"],["d","Distance from us"]]};
const ramp=t=>{const s=[[70,70,110],[70,130,200],[90,205,190],[240,225,120],[255,255,255]],x=Math.max(0,Math.min(1,t))*4,i=Math.min(3,Math.floor(x)),f=x-i;return "rgb("+s[i].map((v,k)=>Math.round(v+(s[i+1][k]-v)*f)).join(",")+")";};
function spLayout(){ const C=CAT[WK], real=$("selSpLay").value==="real"; sp.k=[]; const xyz=[]; for(let k=0;k<C.c.length;k++){ if(C.c[k]<0) continue; if(real){ if(C.x[k]==null) continue; let a=[C.x[k],C.y[k],C.zz[k]]; if(WK==="g") a=toSG(a).map(v=>v*0.62); else { const r=Math.hypot(...a)||1,s=Math.sqrt(r)*1.7/r; a=a.map(v=>v*s); } if(Math.hypot(...a)>165) continue; xyz.push(...a); } else xyz.push(C.p[0][k]*24,C.p[1][k]*24,C.p[2][k]*24); sp.k.push(k); } sp.xyz=Float32Array.from(xyz); }
function initSpace(){
  if(!renderer){ $("spGrid").hidden=true; return; } const box=$("spView"); sp.renderer=new THREE.WebGLRenderer({antialias:true,alpha:true}); sp.renderer.setPixelRatio(Math.min(devicePixelRatio,2)); box.append(sp.renderer.domElement);
  sp.scene=new THREE.Scene(); sp.camera=new THREE.PerspectiveCamera(42,1,1,2000); sp.camera.position.set(0,0,230); sp.controls=new THREE.OrbitControls(sp.camera,sp.renderer.domElement); sp.controls.enableDamping=true; sp.controls.autoRotateSpeed=0.6; sp.controls.minDistance=8; sp.controls.maxDistance=600;
  const cv=document.createElement("canvas"); cv.width=cv.height=64; const c2=cv.getContext("2d"); c2.fillStyle="#fff"; c2.beginPath(); c2.arc(32,32,29,0,7); c2.fill(); sp.dot=new THREE.CanvasTexture(cv);
  sp.halo=new THREE.Sprite(new THREE.SpriteMaterial({map:glow.material.map,color:0xff2a1a,blending:THREE.AdditiveBlending,depthWrite:false,depthTest:false,transparent:true})); sp.halo.visible=false; sp.scene.add(sp.halo);
  const lgm=new THREE.BufferGeometry(); lgm.setAttribute("position",new THREE.BufferAttribute(new Float32Array(400*3),3)); sp.lines=new THREE.Line(lgm,new THREE.LineBasicMaterial({color:0xffffff,transparent:true,opacity:0.45})); sp.lines.frustumCulled=false; sp.scene.add(sp.lines);
  const size=()=>{const w=box.clientWidth,h=box.clientHeight;if(!w||!h)return;sp.renderer.setSize(w,h,false);sp.camera.aspect=w/h;sp.camera.updateProjectionMatrix();}; new ResizeObserver(size).observe(box); size();
  const el=sp.renderer.domElement; let dn=null; el.addEventListener("pointerdown",e=>{dn=[e.clientX,e.clientY];}); el.addEventListener("pointerup",e=>{ if(!dn||Math.hypot(e.clientX-dn[0],e.clientY-dn[1])>5) return; const q=spPick(e); if(q>=0){ audio(); ctx.resume(); const k=sp.k[q]; stopWander(); if(sp.mode==="look") spSelect(k); else hopTo(k); } });
  el.addEventListener("pointermove",e=>{ if(e.buttons) return; const q=spPick(e),T=$("spTip"); if(q<0){T.style.display="none";el.style.cursor="grab";return;} const r=box.getBoundingClientRect(),o=FI(WK,sp.k[q]),v=pinned&&pinned.w===WK?alike(pinned,o):null; T.textContent=o.long+(sp.mode==="look"?(v!=null?" \u00b7 "+pct(v)+" with "+pinned.n:""):" \u00b7 click to play"); T.style.display="block"; T.style.left=Math.min(r.width-260,e.clientX-r.left+12)+"px"; T.style.top=(e.clientY-r.top+12)+"px"; el.style.cursor="pointer"; }); el.addEventListener("pointerleave",()=>{$("spTip").style.display="none";});
  sp.names=new THREE.Group(); sp.scene.add(sp.names); sp.ring=new THREE.Group(); sp.scene.add(sp.ring); const tg=new THREE.BufferGeometry(); tg.setAttribute("position",new THREE.BufferAttribute(new Float32Array(200*3),3)); sp.trail=new THREE.Line(tg,new THREE.LineBasicMaterial({color:0xff2a1a,transparent:true,opacity:0.75})); sp.trail.frustumCulled=false; sp.scene.add(sp.trail);
  document.querySelectorAll("#spMode button").forEach(b=>b.addEventListener("click",()=>{ sp.mode=b.dataset.m; spModeUI(); })); spModeUI(); on("btnHopBack","click",()=>{ stopWander(); if(hops.L.length>1){ hops.L.pop(); hopTo(hops.L.pop(),true); } }); on("btnHopNext","click",()=>{ stopWander(); hopNext("near"); }); on("btnHopFar","click",()=>{ stopWander(); hopNext("far"); }); on("btnHopAuto","click",()=>{ if(hops.on) stopWander(); else startWander(); }); on("btnSpAll","click",()=>spView(null));
  for(const id of ["selSpColor","chkSp1","chkSp2","chkSp3","chkSp4"]) $(id).addEventListener("change",spPaint); $("selSpLay").addEventListener("change",()=>{spWorld(true);}); $("txtSp").addEventListener("input",spPaint); spWorld();
}
function spWorld(keep){ // refill the map for the world that is loaded
  if(!sp.renderer) return; if(!keep){ const s=$("selSpColor"); s.textContent=""; for(const [v,t] of SPCOL[WK]) s.add(new Option(t,v)); sp.off.clear(); const LB=$("spLin"); LB.textContent=""; META[WK].names.forEach((t,c)=>{const b=document.createElement("button"),i=document.createElement("i");b.className="chip";b.setAttribute("aria-pressed","true");i.style.background=grpCol(c);b.append(i,t);b.addEventListener("click",()=>{sp.off.has(c)?sp.off.delete(c):sp.off.add(c);b.setAttribute("aria-pressed",String(!sp.off.has(c)));spPaint();});LB.append(b);}); for(const id of ["chkSp1","chkSp2","chkSp3","chkSp4"]) $(id).checked=false; $("txtSp").value=""; }
  spLayout(); if(sp.pts){sp.scene.remove(sp.pts);sp.pts.geometry.dispose();sp.pts.material.dispose();} const n=sp.k.length,g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.BufferAttribute(new Float32Array(n*3),3)); g.setAttribute("color",new THREE.BufferAttribute(new Float32Array(n*3),3));
  sp.pts=new THREE.Points(g,new THREE.PointsMaterial({...($("selSpLay").value==="real"?{size:3.4,map:lightTex(),blending:THREE.AdditiveBlending,depthWrite:false}:{size:1.7,map:sp.dot,alphaTest:0.5}),vertexColors:true,transparent:true,sizeAttenuation:true})); sp.pts.frustumCulled=false; sp.scene.add(sp.pts); sp.at=new Map(sp.k.map((k,q)=>[k,q])); sp.controls.target.set(0,0,0); flyTo=null; sp.camera.position.set(0,0,spFit()); sp.controls.update(); spNames(); stopWander(); if(sp.sel>=0&&keep) spRing(sp.sel);
  const M=META[WK],R=$("selSpLay").value==="real"; $("spLead").textContent=(R?pick2("Every galaxy where it really is, with us at the centre. The empty wedge is the dust of the Milky Way, which hides what lies behind it.","Every planet where it really is, with the Sun at the centre. Distances are compressed so that near and far both fit. The long spike is the patch of sky the Kepler telescope stared at."):"A map of likeness. The closer two points are, the more alike the "+pick2("galaxies are in type, colour, brightness and size.","planets are in radius, mass, year length and temperature."))+" Click any point to jump there and play it. Drag to rotate, scroll to zoom.";
  const N=$("spNotes"); N.textContent=""; for(const t of WK==="g"?[M.nFull.toLocaleString("en")+" of the "+M.nOpenNGC.toLocaleString("en")+" galaxies in OpenNGC have every measurement this map needs. The rest can still be played through their neighbours.","The five groups come from k-means on the standardised measurements. They are "+(M.sil<0.35?"soft":"clear")+" divisions of a continuous spread (silhouette "+M.sil+"), so galaxies near a border could go either way.","The three axes keep "+Math.round(M.ev*100)+"% of the differences between galaxies. Colours are corrected for dust in the Milky Way."]:[M.nFull.toLocaleString("en")+" of "+M.n.toLocaleString("en")+" known planets have all four values. Many masses, radii and temperatures are the archive's estimates from the other quantities, not direct measurements.","The five groups come from k-means on the standardised logarithms (silhouette "+M.sil+"). Planets near a border could go either way.","The three axes keep "+Math.round(M.ev*100)+"% of the differences. Telescopes find large planets close to their stars most easily, so this is a map of what we have found, not of what exists."]){const li=document.createElement("li");li.textContent=t;N.append(li);}
  spPaint(); spTrail();
}
function spPass(k){ const C=CAT[WK]; if(sp.off.has(C.c[k])) return false; const o=FI(WK,k); if($("chkSp1").checked&&!(WK==="g"?C.m[k]||C.nm[k]:(SYS.get(C.s[k])||[]).length>1)) return false; if($("chkSp2").checked&&!(cur&&cur.items.some(q=>q.k===k))) return false; if($("chkSp3").checked&&!(Math.hypot(...vec(o))>2.9)) return false; if($("chkSp4").checked&&!(WK==="g"?C.bar[k]===2:o.R>0.7&&o.R<1.4&&o.Te>200&&o.Te<330)) return false; const q=$("txtSp").value.trim().toLowerCase(); return !q||o.long.toLowerCase().includes(q)||(o.con||"").toLowerCase()===q; }
function spPaint(){
  if(!sp.pts) return; const m=$("selSpColor").value,pa=sp.pts.geometry.attributes.position.array,ca=sp.pts.geometry.attributes.color.array,c=new THREE.Color(),L=$("spLegend"); let R=null,shown=0; const val=o=>m==="MB"?-o.MB:m==="T"?o.T:lg(o[m]), pn=pinned&&pinned.w===WK?pinned:null;
  if(!["grp","diff","real"].includes(m)){ const v=sp.k.map(k=>val(FI(WK,k))).filter(v=>v!=null&&isFinite(v)).sort((a,b)=>a-b); R=[v[Math.floor(v.length*0.02)],v[Math.floor(v.length*0.98)]]; }
  sp.k.forEach((k,q)=>{ const o=FI(WK,k),ok=spPass(k); if(ok){shown++; pa[q*3]=sp.xyz[q*3];pa[q*3+1]=sp.xyz[q*3+1];pa[q*3+2]=sp.xyz[q*3+2];} else pa[q*3]=pa[q*3+1]=pa[q*3+2]=9e4; c.set(m==="grp"?grpCol(o.c):m==="diff"?diffCol(pn?alike(pn,o):null):m==="real"?(WK==="g"?galTint(o):heatTint(o)):ramp((val(o)-R[0])/((R[1]-R[0])||1))); ca[q*3]=c.r;ca[q*3+1]=c.g;ca[q*3+2]=c.b; });
  sp.pts.geometry.attributes.position.needsUpdate=sp.pts.geometry.attributes.color.needsUpdate=true; L.textContent=""; const add=(t,cc)=>{const s=document.createElement("span"),i=document.createElement("i");i.style.background=cc;s.append(i,t);L.append(s);}; const n=document.createElement("span"); n.textContent=shown.toLocaleString("en")+" of "+sp.k.length.toLocaleString("en")+" shown \u00b7 white dots: the piece that is loaded \u00b7 green: closest matches \u00b7 red: your route"; L.append(n);
  if(m==="grp") META[WK].names.forEach((t,i)=>add(t,grpCol(i))); else if(m==="diff"){ add("Very alike "+(pn?pn.n:"(pin one first)"),diffCol(1)); add("Typical",diffCol(0.6)); add("Very different",diffCol(0)); } else if(m==="real"){ (WK==="g"?[["Blue",2.2],["White",3],["Red",4.6]]:[["Cold",90],["Mild",260],["Hot",1100],["Scorching",2300]]).forEach(([t,v])=>add(t,WK==="g"?galTint({BK:v}):heatTint({Te:v}))); }
  else { const s=document.createElement("span"),b=document.createElement("span"),f=v=>m==="MB"?fmtSun(Math.pow(10,0.4*(5.44+v))):m==="T"?typeName(v):m==="P"?fmtDays(Math.pow(10,v)):m==="kpc"?Math.round(Math.pow(10,v)*3.262)+" kly":m==="d"?fx(Math.pow(10,v)*3.262)+(WK==="g"?" Mly":" ly"):fx(Math.pow(10,v))+" Earth"; b.className="bar"; b.style.background="linear-gradient(90deg,"+[0,0.25,0.5,0.75,1].map(ramp).join(",")+")"; s.append(f(R[0]),b,f(R[1])); L.append(s); }
}
/* ---------- hopping: a click plays that galaxy or planet, and the route is kept ---------- */
sp.mode="place"; const hops={L:[],on:false,t:0,w:"g"};
function spModeUI(){ document.querySelectorAll("#spMode button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.m===sp.mode))); }
function hopTo(k,quiet){ audio(); ctx.resume(); if(hops.w!==WK){hops.w=WK;hops.L=[];} if(!quiet&&!hops.L.length&&cur&&cur.items[0].k>=0&&cur.items[0].k!==k) hops.L.push(cur.items[0].k); if(hops.L[hops.L.length-1]!==k) hops.L.push(k); if(hops.L.length>199) hops.L.shift();
  const mode=sp.mode==="look"?"place":sp.mode; hops.busy=true; playSpec(specFor(k,WK==="p"&&!PLA.P[k]?"like":mode)); hops.busy=false; if(!playing) play(); hops.at=k; spSelect(k); spView(k); spTrail(); hopUI(); }
function hopNext(how){ const here=hops.at!=null&&hops.w===WK&&CAT[WK].c[hops.at]>=0?hops.at:cur.items[0].k; if(!(CAT[WK].c[here]>=0)){ const f=cur.items.find(o=>o.c>=0); hopTo(f?f.k:sp.k[0]); return; } const o=FI(WK,here),done=new Set(hops.L);
  if(how==="near"){ let L=lookAlikes(o,WK==="p"?80:12,done); if(WK==="p"&&sp.mode!=="like"){ const m=L.filter(q=>(SYS.get(PLA.s[q[1]])||[]).length>1&&PLA.s[q[1]]!==PLA.s[here]); if(m.length) L=m; } if(L.length) hopTo(L[Math.floor(Math.random()*Math.min(4,L.length))][1]); return; } let b=null; for(let t=0;t<40;t++){ const k=sp.k[Math.floor(Math.random()*sp.k.length)],d=fdist(o,FI(WK,k)); if(!done.has(k)&&(!b||d>b[0])&&(WK==="g"?GAL.d[k]<140:PLA.P[k])) b=[d,k]; } if(b) hopTo(b[1]); }
function startWander(){ audio(); ctx.resume(); hops.on=true; hopUI(); const go=()=>{ if(!hops.on) return; if(hops.go&&!playing){ stopWander(); return; } hops.go=true; hopNext("near"); hops.t=setTimeout(go,Math.max(2500,Math.min(total,+$("selHop").value)*spb()*1000)); }; hops.go=false; go(); } // pausing the music ends the walk
function stopWander(){ hops.on=false; clearTimeout(hops.t); hopUI(); }
function hopUI(){ $("btnHopAuto").textContent=hops.on?"Stop wandering":"Wander by itself"; $("btnHopAuto").setAttribute("aria-pressed",String(hops.on)); $("btnHopBack").disabled=hops.w!==WK||hops.L.length<2; $("hopMsg").textContent=hops.w===WK&&hops.L.length?"Route: "+hops.L.slice(-5).map(k=>WK==="g"?FI(WK,k).n:FI(WK,k).long).join(" \u2192 "):""; }
let flyTo=null; function spView(k){ // glide the camera: to one point, or back to the whole map
  const t=sp.controls.target,d=sp.camera.position.clone().sub(t),q=k==null?null:sp.at.get(k); if(k!=null&&q==null) return; flyTo={a:t.clone(),b:q==null?new THREE.Vector3():new THREE.Vector3().fromArray(sp.xyz,q*3),d0:d.length(),d1:q==null?spFit():Math.max(26,Math.min(d.length(),75)),dir:d.normalize(),s:performance.now()}; }
function spFit(){ return ($("selSpLay").value==="real"?200:225)*Math.max(1,1.15/Math.max(0.4,sp.camera.aspect)); }
function emptyGroup(G){ while(G.children.length){ const c=G.children[0]; G.remove(c); if(c.isSprite) c.material.map.dispose(); else c.geometry.dispose(); c.material.dispose(); } }
function spNames(){ // landmarks: well-known members, so the map can be read
  emptyGroup(sp.names); const L=WK==="g"?["M31","M33","M51","M81","M82","M83","M87","M101","M104","M77","M64","M74","M49","M32"].map(m=>GAL.m.indexOf(m)):["Earth","Jupiter","Neptune","Mercury","Saturn","Venus","51 Peg b","TRAPPIST-1 e","WASP-12 b","55 Cnc e","Proxima Cen b","HD 80606 b","GJ 1214 b","HR 8799 b"].map(n=>pIdx.get(n)), at=[];
  for(const k of L){ const q=sp.at.get(k); if(q==null) continue; const v=new THREE.Vector3().fromArray(sp.xyz,q*3); if(at.some(a=>a.distanceTo(v)<13)) continue; at.push(v); const t=textSprite("\u00b7 "+(WK==="g"?GAL.nm[k].replace(/ Galaxy$/,"")||GAL.m[k]:PLA.n[k]),"#ffffff"); t.position.copy(v); sp.names.add(t); } }
function spRing(k){ // stepping stones: the closest matches, named, joined to where you are
  emptyGroup(sp.ring); const q=sp.at.get(k); if(q==null||CAT[WK].c[k]<0) return; const a=new THREE.Vector3().fromArray(sp.xyz,q*3),P=[],real=$("selSpLay").value==="real";
  for(const [,j] of lookAlikes(FI(WK,k),6)){ const p=sp.at.get(j); if(p==null) continue; const b=new THREE.Vector3().fromArray(sp.xyz,p*3); P.push(a,b); if(!real){ const t=textSprite("\u00b7 "+FI(WK,j).long,"#39ff88"); t.position.copy(b); sp.ring.add(t); } } if(P.length) sp.ring.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(P),new THREE.LineBasicMaterial({color:0x39ff88,transparent:true,opacity:0.55}))); }
function spTrail(){ if(!sp.pts||!cur) return; sp.lines.visible=false; const a=sp.trail.geometry.attributes.position.array; let n=0; if(hops.w===WK) for(const k of hops.L){ const q=sp.at.get(k); if(q==null) continue; a.set(sp.xyz.subarray(q*3,q*3+3),n*3); n++; } sp.trail.geometry.setDrawRange(0,n); sp.trail.geometry.attributes.position.needsUpdate=true;
  if(sp.mine){sp.scene.remove(sp.mine);sp.mine.geometry.dispose();sp.mine.material.dispose();sp.mine=null;} const P=[]; for(const k of new Set(cur.items.map(o=>o.k))){ const q=sp.at.get(k); if(q!=null) P.push(new THREE.Vector3().fromArray(sp.xyz,q*3)); } if(P.length){ sp.mine=new THREE.Points(new THREE.BufferGeometry().setFromPoints(P),new THREE.PointsMaterial({size:2.4,map:sp.dot,alphaTest:0.5,color:0xffffff,transparent:true})); sp.mine.frustumCulled=false; sp.scene.add(sp.mine); } }
function spMark(k){ sp.sel=k; const q=sp.at&&sp.at.get(k); if(!sp.halo) return; sp.halo.visible=q!=null; if(q!=null) sp.halo.position.set(sp.xyz[q*3],sp.xyz[q*3+1],sp.xyz[q*3+2]); }
function spPick(ev){ const r=sp.renderer.domElement.getBoundingClientRect(),mx=ev.clientX-r.left,my=ev.clientY-r.top,v=new THREE.Vector3(),pa=sp.pts.geometry.attributes.position.array; let b=-1,bd=10,bz=9; for(let q=0;q<sp.k.length;q++){ if(pa[q*3]>8e4) continue; v.set(pa[q*3],pa[q*3+1],pa[q*3+2]).project(sp.camera); if(v.z>1) continue; const d=Math.hypot((v.x+1)/2*r.width-mx,(1-v.y)/2*r.height-my); if(d<bd&&(d<bd-3||v.z<bz)){bd=d;bz=v.z;b=q;} } return b; }
function spRow(k,txt){ const o=FI(WK,k),b=document.createElement("button"),n=document.createElement("b"),i=document.createElement("i"),s=document.createElement("span"); b.className="sprow"; i.style.background=grpCol(o.c); n.append(i,o.long); s.textContent=txt; b.append(n,s); b.title="Click to jump there"; b.addEventListener("click",()=>{ stopWander(); if(!sp.renderer){ playSpec(specFor(k,"place")); return; } if(sp.mode==="look"&&!$("spaceSec").classList.contains("tabhide")) spSelect(k); else hopTo(k); }); return b; }
function spInfo(k){
  const o=FI(WK,k),I=$("spInfo"); I.textContent=""; const h=document.createElement("h3"); h.textContent=o.long; const sub=document.createElement("div"); sub.className="mute small"; sub.textContent=WK==="g"?typeName(o.T)+(o.bar===2?", barred":"")+(o.con?" in "+o.con:"")+" \u00b7 "+(o.c<0?"not fully measured":META.g.names[o.c]):"Orbits "+(o.s==="Sun"?"the Sun":o.s)+(o.yr?" \u00b7 found in "+o.yr+" ("+o.me.toLowerCase()+")":"")+" \u00b7 "+(o.c<0?"not fully measured":META.p.names[o.c]);
  const dl=document.createElement("dl"),row=(t,v)=>{const dt=document.createElement("dt"),dd=document.createElement("dd");dt.textContent=t;dd.textContent=v;dl.append(dt,dd);}; for(const [t,f,fmt] of FEAT[WK]){ const v=f(o); row(t,v==null?"not measured":fmt(v)+(t==="Type"&&o.h?" ("+o.h+")":"")+((t==="Heat"&&o.tk)?" (calculated)":"")); } if(o.d) row("Distance",fx(o.d*3.262)+(WK==="g"?" million":"")+" light years"+(WK==="g"?{m:" (measured)",z:" (from its speed)",V:" (set to the Virgo cluster's)"}[o.ds]:""));
  if(pinned&&pinned.w===WK&&pinned.k!==k){ const v=alike(pinned,o); if(v!=null) row("Against "+pinned.n,pct(v)); }
  const bar=document.createElement("div"); bar.style.cssText="display:flex;gap:6px;flex-wrap:wrap"; const bt=(t,fn,c)=>{const b=document.createElement("button");b.className="btn "+(c||"");b.textContent=t;b.addEventListener("click",fn);bar.append(b);}; bt(pick2("Play its neighbourhood","Play its system"),()=>{ if(WK==="p"&&!o.P) return; sp.mode="place"; spModeUI(); hopTo(k); },"primary"); if(o.c>=0) bt("Play its look-alikes",()=>{ sp.mode="like"; spModeUI(); hopTo(k); }); bt("Pin to compare",()=>{ pinIt(FI(WK,k)); spInfo(k); });
  I.append(h,sub,dl,bar); if(o.c>=0){ const nb=document.createElement("div"); nb.id="spNb"; const t=document.createElement("div"); t.className="mute small"; t.textContent="Closest matches: click one to jump there"; nb.append(t); for(const [,j] of lookAlikes(o,6)) { const q=FI(WK,j); nb.append(spRow(j,WK==="g"?typeName(q.T)+(q.d?" \u00b7 "+fx(q.d*3.262)+" Mly":""):q.R?fx(q.R)+" Earth radii":"")); } I.append(nb); }
}
function spSelect(k){ spMark(k); spRing(k); spInfo(k); duel(FI(WK,k)); }
function spSync(){ if(!sp.pts||!cur) return; if(hops.busy) return; const k=cur.items[0].k; if(k<0){ hops.at=null; spMark(-1); emptyGroup(sp.ring); $("spInfo").textContent="You are playing a system of your own, so it has no place on this map. Click any point to visit a real one."; spTrail(); hopUI(); return; } hops.at=k; spMark(k); spRing(k); spInfo(k); spTrail(); hopUI(); }
function spFocus(){ if(!sp.pts||!cur) return; if($("chkSp2").checked) spPaint(); spSync(); }
function spFrame(){ if(!sp.renderer||$("spaceSec").classList.contains("tabhide")) return; sp.controls.autoRotate=$("chkSpSpin").checked&&!matchMedia("(prefers-reduced-motion:reduce)").matches; if(flyTo){ const f=flyTo,u=matchMedia("(prefers-reduced-motion:reduce)").matches?1:Math.min(1,(performance.now()-f.s)/750),e=u<0.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2; sp.controls.target.copy(f.a).lerp(f.b,e); sp.camera.position.copy(sp.controls.target).addScaledVector(f.dir,f.d0+(f.d1-f.d0)*e); if(u>=1) flyTo=null; } sp.controls.update(); for(const c of sp.ring.children) if(c.isSprite) c.visible=sp.camera.position.distanceTo(sp.controls.target)<105; if(sp.halo.visible){const s=(9+1.5*Math.sin(performance.now()/260))*Math.max(0.4,sp.camera.position.distanceTo(sp.halo.position)/110);sp.halo.scale.set(s,s,1);} sp.renderer.render(sp.scene,sp.camera); }

/* ---------- trees: who will fall together, and who looks alike ---------- */
const evo={T:null,pts:[],walk:0,root:null,node:-1};
function linkage(n,D,avg){ // agglomerative clustering on a distance matrix
  const M=Array.from({length:n},(_,i)=>Float64Array.from({length:n},(_,j)=>D(i,j))), N=Array.from({length:n},(_,i)=>({t:1,i,kids:[],m:[i],h:0})), id=[...Array(n).keys()]; let live=[...Array(n).keys()];
  while(live.length>1){ let b=1e99,x=0,y=1; for(let a=0;a<live.length;a++){ const r=M[live[a]]; for(let c=a+1;c<live.length;c++) if(r[live[c]]<b){b=r[live[c]];x=a;y=c;} } const p=live[x],q=live[y],np=N[id[p]].m.length,nq=N[id[q]].m.length; N.push({t:0,kids:[id[p],id[q]],m:N[id[p]].m.concat(N[id[q]].m),h:b}); for(const r of live) if(r!==p&&r!==q) M[p][r]=M[r][p]=avg?(M[p][r]*np+M[q][r]*nq)/(np+nq):Math.min(M[p][r],M[q][r]); id[p]=N.length-1; live.splice(y,1); }
  const out=[]; (function walk(i,p){ const o=N[i],q=out.length; out.push(Object.assign({},o,{p,kids:[]})); if(p>=0) out[p].kids.push(q); for(const c of o.kids) walk(c,q); })(id[live[0]],-1); return out;
}
let SYF=null; function sysFeat(){ if(SYF) return SYF; const a=[]; for(const [s,K] of SYS){ if(K.length<2) continue; const pl=K.map(k=>FI("p",k)), r=pl.slice(1).map((o,i)=>Math.log(o.P/pl[i].P)), R=pl.map(o=>lg(o.R)).filter(v=>v!=null); if(!R.length) continue; const m=R.reduce((x,y)=>x+y,0)/R.length; a.push({s,f:[Math.log(K.length),med(r),Math.log10(pl[0].P),m,Math.sqrt(R.reduce((x,y)=>x+(y-m)**2,0)/R.length),(pl[0].Ts||5500)/1000]}); }
  const n=6,mu=[],sd=[]; for(let i=0;i<n;i++){ const v=a.map(o=>o.f[i]); mu[i]=v.reduce((x,y)=>x+y,0)/v.length; sd[i]=Math.sqrt(v.reduce((x,y)=>x+(y-mu[i])**2,0)/v.length); } for(const o of a) o.v=o.f.map((x,i)=>(x-mu[i])/sd[i]); return SYF=a; }
const vd=(a,b)=>Math.sqrt(a.reduce((s,x,i)=>s+(x-b[i])**2,0));
function evoSync(){
  if(!cur) return; const P=cur.parent||cur.base||cur, mode=$("selFam").value||"near"; if(evo.root!==P||evo.mode!==mode){ evo.root=P; evo.mode=mode; evo.walk++; evo.T=null;
    if(P.sys){ const F=sysFeat(),me=F.find(o=>o.s===P.sys.star); if(me){ const L=F.slice().sort((a,b)=>vd(a.v,me.v)-vd(b.v,me.v)).slice(0,30); evo.L=L; evo.T=linkage(L.length,(i,j)=>i===j?0:vd(L[i].v,L[j].v),true); evo.lab=n=>""; } else evo.L=null; }
    else { const it=P.items,X=P.pos; if(mode==="near"&&!P.like) evo.T=linkage(P.n,(i,j)=>i===j?0:Math.hypot(X[i][0]-X[j][0],X[i][1]-X[j][1],X[i][2]-X[j][2]),false); else evo.T=linkage(P.n,(i,j)=>i===j?0:(fdist(it[i],it[j])??4),true); evo.lab=n=>mode==="near"&&!P.like?fx(n.h*3.262)+" Mly":""; } }
  evo.node=-1; if(evo.T){ if(P.sys) evo.node=evo.T.findIndex(n=>n.t&&evo.L[n.i].s===P.sys.star); else if(cur.branch!=null) evo.node=cur.branch; } evoShow();
}
function evoName(n){ const P=evo.root; if(P.sys) return [evo.L[n.i].s,SYS.get(evo.L[n.i].s).length+" planets"]; const o=P.items[n.i]; return [o.long,o.w==="g"?typeName(o.T).toLowerCase():(o.R?fx(o.R)+" Earth radii":"")]; }
function evoShow(){
  const T=evo.T,P=evo.root,cv=$("evoTree"),I=$("evoInfo"); I.textContent=""; evo.pts=[]; const h3=document.createElement("h3"),d=document.createElement("div"); d.className="mute"; I.append(h3,d); $("selFam").disabled=!!(P.sys||P.like);
  if(!T){ cv.style.height="120px"; const [g,w,h]=fit(cv); g.clearRect(0,0,w,h); h3.textContent=P.name; d.textContent=P.sys&&P.sys.nb?(cur&&cur.kn?"This one is worked out, not observed.":"This is a system of your own.")+" The tree compares real systems, so load one of those to use it.":"This star has only one known planet, so there is no arrangement of planets to compare with other systems."; return; }
  const tips=T.filter(n=>n.t).length; cv.style.height=Math.max(240,tips*19+26)+"px"; const [g,w,h]=fit(cv); g.clearRect(0,0,w,h); const y=[],ht=new Float32Array(T.length); let q=0; T.forEach((n,i)=>{ if(n.t) y[i]=20+(q++)*19; }); for(let i=T.length-1;i>=0;i--){ if(!T[i].t) y[i]=T[i].kids.reduce((s,c)=>s+y[c],0)/2; if(i&&ht[T[i].p]<ht[i]+1) ht[T[i].p]=ht[i]+1; }
  const X0=14,X1=w*0.52,Xo=i=>X1-ht[i]/(ht[0]||1)*(X1-X0), path=new Set(); for(let i=evo.node;i>=0;i=T[i].p) path.add(i); const under=new Set(); if(evo.node>=0) (function u(i){under.add(i);T[i].kids.forEach(u);})(evo.node);
  T.forEach((n,i)=>{ if(n.p<0) return; g.strokeStyle=under.has(i)&&i!==evo.node?css("--accent"):path.has(i)?"#cfcfcf":"#555555"; g.lineWidth=under.has(i)||path.has(i)?2:1.2; g.beginPath(); g.moveTo(Xo(n.p),y[n.p]); g.lineTo(Xo(n.p),y[i]); g.lineTo(Xo(i),y[i]); g.stroke(); });
  T.forEach((n,i)=>{ const x=Xo(i); evo.pts.push({i,x,y:y[i],tip:n.t}); if(n.t){ const [a,b]=evoName(n); g.fillStyle=P.sys?heatTint(FI("p",SYS.get(evo.L[n.i].s)[0])):grpCol(P.items[n.i].c); g.beginPath(); g.arc(x,y[i],4.5,0,7); g.fill(); g.fillStyle=under.has(i)?css("--accent"):css("--ink"); g.font="12px "+css("--body"); let t=a+(b?" \u00b7 "+b:""); while(g.measureText(t).width>w-X1-18&&t.length>8) t=t.slice(0,-2); g.fillText(t,X1+12,y[i]+4); } else { g.fillStyle=under.has(i)?css("--accent"):"#b0b0b0"; g.beginPath(); g.arc(x,y[i],i===evo.node?6:3.4,0,7); g.fill(); const l=evo.lab(n); if(l&&n.m.length>2&&X1-x>70){ g.font="10px "+css("--mono"); g.fillStyle=css("--mute"); g.fillText(l,x+5,y[i]-5); } } });
  const near=evo.mode==="near"&&!P.like&&!P.sys, n=evo.node>=0?T[evo.node]:null;
  if(P.sys){ h3.textContent="Systems like "+P.name; d.textContent="The 29 known systems built most like this one, judged by how many planets they have, how the orbits are spaced, how close in they start, how large the planets are and how mixed, and the star's temperature. Click a name to load and play it."; }
  else if(!n){ h3.textContent=P.name; d.textContent=near?"Joined from the closest pairs outward. The number on a branch is the gap that had to be bridged. Close branches are the ones gravity binds most tightly; many will merge one day. Click a branch to play only its members, or a name to jump to it.":"Joined from the most alike outward. Click a branch to play only its members, or a name to jump to it."; }
  else { h3.textContent=n.m.length+" "+pick2("galaxies","planets")+" on this branch"; d.textContent=near?"No gap between neighbours in this branch is wider than "+fx(n.h*3.262)+" million light years.":"The members of this branch are more like each other than like the rest."; const l=document.createElement("div"); l.className="list"; for(const m of n.m.slice(0,40)) l.append(spRow(P.items[m].k,P.w==="g"?typeName(P.items[m].T):"")); const b=document.createElement("button"); b.className="btn"; b.textContent="Play the whole piece again"; b.addEventListener("click",()=>load(P,true)); I.append(b,l); }
}
function evoBranch(i){ const P=evo.root,n=evo.T[i]; if(n.m.length<4){ $("evoMsg").textContent="That branch is too small to play alone. Pick one with at least 4 members."; return false; } $("evoMsg").textContent=""; const keep=n.m.slice().sort((a,b)=>a-b); const Q={w:P.w,spec:{t:"raw",like:P.like,items:keep.map(k=>[P.items[k].id,null])},id:P.id+"/"+i,name:P.name+": "+n.m.length+" of "+P.n,cls:P.cls,note:"One branch of "+P.name+".",like:P.like,parent:P,branch:i,items:keep.map(k=>P.items[k]),pos:keep.map(k=>P.pos[k])}; Q.reach=Math.max(...Q.pos.map(x=>Math.hypot(x[0]-Q.pos[0][0],x[1]-Q.pos[0][1],x[2]-Q.pos[0][2]))); load(finish(Q),true); return true; }
function evoTip(i){ const P=evo.root,n=evo.T[i]; if(P.sys){ playSpec({t:"sys",s:evo.L[n.i].s}); return; } const j=cur.items.findIndex(o=>o.k===P.items[n.i].k); if(j<0){ load(P,true); seek(startBeat[n.i]+0.001); } else seek(startBeat[j]+0.001); }
function initEvo(){
  $("selFam").addEventListener("change",evoSync); $("evoTree").addEventListener("click",e=>{ if(!evo.T) return; const r=e.target.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top; let b=null,bd=12; for(const q of evo.pts){ const d=q.tip&&x>q.x?Math.abs(q.y-y)+0.5:Math.hypot(q.x-x,q.y-y); if(d<bd){bd=d;b=q;} } if(!b) return; audio(); evo.walk++; if(b.tip) evoTip(b.i); else if(!evo.root.sys) evoBranch(b.i); });
  $("btnEvoUp").addEventListener("click",()=>{ if(!evo.T||evo.root.sys){ $("evoMsg").textContent="Load a set of galaxies or a look-alike walk to climb its tree."; return; } audio(); evo.walk++; let i=evo.node>=0?evo.T[evo.node].p:evo.T.findIndex(n=>n.t&&evo.root.items[n.i].k===cur.items[resAt(pos)].k); while(i>=0&&evo.T[i].m.length<4) i=evo.T[i].p; if(i<0) $("evoMsg").textContent="This is already everything."; else evoBranch(i); });
  $("btnEvoWalk").addEventListener("click",()=>{ if(!evo.T) return; audio(); ctx.resume(); const P=evo.root,tok=++evo.walk; let S_=[]; if(P.sys) S_=evo.L.map(o=>()=>playSpec({t:"sys",s:o.s})); else { const here=cur.items[resAt(pos)].k; let i=evo.T.findIndex(n=>n.t&&P.items[n.i].k===here),last=0; for(i=evo.T[i].p;i>=0;i=evo.T[i].p) if(evo.T[i].m.length>=Math.max(4,last*1.25)){ const j=i; last=evo.T[i].m.length; S_.push(()=>evoBranch(j)); } }
    let k=0; const next=()=>{ if(tok!==evo.walk) return; if(k>=S_.length){ $("evoMsg").textContent="Arrived."; return; } const t=++evo.walkOwn; S_[k++](); evo.walk=tok; $("evoMsg").textContent="Step "+k+" of "+S_.length; if(!playing) play(); setTimeout(next,Math.max(1500,Math.min(total,16)*spb()*1000)); }; next(); }); evo.walkOwn=0;
  addEventListener("resize",()=>{ if(evo.T&&!$("evoSec").classList.contains("tabhide")) evoShow(); });
}

/* ---------- let time run: gravity, migration, swaps, shuffles. All invented from here on. ---------- */
const mut={P0:null,gen:0,log:[],timer:0,left:0,busy:false,reg:null,st:null};
const MODES={g:[["grav","Gravity pulls them together"],["swap","Swap in look-alikes"],["shuf","Scatter them at random"]],p:[["mig","Migrate into resonance"],["kick","Knock the orbits about"],["swap","Swap in look-alikes"],["shuf","Restart from random places"]]};
const clone=o=>{ const c=Object.assign({},o); c._f=null; return c; };
function mutRegion(){ return ($("selMutReg").value==="loop"&&region)?region.slice():[0,cur.n-1]; }
function mutState(){ const P=mut.P0; return P.sys?{pl:P.sys.pl.map(clone)}:{it:P.items.map(clone),pos:P.pos.map(x=>x.slice()),vel:P.pos.map(()=>[0,0,0])}; }
const massOf=o=>50*Math.pow(10,0.4*(5.44-(o.MB??-14))); // solar masses, light times 50 to include a dark halo
function mutStep(doPlay){
  if(!mut.P0||!cur) return; if(mut.P0.sys&&mut.P0.sys.nb){ mutStop(); $("mutProf").textContent="Gravity is already at work in a system you built. Change it in the Build tab."; return; } if(!mut.st) mut.st=mutState(); const mode=$("selMutSel").value,k=+$("rngMutN").value,str=[0.3,1,3,10][+$("selMutStr").value],s=mut.st,P0=mut.P0; let txt="",mine=new Set(); mut.gen++;
  if(!P0.sys){ const n=s.it.length,rg=mut.reg||[0,n-1],inR=i=>i>=rg[0]&&i<=rg[1];
    if(mode==="grav"){ if(P0.like){ txt="gravity needs real places, so this works on neighbourhoods only"; } else { const dt=0.5*k/6,Gc=4.30e-9*0.001023*0.001023*str*4; for(let t=0;t<6;t++){ const m=s.it.map(massOf); for(let i=0;i<s.it.length;i++){ let a=[0,0,0]; for(let j=0;j<s.it.length;j++) if(j!==i){ const d=[0,1,2].map(q=>s.pos[j][q]-s.pos[i][q]),r2=d[0]**2+d[1]**2+d[2]**2+0.02,f=Gc*m[j]/(r2*Math.sqrt(r2)); for(let q=0;q<3;q++) a[q]+=f*d[q]; } for(let q=0;q<3;q++) s.vel[i][q]=(s.vel[i][q]+a[q]*dt)*0.985; } for(let i=0;i<s.it.length;i++){ s.it[i].moved=true; for(let q=0;q<3;q++) s.pos[i][q]+=s.vel[i][q]*dt; } }
        const done=[]; for(let i=0;i<s.it.length;i++) for(let j=i+1;j<s.it.length&&s.it.length>8;j++){ const d=Math.hypot(...[0,1,2].map(q=>s.pos[i][q]-s.pos[j][q])); if(d>0.035*Math.sqrt(str)*k/2) continue; const mi=massOf(s.it[i]),mj=massOf(s.it[j]),a=mi>=mj?i:j,b=a===i?j:i,A=s.it[a],B=s.it[b]; done.push(B.n+" into "+A.n); if(A.MB!=null&&B.MB!=null) A.MB=-2.5*Math.log10(Math.pow(10,-0.4*A.MB)+Math.pow(10,-0.4*B.MB)); if(Math.min(mi,mj)/Math.max(mi,mj)>0.25){ A.T=-5; A.bar=0; if(A.BK!=null) A.BK=Math.min(4.6,A.BK+0.4); } if(A.kpc&&B.kpc) A.kpc=Math.cbrt(A.kpc**3+B.kpc**3); A._f=null; A.chg=1; for(let q=0;q<3;q++) s.vel[a][q]=(s.vel[a][q]*massOf(A)+s.vel[b][q]*massOf(B))/(massOf(A)+massOf(B)); s.it.splice(b,1); s.pos.splice(b,1); s.vel.splice(b,1); if(b<=i) i=Math.max(-1,i-1); j=i+1; if(i<0) break; }
        s.it.forEach((o,i)=>{ [o.x,o.y,o.z]=s.pos[i]; }); txt=done.length?done.slice(0,3).join(", ")+(done.length>3?" and "+(done.length-3)+" more":""):"drawing closer, no mergers"; } }
    else if(mode==="swap"){ const have=new Set(s.it.map(o=>o.k)),L=[]; for(let q=0;q<k*3;q++){ const i=rg[0]+Math.floor(Math.random()*(Math.min(n-1,rg[1])-rg[0]+1)),o=s.it[i],c=lookAlikes(o,[4,12,60,400][+$("selMutStr").value],have); if(!c.length||!inR(i)) continue; const z=item(P0.w,c[Math.floor(Math.random()*c.length)][1]); have.add(z.k); L.push(o.n+" \u2192 "+z.n); if(!P0.like){z.x=o.x;z.y=o.y;z.z=o.z;z.moved=true;} z.chg=1; s.it[i]=z; } txt=L.slice(0,3).join(", ")||"nothing to swap"; }
    else { const R=P0.pos.map(x=>Math.hypot(...x.map((v,q)=>v-P0.pos[0][q]))).sort((a,b)=>a-b)[Math.floor(P0.n*0.95)]||1,O=P0.pos[0]; s.pos=s.it.map(()=>{ let v; do v=[0,1,2].map(()=>Math.random()*2-1); while(Math.hypot(...v)>1); return v.map((c,q)=>c*R+O[q]); }); const T=pathThrough(s.pos,0); s.it=T.map(i=>s.it[i]); s.pos=T.map(i=>s.pos[i]); s.vel=s.pos.map(()=>[0,0,0]); s.it.forEach((o,i)=>{[o.x,o.y,o.z]=s.pos[i];o.moved=true;}); s.rand=true; txt="same members, random places"; }
    const Q={w:P0.w,like:P0.like,items:s.it.map(o=>o),pos:P0.like&&mode!=="shuf"?null:s.pos.map(x=>x.slice()),reach:P0.reach}; s.it.forEach((o,i)=>{ if(o.chg) mine.add(i); if(s.rand) o.env={rel:0.8,lin:0}; }); mutLoad(Q,mine,txt,doPlay);
  } else { const pl=s.pl; if(mode==="mig"){ const L=[]; for(let i=1;i<pl.length;i++){ const r=pl[i].P/pl[i-1].P,b=ratioNear(r),f=Math.min(1,0.12*k*Math.sqrt(str)),nr=r*Math.pow((b.a/b.c)/r,f),x=nr/r; for(let j=i;j<pl.length;j++){ pl[j].P*=x; if(pl[j].a) pl[j].a*=Math.pow(x,2/3); pl[j].chg=1; } L.push([Math.abs(pl[i].P/pl[i-1].P/(b.a/b.c)-1),pl[i-1].n+"-"+pl[i].n+" "+b.a+":"+b.c]); } L.sort((a,b)=>a[0]-b[0]); txt=L.slice(0,3).map(l=>l[1]+" ("+(l[0]*100).toFixed(1)+"% off)").join(", ")||"one planet, nothing to lock to"; }
    else if(mode==="kick"){ for(const o of pl){ const x=Math.exp((Math.random()-0.5)*0.05*k*str); o.P*=x; if(o.a) o.a*=Math.pow(x,2/3); o.e=Math.min(0.8,Math.max(0,(o.e||0)+Math.random()*0.03*k*str)); o.w0=o.w0??Math.random()*360; o._f=null; o.chg=1; } pl.sort((a,b)=>a.P-b.P); txt="highest eccentricity "+Math.max(...pl.map(o=>o.e)).toFixed(2); }
    else if(mode==="swap"){ const i=Math.floor(Math.random()*pl.length),c=lookAlikes(pl[i],[4,12,60,400][+$("selMutStr").value]); if(c.length){ const z=FI("p",c[Math.floor(Math.random()*c.length)][1]); txt=pl[i].n+" becomes like "+z.long; Object.assign(pl[i],{R:z.R,M:z.M,Te:z.Te,k:z.k,c:z.c,chg:1,_f:null}); } }
    else { for(const o of pl) o.M0fix=Math.random()*2*Math.PI; txt="same orbits, random starting places"; }
    const Q={w:"p",sys:{star:P0.sys.star,pl:pl.map(clone)}}; buildSystem(Q); Q.ev.forEach((e,i)=>{ if(pl[e.p].chg) mine.add(i); }); mutLoad(Q,mine,txt,doPlay); }
}
function mutLoad(Q,mine,txt,doPlay){ const P0=mut.P0; Object.assign(Q,{id:P0.id+"#"+mut.gen,name:P0.name+" \u00b7 step "+mut.gen,cls:"Imagined",base:P0,keepReg:true,mutSet:mine,note:"An imagined version of "+P0.name+" after "+mut.gen+" step"+(mut.gen>1?"s":"")+". The starting point is real; what follows is a simple simulation."}); finish(Q); mut.log.push({gen:mut.gen,txt,P:Q,n:Q.sys?Q.sys.pl.length:Q.n}); mut.busy=true; if(region&&region[1]>=Q.n) region=null; load(Q,true); mut.busy=false; mutUI(); if(doPlay&&!playing) play(); }
function mutRun(n){ mutStop(); if(!mut.P0) return; mut.left=n; $("btnMutRun").textContent="Stop"; const go=()=>{ if(mut.left--<=0){ mutStop(); return; } mutStep($("chkMutPlay").checked&&mut.left===n-1); mut.timer=setTimeout(go,($("chkMutPlay").checked&&playing)?Math.max(600,(S.loop&&region?loopEnd()-loopBegin():Math.min(total,16))*spb()*1000):420); }; go(); }
function mutStop(){ clearTimeout(mut.timer); mut.timer=0; mut.left=0; $("btnMutRun").textContent="Run 20 steps"; }
function mutUI(){
  const L=$("mutLog"),P=mut.P0; L.textContent=""; $("mutHead").textContent=mut.gen?"Step "+mut.gen+": "+(cur.sys?cur.sys.pl.length+" planets":cur.n+" of "+P.n+" "+pick2("galaxies","planets")+" left"):"Step 0: "+(P?P.name:"")+" as it really is."; for(const e of mut.log.slice().reverse().slice(0,120)){ const b=document.createElement("button"); b.className="mgen"; b.setAttribute("aria-current",String(e.P===cur)); const g=document.createElement("i"); g.style.fontStyle="normal"; g.textContent="STEP "+e.gen; const t=document.createElement("b"); t.textContent=e.txt; t.title=e.txt; const a=document.createElement("span"),f=document.createElement("span"); a.textContent=e.n+(e.P.sys?" pl.":" left"); f.textContent=Math.round(e.P.mutSet.size/e.P.n*100)+"% new"; b.append(g,t,a,f); b.addEventListener("click",()=>{ mut.busy=true; load(e.P,true); mut.busy=false; mutUI(); }); L.append(b); }
  const ml=$("mutList"); ml.textContent=""; const c=[...new Set([...(cur.mutSet||[])].map(i=>cur.items[i].n))]; if(!c.length) ml.textContent="None yet."; else for(const n of c.slice(0,60)){ const s=document.createElement("span"); s.style.color="var(--mut)"; s.textContent=n; ml.append(s); }
}
let tolK=null; function mutTol(i){ const box=$("mutTol"),o=cur&&cur.items[i]; if(!o||tolK===o.k) return; if(playing&&performance.now()-(mutTol.t||0)<700) return; mutTol.t=performance.now(); tolK=o.k; box.textContent=""; $("mutTolMsg").textContent=o.long+(o.c>=0?" \u00b7 closest matches in the whole catalogue. Click one to play it.":" is not fully measured, so nothing can be matched to it."); if(o.c<0) return; for(const [,k] of lookAlikes(o,8)){ const b=spRow(k,pct(alike(o,FI(WK,k)))); box.append(b); } }
function mutSync(){ if(mut.busy||!cur) return; const base=cur.base||cur; if(base!==mut.P0){ mutStop(); Object.assign(mut,{P0:base,gen:0,log:[],st:null}); } mut.reg=mutRegion(); tolK=null; mutUI(); mutTol(Math.max(0,lastRes)); }
function mutModes(){ const s=$("selMutSel"); s.textContent=""; for(const [v,t] of MODES[WK]) s.add(new Option(t,v)); }
function initMut(){
  const lab=()=>{ $("outMutN").textContent=$("rngMutN").value; }; on("rngMutN","input",lab); lab(); mutModes(); on("selMutReg","change",()=>{mut.reg=mutRegion();});
  on("btnMutStep","click",()=>{ mutStop(); mut.reg=mutRegion(); mutStep($("chkMutPlay").checked); }); on("btnMutRun","click",()=>{ if(mut.timer){mutStop();return;} mut.reg=mutRegion(); mutRun(20); });
  on("btnMutReset","click",()=>{ mutStop(); const P=mut.P0; if(!P) return; Object.assign(mut,{gen:0,log:[],st:null}); mut.busy=true; P.keepReg=true; load(P,true); P.keepReg=false; mut.busy=false; mutUI(); });
  on("btnMutKeep","click",()=>{ if(!cur||!cur.base){ $("mutProf").textContent="Run a step first, then this keeps the result in your library."; return; } const Q=Object.assign({},cur,{id:"kept:"+Date.now().toString(36),name:cur.base.name+" (imagined, step "+mut.gen+")",cls:"Yours",keepReg:false,base:null}); Q.spec=rawSpec(Q); LIB.push(Q); S.cls="Yours"; buildAtlas(); $("mutProf").textContent="Kept as \u201c"+Q.name+"\u201d under Yours in the library."; });
}
function rawSpec(P){ const slim=o=>{ const m={}; for(const k in o) if(!["w","k","id","_f","n","long"].includes(k)&&typeof o[k]!=="function") m[k]=o[k]; return m; }; return P.sys?{t:"rawsys",star:P.sys.star,pl:P.sys.pl.map(o=>[o.id,slim(o)])}:{t:"raw",like:P.like,items:P.items.map(o=>[o.id,(P.base||P.cls==="Yours")?slim(o):null])}; }

/* ---------- loading ---------- */
function load(id,autoplay){
  let P=(id&&typeof id==="object")?id:(LIB.find(p=>p.id===id)||LIB[0]); try{ need(P); }catch(e){ $("note").textContent=P.name+" cannot play: "+e.message; if(cur) return; P=need(LIB[0]); } if(!P) return;
  const was=playing,prev=cur,prevRegion=region&&prev&&prev!==P&&prev.w===P.w&&(S.keepLoop!==false||P.keepReg)?region.slice():null; cur=P; S.id=P.id; pos=0; lastRes=-1; viewStart=0; region=null; $("btnLoopClear").hidden=true; $("btnLoopSeg").textContent="Loop this segment"; if(!pinUser||!pinned||pinned.w!==P.w){ pinned=P.items[0]; pinUser=false; }
  $("nowName").textContent=P.name; $("nowTag").textContent=P.cls+" \u00b7 "+(P.sys&&P.sys.nb?madeCount(P):P.sys?P.sys.pl.length+" planet"+(P.sys.pl.length>1?"s":"")+(P.sys.pl[0].d?" \u00b7 "+fx(P.sys.pl[0].d*3.262)+" light years away":""):P.n+" "+(P.w==="g"?"galaxies":"planets"));
  const a=$("nowLink"); if(P.w==="g"){ const o=P.spec&&P.spec.k?FI("g",gIdx.get(P.spec.k)):P.items[0]; a.hidden=!o.h; a.href="https://simbad.cds.unistra.fr/simbad/sim-id?Ident="+encodeURIComponent(GAL.n[o.k]); a.textContent=(o.m||o.n)+" in SIMBAD"; } else { const s=P.sys?P.sys.star:P.items[0].s; a.hidden=s==="Sun"||!!(P.sys&&P.sys.nb); a.href="https://exoplanetarchive.ipac.caltech.edu/overview/"+encodeURIComponent(s); a.textContent=s+" in the NASA archive"; }
  $("note").textContent=(P.note||"")+(P.sys&&P.sys.free?" The current position of "+(P.sys.free===P.sys.pl.length?"these planets is":P.sys.free+" of these planets is")+" not in the catalogue, so "+(P.sys.free===1?"it starts":"they start")+" on the marker line.":"");
  clearCmp(); rank=null; $("cmpList").textContent=""; $("rankMsg").textContent="Rank every piece in the library to fill this map. Click a dot or a row to compare."; fillCmp(); compose(); build3d(); showStats();
  if(prevRegion&&P.keepReg&&prevRegion[1]<P.n) setRegion(prevRegion[0],prevRegion[1]); else if(prevRegion){ const m=carryLoop(prev,P,prevRegion); if(m){ setRegion(m[0],m[1]); $("loopInfo").textContent+=" \u00b7 the stretch most like "+(prevRegion[0]+1)+" to "+(prevRegion[1]+1)+" in "+prev.name; } else loopUI(); }
  onResidue(resAt(pos)); buildAtlas(); pieceList(); gateUI(); drawRank(); spSync(); if(!$("evoSec").classList.contains("tabhide")||P.branch!=null) evoSync(); mutSync(); drawScatter(); drawAll(); drawStrips(); if(typeof cueUI==="function"){ cueUI(); favUI(); } if(was&&autoplay) play();
}
function carryLoop(A,B,reg){ const r=alignP(A,B),hit=[]; for(let i=reg[0];i<=reg[1]&&i<A.n;i++) if(r.a2b[i]>=0) hit.push(r.a2b[i]); return hit.length<Math.max(2,(reg[1]-reg[0]+1)*0.4)?null:[Math.min(...hit),Math.max(...hit)]; }

/* ---------- choosing a piece from the header ---------- */
function pieceList(){ const s=$("selPiece"); s.textContent=""; const add=(t,L)=>{ if(!L.length) return; const g=document.createElement("optgroup"); g.label=t; for(const P of L) g.append(new Option(P.name,P.id)); s.append(g); };
  for(const c of CLASSES) if(c!=="Yours"&&c!=="Made by you") add(c,LIB.filter(P=>P.lib&&P.cls===c)); add("Made by you",LIB.filter(P=>P.made)); add("Yours",LIB.filter(P=>!P.lib&&!P.made)); if(cur&&!LIB.some(P=>P.id===cur.id)) add("Now playing",[cur]);
  const g=document.createElement("optgroup"); g.label="More"; g.append(new Option(pick2("Find any galaxy by name\u2026","Find any planet by name\u2026"),"?find"),new Option("Pick from the map\u2026","?map")); s.append(g);
  const w=WK==="g"?"p":"g"; for(const c of (w==="g"?GCLS:PCLS).slice(0,3)){ const L=PICKS[w].filter(q=>q[2]===c); if(!L.length) continue; const h=document.createElement("optgroup"); h.label=(w==="g"?"Galaxies":"Planets")+" \u00b7 "+c; for(const q of L) h.append(new Option(q[1],"@"+w+":"+q[0])); s.append(h); } if(cur) s.value=cur.id; } // the other world is listed too
function goTab(id){ showTab(id); $(id).scrollIntoView({block:"start"}); }
function pieceStep(d){ let L=LIB.filter(P=>inCls(P,S.cls)); if(!L.some(P=>P.id===cur.id)) L=LIB; L=L.map(P=>P.id); const i=L.indexOf(cur.id); load(L[(i+d+L.length)%L.length],true); }
function pieceRandom(){ let k; if(WK==="p"){ const L=[...SYS].filter(([,K])=>K.length>2); return playSpec({t:"sys",s:L[Math.floor(Math.random()*L.length)][0]}); } do k=Math.floor(Math.random()*GAL.c.length); while(GAL.c[k]<0||!(GAL.d[k]>4&&GAL.d[k]<140)); return playSpec(specFor(k,Math.random()<0.75?"place":"like")); }

/* ---------- switching worlds ---------- */
const WS={g:{id:"g:virgo",cls:"All",color:"real"},p:{id:"p:trappist",cls:"All",color:"real"}};
function worldText(){ document.querySelectorAll("[data-g]").forEach(e=>{ e.textContent=WK==="g"?e.dataset.g:e.dataset.p; }); $("btnWG").setAttribute("aria-pressed",String(WK==="g")); $("btnWP").setAttribute("aria-pressed",String(WK==="p")); $("txtUni").placeholder=pick2("e.g. M31, NGC 1300","e.g. Kepler-90"); $("txtSp").placeholder=pick2("e.g. NGC 13","e.g. Kepler"); $("duPhoto").hidden=WK!=="g"; $("lookWrap").hidden=$("pathWrap").hidden=WK!=="g"; }
function setWorld(w,first){
  if(!first){ if(w===WK) return; WS[WK]={id:S.id,cls:S.cls,color:S.color,order:S.order,cur}; mutStop(); evo.walk++; } WK=w; STORE.set("world",w); const s=WS[w]; ORDERS=ORDS[w]; CLASSES=w==="g"?GCLS:PCLS; LIB=libOf(w); S.order=ORDERS[s.order]?s.order:Object.keys(ORDERS)[0]; S.cls=s.cls; S.color=s.color;
  const so=$("selOrder"); so.textContent=""; for(const k in ORDERS) so.add(new Option(k,k)); worldText(); pinned=null; if(!first){ syncControls(); mutModes(); $("duRows").textContent=""; load(s.cur||s.id,true); spWorld(); if(!$("evoSec").classList.contains("tabhide")) evoSync(); if(!$("spaceSec").classList.contains("tabhide")) spFocus(); }
}
function initUniverse(){
  on("btnCopy","click",()=>{ if(cur&&cur.made&&ED.play){ goTab("buildSec"); initEditor(); return; } edCopy(); });
  if(renderer) initMarks(); on("btnGates","click",()=>{S.gates=!S.gates;gateUI();}); on("rngLine","input",e=>markSet(null,{line:+e.target.value})); on("btnGAuto","click",()=>{delete MARKS[cur.sys.star];$("gateMsg").textContent="";regate();}); on("btnGOne","click",()=>gateAll(()=>({n:1})));
  on("btnGRand","click",()=>gateAll(o=>{ const v=[1,2,3,4,5,6,8].map(k=>o.auto*k/4).filter(k=>k>=1&&k<=32&&k%1===0),L=v.length?v:[o.auto]; return {n:L[Math.floor(Math.random()*L.length)],off:Math.round(Math.random()*24)*15-180}; }));
  on("selPiece","change",e=>{ const v=e.target.value; if(v==="?find"){ pieceList(); goTab("atlas"); $("txtUni").focus({preventScroll:true}); } else if(v==="?map"){ pieceList(); goTab("spaceSec"); } else if(v[0]==="@"){ const id=v.slice(1); setWorld(id[0]); load(id,true); } else load(v,true); e.target.blur(); });
  on("btnPrevP","click",()=>pieceStep(-1)); on("btnNextP","click",()=>pieceStep(1)); on("btnRand","click",pieceRandom); if(renderer){ renderer.domElement.addEventListener("pointermove",speckTip); renderer.domElement.addEventListener("pointerleave",()=>{$("v3tip").hidden=true;}); }
  on("btnWG","click",()=>setWorld("g")); on("btnWP","click",()=>setWorld("p")); on("btnPin","click",()=>pinIt()); on("chkDuel","change",e=>{S.duel=e.target.checked;duel(duelNow);}); on("chkPhoto","change",e=>{S.photos=e.target.checked; if(!S.photos) for(const i of ["phA","phB"]){$(i).hidden=true;$(i).dataset.k="";} duel(duelNow);});
  on("selLook","change",e=>{S.look=e.target.value; build3d(); showGhostB(); onResidue(resAt(pos));}); on("chkPath","change",e=>{S.path=e.target.checked; paintTube(true);});
  on("chkTrue","change",e=>{S.trueScale=e.target.checked;showGhostB();}); const go=()=>{ const k=findOne($("txtUni").value); if(k==null){ $("ownMsg").textContent="Nothing by that name in the catalogue."; return; } S.walk=$("selWalk").value; const P=playSpec(specFor(k)); $("ownMsg").textContent=P?"Loaded "+P.name+".":"No orbit is known for that one."; }; on("btnUni","click",()=>{audio();go();}); on("txtUni","keydown",e=>{ if(e.key==="Enter"){audio();go();} }); addEventListener("resize",drawStrips);
}
