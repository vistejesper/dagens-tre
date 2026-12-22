(function(){
"use strict";
const $=id=>document.getElementById(id), BANK=window.SPORSMAL||[], Q=new Map(BANK.map(q=>[q.id,q]));
const BOK={indremedisin:["Akutt indremedisin",3],endokrinologi:["Endokrinologi",3],infeksjon:["Infeksjonsmedisin",3],
  gastro:["Akutt gastrokirurgi",1],urologi:["Akutt urologi",1],skade:["Skadepoliklinikken",1],ortopedi:["Ortopedisk kirurgi",1]};
const NOKKEL="dagens-tre-v1", TILBAKE=14, ANTALL=3;
const rolig=matchMedia("(prefers-reduced-motion:reduce)").matches;

/* lagring: sett[dato]={ids,res}, rep[id]=dato spørsmålet skal komme tilbake */
let S={sett:{},rep:{}};
try{const l=JSON.parse(localStorage.getItem(NOKKEL));if(l&&l.sett&&l.rep)S=l}catch(e){}
const lagre=()=>{try{localStorage.setItem(NOKKEL,JSON.stringify(S))}catch(e){}};
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});

const iso=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const fraIso=s=>{const[a,b,c]=s.split("-").map(Number);return new Date(a,b-1,c,12)};
const pluss=(s,n)=>{const d=fraIso(s);d.setDate(d.getDate()+n);return iso(d)};
const idag=()=>iso(new Date());
const datotekst=(s,o)=>{const t=fraIso(s).toLocaleDateString("nb-NO",o||{weekday:"long",day:"numeric",month:"long"});return t[0].toUpperCase()+t.slice(1)};

/* trekning: først bok (vekt 3:1), så tilfeldig spørsmål i boka. Ingen gjentakelse før banken er tom. */
function trekk(opptatt){
  const sist={};
  Object.keys(S.sett).sort().forEach(d=>S.sett[d].ids.forEach(id=>sist[id]=d));
  let mulig=BANK.filter(q=>BOK[q.kilde]&&!opptatt.includes(q.id)), nye=mulig.filter(q=>!sist[q.id]);
  if(nye.length)mulig=nye;
  else{mulig.sort((a,b)=>sist[a.id]<sist[b.id]?-1:1);mulig=mulig.slice(0,Math.max(1,Math.ceil(mulig.length/3)))}
  if(!mulig.length)return null;
  const boker=[...new Set(mulig.map(q=>q.kilde))];
  let r=Math.random()*boker.reduce((s,b)=>s+BOK[b][1],0), bok=boker[boker.length-1];
  for(const b of boker){r-=BOK[b][1];if(r<0){bok=b;break}}
  const u=mulig.filter(q=>q.kilde===bok);
  return u[Math.floor(Math.random()*u.length)].id;
}
function klargjor(){
  const n=idag(), dager=Object.keys(S.sett).sort();
  let d=dager.length?pluss(dager[dager.length-1],1):n;
  if(d<pluss(n,-TILBAKE))d=pluss(n,-TILBAKE);
  for(;d<=n;d=pluss(d,1))if(!S.sett[d])S.sett[d]={ids:[],res:{}};
  for(const k of Object.keys(S.sett).sort()){          // fyll på, og bytt ut spørsmål som er fjernet fra banken
    const s=S.sett[k];s.ids=s.ids.filter(id=>Q.has(id));
    while(s.ids.length<ANTALL){const id=trekk(s.ids);if(!id)break;s.ids.push(id)}
  }
  for(const id in S.rep)if(!Q.has(id))delete S.rep[id];
  lagre();
}
const besvart=s=>s.ids.filter(id=>s.res[id]).length;
const forfalt=()=>Object.keys(S.rep).filter(id=>S.rep[id]<=idag());

function el(t,k,tekst){const e=document.createElement(t);if(k)e.className=k;if(tekst!=null)e.textContent=tekst;return e}

/* forside */
let vistDag;
function hjem(){
  O=null;klargjor();vistDag=idag();
  $("okt").hidden=true;$("hjem").hidden=false;$("scene").replaceChildren();
  $("dato").textContent=datotekst(vistDag);
  const s=S.sett[vistDag], b=besvart(s), n=s.ids.length;
  $("idagT").textContent="Dagens spørsmål";
  $("idagS").textContent=!n?"Spørsmålsbanken er tom":b===0?n+" spørsmål venter":b<n?b+" av "+n+" besvart":"Ferdig for i dag. Trykk for å lese igjen.";
  const f=forfalt().length;$("repeter").hidden=!f;$("repS").textContent=f+" spørsmål";
  const brukt=new Set(Object.values(S.sett).flatMap(x=>x.ids)), igjen=BANK.filter(q=>BOK[q.kilde]&&!brukt.has(q.id)).length;
  let r0=$("igjen");if(!r0){r0=el("p","tom");r0.id="igjen";r0.style.margin="16px 2px 0";$("repeter").after(r0)}
  r0.textContent=igjen===0?"Ingen nye spørsmål igjen. Tidligere spørsmål kommer i retur.":igjen+(igjen===1?" nytt":" nye")+" spørsmål igjen"+(igjen<=15?". Fyll på snart.":"");
  r0.style.color=igjen<=15?"var(--nei)":"";
  const l=$("logg");l.replaceChildren();
  const d=Object.keys(S.sett).filter(k=>k<vistDag).sort().reverse();
  if(!d.length)l.append(el("p","tom","Her samles settene dine fra i morgen av."));
  d.forEach(k=>{
    const t=S.sett[k],c=besvart(t),r=el("button","rad"),v=el("span","",k===pluss(vistDag,-1)?"I går":datotekst(k));
    v.append(el("small","",c===0?"Ikke gjort":c<t.ids.length?c+" av "+t.ids.length+" besvart":t.ids.filter(i=>t.res[i]==="y").length+" av "+t.ids.length+" kunne du"));
    const p=el("span","p");p.setAttribute("aria-hidden","true");t.ids.forEach(i=>p.append(el("i",t.res[i]||"")));
    r.append(v,p);r.onclick=()=>start(k);l.append(r);
  });
}

/* økt */
let O=null, laast=false;
function start(dato){
  const rep=dato===null, s=rep?{ids:forfalt(),res:{}}:S.sett[dato];
  if(!s.ids.length)return;
  const f=s.ids.findIndex(id=>!s.res[id]);
  O={dato,rep,s,i:f<0?0:f,snudd:false};
  $("oktT").textContent=rep?"Repeter":dato===idag()?"I dag":datotekst(dato,{day:"numeric",month:"long"});
  $("hjem").hidden=true;$("okt").hidden=false;scrollTo(0,0);tegn();
}
function tegn(){
  laast=false;const sc=$("scene");sc.replaceChildren();
  const st=$("steg");st.replaceChildren();
  if(!O.rep)O.s.ids.forEach((id,i)=>{const b=el("button",O.s.res[id]||"",i+1);b.setAttribute("aria-label","Spørsmål "+(i+1)+(O.s.res[id]==="y"?", kunne":O.s.res[id]==="n"?", kunne ikke":""));
    if(i===O.i)b.setAttribute("aria-current","step");b.onclick=()=>{if(laast)return;O.i=i;O.snudd=false;tegn()};st.append(b)});
  else st.append(el("span","",O.i<O.s.ids.length?(O.i+1)+" av "+O.s.ids.length:""));
  if(O.i>=O.s.ids.length)return ferdig();
  const n=O.s.ids[O.i+1];if(n){const k=kort(Q.get(n));k.classList.add("neste");k.inert=true;sc.append(k)}
  const k=kort(Q.get(O.s.ids[O.i]));sc.append(k);dra(k);knapper(k);
}
function kort(q){
  const k=el("article","kort"),f=el("div","front");
  f.append(el("span","bok",BOK[q.kilde][0]));if(q.eksempel)f.append(el("span","eks","Eksempel, ikke kontrollert mot metodeboka"));
  f.append(el("p","",q.sporsmal));k.append(f);k._q=q;return k;
}
function knapper(k){
  const v=$("valg");v.replaceChildren();
  if(!O.snudd){const b=el("button","pri","Vis svaret");b.onclick=()=>snu(k);v.append(b);return}
  const r=O.s.res[k._q.id];
  [["n","Kunne ikke"],["y","Kunne"]].forEach(([x,t])=>{const b=el("button",x,t);b.setAttribute("aria-pressed",r===x);b.onclick=()=>kast(k,x);v.append(b)});
}
/* Noen metodeboksider er bredere enn skjermen. Safari zoomer da ut selv, men ikke for innebygde sider.
   Derfor gis rammen sidens egen bredde og krympes til kortet. Valgt bredde huskes per side. */
const bredde=q=>{const z=(S.zoom||{})[q.url];return z!=null?z:q.bredde||0};
const obs=window.ResizeObserver?new ResizeObserver(l=>l.forEach(e=>{const i=e.target.querySelector("iframe");if(i&&i._q)skaler(i)})):null;
function skaler(i){
  const p=i.parentElement;if(!p)return;const w=p.clientWidth,h=p.clientHeight,v=Math.max(w,bredde(i._q)),f=w/v;
  i.style.cssText=f>.995?"":"width:"+v+"px;height:"+h/f+"px;transform-origin:0 0;transform:scale("+f+")";
}
function tilpass(i,q){i._q=q;requestAnimationFrame(()=>{if(i.parentElement){skaler(i);if(obs)obs.observe(i.parentElement)}})}
function zoom(q,ut){
  const i=[...document.querySelectorAll("iframe")].filter(x=>x._q===q).pop();if(!i)return;
  const w=i.parentElement.clientWidth,v=Math.max(w,bredde(q)),n=ut?Math.min(v*1.2,w*2.5):v/1.2;
  (S.zoom=S.zoom||{})[q.url]=n<w*1.05?0:Math.round(n);lagre();
  document.querySelectorAll("iframe").forEach(x=>{if(x._q===q)skaler(x)});
}
function zoomknapper(q){
  return [["−","Mindre tekst, vis mer av bredden",true],["+","Større tekst",false]].map(([t,l,ut])=>{const b=el("button","z",t);b.setAttribute("aria-label",l);b.onclick=()=>zoom(q,ut);return b});
}
function ramme(q){
  const r=document.createDocumentFragment(),m=el("div","beskjed",navigator.onLine===false?"Du er uten nett. Metodeboksiden vises når du er tilkoblet igjen.":"Henter metodeboksiden …");r.append(m);
  if(navigator.onLine!==false){const i=el("iframe");i.title="Metodeboka: "+q.tema;i.referrerPolicy="no-referrer";i.onload=()=>m.remove();i.src=q.url;r.append(i);tilpass(i,q)}
  return r;
}
function bakside(k){
  const q=k._q,a=el("div","svar"),d=el("details"),b=el("div","kilde"),r=el("div","ramme"),x=el("button","","Større");
  a.append(el("p","",q.svar));d.append(el("summary","","Se spørsmålet"),document.createTextNode(q.sporsmal));a.append(d);
  b.append(el("span","",q.tema),...zoomknapper(q),x);x.setAttribute("aria-label","Åpne metodeboksiden i stort vindu");x.onclick=()=>aapneArk(q);
  r.append(ramme(q));k.replaceChildren(a,b,r,el("div","merke y","Kunne"),el("div","merke n","Kunne ikke"));
}
async function snu(k){
  if(laast||O.snudd)return;laast=true;const p="perspective(1400px) ";
  if(!rolig)await k.animate([{transform:p+"rotateY(0)"},{transform:p+"rotateY(90deg)"}],{duration:170,easing:"ease-in"}).finished;
  if(!O)return;
  O.snudd=true;bakside(k);$("si").textContent="Svar: "+k._q.svar;knapper(k);
  if(!rolig)await k.animate([{transform:p+"rotateY(-90deg)"},{transform:p+"rotateY(0)"}],{duration:220,easing:"ease-out"}).finished;
  laast=false;
}
function dra(k){
  let x0,y0,t0,id=null,dx=0,drar=false;
  k.addEventListener("pointerdown",e=>{if(laast||id!==null||e.button||e.target.closest("button"))return;id=e.pointerId;x0=e.clientX;y0=e.clientY;t0=e.timeStamp;dx=0;drar=false});
  k.addEventListener("pointermove",e=>{
    if(e.pointerId!==id)return;dx=e.clientX-x0;
    if(!drar){if(Math.abs(dx)<9||Math.abs(dx)<Math.abs(e.clientY-y0))return;drar=true;k.setPointerCapture(id)}
    const v=O.snudd?dx:dx*.12;k.style.transform="translateX("+v+"px) rotate("+v/28+"deg)";
    if(O.snudd){k.querySelector(".merke.y").style.opacity=Math.max(0,Math.min(1,dx/90));k.querySelector(".merke.n").style.opacity=Math.max(0,Math.min(1,-dx/90))}
  });
  const slipp=e=>{
    if(e.pointerId!==id)return;id=null;
    if(!drar)return;const fart=Math.abs(dx)/Math.max(1,e.timeStamp-t0);
    if(e.type==="pointerup"&&O.snudd&&(Math.abs(dx)>110||(Math.abs(dx)>45&&fart>.55)))return kast(k,dx>0?"y":"n");
    if(!rolig)k.animate([{transform:k.style.transform},{transform:"none"}],{duration:200,easing:"ease-out"});
    k.style.transform="";k.querySelectorAll(".merke").forEach(m=>m.style.opacity=0);
  };
  k.addEventListener("pointerup",slipp);k.addEventListener("pointercancel",slipp);
  k.addEventListener("click",e=>{if(drar){e.preventDefault();drar=false;return}if(!O.snudd)snu(k)});
}
async function kast(k,x){
  if(laast||!O.snudd)return;laast=true;const id=k._q.id;
  O.s.res[id]=x;if(x==="n")S.rep[id]=pluss(idag(),1);else delete S.rep[id];lagre();
  const s=x==="y"?1:-1,fra=k.style.transform||"none";
  if(!rolig){const n=$("scene").querySelector(".neste");if(n)n.animate([{transform:"scale(.95)"},{transform:"scale(1)"}],{duration:260,fill:"forwards",easing:"ease-out"});
    await k.animate([{transform:fra},{transform:"translateX("+s*130+"%) rotate("+s*14+"deg)"}],{duration:260,easing:"ease-in",fill:"forwards"}).finished}
  if(!O)return;O.i++;O.snudd=false;tegn();
}
function ferdig(){
  const y=O.s.ids.filter(i=>O.s.res[i]==="y").length,n=O.s.ids.length,mangler=n-besvart(O.s);
  const k=el("div","kort"),f=el("div","ferdig");
  f.append(el("b","","Du kunne "+y+" av "+n),el("span","",mangler?(mangler===1?"Ett spørsmål i settet er ubesvart.":mangler+" spørsmål i settet er ubesvart."):y<n?"De du ikke kunne, kommer tilbake under Repeter i morgen.":"Ingen spørsmål å repetere fra dette settet."));
  k.append(f);$("scene").append(k);
  const b=el("button","pri","Til forsiden");b.onclick=hjem;$("valg").replaceChildren(b);
}

/* metodeboka i stort vindu */
let forFokus;
function aapneArk(q){forFokus=document.activeElement;$("arkT").textContent=q.tema;$("arkZ").replaceChildren(...zoomknapper(q));$("ut").href=q.url;$("arkF").replaceChildren(ramme(q));$("ark").hidden=false;$("okt").inert=true;$("arkX").focus({preventScroll:true})}
function lukkArk(){$("ark").hidden=true;$("okt").inert=false;$("arkF").replaceChildren();$("panel").style.transform="";if(forFokus)forFokus.focus({preventScroll:true})}
$("arkX").onclick=$("slor").onclick=lukkArk;
{let y=null;const h=$("hank"),p=$("panel");
 h.addEventListener("pointerdown",e=>{if(e.target.closest("a,button"))return;y=e.clientY;h.setPointerCapture(e.pointerId)});
 h.addEventListener("pointermove",e=>{if(y!==null)p.style.transform="translateY("+Math.max(0,e.clientY-y)+"px)"});
 h.addEventListener("pointerup",e=>{if(y===null)return;const d=e.clientY-y;y=null;if(d>110)lukkArk();else p.style.transform=""});
 h.addEventListener("pointercancel",()=>{y=null;p.style.transform=""})}

/* iOS kan vise hjemskjerm-apper lavere enn skjermen. Da ligger bunnen allerede over hjemindikatoren,
   og den ekstra plassen nederst trengs ikke. Mål den synlige høyden, og aldri bruk mer enn den. */
function hoyde(){
  const app=navigator.standalone===true||matchMedia("(display-mode:standalone)").matches;
  const mangler=screen.height-innerHeight;
  document.documentElement.style.setProperty("--sb",app&&innerHeight>innerWidth&&mangler>=30?"0px":"env(safe-area-inset-bottom,0px)");
}
hoyde();addEventListener("resize",hoyde);

$("idag").onclick=()=>start(idag());$("repeter").onclick=()=>start(null);$("lukk").onclick=hjem;
addEventListener("keydown",e=>{if(e.key==="Escape"){if(!$("ark").hidden)lukkArk();else if(O)hjem()}});
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&!O&&vistDag!==idag())hjem()});
if("serviceWorker"in navigator&&location.protocol.startsWith("http"))navigator.serviceWorker.register("sw.js").catch(()=>{});
hjem();
})();
