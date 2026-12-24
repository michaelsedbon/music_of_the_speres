"use strict";
/* Two tabs of ready-made systems: known solutions of the three-body problem, and star systems from books, films and games.
   The lists live in data/known.js, written by tools/build_known.js. Everything is played by the simulator in editor.js.
   Nothing here touches the real catalogues or the systems you saved. */

/* ---------- from a short entry to a full system (shared with the build script) ---------- */
const KTINT=["#ffc93c","#39a9ff","#7bd35a"], KNOTES=[[0,2,4,7],[4,7,9,11],[9,11,14,16]], K6=[[0,2,4,5,7,4],[7,9,7,11,9,12],[12,14,16,14,11,9]];
function knMarks(ids,rays,rot){ // each body gets its own voice: the same directions, in a low, a middle and a high register
  const out=[]; ids.forEach((id,v)=>{ for(let k=0;k<rays;k++) out.push({id:"m"+v+"_"+k,t:"line",ang:Math.round((rot||0)+k*360/rays)%360,n:1,from:"c",who:id,note:(rays===4?KNOTES:K6)[v%3][k%6]}); }); return out; }
function knThree(e){ // G = 1 and unit masses in the papers; here AU, solar masses and years, so one of their time units is a year over 2 pi
  const f=2*Math.PI*KMS, bodies=e.m.map((M,i)=>({id:"abc"[i],star:!(e.pl&&e.pl.includes(i)),n:e.bn?e.bn[i]:"Sun "+"ABC"[i],M:e.pl&&e.pl.includes(i)?M/EARTHM:M,mode:"free",a:0,e:0,w:0,ph:0,inc:0,host:"auto",x:e.x[i][0],y:e.x[i][1],z:e.x[i][2]||0,vx:e.v[i][0]*f,vy:e.v[i][1]*f,vz:(e.v[i][2]||0)*f,plays:!(e.sil&&e.sil.includes(i)),tint:KTINT[i]}));
  const sys={name:e.n,beat:1,len:e.len||96,grid:12,collide:false,bodies,marks:knMarks(bodies.filter(b=>b.plays).map(b=>b.id),e.rays||4,e.rot)}; if(e.T){ sys.per=e.T/(2*Math.PI); sys.sig=nbSig(bodies); }
  const S=nbStart(sys), p=Math.min(...bodies.map((b,i)=>b.plays&&S.Pd[i]>0?S.Pd[i]:Infinity)); sys.beat=(e.T?sys.per*YR/e.pb:e.bd)/p; return sys; }
const knSys=e=>e.sys?e.sys:knThree(e);

/* ---------- the pieces: they join the planet library, marked so that they are never mistaken for real systems ---------- */
const KN=window.KNOWN, KNP=new Map();
function knPiece(e,k){ const id="kn:"+(k==="f"?"f-":"")+e.id; if(KNP.has(id)) return KNP.get(id); const sys=knSys(e), P={w:"p",id,name:e.n,cls:k==="f"?"From fiction":"Three-body solutions",also:[],lib:true,spec:{t:"made",sys},n:0,np:3,_xy:[k==="f"?1.6:2.4,k==="f"?0.9:0.6],kn:{k,e,sub:k==="f"?e.work.replace(/ \(.*/,"").split(",")[0]:e.who}}; P.note=k==="f"?e.t:e.t; KNP.set(id,P); return P; }
function knownAll(){ try{ return [...KN.three.map(e=>knPiece(e,"t")),...KN.fiction.map(e=>knPiece(e,"f"))]; }catch(x){ console.error(x); return []; } }

/* ---------- the two tabs ---------- */
const KUI={t:{sec:"threeSec",list:"t3List",chips:"t3Chips",find:"t3Find",sel:"All",q:""},f:{sec:"ficSec",list:"fcList",chips:"fcChips",find:"fcFind",sel:"All",q:""}};
const knText=e=>[e.n,e.g,e.who,e.work,e.t,(e.m||[]).join(" "),(e.sys?e.sys.bodies.map(b=>b.n).join(" "):"")].join(" ").toLowerCase();
const knMass=e=>e.m.every(v=>v===e.m[0])?"three equal suns":e.pl?"Sun, Jupiter, asteroid":"weights "+e.m.map(v=>+v.toPrecision(4)).join(" : ");
function knPlay(P){ audio(); ctx.resume(); if(cur===P&&WK==="p"){ if(playing) pause(); else play(); return; } if(WK!=="p") setWorld("p"); ED.play=false; const was=playing; load(P,true); if(!was||!playing) play(); knSync(); }
function knOpen(P){ if(WK!=="p") setWorld("p"); if(cur!==P) load(P,true); edCopy(); }
function knCard(P,k){ const e=P.kn.e,d=document.createElement("article"),cv=document.createElement("canvas"),b=document.createElement("div"),h=document.createElement("h4"),w=document.createElement("p"),t=document.createElement("p"),m=document.createElement("p"),r=document.createElement("div"),go=document.createElement("button"),ed=document.createElement("button"); d.className="kCard"; d._P=P; cv.width=cv.height=264; cv.tabIndex=-1; cv.addEventListener("click",()=>knPlay(P));
  h.textContent=e.n; w.className="kWho"; w.textContent=k==="f"?e.work:e.who; t.textContent=e.t; m.className="mute small"; go.className="btn kGo"; ed.className="btn"; go.textContent="\u25b6 Play"; ed.textContent="Open in Build"; go.setAttribute("aria-label","Play "+e.n); ed.setAttribute("aria-label","Open a copy of "+e.n+" in Build"); go.addEventListener("click",()=>knPlay(P)); ed.addEventListener("click",()=>knOpen(P)); r.className="kBtns"; r.append(go,ed); b.append(h,w,t);
  if(k==="f"){ const add=(l,x)=>{ const p=document.createElement("p"),s=document.createElement("b"); p.className="kSrc"; s.textContent=l; p.append(s," "+x); b.append(p); }; add("From the source",e.from); add("Filled in",e.fill); const a=document.createElement("a"); a.className="btn"; a.href=e.url; a.target="_blank"; a.rel="noopener"; a.textContent="Source"; r.append(a); }
  else { m.textContent=[knMass(e),e.pb?"one turn is "+e.pb+" beats":"does not repeat",e.st==="S"?"stable":e.st==="U"?"unstable":""].filter(Boolean).join(" \u00b7 "); b.append(m); }
  b.append(r); d.append(cv,b); return d; }
function knThumb(d){ const c=d.firstChild,g=c.getContext("2d"); try{ need(d._P); g.setTransform(3,0,0,3,0,0); g.clearRect(0,0,88,88); g.lineWidth=0.7; thumb(c,d._P); }catch(x){ console.error(x); } }
function knRender(k){ const U=KUI[k],C=$(U.chips),L=$(U.list),all=(k==="t"?KN.three:KN.fiction),G=k==="t"?KN.groups:KN.fgroups; if(U.io) U.io.disconnect(); C.textContent=""; for(const g of ["All",...G.map(x=>x[0])]){ const b=document.createElement("button"),n=g==="All"?all.length:all.filter(e=>e.g===g).length; b.className="chip"; b.setAttribute("aria-pressed",String(U.sel===g)); b.textContent=(g==="All"?"Everything":g)+" "+n; b.addEventListener("click",()=>{U.sel=g;knRender(k);}); C.append(b); }
  const io=U.io=new IntersectionObserver(E=>E.forEach(x=>{ if(x.isIntersecting){ io.unobserve(x.target); setTimeout(()=>{ if(x.target.isConnected) knThumb(x.target); },0); } }),{rootMargin:"250px"}); L.textContent=""; let any=false; const W=U.q.toLowerCase().split(/\s+/).filter(Boolean);
  for(const [g,tx] of G){ if(U.sel!=="All"&&U.sel!==g) continue; const E=all.filter(e=>e.g===g&&W.every(w=>knText(e).includes(w))); if(!E.length) continue; any=true; const h=document.createElement("h3"),p=document.createElement("p"),q=document.createElement("div"); h.textContent=g; p.className="mute small"; p.textContent=tx; q.className="kGrid"; for(const e of E){ const c=knCard(knPiece(e,k),k); q.append(c); io.observe(c); } L.append(h); if(tx) L.append(p); L.append(q); }
  if(!any){ const p=document.createElement("p"); p.className="mute"; p.textContent="Nothing matches. Try a name, a year or a number."; L.append(p); } knSync(); }
function knSync(){ for(const k in KUI) for(const d of document.querySelectorAll("#"+KUI[k].sec+" .kCard")){ const me=cur===d._P&&WK==="p",s=String(me); if(d.getAttribute("aria-current")!==s) d.setAttribute("aria-current",s); const b=d.querySelector(".kGo"),t=me&&playing?"\u275a\u275a Pause":"\u25b6 Play"; if(b.textContent!==t) b.textContent=t; } }
function knShow(id){ const k=id==="threeSec"?"t":"f",U=KUI[k]; if(!U.ready){ U.ready=true; $(U.find).addEventListener("input",e=>{ U.q=e.target.value; knRender(k); }); for(const [b,d] of k==="t"?[["btnT3Rnd",0]]:[["btnFcRnd",0]]) $(b).addEventListener("click",()=>{ const E=[...document.querySelectorAll("#"+U.sec+" .kCard")].filter(c=>c._P!==cur); if(!E.length) return; const c=E[Math.floor(Math.random()*E.length)]; if(cur!==c._P||!playing) knPlay(c._P); c.scrollIntoView({block:"nearest"}); }); knRender(k); } else knSync(); }
setInterval(()=>{ if(typeof cur!=="undefined"&&cur&&(KUI.t.ready||KUI.f.ready)) knSync(); },400);
