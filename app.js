const D=['CN','T2','T3','T4','T5','T6','T7'],CAP={p:'Điện thoại',c:'Máy tính',t:'Tool'},ICO={p:'📱',c:'💻',t:'🔧'},PAL=['#2563eb','#c2410c','#15803d','#7c3aed','#be185d','#0f766e','#a16207'];
let S=JSON.parse(localStorage.getItem('planner')||'null')||SEED,tab='Bây giờ',msg='';
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
const iso=d=>new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10),day=s=>new Date(s+'T00:00'),mins=t=>+t.slice(0,2)*60+ +t.slice(3);
const hrs=s=>s.h??Math.max(0,(mins(s.e)-mins(s.s))/60),book=id=>S.books.find(b=>b.id==id),f=n=>+n.toFixed(2);
const offsOn=d=>(S.offs||[]).filter(o=>!o.x&&d>=o.from&&d<=o.to),m2=t=>+t.slice(0,2)*60+ +t.slice(3);
// the parts of a slot that are still free on date d
function freeParts(s,d){let P=[[m2(s.s),m2(s.e)]];offsOn(d).forEach(o=>{const a=m2(o.s),z=m2(o.e);P=P.flatMap(([x,y])=>z<=x||a>=y?[[x,y]]:[[x,a],[z,y]].filter(([p,q])=>q>p))});return P}
const hhmm=m=>String(m/60|0).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
// S.hist[i] = calendar and books that were in force until hist[i].at
function slotsOn(d){const now_=resolved(S,d),H=S.hist||[];if(!H.length||d>iso(new Date()))return now_;
 const out=[],over=s=>out.some(o=>s.s<o.e&&o.s<s.e);let prev='';
 H.forEach(h=>{resolved(h,d).forEach(s=>{const end=d+'T'+s.e;if(end>prev&&end<=h.at&&!over(s))out.push({...s,bk:h.books.find(b=>b.id==s.b)})});prev=h.at});
 now_.forEach(s=>{if(d+'T'+s.e>prev&&!over(s))out.push(s)});return out.sort((a,b)=>a.s<b.s?-1:a.s>b.s?1:0)}
const bookOf=s=>s.bk||book(s.b);
const snapNow=()=>JSON.stringify({slots:S.slots,books:S.books,alt:S.alt||[],locks:S.locks||[]});
let lastCfg=null;
// called on every change: remember what was in force until now
function keepHist(){if(!lastCfg||snapNow()==lastCfg)return;const n=new Date(),m=n.getHours()*60+n.getMinutes(),at=iso(n)+'T'+hhmm(m-m%15),H=S.hist??=[],last=H[H.length-1];
 if(last&&at<=last.at)return;if(last&&JSON.stringify({slots:last.slots,books:last.books,alt:last.alt,locks:last.locks})==lastCfg)last.at=at;else H.push({at,...JSON.parse(lastCfg)});
 while(H.length>1&&JSON.stringify(H).length>3e5)H.shift()}
function daySlots(d){return slotsOn(d).flatMap(s=>{if(!offsOn(d).length)return[s];const P=freeParts(s,d);return P.length?[{...s,s:hhmm(P[0][0]),e:hhmm(P[P.length-1][1]),h:P.reduce((a,[x,y])=>a+y-x,0)/60}]:[]})}
const lostOn=(d,q)=>{if(!offsOn(d).length)return 0;const w=D[day(d).getDay()];return S.slots.filter(s=>s.d==w&&(!q||s.t.includes(q))).reduce((a,s)=>a+(m2(s.e)-m2(s.s)-freeParts(s,d).reduce((t,[x,y])=>t+y-x,0))/60,0)};
function lost(a,z,q){let n=0;const last=(S.offs||[]).filter(o=>!o.x).map(o=>o.to).sort().pop();if(!last)return 0;for(let d=iso(a),k=0;d<iso(z)&&d<=last&&k<1500;d=plus(d,1),k++)n+=lostOn(d,q);return n}
// calendar date reached after w template weeks of work, skipping days off
function advance(from,w,q){const H=S.slots.filter(s=>!q||s.t.includes(q)).reduce((a,s)=>a+hrs(s),0);let e=+from+w*6048e5;if(!H)return new Date(e);for(let k=0;k<200;k++){const n=+from+(w+lost(from,new Date(e),q)/H)*6048e5;if(n-e<36e5)return new Date(Math.max(n,e));e=n}return new Date(e)}
const weeksLeft=(a,z,q)=>{const H=S.slots.filter(s=>!q||s.t.includes(q)).reduce((t,s)=>t+hrs(s),0);return Math.max((z-a)/6048e5-(H?lost(a,z,q)/H:0),1/7)};
const done=b=>{const M=main(b);return S.log.filter(l=>l.b==b.id&&!l.x&&(!l.k||l.k=='h'||l.k==M)).reduce((a,l)=>a+l.u,0)+Object.entries(S.ticks).filter(([k,v])=>k.startsWith(b.id+':')&&v[0]).length};
const KL={h:'Lý thuyết',t:'Thực hành',o:'Ôn tập'},KS={h:'LT',t:'TH',o:'Ôn'},kk=s=>s.k||'h',kt=s=>book(s.b)?'['+KL[kk(s)]+'] ':'',ks=s=>book(s.b)?'['+KS[kk(s)]+'] ':'';
const kdone=(b,k)=>k==main(b)?done(b):Math.min(b.total,S.log.filter(l=>!l.x&&l.b==b.id&&l.k==k).reduce((a,l)=>a+l.u,0));
const ratio=(b,k)=>k=='h'?(b.lt===''||b.lt==null||!(+b.lt||+b.pr||+b.rv)?1:+b.lt||0):(+(k=='t'?b.pr:b.rv)||0),rr=(b,k)=>ratio(b,k)>0?ratio(b,k):1;
const main=b=>ratio(b,'h')>0?'h':ratio(b,'t')>0?'t':'o';
const pool=(b,k)=>k=='o'&&(b.rd||'p')=='p'?'p':k=='t'&&b.tl=='1'?'t':'c',dev=(b,k)=>CAP[pool(b,k)],fits=(b,k,s)=>s.t.includes(pool(b,k)),POOLS=['p','c','t'],icons=t=>[...t].map(q=>ICO[q]).join('');
const gcol=b=>{const i=(S.groups||[]).indexOf(b?.g);return i<0?'#64748b':S.gc?.[b.g]||PAL[i%PAL.length]},ink=c=>parseInt(c.slice(1,3),16)*3+parseInt(c.slice(3,5),16)*6+parseInt(c.slice(5),16)>1500?'#14243a':'#fff',dot=b=>`<i class="dot" style="background:${gcol(b)}"></i>`;
const BS=b=>b.st||S.start,begin=b=>{const t=iso(new Date());return BS(b)>t?BS(b):t},first=()=>S.books.filter(b=>b.total>0).map(begin).sort()[0]||iso(new Date()),started=b=>iso(new Date())>=BS(b);
const UF=b=>b.un=='m'?60:1,hours=(b,k)=>{const base=+b.hpu||2;return k=='h'?(b.lt!==''&&b.lt!=null&&+b.lt==0&&(+b.pr||+b.rv)?0:b.hpu>0?b.hpu*ratio(b,'h'):''):ratio(b,k)*base||''};
const dur=(b,h)=>b.un=='m'?f(h*60)+' phút':f(h)+' giờ';
function putTimes(b,v){const h=v.h===''?'':+v.h,t=+v.t||0,o=+v.o||0,base=h===''?2:h>0?h:t||o;b.hpu=h===''?0:base;b.lt=h===0&&(t||o)?0:'';b.pr=base?t/base:0;b.rv=base?o/base:0}
const cur3=b=>({h:hours(b,'h'),t:hours(b,'t'),o:hours(b,'o')});
function setTime(i,k,x){const b=S.books[i],v=cur3(b);b.tm={...b.tm,[k]:Date.now()};v[k]=x===''?'':Math.max(0,+x)/UF(b);putTimes(b,v);save(1);draw()}
function setUnit(i,u){const b=S.books[i],v=cur3(b),old=UF(b);b.un=u;for(const k in v)if(v[k]!=='')v[k]=v[k]*old/UF(b);putTimes(b,v);save(1);draw()}
// preferred time window per book and per kind of work
const WIN={any:['Giờ nào cũng được','00:00','24:00'],am:['Sáng (05:00–11:00)','05:00','11:00'],noon:['Trưa (11:00–14:00)','11:00','14:00'],aft:['Chiều (14:00–18:00)','14:00','18:00'],eve:['Tối (sau 18:00)','18:00','24:00'],own:['Tự nhập giờ']};
function prefOf(b,k){const c=b.pf?.[k];if(!c?.w)return null;const[,a,z]=c.w=='own'?['',c.a||'00:00',c.z||'24:00']:WIN[c.w],m=t=>+t.slice(0,2)*60+ +t.slice(3);return{a:m(a),z:m(z),d:c.d||[]}}
const inDays=(p,d)=>!p.d.length||p.d.includes(d),openPref=new Set();
function setPref(i,k,f,v){const b=S.books[i];b.pf={...b.pf,[k]:{...b.pf?.[k],[f]:v}};save(1);draw()}
function togDay(i,k,d,on){const L=S.books[i].pf?.[k]?.d||[];setPref(i,k,'d',on?[...L,d]:L.filter(x=>x!=d))}
function prefNote(b,k){const p=prefOf(b,k),q=pool(b,k);if(!p)return'';const over=s=>inDays(p,s.d)?Math.max(0,Math.min(mins(s.e),p.z)-Math.max(mins(s.s),p.a))/60:0;
 if(!sum(S.slots.filter(s=>s.t.includes(q)),over))return`<span class="bad">Lịch không có khung ${CAP[q]} nào trong khoảng này, app sẽ tự xếp chỗ khác.</span>`;
 const mine=S.slots.filter(s=>s.b==b.id&&kk(s)==k);return mine.length?`Trên lịch hiện tại: ${f(sum(mine,over))}/${f(sum(mine,hrs))} giờ/tuần đúng khung ưu tiên.`:'Chưa có trên lịch.'}
function prefBox(b,i){const L=['h','t','o'].filter(k=>ratio(b,k)>0),days=[...D.slice(1),'CN'];
 return`<details style="flex-basis:100%" ${openPref.has(b.id)?'open':''} ontoggle="this.open?openPref.add(${b.id}):openPref.delete(${b.id})"><summary><b style="font-size:14px">Khung giờ ưu tiên${L.some(k=>b.pf?.[k]?.w)?' (đã đặt)':''}</b></summary>${L.map(k=>{const c=b.pf?.[k]||{};return`<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end;margin-top:8px"><label>${KL[k]}${sel(c.w||'',[['','Tự xếp'],...Object.entries(WIN).map(([w,v])=>[w,v[0]])],`setPref(${i},'${k}','w',this.value)`)}</label>${c.w=='own'?`<label>Từ<input type="time" value="${c.a||''}" onchange="setPref(${i},'${k}','a',this.value)"></label><label>Đến<input type="time" value="${c.z||''}" onchange="setPref(${i},'${k}','z',this.value)"></label>`:''}${c.w?`<span style="display:flex;gap:6px;flex-wrap:wrap">${days.map(d=>`<label style="flex-direction:row;gap:2px"><input type="checkbox" ${(c.d||[]).includes(d)?'checked':''} onchange="togDay(${i},'${k}','${d}',this.checked)">${d}</label>`).join('')}</span><span class="m" style="flex-basis:100%">${prefNote(b,k)}</span>`:''}</div>`}).join('')}<p class="m">Không tick ngày nào = ngày nào cũng được. Đặt xong vào Lịch bấm Tự xếp sách.</p></details>`}
function fix(s){const b=book(s.b);if(!b||ratio(b,kk(s))>0&&fits(b,kk(s),s))return;const k=['h','t','o'].find(k=>ratio(b,k)>0&&fits(b,k,s))||main(b);s.k=k}
function migrate(){if(S.v==3)return;const key='planner_v'+(S.v||1);if(!localStorage.getItem(key)&&localStorage.getItem('planner'))localStorage.setItem(key,localStorage.getItem('planner'));
 if(S.v!=2)S.books=S.books.map(o=>{const{type,pt,rt,...b}=o;b.rd=(rt||'Điện thoại')=='Điện thoại'?'p':'c';
  if(pt&&pt!='Thực hành (tool)')b.tl='0';
  if(type=='Thực hành (tool)'){b.lt=0;b.pr=1+(+b.pr||0);b.tl='1'}
  if(type=='Điện thoại'&&!(+b.rv>0)){b.rv=0.5;b.rd='p'}return b});
 const T=S.tool||[];S.slots=S.slots.map(o=>{const s={...o,t:o.t=='Điện thoại'?'p':o.t=='Công ty (tool)'||o.t=='Máy tính'&&T.includes(o.d)?'ct':'c'};fix(s);return s});delete S.tool;S.v=3}
function parts(b){const ds=done(b),o={};for(const k of ['h','t','o']){const r=ratio(b,k);o[k]=r>0?Math.max(0,b.total-(k=='h'?ds:kdone(b,k)))*b.hpu*r:0}return o}
const stu=x=>{const q=pool(x.b,main(x.b));return x.W[q]&&x.b.hpu?x.A[q]*(x.hs/x.W[q])/(x.b.hpu*rr(x.b,main(x.b))):0};
const asked=b=>(+b.hw||0)*(b.hu=='d'?7:1);
function plan(only){
 const start=day(first()),Z=()=>({p:0,t:0,c:0}),tot=o=>o.p+o.t+o.c;
 const SUB=['p','c','t','pc','pt','ct','pct'],CP=Object.fromEntries(SUB.map(Q=>[Q,sum(S.slots.filter(s=>[...Q].some(q=>s.t.includes(q))),hrs)*S.eff])),cap=CP.pct;
 const r=S.books.filter(b=>b.total>0&&(!only||begin(b)<=first())).map(o=>{const b={...o,hpu:HPU(o)},d=done(b),left=Math.max(0,b.total-d),P=parts(b),W=Z();['h','t','o'].forEach(k=>W[pool(b,k)]+=P[k]);const h=tot(W);return{b,d,left,P,W,hs:P[main(b)],h,act:h>0,A:Z(),bs:day(begin(o))}});
 const by=id=>r.find(x=>x.b.id==id),up=x=>{const seen=new Set([x]);for(let p=by(x.b.after);p&&!seen.has(p);p=by(p.b.after)){if(p.h>0)return p;seen.add(p)}};
 r.forEach(x=>x.prev=x.act?up(x):undefined);
 const chains=r.filter(x=>x.act&&!x.prev).map(h=>{const c=[h];for(let n;(n=r.find(x=>x.act&&x.prev==c[c.length-1]&&!c.includes(x)));)c.push(n);return c});
 const H=chains.map(c=>{const h=c[0];h.N=Z();h.T=Z();POOLS.forEach(q=>{c.forEach(x=>{h.T[q]+=x.W[q];if(x.b.dl&&h.b.pri&&h.T[q])h.N[q]=Math.max(h.N[q],h.T[q]/weeksLeft(h.bs,day(x.b.dl),q))})});return h});
 const share=(q,cp)=>{const L=H.filter(h=>h.T[q]>0&&h.b.pri&&!asked(h.b)),need=sum(L,h=>h.N[q]),pri=sum(L,h=>+h.b.pri);L.forEach(h=>{const p=+h.b.pri;h.A[q]=cp<=1e-9?0:S.mode=='Theo ưu tiên'?cp*p/pri:need>=cp?cp*h.N[q]/need:h.N[q]+(cp-need)*p/pri})};
 const R=Z(),live_=H.filter(h=>h.b.pri&&!asked(h.b)),set=H.filter(h=>h.b.pri&&asked(h.b)&&tot(h.T)>0),G=new Map(set.map(h=>[h,Z()])),fill=(w,lim)=>{const on=new Set(POOLS.filter(q=>w[q]>0));for(let k=0;on.size&&k<9;k++){let d=Infinity;const act=Q=>[...Q].filter(q=>on.has(q));
   SUB.forEach(Q=>{const a=act(Q);if(a.length)d=Math.min(d,(CP[Q]-sum([...Q],q=>R[q]))/sum(a,q=>w[q]))});on.forEach(q=>{if(lim)d=Math.min(d,(lim[q]-R[q])/w[q])});d=Math.max(0,d);on.forEach(q=>R[q]+=d*w[q]);
   SUB.forEach(Q=>{if(CP[Q]-sum([...Q],q=>R[q])<1e-7)act(Q).forEach(q=>on.delete(q))});if(lim)[...on].forEach(q=>{if(lim[q]-R[q]<1e-7)on.delete(q)})}};
 const room=q=>SUB.every(Q=>!Q.includes(q)||CP[Q]-sum([...Q],x=>R[x])>1e-7),give=(h,q,v)=>{SUB.forEach(Q=>{if(Q.includes(q))v=Math.min(v,CP[Q]-sum([...Q],x=>R[x]))});if(v>0){R[q]+=v;G.get(h)[q]+=v}};
 // the hours typed for a book, shared out in small steps; a higher priority fills faster
 for(let i=0;i<600;i++)set.forEach(h=>POOLS.forEach(q=>{const want=asked(h.b)*h.T[q]/tot(h.T),left=want-G.get(h)[q];if(left>1e-9&&room(q))give(h,q,Math.min(left,want*+h.b.pri/1500))}));
 const fixed={...R},N=Z(),T=Z();POOLS.forEach(q=>{N[q]=sum(live_,h=>h.N[q]);T[q]=sum(live_,h=>h.T[q])});fill(N,{p:fixed.p+N.p,t:fixed.t+N.t,c:fixed.c+N.c});fill(T);POOLS.forEach(q=>share(q,R[q]-fixed[q]));
 // time still free goes to the books with typed hours, by priority
 for(let i=0;i<600;i++)set.forEach(h=>POOLS.forEach(q=>{if(h.T[q]>0&&room(q))give(h,q,CP.pct*+h.b.pri/3000)}));
 set.forEach(h=>POOLS.forEach(q=>h.A[q]=G.get(h)[q]));H.forEach(h=>POOLS.forEach(q=>{if(!(h.A[q]>1e-3))h.A[q]=0}));
 r.forEach(x=>{x.got=sum(S.slots.filter(s=>s.b==x.b.id),hrs);x.alloc=0;x.need=0;x.cn=0;x.rate=0;x.end=x.from=null;x.st=x.act?'Chưa được chia giờ':'Xong';if(!x.act||x.prev)x.A=Z()});
 chains.forEach(c=>{const h=c[0],cum=Z(),A=h.A;let from=start;c.forEach((x,i)=>{POOLS.forEach(q=>cum[q]+=x.W[q]);
  const miss=POOLS.filter(q=>cum[q]>0&&!A[q]);
  x.rate=tot(A);x.cn=tot(h.N);if(!i){x.alloc=tot(A);x.need=tot(h.N)}
  x.from=new Date(Math.max(from,x.bs));x.end=miss.length?null:new Date(Math.max(+x.from,...POOLS.filter(q=>x.W[q]>0&&A[q]).map(q=>+advance(x.from,x.W[q]/A[q],q))));from=x.end||x.from;
  const late=x.b.dl&&x.end&&x.end>day(x.b.dl);
  x.st=!h.b.pri?'Tạm dừng':!x.end?'Thiếu khung '+miss.map(q=>CAP[q]).join(', '):late?'Trễ '+Math.ceil((x.end-day(x.b.dl))/6048e5)+' tuần':x.b.dl?'Kịp deadline':'Đang chạy';
  if(i)x.st='Chờ học xong '+x.prev.b.name+(x.end?', xong khoảng '+iso(x.end)+(late?' (Trễ)':''):'')})});
 return{r,cap,need:sum(H,h=>tot(h.N)),CP}
}
function roll(){let ch=0;S.slots.forEach(s=>{let b=book(s.b),k=0;if(!b||kk(s)!=main(b))return;while(b&&b.total>0&&done(b)>=b.total&&k++<50){const n=S.books.find(x=>x.after==b.id);if(!n)break;b=n;s.b=n.id;s.k=main(n);fix(s);ch=1}});if(ch)save(1)}
function save(cfg){localStorage.setItem('dirty','1');if(cfg){S.cfgAt=Date.now();if(lastCfg)syncAlt(JSON.parse(lastCfg).slots);keepHist();lastCfg=snapNow()}localStorage.setItem('planner',JSON.stringify(S))}
function merge(a,b){const c=(b.cfgAt>a.cfgAt)?b:a,log={},ticks={...a.ticks};
 [...a.log,...b.log].forEach(l=>{if(!log[l.id]||l.x)log[l.id]=l});
 for(const[k,v]of Object.entries(b.ticks))if(!ticks[k]||v[1]>ticks[k][1])ticks[k]=v;
 const offs={};[...(a.offs||[]),...(b.offs||[])].forEach(o=>{if(!offs[o.id]||o.x)offs[o.id]=o});const hist=Object.values(Object.fromEntries([...(a.hist||[]),...(b.hist||[])].map(h=>[h.at,h]))).sort((x,y)=>x.at<y.at?-1:1);return{...c,hist,offs:Object.values(offs),log:Object.values(log),ticks}}
const gh=()=>JSON.parse(localStorage.getItem('gh')||'{}');
async function sync(push){const g=gh();if(!g.repo||!g.token)return;if(sync.busy){sync.again=push||sync.again==2?2:1;return}sync.busy=1;
 try{const url=`https://api.github.com/repos/${g.repo}/contents/planner.json`,h={Authorization:'Bearer '+g.token};
  const r=await fetch(url,{headers:h,cache:'no-store'});if(!r.ok&&r.status!=404)throw r.status;
  let sha,old='';if(r.ok){const j=await r.json();sha=j.sha;old=new TextDecoder().decode(Uint8Array.from(atob(j.content.replace(/\n/g,'')),c=>c.charCodeAt(0)));S=merge(S,JSON.parse(old));migrate();lastCfg=snapNow();S.groups??=[...new Set(S.books.map(b=>b.g).filter(Boolean))];localStorage.setItem('planner',JSON.stringify(S))}
  const now=JSON.stringify(S);
  if(push&&now!=old){const p=await fetch(url,{method:'PUT',headers:h,body:JSON.stringify({message:'sync',sha,content:btoa(String.fromCharCode(...new TextEncoder().encode(now)))})});if(!p.ok)throw p.status}
  if(push||now==old){msg='Đã đồng bộ lúc '+new Date().toLocaleTimeString('vi');localStorage.setItem('dirty','0');localStorage.setItem('lastsync',new Date().toLocaleTimeString('vi'))}else msg=''}
 catch(e){msg='Chưa đồng bộ được (lỗi '+(e.message||e)+'). Kiểm tra mạng, repo và token.'}
 sync.busy=0;if(sync.again){const p=sync.again==2;sync.again=0;return sync(p)}if(!/INPUT|SELECT/.test(document.activeElement.tagName))draw()}
const sel=(v,opts,on)=>`<select onchange="${on}">${opts.map(o=>{const[a,t]=[].concat(o);return`<option value="${esc(a)}" ${a==v?'selected':''}>${esc(t??a)}</option>`}).join('')}</select>`;
const inp=(label,type,v,on)=>`<label>${label}<input type="${type}" value="${esc(v)}" onchange="${on}" ${type=='number'?'step="any" style="width:80px"':''}></label>`;
const V={
'Bây giờ'(){const n=new Date(),m=n.getHours()*60+n.getMinutes(),td=S.slots.filter(s=>s.d==D[n.getDay()]).sort((a,b)=>mins(a.s)-mins(b.s));
 const cur=td.find(s=>s.id==selSlot)||td.find(s=>m>=mins(s.s)-10&&m<mins(s.e)&&!S.log.some(l=>!l.x&&l.slot==s.id&&l.d==iso(n)))||td.find(s=>mins(s.s)>m),b=cur&&book(cur.b);
 let h='';if(b){let u=1;while(S.ticks[b.id+':'+u]?.[0])u++;
  h=`<div class="now">${cur.id==selSlot&&m>=mins(cur.e)?'Ghi bù khung đã qua':m>=mins(cur.s)-10?'Đang đến giờ':'Khung tiếp theo'}: ${cur.s}–${cur.e}<b>${esc(b.name)}</b>${esc(b.unit)} ${u}/${b.total}<p>Số ${esc(b.unit)} <input id="du" type="number" step="0.5" value="0"> Giờ học thật <input id="dh" type="number" step="any" min="0" style="width:80px" value="${tShow(hrs(cur)*S.eff)}"> ${tSel('dh')}</p><button onclick="finish(${cur.id})">Xong</button></div>`}
 else h='<div class="now"><b>Hôm nay hết khung học rồi</b></div>';
 return h+'<h2>Hôm nay</h2>'+td.map(s=>`<div class="row"><b>${s.s}–${s.e}</b> ${esc(book(s.b)?.name||'(trống)')} ${S.log.some(l=>!l.x&&l.slot==s.id&&l.d==iso(n))?'✓':''}</div>`).join('')},
'Kế hoạch'(){const p=plan();return`<h2>Kế hoạch</h2><p>${f(p.cap)} giờ hiệu quả/tuần. ${p.need?p.need<=p.cap?'Đủ cho các deadline, dư '+f(p.cap-p.need):'<span class="bad">Thiếu '+f(p.need-p.cap)+'</span>':'Chưa có deadline'} giờ.</p>`+p.r.map(x=>`<details class="row"><summary><b>${esc(x.b.name)}</b> <span class="${/Trễ|Chưa/.test(x.st)?'bad':''}">${x.st}</span><br><span class="m">${f(x.d)}/${x.b.total} ${esc(x.b.unit)}. Nên học ${f(x.alloc)} giờ/tuần, đã xếp ${f(x.got)}. ${x.end?'Xong khoảng '+iso(x.end):''}</span><div class="bar"><i style="width:${Math.round(Math.min(1,x.d/x.b.total)*100)}%"></i><b>${Math.round(Math.min(1,x.d/x.b.total)*100)}%</b></div></summary>${x.b.total>60?'<p class="m">Sách nhiều bài: ghi tiến độ bằng nút Xong ở màn Bây giờ hoặc tab Nhật ký.</p>':Array.from({length:x.b.total},(_,i)=>`<button class="u ${S.ticks[x.b.id+':'+(i+1)]?.[0]?'on':''}" onclick="tick('${x.b.id}:${i+1}')">${i+1}</button>`).join(' ')}</details>`).join('')},
'Sách'(){return`<h2>Sách và khóa học (${S.books.length})</h2>`+S.books.map((b,i)=>{const F=(l,k,t)=>inp(l,t,k=='hpu'&&!b[k]?'':b[k],`upd('books',${i},'${k}',${t=='number'?'+this.value':'this.value'})`);return`<div class="row" style="border:2px solid ${gcol(b)};margin-bottom:28px;padding-top:0;overflow:hidden"><div class="bkh" style="flex:0 0 calc(100% + 20px);margin:0 -10px;padding:12px 16px;font-size:18px;font-weight:700;background:${gcol(b)};color:${ink(gcol(b))}">📘 ${i+1}. ${esc(b.name||'(chưa đặt tên)')}</div>${F('Tài liệu','name','text')}${F('Đơn vị','unit','text')}${F('Tổng số','total','number')}${F('Ngày bắt đầu (trống = chung)','st','date')}${F('Ưu tiên 0-5','pri','number')}${inp('Khung tối thiểu (phút)','number',b.mn||30,`upd('books',${i},'mn',+this.value)`)}${F('Deadline','dl','date')}<div style="flex-basis:100%;display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end"><b style="flex-basis:100%;font-size:14px">Thời gian cho 1 ${esc(b.unit)}</b>${[['h','Học lý thuyết','tự ước'],['t','Thực hành','không'],['o','Ôn tập','không']].map(([k,l,ph])=>{const v=hours(b,k);return`<label>${l}<input type="number" min="0" step="any" style="width:90px" placeholder="${ph}" value="${v===''?'':f(v*UF(b))}" onchange="setTime(${i},'${k}',this.value)"></label>`}).join('')}<label>Đơn vị${sel(b.un||'h',[['h','giờ'],['m','phút']],`setUnit(${i},this.value)`)}</label></div>${prefBox(b,i)}<label>Thực hành dùng${sel(b.tl||'0',[['1','Tool'],['0','Không dùng tool']],`upd('books',${i},'tl',this.value)`)}</label><label>Ôn tập bằng${sel(b.rd||'p',[['p','Điện thoại'],['c','Máy tính']],`upd('books',${i},'rd',this.value)`)}</label><label>Nhóm${sel(b.g||'',[['','(không)'],...(S.groups||[])],`upd('books',${i},'g',this.value)`)}</label><label>Học sau cuốn${sel(b.after||'',[['','(học song song)'],...S.books.filter(o=>canFollow(b,o)).map(o=>[o.id,o.name])],`upd('books',${i},'after',this.value?+this.value:'')`)}</label><label>Giờ học thật<span><input type="number" step="any" style="width:70px" value="${b.hw||''}" onchange="upd('books',${i},'hw',+this.value)"> ${sel(b.hu||'w',[['w','giờ/tuần'],['d','giờ/ngày']],`upd('books',${i},'hu',this.value)`)}</span></label><button onclick="delBook(${i})">Xóa sách</button>${advice(b)}<div class="m" style="flex-basis:100%">${calc(b)}</div></div>`}).join('')+'<p><button onclick="add(\'books\',{name:\'Sách mới\',unit:\'chương\',total:10,hpu:0,pri:3,dl:\'\',rd:\'p\'})">Thêm sách</button></p>'},
'Khác'(){const g=gh(),w={};S.log.filter(l=>!l.x).forEach(l=>{const d=day(l.d);d.setDate(d.getDate()-(d.getDay()+6)%7);const k=iso(d);w[k]??=[0,0];w[k][0]+=l.u;w[k][1]+=l.h});
 const al={};S.slots.forEach(s=>(al[s.s]??=new Set).add(s.d));
 return`<h2>Cài đặt</h2><div class="row">${inp('Ngày bắt đầu','date',S.start,"set('start',this.value)")}${inp('Hệ số hiệu quả','number',S.eff,"set('eff',+this.value)")}<label>Cách chia giờ${sel(S.mode,['Deadline trước','Theo ưu tiên'],"set('mode',this.value)")}</label></div>
 <h2>Đồng bộ GitHub</h2><div class="row">${inp('Repo riêng tư (user/repo)','text',g.repo||'',"setGh('repo',this.value)")}${inp('Token','password',g.token||'',"setGh('token',this.value)")}<button onclick="sync(true)">Đồng bộ</button><span class="m">${esc(msg)}</span></div>
 <h2>Nhắc giờ</h2><p><button onclick="ics()">Xuất lịch .ics</button></p><p class="m">Hoặc đặt báo thức:</p>${Object.keys(al).sort().map(t=>`<div class="row"><b>${t}</b> ${D.filter(d=>al[t].has(d)).join(', ')}</div>`).join('')}
 <h2>Nhật ký tuần</h2>${Object.keys(w).sort().reverse().map(k=>`<div class="row">Tuần ${k}: ${f(w[k][0])} đơn vị, ${f(w[k][1])} giờ</div>`).join('')||'<p class="m">Bấm Xong ở màn Bây giờ để ghi.</p>'}
 ${S.log.filter(l=>!l.x).slice(-15).reverse().map(l=>`<div class="row">${l.d} ${esc(book(l.b)?.name)}: ${l.u} đv, ${l.h} giờ <button onclick="del(${l.id})">Xóa</button></div>`).join('')}`}
};
function statusBar(){const g=gh(),d=localStorage.getItem('dirty')=='1';
 const t=!g.repo||!g.token?`<span class="bad">⚠ Chưa bật đồng bộ GitHub, dữ liệu chỉ nằm trên máy này.</span> <button onclick="tab='Khác';draw()">Cài đặt</button>`:d?`<b>● Chưa đồng bộ</b> <button onclick="sync(true)">Đồng bộ ngay</button>`:`✓ Đã đồng bộ${localStorage.getItem('lastsync')?' lúc '+localStorage.getItem('lastsync'):''}`;
 return`<div class="m" style="padding:6px 2px">${t}${/lỗi/.test(msg)&&g.repo?' <span class="bad">'+esc(msg)+'</span>':''}</div>`}
function draw(){roll();if(!tabs().includes(tab))tab='Bây giờ';document.body&&(document.body.style.paddingBottom=(pick||pickPast||pickLock)&&tab=='Lịch'?'360px':'');let body;try{body=V[tab]()}catch(e){console.error(e);body='<div class="row bad">Tab này bị lỗi: '+esc(e.message)+'. Chụp màn hình gửi lại để sửa.</div>'}$('v').innerHTML=statusBar()+body;$('n').innerHTML=tabs().map(k=>`<button class="${k==tab?'on':''}" onclick="tab='${k}';draw();scrollTo(0,0)">${k}</button>`).join('')}
function upd(a,i,k,v){S[a][i][k]=(k=='b'||k=='after')&&v?+v:v;if(a=='slots'&&k!='k')fix(S[a][i]);save(1);draw()}
function set(k,v){S[k]=v;save(1);draw()}
function add(a,o){S[a].push({id:Date.now(),...o});save(1);draw()}
function setGh(k,v){localStorage.setItem('gh',JSON.stringify({...gh(),[k]:v.trim()}));sync()}
function tick(k){S.ticks[k]=[S.ticks[k]?.[0]?0:1,Date.now()];save();const Q=()=>[...document.querySelectorAll('details:not([data-k])')],open=Q().map(d=>d.open);draw();Q().forEach((d,i)=>d.open=open[i])}
const tUnit=()=>localStorage.getItem('tunit')||'m';
const tSel=id=>`<select id="${id}_u" aria-label="Đơn vị thời gian" onchange="setTUnit('${id}',this.value)">${[['m','phút'],['h','giờ']].map(([v,t])=>`<option value="${v}" ${v==tUnit()?'selected':''}>${t}</option>`).join('')}</select>`;
const tShow=h=>tUnit()=='m'?Math.round(h*60):f(h),tRead=id=>(+$(id).value||0)/($(id+'_u').value=='m'?60:1);
function setTUnit(id,u){const e=$(id),was=tUnit();localStorage.setItem('tunit',u);if(e.value!==''&&was!=u)e.value=u=='m'?Math.round(e.value*60):+(e.value/60).toFixed(2)}
function finish(id){selSlot=null;const s=S.slots.find(x=>x.id==id),g=tgt(s)||{};S.log.push({id:Date.now(),d:iso(new Date()),slot:id,b:s.b,u:+$('du').value||0,h:tRead('dh'),tg:g.q||0,k:g.k||'h'});save();draw()}
function del(id){S.log.find(l=>l.id==id).x=1;save();draw()}
function calc(o){const b={...o,hpu:HPU(o)},left=Math.max(0,b.total-done(b)),Pp=parts(b),h=Pp.h+Pp.t+Pp.o;if(!h)return'Đã xong.';
 const t=iso(new Date()),P=plan().r.find(x=>x.b.id==o.id),wait=P&&P.prev&&P.prev.end&&P.prev.end>day(t)?P.prev:null,from=wait?new Date(Math.max(wait.end,day(begin(o)))):day(begin(o)),w=(+o.hw||0)*(o.hu=='d'?7:1),wk=b.dl?h/weeksLeft(from,day(b.dl)):0;
 let r=(wait?`Học sau ${esc(wait.b.name)}, dự kiến bắt đầu <b>${iso(from)}</b>. `:'')+`Còn ${f(left)} ${esc(b.unit)} × ${dur(o,b.hpu*ratio(o,main(o)))}${o.hpu>0?'':MEAS(o)?' (chưa đặt, lấy tốc độ từ nhật ký)':' (tự ước)'} = ${f(h)} giờ học${Pp.t||Pp.o?' (lý thuyết '+f(Pp.h)+', thực hành '+f(Pp.t)+', ôn '+f(Pp.o)+')':''}. `;
 if(w){r+=`Tự xếp sách sẽ xếp ${f(w)} giờ/tuần cho cuốn này nếu đủ giờ. `;const end=advance(from,h/w);r+=`Với ${f(w)} giờ học/tuần (${f(w/7)} giờ học/ngày) thì xong khoảng <b>${iso(end)}</b>`+(b.dl?(end<=day(b.dl)?', kịp deadline. ':`, <span class="bad">trễ ${Math.ceil((end-day(b.dl))/6048e5)} tuần</span> so với deadline. `):'. ')}
 if(b.dl)r+=`Để kịp ${b.dl} cần <b>${f(wk)} giờ học/tuần</b> (${f(wk/7)} giờ học/ngày). `;
 if(!w&&!b.dl)r+='Nhập giờ thực tế hoặc deadline để xem kết quả. ';
 return r+`Mọi số ở đây là giờ học thật, tính riêng từng cuốn. Giờ lịch = giờ học ÷ ${S.eff}.`}
const gRange=()=>localStorage.getItem('grange')||'3';
function setRange(v){localStorage.setItem('grange',v);draw()}
const gOpen={wait:false,end:false};
function gInfo(x){const t=day(iso(new Date())),dl=x.b.dl?day(x.b.dl):null,L=S.log.filter(l=>!l.x&&l.b==x.b.id).map(l=>l.d).sort()[0];
 const bg=day(L&&L<begin(x.b)?L:begin(x.b)),st=x.prev&&x.from?x.from:bg,p=Math.min(1,x.d/x.b.total),late=x.act&&dl?(x.end?Math.ceil((x.end-dl)/864e5):t>dl?Math.ceil((t-dl)/864e5):0):0;
 const should=x.act&&dl&&!x.prev&&t>bg&&dl>bg?Math.min(1,(t-bg)/(dl-bg)):0;
 const grp=!x.act?'end':x.prev||bg>t||!+x.b.pri?'wait':'run';
 const tag=!x.act?'đã xong':late>0?'trễ '+late+' ngày':!+x.b.pri?'tạm dừng':!x.end?'chưa được chia giờ':x.prev?'chờ '+esc(x.prev.b.name):bg>t?'bắt đầu '+iso(bg):dl?'kịp hạn':'đang học';
 const prog='đã học '+Math.round(p*100)+'%'+(should-p>=0.01?' (nhịp đều tới hạn: '+Math.round(should*100)+'%)':'');
 return{x,t,dl,st,p,late,grp,tag,prog,col:late>0?'var(--bad)':x.prev?'#5b8fd6':'#2f9e6e',when:[x.act&&x.end?'xong khoảng '+iso(x.end):'',x.b.dl?'hạn '+x.b.dl:''].filter(Boolean).join(' · ')}}
function gantt(p){if(!p.r.length)return'';
 const I=p.r.filter(x=>x.b.total>0).map(gInfo).sort((a,b)=>(b.late>0)-(a.late>0)||(a.dl?+a.dl:9e15)-(b.dl?+b.dl:9e15));
 const t=day(iso(new Date())),R=gRange(),start=day(first()),plus=n=>{const d=new Date(t);d.setDate(d.getDate()+n);return d};
 let from=R=='all'?new Date(Math.min(start,...I.filter(i=>i.x.act).map(i=>+i.st))):new Date(Math.max(start,plus(-14))),to;
 if(R=='all'){const ends=I.flatMap(i=>[i.x.end,i.dl]).filter(Boolean).map(Number);to=new Date(Math.max(...ends,+from+14*864e5))}
 else{to=new Date(from);to.setMonth(to.getMonth()+(+R))}
 const span=to-from,pc=d=>(d-from)/span*100,cl=v=>Math.max(0,Math.min(100,v)),inR=d=>d>=from&&d<=to;
 const step=R!='all'?1:span>4*365*864e5?12:span>365*864e5?3:1,ticks=[];
 for(let d=new Date(from.getFullYear(),from.getMonth()+1,1);d<to;d.setMonth(d.getMonth()+1)){if(d.getMonth()%step||pc(d)>95)continue;
  const lab=step==12?d.getFullYear():step==3?'Q'+(d.getMonth()/3+1)+'/'+String(d.getFullYear()).slice(2):(d.getMonth()+1)+'/'+String(d.getFullYear()).slice(2);
  ticks.push(`<span class="gk" style="left:${pc(d)}%">${lab}</span>`)}
 const seg=(a,b,col,p)=>{const l=cl(pc(a)),w=Math.max(.6,cl(pc(b))-l),box=(n,c)=>`<div class="${c}" style="left:${l}%;width:${n}%;background:${col}"></div>`;return b>from&&a<to?box(w,'gb gl')+(p>0?box(w*p,'gb gf'):''):''};
 const row=i=>{const x=i.x,head=`<div class="gn">${esc(x.b.name)} <span class="${i.late>0?'bad':'m'}">${i.tag}</span> <span class="m">· ${i.prog}${i.when?' · '+i.when:''}${x.end&&x.act&&i.st>to?' · nằm ngoài khung đang xem →':x.act&&x.end>to?' →':''}</span></div>`;
  let bar='';if(!x.act)bar='';else if(x.end){bar=seg(i.st,new Date(Math.max(x.end,+i.st+864e5)),i.col,i.p)}
  return`<div class="gr">${head}${x.act?`<div class="gt">${bar}${inR(t)?`<div class="gnow" style="left:${pc(t)}%"></div>`:''}${i.dl&&inR(i.dl)?`<div class="gd" style="left:${pc(i.dl)}%"></div>`:''}</div>`:''}</div>`};
 const card=i=>`<div class="gc"><div class="gn"><b>${esc(i.x.b.name)}</b> <span class="tag" style="background:${i.x.act?i.col:'#777'}">${i.tag}</span></div><div class="bar"><i style="width:${Math.round(i.p*100)}%"></i><b>${Math.round(i.p*100)}%</b></div><div class="m">${[i.prog,i.when].filter(Boolean).join(' · ')}</div></div>`;
 const groups=(fn,axis)=>[['run','Đang học'],['wait','Đang chờ'],['end','Đã xong']].map(([k,n])=>{const L=I.filter(i=>i.grp==k);if(!L.length)return'';
  const body=(k!='end'&&axis?axis:'')+L.map(fn).join('');
  return k=='run'?`<h3>${n} (${L.length})</h3>${body}`:`<details data-k="${k}" ${gOpen[k]?'open':''} ontoggle="gOpen['${k}']=this.open"><summary><b>${n} (${L.length})</b></summary>${body}</details>`}).join('');
 return`<h2>Dòng thời gian</h2><div class="gantt gwide"><div class="gsel">${[['3','3 tháng'],['12','1 năm'],['all','Tất cả']].map(([v,l])=>`<button class="${R==v?'on':''}" onclick="setRange('${v}')">${l}</button>`).join('')}</div>`
  +groups(row,`<div class="gax">${ticks.join('')}</div>`)
  +'<div class="m">Thanh nhạt là thời gian dự kiến, phần đậm là tỷ lệ đã học. Xanh lá kịp hạn, đỏ trễ, xanh dương chờ cuốn trước. Vạch cam nét đứt là hôm nay, vạch đen là deadline.</div></div>'
  +`<div class="gantt gnarrow">${groups(card)}</div>`}
function byGroup(p){if(!(S.groups||[]).length)return'';const rows=[...S.groups,''].map(g=>{const R=p.r.filter(x=>(x.b.g||'')==g);if(!R.length)return null;
 const tot=sum(R,x=>x.b.total*x.b.hpu*(ratio(x.b,'h')+ratio(x.b,'t')+ratio(x.b,'o'))),dn=tot-sum(R,x=>x.h),pc=Math.round(dn/tot*100),ends=R.filter(x=>x.act&&x.end).map(x=>+x.end),late=R.filter(x=>/Trễ/.test(x.st)).length;
 return[esc(g||'(chưa có nhóm)'),R.map(x=>esc(x.b.name)).join('<br>'),`<div class="bar"><i style="width:${pc}%"></i><b>${pc}%</b></div>`,f(sum(R,x=>x.h)),ends.length?iso(new Date(Math.max(...ends))):'xong',late?bad(late+' trễ'):'ổn']}).filter(Boolean);
 return'<h2>Theo nhóm</h2>'+tbl(['Nhóm','Gồm','Tiến độ (theo giờ)','Còn lại (giờ học)','Xong dự kiến','Trễ'],rows)}
function canFollow(b,o){if(o.id==b.id||S.books.some(x=>x!=b&&x.after==o.id))return false;for(let p=o,k=0;p&&k<50;p=book(p.after),k++)if(p.id==b.id)return false;return true}
function delBook(i){const b=S.books[i];if(!confirm('Xóa sách "'+b.name+'"? Nhật ký và tiến độ của sách này cũng mất.'))return;
 S.slots.forEach(x=>{if(x.b==b.id)x.b=''});S.books.forEach(x=>{if(x.after==b.id)x.after=b.after||''});S.log.forEach(l=>{if(l.b==b.id)l.x=1});Object.keys(S.ticks).forEach(k=>{if(k.startsWith(b.id+':'))S.ticks[k]=[0,Date.now()]});S.books.splice(i,1);save(1);draw()}
function ics(){const L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//planner//VI'],today=iso(new Date()),from=today;
 S.slots.forEach(s=>{const b=book(s.b);if(!b)return;const d=day(BS(b)>from?BS(b):from);while(D[d.getDay()]!=s.d)d.setDate(d.getDate()+1);
  const t=x=>iso(d).replace(/-/g,'')+'T'+x.replace(':','')+'00';
  L.push('BEGIN:VEVENT','UID:slot'+s.id+'@planner','DTSTAMP:'+new Date().toISOString().replace(/[-:]|\.\d+/g,''),'DTSTART:'+t(s.s),'DTEND:'+t(s.e),'RRULE:FREQ=WEEKLY',...Array.from({length:53},(_,i)=>plus(iso(d),i*7)).filter(x=>!freeParts(s,x).length).map(x=>'EXDATE:'+x.replace(/-/g,'')+'T'+s.s.replace(':','')+'00'),'SUMMARY:'+(kt(s)+b.name).replace(/[\\,;]/g,'\\$&'),'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Đến giờ học','TRIGGER:PT0M','END:VALARM','END:VEVENT')});
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([L.concat('END:VCALENDAR').join('\r\n')],{type:'text/calendar'}));a.download='planner.ics';a.click()}
migrate();S.books.forEach(b=>b.g??=SEED.books.find(x=>x.id==b.id)?.g||'');S.groups??=[...new Set(S.books.map(b=>b.g).filter(Boolean))];
const q={day:iso(new Date())},tbl=(h,r)=>`<div style="overflow-x:auto"><table><tr>${h.map(x=>`<th>${esc(x)}</th>`).join('')}</tr>${r.map(c=>`<tr>${c.map(x=>`<td>${x}</td>`).join('')}</tr>`).join('')}</table></div>`;
const wd=d=>D[day(d).getDay()],live=()=>S.log.filter(l=>!l.x),sum=(a,k)=>a.reduce((t,x)=>t+k(x),0),bad=t=>`<span class="bad">${t}</span>`,plus=(d,n)=>{const x=day(d);x.setDate(x.getDate()+n);return iso(x)};
const wrong=s=>{const b=book(s.b);return !!b&&!(ratio(b,kk(s))>0&&fits(b,kk(s),s))};
function split(p){return tbl(['Loại khung','Có (giờ học/tuần)','Còn phải làm (giờ học)'],POOLS.map(q=>[ICO[q]+' '+CAP[q],f(p.CP[q]),f(sum(p.r,x=>x.W[q]))]))+'<p class="m">Khung chọn nhiều loại được tính ở mỗi dòng, nhưng thực tế mỗi lúc chỉ làm một việc.</p>'}
function check(){const p=plan(1),need=x=>x.alloc/S.eff;
 return'<h2>Kiểm tra lịch (giờ lịch/tuần)</h2>'+tbl(['Sách','Cần xếp','Đã xếp','Kết luận','Sai khung'],p.r.map(x=>{const c=x.got-need(x);return[esc(x.b.name),f(need(x)),f(x.got),!x.act?'Xong':x.prev?'Chờ':!x.b.pri?'Tạm dừng':Math.abs(c)<=.25?'Vừa đủ':c<0?bad('Thiếu '+(-c).toFixed(1)+' giờ lịch'):'Dư '+c.toFixed(1)+' giờ lịch',S.slots.filter(s=>s.b==x.b.id&&wrong(s)).length]}))+`<p>Tổng khung ${f(sum(S.slots,hrs))} giờ lịch/tuần, cần xếp ${f(sum(p.r,need))}, chưa xếp sách ${f(sum(S.slots.filter(s=>!book(s.b)),hrs))}, ${S.slots.filter(wrong).length} khung sai.</p>${split(p)}<p class="m">Giờ lịch = giờ học thật ÷ ${S.eff}.</p>`}
function byDay(){return'<h2>Giờ lịch mỗi môn theo thứ</h2>'+tbl(['Sách',...D.slice(1),'CN'],[...S.books.map(b=>[esc(b.name),...[...D.slice(1),'CN'].map(d=>f(sum(S.slots.filter(s=>s.b==b.id&&s.d==d),hrs)))]),['Tổng',...[...D.slice(1),'CN'].map(d=>f(sum(S.slots.filter(s=>s.d==d),hrs)))]])}
function today(){return`<h2>Tiến độ theo ngày</h2>${inp('Ngày','date',q.day,"q.day=this.value;draw()")}`+tbl(['Sách','Giờ lịch','Mục tiêu','Đã học','Trạng thái'],S.books.map(b=>{const M=main(b),h=sum(daySlots(q.day).filter(s=>s.b==b.id&&kk(s)==M),hrs);if(!h||q.day<BS(b))return null;const t=sum(daySlots(q.day).filter(s=>s.b==b.id&&kk(s)==M),s=>hrs(s)/(HPU(bookOf(s))*rr(bookOf(s),M))),u=sum(live().filter(l=>l.b==b.id&&(l.k||'h')==M&&l.d==q.day),l=>l.u);return[esc(b.name),f(h),f(t)+' '+esc(b.unit),f(u),u>=t*.95?'✓ xong':u>0?'Một phần':bad('Chưa')]}).filter(Boolean))}
function miles(){const p=plan(),t=iso(new Date()),from=first(),F=+day(from),n=Math.min(60,Math.max(1,...p.r.map(x=>x.end?Math.ceil((x.end-F)/6048e5):0)));
 return'<h2>Mốc cần đạt cuối mỗi tuần</h2>'+tbl(['Tuần','Từ ngày',...p.r.map(x=>x.b.name)],Array.from({length:n},(_,i)=>[i+1,plus(from,i*7),...p.r.map(x=>{if(!x.left)return'✓';if(!x.end)return'-';const z=Math.min(1,(F+(i+1)*6048e5-x.from)/(x.end-x.from));return z<=0?'-':Math.min(x.b.total,Math.ceil(x.d+x.left*z-1e-9))})]))}
function total(){const p=plan(),t=iso(new Date()),from=first(),left=sum(p.r,x=>x.h),tg=S.target||'2027-12-01',n=left/Math.max((day(tg)-day(from))/6048e5,1/7),cmp=v=>v<=p.cap?'đủ, dư '+f(p.cap-v):bad('thiếu '+f(v-p.cap));
 return`<h2>Tổng kết (giờ học thật)</h2><p>Còn ${f(left)} giờ học. Mày có ${f(p.cap)} giờ học/tuần . Kịp mọi deadline cần ${f(p.need)} giờ học/tuần: ${p.need?cmp(p.need):'chưa có deadline'}.</p>${split(p)}${inp('Muốn xong tất cả trước ngày','date',tg,"set('target',this.value)")}<p>Cần ${f(n)} giờ học/tuần (${f(n/7)} giờ học/ngày): ${cmp(n)}.</p>`}
function addLog(){const g=id=>$(id).value;if(!g('ld'))return;S.log.push({id:Date.now(),d:g('ld'),b:+g('lb'),u:+g('lu')||0,h:tRead('lh'),k:g('lk')||'h'});save();draw()}
V['Kế hoạch']=()=>{const p=plan();return'<h2>Kế hoạch</h2>'+gantt(p)+byGroup(p)+'<h2>Từng sách</h2>'+p.r.map(x=>`<details class="row"><summary><b>${esc(x.b.name)}</b> <span class="${/Trễ|Chưa/.test(x.st)?'bad':''}">${x.st}</span><br><span class="m">${x.b.g?esc(x.b.g)+' · ':''}${f(x.d)}/${x.b.total} ${esc(x.b.unit)} (${Math.round(Math.min(1,x.d/x.b.total)*100)}%), còn ${f(x.left)} = ${f(x.h)} giờ học${x.P.t||x.P.o?' (lý thuyết '+f(x.P.h)+', thực hành '+f(x.P.t)+', ôn '+f(x.P.o)+')':''}.${x.b.pr>0||x.b.rv>0?' Đã thực hành '+f(kdone(x.b,'t'))+'/'+x.b.total+', ôn '+f(kdone(x.b,'o'))+'/'+x.b.total+'.':''} Phân bổ ${f(x.alloc)} giờ học/tuần (${f(x.alloc/S.eff)} giờ lịch), ${f(stu(x))} ${esc(x.b.unit)} /tuần. ${x.alloc&&x.end?'Cần '+f(x.h/x.alloc)+' tuần, xong '+iso(x.end)+'.':''} ${x.need?'Kịp deadline cần '+f(x.need)+' giờ học/tuần.':''}</span><div class="bar"><i style="width:${Math.round(Math.min(1,x.d/x.b.total)*100)}%"></i><b>${Math.round(Math.min(1,x.d/x.b.total)*100)}%</b></div></summary>${x.b.total>60?'<p class="m">Sách nhiều bài: ghi tiến độ bằng nút Xong ở màn Bây giờ hoặc tab Nhật ký.</p>':Array.from({length:x.b.total},(_,i)=>`<button class="u ${S.ticks[x.b.id+':'+(i+1)]?.[0]?'on':''}" onclick="tick('${x.b.id}:${i+1}')">${i+1}</button>`).join(' ')}</details>`).join('')+total()+miles()};
const now=V['Bây giờ'];V['Bây giờ']=()=>now()+today();
V['Nhật ký']=()=>{const p=plan(),L=live(),days=[...new Set(L.map(l=>l.d))].sort().reverse(),monday=d=>plus(d,-((day(d).getDay()+6)%7));
 const first=[monday(S.start),...L.map(l=>monday(l.d))].sort()[0],last=[monday(iso(new Date())),...L.map(l=>monday(l.d))].sort().pop(),weeks=[];for(let k=first;k<=last;k=plus(k,7))weeks.push(k);let acc=0;
 const rows=weeks.map(k=>{const W=L.filter(l=>monday(l.d)==k),h=sum(W,l=>l.h),past=plus(k,6)<iso(new Date());const cap=Math.max(0,p.cap-sum([0,1,2,3,4,5,6],i=>lostOn(plus(k,i)))*S.eff);if(past)acc+=h-cap;
  return[k,f(cap),f(h),cap?Math.round(h/cap*100)+'%':'',past?h>=cap-.01?'✓':bad('Thiếu'):'',past?f(acc):'',...p.r.map(x=>{const u=sum(W.filter(l=>l.b==x.b.id&&(l.k||'h')==main(x.b)),l=>l.u),t=stu(x);return past&&u<t*.9?bad(f(u)):f(u)})]}).reverse();
 return`<h2>Ghi nhật ký</h2><div class="row"><label>Ngày<input id="ld" type="date" value="${iso(new Date())}"></label><label>Sách<select id="lb">${S.books.map(b=>`<option value="${b.id}">${esc(b.name)}</option>`).join('')}</select></label><label>Số đơn vị<input id="lu" type="number" step="0.5"></label><label>Giờ học thật<span><input id="lh" type="number" step="any" min="0" style="width:80px"> ${tSel('lh')}</span></label><label>Loại<select id="lk"><option value="h">Lý thuyết</option><option value="t">Thực hành</option><option value="o">Ôn tập</option></select></label><button onclick="addLog()">Ghi</button></div>
 <h2>Theo ngày</h2>${days.map(d=>{const E=L.filter(l=>l.d==d),h=sum(E,l=>l.h),k=sum(daySlots(d),hrs);return`<details class="row"><summary>${d} (${wd(d)}): ${f(h)}/${f(k*S.eff)} giờ học ${h>=k*S.eff?'✓':bad('Thiếu')}</summary>${E.map(l=>`<div>${esc(book(l.b)?.name)}${l.k&&l.k!='h'?' ['+KL[l.k]+']':''}: ${l.u} đơn vị, ${l.h} giờ <button onclick="del(${l.id})">Xóa</button></div>`).join('')}</details>`}).join('')||'<p class="m">Chưa có mục nào. Ghi ở trên hoặc bấm Xong ở màn Bây giờ.</p>'}
 <h2>Theo tuần</h2>${tbl(['Tuần từ','Giờ học KH','Giờ học thực','% đạt','Kết quả','Chênh dồn',...p.r.map(x=>x.b.name+' (mục tiêu '+f(stu(x))+')')],rows)}`};
const khac=V['Khác'];V['Khác']=()=>khac().split('<h2>Nhật ký tuần')[0];
const sach=V['Sách'];V['Sách']=()=>sach()+'<h2>Nhóm (danh mục)</h2><div class="row">'+inp('Các nhóm, cách nhau bằng dấu phẩy','text',(S.groups||[]).join(', '),"setGroups(this.value)")+'</div><div class="row">'+(S.groups||[]).map((g,i)=>`<label>${esc(g)}<input type="color" value="${gcol({g})}" onchange="setColor(${i},this.value)" style="width:60px;height:36px;padding:2px"></label>`).join('')+'</div><p class="m">Chọn nhóm cho từng sách ở trên. Màu của nhóm hiện trên Lịch, Bây giờ và Sách.</p>';
function setColor(i,c){S.gc={...S.gc,[S.groups[i]]:c};save(1);draw()}
function setGroups(v){S.groups=[...new Set(v.split(',').map(x=>x.trim()).filter(Boolean))];S.books.forEach(b=>{if(b.g&&!S.groups.includes(b.g))b.g=''});save(1);draw()}
function MEAS(b){const M=main(b),L=S.log.filter(l=>!l.x&&l.b==b.id&&(l.k||'h')==M&&l.u>0&&l.h>0).slice(-10);return L.length>=5?L.reduce((a,l)=>a+l.h,0)/L.reduce((a,l)=>a+l.u,0)/rr(b,M):0}
function HPU(b){if(b.hpu>0)return b.hpu;const m=MEAS(b);if(m)return m;const M=main(b),L=S.log.filter(l=>!l.x&&l.b==b.id&&(l.k||'h')==M&&l.u>0&&l.h>0);return L.length?L.reduce((a,l)=>a+l.h,0)/L.reduce((a,l)=>a+l.u,0)/rr(b,M):2}
const hm=m=>String(m/60|0).padStart(2,'0')+':'+String(m%60).padStart(2,'0'),WEEK=[...D.slice(1),'CN'];
let brush='Sửa',paint='c',anchor=null;
function cellsOf(L){const c={};L.forEach(s=>{for(let m=mins(s.s);m<mins(s.e);m+=15)c[m]={t:s.t,b:s.b,k:s.k,bk:s.bk}});return c}
const cells=d=>cellsOf(S.slots.filter(s=>s.d==d));
const picked=new Set(),key=(d,m)=>d+'|'+m,rect=(a,b)=>{const out=[],i=WEEK.indexOf(a.d),j=WEEK.indexOf(b.d);for(let x=Math.min(i,j);x<=Math.max(i,j);x++)for(let m=Math.min(a.m,b.m);m<=Math.max(a.m,b.m);m+=15)out.push(key(WEEK[x],m));return out};
function applyCells(keys,mode){const by={};keys.forEach(k=>{const[d,m]=k.split('|');(by[d]??=[]).push(+m)});let id=Date.now();
 for(const[d,ms]of Object.entries(by)){const c=cells(d),old=S.slots.filter(s=>s.d==d),touched=new Set(ms);
  ms.forEach(k=>{if(mode=='Xóa')delete c[k];else{const t=typeof mode=='function'?mode(c[k]?.t||''):paint;if(!t)return;const v={t,b:c[k]?.b||'',k:c[k]?.k};fix(v);c[k]=v}});
  const out=[],used=new Set();Object.keys(c).map(Number).sort((a,b)=>a-b).forEach(k=>{const p=out[out.length-1],v=c[k],from=old.find(o=>mins(o.s)<=k&&k<mins(o.e)),src=touched.has(k)?'new':from?.id;
   if(p&&mins(p.e)==k&&p.src==src&&p.t==v.t&&p.b==v.b&&kk(p)==kk(v))p.e=hm(k+15);else{let oid=from&&!used.has(from.id)?from.id:++id;used.add(oid);const o={id:oid,d,s:hm(k),e:hm(k+15),t:v.t,b:v.b,src};if(v.k)o.k=v.k;out.push(o)}});
  out.forEach(o=>delete o.src);S.slots=S.slots.filter(s=>s.d!=d).concat(out)}
 picked.clear();anchor=pick=pickPast=pickLock=null;save(1);draw()}
function tap(d,m){if(!anchor){anchor={d,m};return draw()}applyCells(rect(anchor,{d,m}),brush)}
function warn(){return warn0()+shortage()}
function warn0(){const p=plan(),left=sum(p.r,x=>x.h);
 const late=p.r.filter(x=>x.act&&x.b.dl&&x.b.pri&&(!x.end||x.end>day(x.b.dl))),est=p.r.filter(x=>x.act&&!(S.books.find(b=>b.id==x.b.id).hpu>0)),run=p.r.filter(x=>x.act&&x.b.pri),stuck=run.filter(x=>!x.end),nw=S.slots.filter(wrong).length,wait=S.books.filter(b=>b.total>0&&!started(b)),none=p.r.filter(x=>x.act&&x.b.pri&&!x.prev&&started(x.b)&&!S.slots.some(s=>s.b==x.b.id));
 return`<div class="row" style="display:block"><b>${!left?'Đã xong hết':!p.cap?'Chưa có khung giờ học':stuck.length?'Chưa đủ loại khung để xong tất cả':!run.length?'Mọi sách đang tạm dừng':'Xong tất cả khoảng '+iso(new Date(Math.max(...run.map(x=>+x.end))))}</b>${nw?`<div class="bad">${nw} khung trên Lịch đang sai loại. Vào Lịch bấm Tự xếp sách.</div>`:''}${none.map(x=>`<div class="bad">${esc(x.b.name)} chưa có khung trên Lịch. Bấm Tự xếp sách.</div>`).join('')}${wait.map(b=>`<div class="m">${esc(b.name)} bắt đầu từ ${BS(b)}.</div>`).join('')}${stuck.map(x=>`<div class="bad">${esc(x.b.name)}: ${x.st}</div>`).join('')}${late.filter(x=>x.end).map(x=>`<div class="bad">Không kịp: ${esc(x.b.name)} (hạn ${x.b.dl}), dự kiến xong ${iso(x.end)}.</div>`).join('')}${!late.length&&p.r.some(x=>x.need)?'<div>Kịp mọi deadline.</div>':''}${est.length?`<div class="m">${est.length} sách đang dùng giờ/đơn vị tự ước (từ nhật ký, chưa có thì 2 giờ).</div>`:''}</div>`}
const k0=V['Kế hoạch'];V['Kế hoạch']=()=>warn()+k0();

let pick=null,pickPast=null;
const weekDate=d=>plus(iso(new Date()),wkOff*7-((new Date().getDay()+6)%7)+WEEK.indexOf(d));
function pastPanel(){const P=pickPast;if(!P||P.wk!=wkOff||brush!='Sửa')return'';const s=daySlots(P.d).find(x=>x.id==P.id);if(!s||!bookOf(s))return'';
 const txt=forecast(plus(P.d,-WEEK.indexOf(P.w)))[P.d+'|'+s.id]||'',done_=logsOf(P.d,s).length>0,late=done_?openEdit==P.d+'|'+s.id?editBox(P.d,s):'':P.d>=BS(bookOf(s))?entry(P.d,s):'',now_=S.slots.find(x=>x.d==P.w&&x.s<s.e&&s.s<x.e);
 return`<div class="row ed">${late||`<span style="flex-basis:100%"><b>${P.w} ${s.s}–${s.e}</b> ${esc(bookOf(s).name)}<br><span class="m">${esc(txt)}</span></span>`}${done_&&!late?editBtn(P.d,s):''}${now_?`<button onclick="pick=${now_.id};pickPast=null;draw()">Sửa lịch từ nay</button>`:''}<button onclick="pickPast=null;draw()">Đóng</button></div>`}
const tap0=tap;tap=(d,m)=>{pickPast=pickLock=null;if(brush!='Sửa'){pick=null;return tap0(d,m)}
 const on=weekDate(d),was=slotsOn(on).find(s=>m>=mins(s.s)&&m<mins(s.e));const got=was&&logsOf(on,was).length>0;if(was?.lk&&!ended(on,was)&&!got){pick=null;pickLock={id:was.lk,wk:wkOff};return draw()}openEdit=null;if(was&&bookOf(was)&&(ended(on,was)||got)&&daySlots(on).some(x=>x.id==was.id)){pick=null;pickPast={w:d,d:on,id:was.id,wk:wkOff};return draw()}pick=S.slots.find(s=>s.d==d&&m>=mins(s.s)&&m<mins(s.e))?.id??null;draw()};
const addCap=(t,q)=>POOLS.filter(x=>x==q?!t.includes(q):t.includes(x)).join('')||t;
function setCap(i,q){const s=S.slots[i];s.t=addCap(s.t,q);fix(s);save(1);draw()}
const capBtns=(t,on)=>POOLS.map(q=>`<button class="cap ${t.includes(q)?'sel':''}" onclick="${on(q)}">${t.includes(q)?'✓ ':''}${ICO[q]} ${CAP[q]}</button>`).join(' ');
function edit(){const i=S.slots.findIndex(s=>s.id==pick),s=S.slots[i];if(!s)return'';const u=`upd('slots',${i},`;
 const day_=weekDate(s.d),gone=ended(day_,s),exp=gone?'Đang sửa lịch từ bây giờ trở đi, quá khứ giữ nguyên.':forecast(plus(day_,-WEEK.indexOf(s.d)))[day_+'|'+s.id];
 return`<div class="row ed">${exp?`<span class="m" style="flex-basis:100%">${esc(exp)}</span>`:''}<b>${s.d}</b><input type="time" step="900" value="${s.s}" onchange="${u}'s',this.value)"><input type="time" step="900" value="${s.e}" onchange="${u}'e',this.value)">${capBtns(s.t,q=>`setCap(${i},'${q}')`)}${sel(s.b,[['','(chưa xếp sách)'],...S.books.map(x=>[x.id,x.name])],u+"'b',this.value)")}${sel(kk(s),['h','t','o'].filter(k=>!book(s.b)||ratio(book(s.b),k)>0).map(k=>[k,KL[k]]),u+"'k',this.value)")}${wrong(s)?bad('Sai khung: việc này cần '+dev(book(s.b),kk(s))):''}<button onclick="S.slots.splice(${i},1);pick=null;save(1);draw()">Xóa</button><button onclick="pick=null;draw()">Đóng</button>${lockForm(s)}</div>`}
function grid(){const TD=wkOff?'':D[new Date().getDay()],nw=new Date().getHours()*60+new Date().getMinutes(),m0=Math.floor(nw/15)*15,X=(nw%15)/15*100,mon=plus(iso(new Date()),wkOff*7-((new Date().getDay()+6)%7)),col_=WEEK.map((d,i)=>slotsOn(plus(mon,i))),all=col_.map(cellsOf),offAt=(i,m)=>offsOn(plus(mon,i)).find(o=>m2(o.s)<m+15&&m2(o.e)>m),FC=forecast(mon);let rows='';
 for(let m=300;m<1440;m+=15)rows+=`<tr><th>${m%60?'':hm(m)}</th>${WEEK.map((d,i)=>{const v=all[i][m],s=col_[i].find(x=>mins(x.s)==m),b=v&&bookOf(v),col=b&&gcol(b);
  const o=v&&col_[i].find(x=>m>=mins(x.s)&&m<mins(x.e)),ob=o&&bookOf(o),tip=o?`${d} ${o.s}–${o.e}\n${ob?KL[FC.real[plus(mon,i)+'|'+o.id]||kk(o)]+': '+ob.name:'(trống)'}${FC[plus(mon,i)+'|'+o.id]?'\n'+FC[plus(mon,i)+'|'+o.id]:''}\nKhung: ${[...o.t].map(q=>CAP[q]).join(', ')}${wrong(o)?'\nSAI KHUNG: cần '+dev(ob,kk(o)):''}`:'',n=s?Math.round(hrs(s)*4):0,of=offAt(i,m),ofTip=of?`NGHỈ ${offLabel(of)}${of.note?': '+of.note:''}\n`:'';
  return`<td data-d="${d}" data-m="${m}" title="${esc(ofTip+tip)}" class="c ${of?'off':''} ${d==TD?'tdc':''} ${v&&!b?'av':''} ${picked.has(key(d,m))?'pk':''} ${anchor&&anchor.d==d&&anchor.m==m?'an':''}" ${b?`style="background:${col};border-top-color:${col};border-bottom-color:${col}"`:''} onclick="tap('${d}',${m})">${m==m0&&!wkOff?`<i class="nl" style="top:${X}%"></i>`:''}${of&&(m==300||!offAt(i,m-15))?'<i class="ol">Nghỉ</i>':''}${s?`<div class="nm ${n==1?'one':''} ${s.id==pick?'an':''} ${wrong(s)?'wr':''}" style="height:${n*23-2}px;color:${b?ink(col):'inherit'}">${n==1?'':icons(s.t)+'<br>'}${s.lk?'🔒 ':''}${s.b&&bookOf(s)?'['+KS[FC.real[plus(mon,i)+'|'+s.id]||kk(s)]+'] ':''}${esc(bookOf(s)?.name||'(trống)')}</div>`:''}</td>`}).join('')}</tr>`;
 const hint=brush=='Sửa'?'Bấm vào một khung để sửa (khung đã qua: xem hoặc ghi bù). Kéo chuột hoặc Ctrl+bấm để chọn nhiều ô. Sửa lịch không đổi các ngày đã qua. Khung 🔒 phải mở khóa mới sửa được.':brush=='Tô'?'Chọn 1, 2 hoặc cả 3 loại, rồi kéo chuột qua vùng cần tô (điện thoại: chạm ô đầu rồi ô cuối, được nhiều ngày).':'Kéo chuột qua vùng cần xóa (điện thoại: chạm ô đầu rồi ô cuối).';
 return`<h2>Lịch tuần</h2><p><button onclick="wkOff--;draw()">‹ Tuần trước</button> <button onclick="wkOff=0;draw()">Tuần này</button> <button onclick="wkOff++;draw()">Tuần sau ›</button> <span class="m">${plus(mon,0).split('-').reverse().join('/')} – ${plus(mon,6).split('-').reverse().join('/')}. Khung giờ lặp mỗi tuần, sửa ở tuần nào cũng áp dụng cho mọi tuần.</span></p><p>${['Sửa','Tô','Xóa'].map(t=>`<button class="${brush==t?'an':''}" onclick="brush='${t}';anchor=pick=pickPast=pickLock=null;picked.clear();draw()">${t}</button>`).join(' ')} <button onclick="auto()">Tự xếp sách</button></p>${brush=='Tô'?`<p>${capBtns(paint,q=>`paint=addCap(paint,'${q}');draw()`)}</p>`:''}<p class="m">${hint}<br>${POOLS.map(q=>ICO[q]+' '+CAP[q]).join(' · ')}${(S.groups||[]).length?'<br>'+S.groups.map(g=>dot({g})+esc(g)).join(' &nbsp; '):''}</p><table class="g"><tr><th></th>${WEEK.map((d,i)=>`<th class="${d==TD?'tdh':''}">${d} ${plus(mon,i).slice(8)}/${plus(mon,i).slice(5,7)}<br>${f(Object.keys(all[i]).length/4)}h</th>`).join('')}</tr>${rows}</table>${offPanel()}${picked.size?selBar():pickLock?lockPanel():pickPast?pastPanel():edit()}`}
let wkOff=0;const OFF={day:['Cả ngày','00:00','24:00'],am:['Sáng (trước 12:00)','00:00','12:00'],pm:['Chiều (12:00–18:00)','12:00','18:00'],eve:['Tối (sau 18:00)','18:00','24:00'],own:['Tự nhập giờ']},offForm={from:'',to:'',kind:'day',s:'13:00',e:'15:00',note:''};
const offLabel=o=>Object.values(OFF).find(v=>v[1]==o.s&&v[2]==o.e)?.[0].toLowerCase()||o.s+'–'+o.e,vn=d=>d.split('-').reverse().join('/');
function addOff(){const from=offForm.from,to=offForm.to||from,[,s,e]=offForm.kind=='own'?['',offForm.s,offForm.e]:OFF[offForm.kind];if(!from)return alert('Chọn ngày nghỉ trước');if(to<from)return alert('Ngày kết thúc đang trước ngày bắt đầu');if(!(e>s))return alert('Giờ kết thúc phải sau giờ bắt đầu');
 (S.offs??=[]).push({id:Date.now(),from,to,s,e,note:offForm.note.trim()});Object.assign(offForm,{from:'',to:'',note:''});save();draw()}
function delOff(id){S.offs.find(o=>o.id==id).x=1;save();draw()}
function offPanel(){const L=(S.offs||[]).filter(o=>!o.x).sort((a,b)=>b.from.localeCompare(a.from)),F=(l,k,t)=>`<label>${l}<input type="${t}" value="${esc(offForm[k])}" onchange="offForm.${k}=this.value"></label>`;
 return`<h2>Ngày nghỉ</h2><div class="row">${F('Từ ngày','from','date')}${F('Đến ngày (trống = 1 ngày)','to','date')}<label>Nghỉ lúc${sel(offForm.kind,Object.entries(OFF).map(([k,v])=>[k,v[0]]),'offForm.kind=this.value;draw()')}</label>${offForm.kind=='own'?F('Từ giờ','s','time')+F('Đến giờ','e','time'):''}${F('Ghi chú','note','text')}<button onclick="addOff()">Thêm ngày nghỉ</button></div>${L.map(o=>`<div class="row">${vn(o.from)}${o.to!=o.from?' – '+vn(o.to):''}, ${offLabel(o)}${o.note?': '+esc(o.note):''} <button onclick="delOff(${o.id})">Xóa</button></div>`).join('')||'<p class="m">Chưa có ngày nghỉ nào.</p>'}`}
function pickedTypes(){const by={};return[...picked].map(k=>{const[d,m]=k.split('|');return(by[d]??=cells(d))[m]?.t||''})}
function selCap(q){const all=pickedTypes().every(t=>t.includes(q)),keys=[...picked];
 applyCells(keys,t=>all?POOLS.filter(x=>x!=q&&t.includes(x)).join('')||t:POOLS.filter(x=>x==q||t.includes(x)).join(''));keys.forEach(k=>picked.add(k));draw()}
function selBar(){const T=pickedTypes(),none=T.filter(t=>!t).length;
 return`<div class="row ed"><b>Đã chọn ${picked.size} ô (${f(picked.size/4)} giờ)${none?', trong đó '+none+' ô chưa có khung':''}</b>${POOLS.map(q=>{const n=T.filter(t=>t.includes(q)).length;return`<button class="cap ${n==T.length?'sel':''}" onclick="selCap('${q}')">${n==T.length?'✓ ':''}${ICO[q]} ${CAP[q]}${n&&n<T.length?' (có ở '+n+'/'+T.length+' ô)':''}</button>`}).join(' ')}<button onclick="applyCells([...picked],'Xóa')">Xóa</button><button onclick="picked.clear();draw()">Bỏ chọn</button><span class="m" style="flex-basis:100%">Bấm một loại để thêm cho mọi ô đã chọn, bấm lần nữa để bỏ.</span></div>`}
let drag=null,mute=false;
function mouseSelect(){const cell=e=>e.target.closest?.('td[data-d]'),at=td=>({d:td.dataset.d,m:+td.dataset.m}),show=()=>{const now=new Set([...drag.base,...rect(drag.a,drag.b)]);document.querySelectorAll('td[data-d]').forEach(td=>td.classList.toggle('pk',now.has(key(td.dataset.d,+td.dataset.m))))};
 addEventListener('pointerdown',e=>{mute=false;const td=cell(e);if(!td||e.pointerType!='mouse'||e.button)return;e.preventDefault();const add=e.ctrlKey||e.metaKey;drag={a:at(td),b:at(td),add,moved:false,base:add?[...picked]:[]}});
 addEventListener('pointerover',e=>{const td=drag&&cell(e);if(!td)return;const b=at(td);if(!drag.moved&&b.d==drag.a.d&&b.m==drag.a.m)return;drag.moved=true;drag.b=b;show()});
 addEventListener('pointerup',()=>{const g=drag;drag=null;if(!g)return;const r=rect(g.a,g.b);
  if(g.add){mute=true;anchor=pick=pickPast=pickLock=null;if(!g.moved&&picked.has(r[0]))picked.delete(r[0]);else r.forEach(k=>picked.add(k));draw()}
  else if(g.moved){mute=true;anchor=pick=pickPast=pickLock=null;picked.clear();if(brush=='Sửa'){r.forEach(k=>picked.add(k));draw()}else applyCells(r,brush)}
  else if(picked.size){picked.clear();draw()}});
 addEventListener('click',e=>{if(mute&&cell(e)){e.stopPropagation();e.preventDefault()}mute=false},true);
 addEventListener('keydown',e=>{if(e.key=='Escape'&&(picked.size||anchor)){picked.clear();anchor=null;draw()}})}
V['Lịch']=()=>grid()+check()+byDay();
// ---- arranging books on the calendar
const minU=b=>Math.max(1,Math.ceil((+b.mn||30)/15)),minMin=b=>minU(b)*15;
// hours typed per day that cannot even fill one minimum block
const tooLow=b=>b.hu=='d'&&asked(b)>0&&+b.hw/S.eff*60<minMin(b)-.5;
// hours typed per week only fill this many days
const maxDays=(b,n)=>b.hu!='d'&&asked(b)>0?Math.min(n,Math.floor(asked(b)/S.eff*60/minMin(b)+.05)):n;
const fitsT=(b,kinds,t)=>kinds.some(k=>fits(b,k,{t}));
const liveLocks=(st,d)=>(st.locks||[]).filter(l=>!l.x&&l.from<=d&&(!l.to||d<=l.to)&&st.books.some(b=>b.id==l.b));
// calendar of state st (current or remembered) on date d: the arrangement of that period, locked blocks on top
function resolved(st,d){const w=D[day(d).getDay()],arr=(st.alt||[]).find(p=>d>=p.from&&d<=p.to)?.slots??st.slots;let L=arr.filter(s=>s.d==w);
 liveLocks(st,d).filter(l=>l.d==w).forEach(l=>{L=L.flatMap(s=>{if(!(s.s<l.e&&l.s<s.e))return[s];const o=[];if(s.s<l.s)o.push({...s,id:s.id+.1,e:l.s});if(s.e>l.e)o.push({...s,id:s.id+.2,s:l.e});return o});
  const n={id:l.sid,d:w,t:l.t,s:l.s,e:l.e,b:l.b,lk:l.id};if(l.k!='h')n.k=l.k;L.push(n)});
 return L.sort((a,b)=>a.s<b.s?-1:a.s>b.s?1:0)}
// one week: every book every day in one block of at least its minimum, then grow the blocks into the free time
// a few ways of filling the week; keep the one that serves the books most evenly
function arrange(locks,tpl){let best=null;for(const bonus of[.15,0,.5,-.25])for(const seg of[0,1,-1]){const r=arrange1(locks,tpl,bonus,seg);if(!best||r.cost<best.cost-1e-9)best=r}return best.out}
function arrange1(locks,tpl,bonus,seg){const P=plan(1).r.filter(x=>x.act&&!x.prev&&+x.b.pri&&x.b.total>0);
 const books=P.map(x=>{const kinds=['o','h','t'].filter(k=>x.P[k]>0),want={},used={};kinds.forEach(k=>{const q=pool(x.b,k);want[k]=x.W[q]?x.A[q]/S.eff*4*x.P[k]/x.W[q]:0;used[k]=0});
   return{b:x.b,id:x.b.id,pri:+x.b.pri,mn:minU(x.b),kinds,want,used,U:sum(kinds,k=>want[k]),low:tooLow(x.b),pf:Object.fromEntries(kinds.map(k=>[k,prefOf(x.b,k)]))}}).filter(B=>B.kinds.length).sort((a,b)=>b.pri-a.pri||(a.b.dl||'9').localeCompare(b.b.dl||'9'));
 const byId=new Map(books.map(B=>[B.id,B]));
 // the week as 15 minute cells
 const days=WEEK.map(d=>{const c={};tpl.filter(s=>s.d==d).forEach(s=>{for(let m=mins(s.s);m<mins(s.e);m+=15)c[m]={d,m,t:s.t,sid:s.id,own:0}});
   locks.filter(l=>l.d==d).forEach(l=>{for(let m=mins(l.s);m<mins(l.e);m+=15)c[m]={d,m,t:l.t,sid:l.sid,own:l.b,k:l.k,lk:l.id}});
   const runs=[];Object.values(c).sort((a,b)=>a.m-b.m).forEach(u=>{const r=runs[runs.length-1];if(r&&r[r.length-1].m+15==u.m)r.push(u);else runs.push([u])});
   return{d,runs,all:runs.flat()}}).filter(D_=>D_.all.length);
 const n=days.length,here=(D_,B)=>D_.all.filter(u=>u.own==B.id).length,nDays=B=>days.filter(D_=>here(D_,B)).length;
 books.forEach(B=>{B.max=maxDays(B.b,n);B.target=B.U/Math.max(1,B.max)});
 const fit=(B,u)=>fitsT(B.b,B.kinds,u.t),inPf=(B,u)=>B.kinds.some(k=>{const p=B.pf[k];return p&&inDays(p,u.d)&&u.m>=p.a-15&&u.m+15<=p.z+15&&fits(B.b,k,{t:u.t})});
 // free fitting stretches of a run
 const gaps=(run,ok)=>{const out=[];let g=[];run.forEach(u=>{if(!u.own&&ok(u))g.push(u);else{if(g.length)out.push(g);g=[]}});if(g.length)out.push(g);return out};
 // step 1: the minimum block of as many books as possible, each day
 [...days].sort((a,b)=>b.all.length-a.all.length).forEach(D_=>{const list=books.filter(B=>!B.low&&!here(D_,B)&&nDays(B)<B.max&&B.max>0),room=B=>D_.all.filter(u=>!u.own&&fit(B,u)).length;
  list.sort((a,b)=>(a.max<n)-(b.max<n)||room(a)-room(b)||b.pri-a.pri);
  let best={score:-1,pick:[]},nodes=0;const cur=[];
  const go=(i,score)=>{if(++nodes>30000)return;if(i==list.length){if(score>best.score)best={score,pick:cur.map(x=>({...x}))};return}
   if(score+(list.length-i)*1100<=best.score)return;const B=list[i];
   D_.runs.forEach(run=>gaps(run,u=>fit(B,u)).forEach(g=>{if(g.length<B.mn)return;const at=new Set([0,g.length-B.mn]),w=g.findIndex(u=>inPf(B,u));if(w>=0)at.add(Math.min(w,g.length-B.mn));
     at.forEach(j=>{const cells=g.slice(j,j+B.mn);cells.forEach(u=>u.own=B.id);cur.push({B,cells});
       go(i+1,score+1000+B.pri*10+cells.filter(u=>inPf(B,u)).length*5-(cells.some(u=>u.t.includes('t'))&&!B.kinds.includes('t')?3:0)+(g.length>=B.mn*2?seg*2:0));cur.pop();cells.forEach(u=>u.own=0)})}));
   go(i+1,score)};
  go(0,0);best.pick.forEach(x=>x.cells.forEach(u=>u.own=x.B.id))});
 // step 2: give the remaining time to whoever is furthest below its daily share, next to its own block when possible
 const key_=(D_,B,add,u)=>(here(D_,B)+add)/Math.max(.5,B.target)-B.pri*1e-3-(u.t.includes('t')&&B.kinds.includes('t')&&B.want.t>0?.5:0)-(inPf(B,u)?.05:0);
 for(let guard=0;guard<2000;guard++){let best=null;const offer=(k,cells,B)=>{if(!best||k<best.k-1e-9)best={k,cells,B}};
  days.forEach(D_=>D_.runs.forEach(run=>{run.forEach((u,i)=>{if(u.own)return;[run[i-1],run[i+1]].forEach(v=>{const B=v&&byId.get(v.own);if(B&&!B.low&&fit(B,u))offer(key_(D_,B,1,u),[u],B)})});
    books.forEach(B=>{if(B.low||run.some(u=>u.own==B.id)||!here(D_,B)&&nDays(B)>=B.max)return;gaps(run,u=>fit(B,u)).forEach(g=>{if(g.length>=B.mn)offer(key_(D_,B,1,g[0])+bonus,g.slice(0,B.mn),B)})})}));
  if(!best)break;best.cells.forEach(u=>u.own=best.B.id)}
 // step 3: stretches shorter than every minimum still get a book (reported in the warning box)
 days.forEach(D_=>D_.runs.forEach(run=>gaps(run,()=>true).forEach(g=>{const L=books.filter(B=>!B.low&&!run.some(u=>u.own==B.id)&&g.every(u=>fit(B,u)));
   const B=L.sort((a,b)=>(a.mn>g.length)-(b.mn>g.length)||key_(D_,a,g.length,g[0])-key_(D_,b,g.length,g[0]))[0];if(B)g.forEach(u=>u.own=B.id)})));
 // kinds of work inside each block: review, then theory, then practice
 const blocks=[];days.forEach(D_=>D_.runs.forEach(run=>run.forEach(u=>{if(!u.own||u.lk){if(u.lk&&byId.get(u.own))byId.get(u.own).used[u.k]++;return}const x=blocks[blocks.length-1];if(x&&x.B.id==u.own&&x.c[x.c.length-1].m+15==u.m&&x.c[0].d==u.d)x.c.push(u);else blocks.push({B:byId.get(u.own),c:[u]})})));
 const choices=x=>x.B.kinds.filter(k=>x.c.some(u=>fits(x.B.b,k,{t:u.t}))).length;
 [...blocks].sort((a,b)=>choices(a)-choices(b)).forEach(x=>{const B=x.B,left=k=>B.want[k]-B.used[k];let k=null;
  x.c.forEach(u=>{const ok=B.kinds.filter(k=>fits(B.b,k,{t:u.t}));if(!k||!ok.includes(k)||left(k)<=0)k=ok.includes('t')&&left('t')>0?'t':ok.sort((a,b)=>left(b)-left(a))[0];u.k=k;B.used[k]++});
  const all=x.c.every(u=>u.t==x.c[0].t);if(all){const rank={o:0,h:1,t:2},ks=x.c.map(u=>u.k).sort((a,b)=>rank[a]-rank[b]);x.c.forEach((u,i)=>u.k=ks[i])}});
 let id=Math.max(Date.now(),...tpl.map(s=>Math.ceil(s.id)))+1;const seen=new Set(locks.map(l=>l.sid)),out=[];
 days.forEach(D_=>{let p=null;D_.all.forEach(u=>{const b=u.own||'',k=b?u.k||'h':'h';if(p&&p.end==u.m&&p.o.b==b&&kk(p.o)==k&&p.o.t==u.t&&p.lk==u.lk){p.end+=15;p.o.e=hm(p.end);return}
   const sid=u.lk?u.sid:seen.has(u.sid)?++id:u.sid;seen.add(sid);const o={id:sid,d:D_.d,t:u.t,s:hm(u.m),e:hm(u.m+15),b};if(k!='h')o.k=k;out.push(o);p={o,end:u.m+15,lk:u.lk}})});
 // lower is better: days without a book, blocks that are too short, then how far books are from their share
 let cost=0;books.forEach(B=>{if(B.low)return;cost+=1000*Math.max(0,Math.min(B.max,n)-nDays(B))*B.pri;if(B.U>0){const got=sum(days,D_=>here(D_,B));cost+=10*B.pri*Math.max(0,1-got/B.U)**2}
  days.forEach(D_=>D_.runs.forEach(run=>{let len=0;run.forEach((u,i)=>{if(u.own==B.id){len++;if(!run[i+1]||run[i+1].own!=B.id){if(len<B.mn)cost+=1;len=0}}})}))});
 return{out,cost}}
let autoing=false;
auto=function(){if(!confirm('Xếp lại sách cho toàn bộ lịch tuần? Khung đã khóa được giữ nguyên.'))return;
 const today=iso(new Date()),L=(S.locks||[]).filter(l=>!l.x&&(!l.to||l.to>=today)&&book(l.b)),forever=L.filter(l=>l.from<=today&&!l.to),ranged=L.filter(l=>!forever.includes(l)),tpl=S.slots.map(s=>({...s}));
 const pts=[...new Set(ranged.flatMap(l=>[l.from>today?l.from:today,...(l.to?[plus(l.to,1)]:[])]))].sort(),alt=[];
 pts.forEach((a,i)=>{const act=ranged.filter(l=>l.from<=a&&(!l.to||l.to>=a));if(act.length)alt.push({from:a,to:pts[i+1]?plus(pts[i+1],-1):'9999-12-31',slots:arrange([...forever,...act],tpl)})});
 S.slots=arrange(forever,tpl);S.alt=alt;pick=pickPast=pickLock=null;picked.clear();autoing=true;try{save(1)}finally{autoing=false}draw()};
// a change made by hand to the weekly calendar also goes into the calendars of locked periods
function syncAlt(oldSlots){if(autoing||!S.alt?.length)return;WEEK.forEach(d=>{const a=cellsOf(oldSlots.filter(s=>s.d==d)),b=cellsOf(S.slots.filter(s=>s.d==d)),sig=v=>v?[v.t,v.b,v.k||'h'].join():'',ch=[...new Set([...Object.keys(a),...Object.keys(b)])].filter(m=>sig(a[m])!=sig(b[m]));if(!ch.length)return;
  S.alt.forEach(p=>{const c=cellsOf(p.slots.filter(s=>s.d==d));ch.forEach(m=>b[m]?c[m]=b[m]:delete c[m]);let id=Date.now()+Math.floor(Math.random()*1e5),o=null;const out=[];
   Object.keys(c).map(Number).sort((x,y)=>x-y).forEach(m=>{const v=c[m];if(o&&mins(o.e)==m&&o.t==v.t&&o.b==v.b&&kk(o)==(v.k||'h'))o.e=hm(m+15);else{o={id:++id,d,t:v.t,s:hm(m),e:hm(m+15),b:v.b};if(v.k)o.k=v.k;out.push(o)}});
   p.slots=p.slots.filter(s=>s.d!=d).concat(out)})})}
// what needs the user's attention in the calendar of the coming 7 days
function shortage(){const today=iso(new Date()),week=[0,1,2,3,4,5,6].map(i=>{const d=plus(today,i);return{w:D[day(d).getDay()],L:resolved(S,d)}}).filter(x=>x.L.length).sort((a,b)=>WEEK.indexOf(a.w)-WEEK.indexOf(b.w));
 const act=plan(1).r.filter(x=>x.act&&!x.prev&&+x.b.pri&&x.b.total>0).map(x=>({b:x.b,kinds:['o','h','t'].filter(k=>x.P[k]>0)}));if(!act.length||!week.length)return'';
 const rows=[],cap=sum(S.slots,hrs)*S.eff,typed=act.map(x=>x.b).filter(asked),total=sum(typed,asked);
 act.forEach(({b,kinds})=>{const name='<b>'+esc(b.name)+'</b>',mn=minMin(b);
  if(tooLow(b)){rows.push(`${name}: không xếp. Bạn đặt ${Math.round(+b.hw/S.eff*60)} phút lịch/ngày (${f(+b.hw)} giờ học thật), thấp hơn khung tối thiểu ${mn} phút. Tăng giờ học thật hoặc giảm khung tối thiểu.`);return}
  const max=maxDays(b,week.length),present=week.filter(x=>x.L.some(s=>s.b==b.id)).length,miss={};
  week.filter(x=>!x.L.some(s=>s.b==b.id)).forEach(x=>{const cells=cellsOf(x.L),ms=Object.keys(cells).map(Number).sort((p,q)=>p-q),ok=ms.filter(m=>fitsT(b,kinds,cells[m].t));let run=0,long=0,prev=null;ok.forEach(m=>{run=prev==m-15?run+1:1;prev=m;long=Math.max(long,run)});
   const why=max<week.length&&present>=max?`đặt ${f(asked(b))} giờ/tuần chỉ đủ ${max} ngày với khung ${mn} phút`:!ok.length?'ngày đó không có khung nào hợp (cần '+[...new Set(kinds.map(k=>CAP[pool(b,k)]))].join(' hoặc ')+')':long*15<mn?`không có khoảng liền nào hợp đủ ${mn} phút`:ok.some(m=>!cells[m].b)?'còn chỗ trống, bấm Tự xếp sách':'các sách khác đã chiếm hết chỗ hợp (mỗi cuốn giữ mức tối thiểu hoặc khung đã khóa); giảm khung tối thiểu, thêm khung, hoặc bấm Tự xếp sách nếu bạn vừa sửa';
   (miss[why]??=[]).push(x.w)});
  Object.entries(miss).forEach(([why,ds])=>rows.push(`${name} vắng <b>${ds.join(', ')}</b>: ${why}.`));
  const short=[];week.forEach(x=>{let p=null;const B=[];x.L.filter(s=>s.b==b.id).forEach(s=>{if(p&&p.e==s.s){p.e=s.e;p.lk=p.lk||s.lk}else B.push(p={s:s.s,e:s.e,lk:s.lk})});B.forEach(q=>{const len=mins(q.e)-mins(q.s);if(len<mn&&!q.lk)short.push(`${x.w} ${q.s} (${len} phút)`)})});
  if(short.length)rows.push(`${name} có khung ngắn hơn ${mn} phút vì chỗ trống đó quá ngắn: ${short.join(', ')}.`)});
 plan().r.filter(x=>x.act&&+x.b.pri&&x.b.total>0&&(x.prev||!started(x.b))).forEach(x=>rows.push(`<b>${esc(x.b.name)}</b> chưa xếp ngày nào: ${x.prev?'đang chờ học xong '+esc(x.prev.b.name)+' (ô "Học sau cuốn")':'đến '+dm(BS(x.b))+' mới bắt đầu'}.`));
 typed.forEach(b=>{if(tooLow(b))return;const got=sum(week.flatMap(x=>x.L).filter(s=>s.b==b.id),hrs)*S.eff;if(got<asked(b)-.25){const d=b.hu=='d';rows.push(`<b>${esc(b.name)}</b> thiếu giờ: đặt ${f(+b.hw)} giờ/${d?'ngày':'tuần'}, lịch đang có ${f(d?got/week.length:got)}.`)}});
 if(!rows.length&&total<=cap+.25)return'';
 return`<div class="row" style="display:block"><b class="bad">⚠ Cần bạn xem lại lịch (7 ngày tới)</b><div>Tổng bạn đặt <b>${f(total)}</b> giờ học thật/tuần, cả lịch có <b>${f(cap)}</b> giờ${total>cap+.25?` (thiếu ${f(total-cap)} giờ)`:''}.</div>${rows.map(r=>`<div>${r}</div>`).join('')}<div class="m">Sửa trong tab Sách (Giờ học thật, Khung tối thiểu) hoặc thêm khung trên Lịch, rồi bấm Tự xếp sách.</div></div>`}
// ---- locked blocks
let pickLock=null;
const dm=d=>d.split('-').reverse().join('/'),lockRange=l=>`từ ${dm(l.from)} ${l.to?'đến '+dm(l.to):'trở đi (không hạn)'}`;
function lockSlot(id){const s=S.slots.find(x=>x.id==id),today=iso(new Date()),from=$('lkf').value||today,to=$('lkt').value;if(!s||!book(s.b))return alert('Khung chưa có sách để khóa.');if(to&&to<from)return alert('Ngày kết thúc đang trước ngày bắt đầu.');if(to&&to<today)return alert('Khoảng khóa đã qua hết.');
 (S.locks??=[]).forEach(l=>{if(!l.x&&l.d==s.d&&l.s<s.e&&s.s<l.e&&(!to||l.from<=to)&&(!l.to||from<=l.to))l.x=1});
 S.locks.push({id:Date.now(),sid:s.id,d:s.d,s:s.s,e:s.e,t:s.t,b:s.b,k:kk(s),from:from<today?today:from,to});pick=null;save(1);draw()}
function relock(id){const l=S.locks.find(x=>x.id==id),from=$('lkf').value||iso(new Date()),to=$('lkt').value;if(to&&to<from)return alert('Ngày kết thúc đang trước ngày bắt đầu.');l.from=from;l.to=to;pickLock=null;save(1);draw()}
function unlock(id){S.locks.find(x=>x.id==id).x=1;pickLock=null;save(1);draw()}
function lockPanel(){const P=pickLock,l=P&&(S.locks||[]).find(x=>x.id==P.id&&!x.x);if(!l||P.wk!=wkOff||brush!='Sửa'||!book(l.b))return'';
 return`<div class="row ed"><span style="flex-basis:100%">🔒 <b>${l.d} ${l.s}–${l.e}</b> ${esc(book(l.b).name)} [${KL[l.k]}]<br><span class="m">Đang khóa ${lockRange(l)}. Tự xếp sách không đổi khung này. Muốn đổi giờ hoặc sách thì mở khóa trước.</span></span><label>Từ ngày<input type="date" id="lkf" value="${l.from}"></label><label>Đến ngày (trống = mãi)<input type="date" id="lkt" value="${l.to}"></label><button onclick="relock(${l.id})">Lưu ngày</button><button onclick="unlock(${l.id})">Mở khóa</button><button onclick="pickLock=null;draw()">Đóng</button></div>`}
const lockForm=s=>s.b&&book(s.b)?`<div style="flex-basis:100%;display:flex;gap:8px;flex-wrap:wrap;align-items:end"><label>Khóa từ ngày<input type="date" id="lkf"></label><label>đến ngày (trống = mãi)<input type="date" id="lkt"></label><button onclick="lockSlot(${s.id})">🔒 Khóa khung này</button></div>`:'';
function lockList(){const today=iso(new Date()),L=(S.locks||[]).filter(l=>!l.x&&(!l.to||l.to>=today)&&book(l.b)).sort((a,b)=>WEEK.indexOf(a.d)-WEEK.indexOf(b.d)||a.s.localeCompare(b.s));
 return L.length?`<h2>Khung đang khóa (${L.length})</h2>${L.map(l=>`<div class="row">🔒 <b>${l.d} ${l.s}–${l.e}</b> ${esc(book(l.b).name)} <span class="m">${lockRange(l)}</span> <button onclick="unlock(${l.id})">Mở khóa</button></div>`).join('')}`:''}
const lich319=V['Lịch'];V['Lịch']=()=>shortage()+lich319()+lockList();
function ring(){if(!('Notification' in window)||Notification.permission!='granted')return;const n=new Date(),m=n.getHours()*60+n.getMinutes();
 daySlots(iso(n)).forEach(s=>{const b=book(s.b),k=iso(n)+' '+s.s;if(!b||!started(b)||s.d!=D[n.getDay()]||m<mins(s.s)||m>=mins(s.s)+5||localStorage.getItem('rang')==k)return;localStorage.setItem('rang',k);
  const x=new Notification(s.s+'–'+s.e+': ['+KL[tgt(s).k]+'] '+b.name,{body:'Đến giờ học rồi',icon:'icon.png',requireInteraction:true});x.onclick=()=>{window.focus();tab='Bây giờ';draw();x.close()}})}
function allow(){if(!('Notification' in window))return alert('Máy này không hỗ trợ thông báo ở đây');Notification.requestPermission().then(p=>{if(p=='granted'){new Notification('Đã bật nhắc giờ',{body:'Giữ app mở, thu nhỏ cũng được'});ring()}else alert('Thông báo đang bị chặn, hãy cho phép trong cài đặt trang của trình duyệt')})}
const VER='v3.21';
const khac2=V['Khác'];V['Khác']=()=>'<div class="m">Phiên bản app: <b>'+VER+'</b></div><h2>Thông báo trên máy này</h2><p><button onclick="allow()">Bật thông báo</button></p>'+khac2();
if(typeof window!='undefined')setInterval(ring,20000);
V['Hướng dẫn']=()=>{const d=(t,b,o)=>`<details class="row" ${o?'open':''} style="display:block"><summary><b>${t}</b></summary>${b}</details>`;return'<h2>Hướng dẫn dùng</h2>'+
d('1. Thiết lập lần đầu (làm một lần)',`<ol><li><b>Khác</b>: chọn <b>Ngày bắt đầu</b> kế hoạch. <b>Hệ số hiệu quả</b> 0.85 nghĩa là 100 phút trên lịch chỉ tính 85 phút học thật. <b>Cách chia giờ</b>: "Deadline trước" ưu tiên sách gần hạn, "Theo ưu tiên" chia theo điểm ưu tiên.</li><li><b>Sách</b>: nhập từng sách (xem mục 2).</li><li><b>Lịch</b>: tô giờ học được (mục 3).</li><li><b>Khác → Đồng bộ GitHub</b>: nhập repo riêng tư dạng <code>tên/repo</code> và token để Windows và iPhone dùng chung dữ liệu.</li><li>Bật nhắc giờ (mục 7).</li></ol>`,1)+
d('2. Tab Sách: mỗi ô nghĩa là gì',`<ul><li><b>Tài liệu, Đơn vị, Tổng số</b>: ví dụ "Tango N1 từ vựng", "bài", 25. Chỉ ba ô này là bắt buộc.</li><li><b>Thời gian cho 1 đơn vị</b>: nhập riêng cho Học lý thuyết, Thực hành, Ôn tập, chọn giờ hoặc phút. Lý thuyết để trống là app tự ước, nhập 0 là không học lý thuyết. Thực hành, Ôn tập để trống là không có. <b>Ngày bắt đầu</b> của sách: trống thì dùng ngày chung ở tab Khác.</li><li><b>Ưu tiên 0–5</b>: 5 là quan trọng nhất, 0 là tạm dừng.</li><li><b>Deadline</b>: tùy chọn. Có thì app cảnh báo nếu không kịp.</li><li>Lý thuyết làm bằng máy tính. <b>Thực hành dùng</b>: Tool hoặc Không dùng tool. <b>Ôn tập bằng</b>: Điện thoại hoặc Máy tính.</li><li><b>Khung giờ ưu tiên</b>: tùy chọn, đặt riêng cho lý thuyết, thực hành, ôn tập. Tự xếp sách sẽ xếp vào đó trước, hết chỗ thì xếp chỗ khác.</li><li><b>Học sau cuốn</b>: chọn cuốn phải học xong trước. Để "học song song" nếu không phụ thuộc.</li></ul>`)+
d('3. Tab Lịch: đặt giờ học được',`<ol><li>Chọn <b>Tô</b>, bật 1, 2 hoặc cả 3 loại: 📱 Điện thoại (ôn bằng điện thoại), 💻 Máy tính (lý thuyết, ôn máy tính, thực hành không dùng tool), 🔧 Tool (thực hành dùng tool). Màu ô là màu nhóm của sách.</li><li>Chạm <b>block đầu</b> rồi <b>block cuối</b> trong cùng một cột ngày để tô. Mỗi ô là 15 phút. Một block thì chạm hai lần cùng ô.</li><li>Chọn <b>Xóa</b> rồi chạm đầu, cuối (hoặc kéo chuột) để bỏ giờ.</li><li>Trên máy tính: kéo chuột hoặc Ctrl+bấm để chọn nhiều ô, rồi bật/tắt loại khung hoặc Xóa ở thanh dưới. Rê chuột vào ô để xem đủ thông tin.</li><li>Bấm <b>Tự xếp sách</b>: app gán sách vào khung, rải đều các ngày, cắt khung theo block nếu cần.</li><li>Muốn đổi tay: chọn <b>Sửa</b>, chạm một khung, đổi giờ, loại, sách ở thanh dưới đáy.</li></ol><p class="m">Khung viền đỏ là sai, ví dụ thực hành dùng tool nằm ở khung không có Tool.</p>`)+
d('4. Đọc bảng Kiểm tra lịch',`<ul><li><b>Cần xếp</b>: giờ lịch/tuần sách nên có. <b>Đã xếp</b>: giờ lịch đang có.</li><li><b>Vừa đủ</b>: lệch dưới 15 phút. <b>Thiếu</b>: thêm giờ hoặc bấm Tự xếp lại. <b>Dư</b>: có thể chuyển giờ cho sách khác.</li><li><b>Sai khung</b> phải bằng 0.</li><li>Đầu tab Sách và Kế hoạch có dòng cảnh báo: ngày xong tất cả, sách nào không kịp deadline, cần bao nhiêu giờ/tuần.</li></ul><p>Nếu <b>Không kịp</b>: thêm giờ học trong Lịch, dời deadline, hạ ưu tiên sách khác hoặc giảm số bài.</p>`)+
d('Thực hành và ôn tập',`<ul><li>Thời gian cần cho cuốn = lý thuyết + thực hành + ôn tập.</li><li>Thực hành và ôn tập chỉ làm phần <b>đã học lý thuyết xong</b>. Khung máy tính chưa có gì để ôn thì chuyển sang lý thuyết. Khung điện thoại thì báo chưa có phần để ôn.</li></ul>`)+
 d('Hai loại giờ (quan trọng)',`<ul><li><b>Giờ lịch</b>: thời gian khung trên bảng Lịch, ở Kiểm tra lịch và Lịch.</li><li><b>Giờ học thật</b>: thời gian thực sự học, bằng giờ lịch × hệ số hiệu quả (0.85). Dùng ở Kế hoạch, Giờ học thật mỗi sách, nhật ký và nút Xong.</li><li>Ví dụ khung 60 phút chỉ tính 51 phút học thật.</li></ul>`)+
 d('Ngày nghỉ',`<p>Cuối tab <b>Lịch</b>: chọn ngày (hoặc từ ngày đến ngày), cả ngày, sáng, chiều, tối hoặc tự nhập giờ, rồi bấm Thêm. Thêm được cả ngày đã qua. Khung nghỉ không nhắc giờ, không tính thiếu, không dồn sang học bù. Ngày xong dự kiến lùi theo số giờ bị mất, deadline giữ nguyên. Lịch .ics đã nhập vào điện thoại thì xuất và nhập lại.</p>`)+
 d('5. Mỗi ngày',`<ol><li>Đến giờ nhận thông báo, học đúng sách ghi trên đó.</li><li>Học xong mở tab <b>Bây giờ</b>: nhập <b>Số bài</b> đã học (có thể lẻ như 0.5) và <b>Giờ</b> thực học, bấm <b>Xong</b>.</li><li>Quên ghi hoặc học ngoài khung: vào tab <b>Nhật ký → Ghi nhật ký</b>, chọn ngày và sách.</li><li>Ghi sai: xóa ở danh sách Theo ngày trong tab Nhật ký.</li></ol><p class="m"><b>Chỉ dùng một cách ghi</b>: nhập Số bài + Xong, hoặc tick bài trong tab Kế hoạch. Dùng cả hai sẽ tính trùng.</p>`)+
d('6. Mỗi tuần (khoảng 5 phút)',`<ol><li><b>Nhật ký → Theo tuần</b>: % đạt giờ và chênh cộng dồn. Số bài màu đỏ nghĩa là dưới 90% mục tiêu.</li><li><b>Kế hoạch</b>: xem sách nào "Trễ", ngày xong dự kiến, mốc cần đạt cuối tuần.</li><li>Trễ thì chỉnh Lịch hoặc Sách, rồi bấm <b>Tự xếp sách</b> lại.</li></ol>`)+
d('7. Nhắc giờ',`<p><b>Windows (Edge):</b> chạy app qua <code>localhost</code> hoặc github.io, tab <b>Khác → Bật thông báo → Cho phép</b>. App phải đang mở (thu nhỏ được).</p><p><b>iPhone:</b> tab <b>Khác → Xuất lịch .ics</b> rồi <b>Thêm tất cả</b> vào lịch "Học". Đổi lịch hoặc chuyển sang sách tiếp theo trong chuỗi thì xóa lịch "Học", xuất và nhập lại. Muốn chuông reo thì đặt báo thức theo danh sách giờ ở tab Khác.</p>`)+
d('8. Lỗi hay gặp',`<ul><li><b>Không có thông báo</b>: khung chưa chọn sách thì không báo.</li><li><b>Hai máy khác dữ liệu</b>: kiểm tra đồng bộ ở tab Khác; mỗi địa chỉ (localhost, github.io, Safari) lưu dữ liệu riêng cho tới khi đồng bộ.</li><li><b>Sách không có giờ</b>: ưu tiên đang là 0, hoặc đang "Chờ" sách phía trước trong chuỗi.</li></ul>`)};
function backlog(b,B,k){const T=iso(new Date()),ds=S.log.filter(l=>!l.x).map(l=>l.d).concat(Object.values(S.ticks).filter(v=>v[0]&&v[1]).map(v=>iso(new Date(v[1])))).sort(),first_=ds[0]||'9999';let net=0;for(let i=1;i<=7;i++){const d=plus(T,-i);if(d<BS(b)||d<first_)continue;
 const plan_=daySlots(d).filter(x=>x.b==b.id&&kk(x)==k).reduce((a,x)=>a+hrs(x)*S.eff/(x.bk?HPU(x.bk)*rr(x.bk,k):B.hpu*rr(B,k)),0);if(!plan_)continue;
 const act=S.log.filter(l=>!l.x&&l.b==b.id&&l.d==d&&(l.k||'h')==k).reduce((a,l)=>a+l.u,0)+(k==main(b)?Object.entries(S.ticks).filter(([key,v])=>key.startsWith(b.id+':')&&v[0]&&v[1]&&iso(new Date(v[1]))==d).length:0);net+=plan_-act}
 return Math.max(0,net)}
function tgt(s){const b=bookOf(s);if(!b)return null;const t=iso(new Date()),nm=new Date().getHours()*60+new Date().getMinutes(),B={...b,hpu:HPU(b)},ds=done(B),k0=kk(s);let k=k0,fb=false;
 const acc={h:0,t:0,o:0},off=kd=>acc[kd];
 daySlots(t).filter(x=>x.b==b.id&&x.d==s.d&&mins(x.s)<mins(s.s)&&mins(x.e)>nm&&!S.log.some(l=>!l.x&&l.slot==x.id&&l.d==t)).sort((p,q)=>mins(p.s)-mins(q.s)).forEach(x=>{const M0=main(b);let kx=kk(x);if(kx!=M0&&ds<B.total&&ds-kdone(B,kx)-acc[kx]<=.5&&fits(b,M0,x))kx=M0;acc[kx]+=hrs(x)*S.eff/(B.hpu*rr(B,kx))});
 const M=main(b);if(k!=M&&ds<B.total&&ds-kdone(B,k)-off(k)<=.5&&fits(b,M,s)){k=M;fb=true}
 const hp=B.hpu*rr(B,k),tb=hrs(s)*S.eff/hp,per=Math.max(1,S.slots.filter(x=>x.b==b.id&&kk(x)==k0).length),cu=Math.min(backlog(b,B,k)/per,tb*.5),tu0=tb+cu,
 dk=kdone(B,k),a=dk+off(k)*(tu0/tb),lim=k==M?B.total:ds,tu=Math.max(0,Math.min(tu0,lim-a)),first=Math.min(lim,(tu>=2?Math.round(a):Math.floor(a))+1),last=Math.min(lim,Math.max(first,Math.round(a+tu))),lab=KL[k];
 const q=tu>=1?Math.max(1,Math.round(tu)):+tu.toFixed(2),u=esc(b.unit),over=k!=M&&tu<tu0*.999;
 const text=(fb?'(chưa có phần để '+KL[k0].toLowerCase()+', chuyển sang '+KL[M].toLowerCase()+') ':'')+(dk>=B.total?'Đã xong phần này':k!=M&&!ds?'Chưa học lý thuyết phần nào nên chưa có gì để ôn':tu<=0?'Hết phần đã học để '+lab.toLowerCase():tu>=1?`${u} ${first}${last>first?'–'+last:''} (${last-first+1} ${u}${cu>=.5?', gồm bù '+Math.round(cu):''}${over?', hết phần đã học, giờ còn lại để làm việc khác':''})`:`tiếp ${u} ${first}, làm khoảng ${Math.round(tu*100)}% ${u} này`);
 return{q,text,d:dk,k,lab,e:Math.min(lim,a+tu)}}
// expected units for every block from monday to monday+6, assuming all earlier blocks get done
function forecast(mon){const out={},real={},today=iso(new Date()),now=new Date().getHours()*60+new Date().getMinutes(),end=plus(mon,6),st={};
  const fmt=v=>f(Math.round(v*100)/100);
 const past={},note=(d,s)=>{const b=book(s.b),L=logsOf(d,s),key=d+'|'+s.id;if(L.length){out[key]=loggedText(d,s);real[key]=L[0].k||'h';return}
  if(d<BS(b))return;if(d==today){const g=tgt(s);out[key]='Đã qua, chưa ghi. '+g.lab+': '+g.text;real[key]=g.k;return}
  const p=(past[d]??=planned(d))[s.id];out[key]='Đã qua, chưa ghi. Dự kiến hôm đó: '+p.lab+' '+p.text;real[key]=p.k};
 for(let d=mon;d<today&&d<=end;d=plus(d,1))daySlots(d).filter(s=>book(s.b)).forEach(s=>note(d,s));
 for(let d=today,n=0;d<=end&&n<1100;d=plus(d,1),n++)daySlots(d).filter(s=>book(s.b)).sort((a,b)=>mins(a.s)-mins(b.s)).forEach(s=>{const b=book(s.b),key=d+'|'+s.id;
  if(d<BS(b)){out[key]='Chưa tới ngày bắt đầu ('+BS(b).split('-').reverse().join('/')+')';return}
  if(d==today&&(logsOf(d,s).length||mins(s.e)<=now)){note(d,s);return}
  const c=st[b.id]??={h:kdone(b,'h'),t:kdone(b,'t'),o:kdone(b,'o')},M=main(b),k0=kk(s);let k=k0;
  if(k!=M&&c[M]<b.total&&c[M]-c[k]<=.5&&fits(b,M,s))k=M;
  const lim=k==M?b.total:c[M],a=c[k],amt=Math.max(0,Math.min(hrs(s)*S.eff/(HPU(b)*rr(b,k)),lim-a));c[k]=a+amt;
  const u=b.unit,e=a+amt,pc=v=>Math.round(v*100),cur=Math.min(b.total,Math.floor(a+1e-9)+1);
  const range=()=>{if(amt>=2){const A=Math.round(a)+1,Z=Math.round(e);return`${u} ${A}${Z>A?'–'+Z:''}`}
   const base=cur-1;if(e<=cur+1e-9)return pc(a-base)<1&&pc(e-base)>99?`${u} ${cur}`:`${u} ${cur} (từ ${pc(a-base)}% đến ${pc(e-base)}%)`;
   return`${u} ${cur}${pc(a-base)>0?' (từ '+pc(a-base)+'%)':''} đến ${pc(e-cur)>99?'hết ':pc(e-cur)+'% của '}${u} ${cur+1}`};
  const what=a>=b.total-1e-9?'đã xong phần này':k!=M&&!c[M]?'chưa học lý thuyết nên chưa có gì để '+KL[k].toLowerCase():amt<=1e-9?'hết phần đã học để '+KL[k].toLowerCase():`${KL[k].toLowerCase()} ${range()}`;
  real[key]=k;
  out[key]='Dự kiến: '+what+(k!=k0?` (khung xếp ${KL[k0].toLowerCase()} nhưng chưa đủ phần đã học nên chuyển sang ${KL[k].toLowerCase()})`:'')+(k!=M&&c[M]?` (lý thuyết đến lúc đó: ${fmt(c[M])}/${b.total})`:'');
  if(d==today){const g=tgt(s);real[key]=g.k;
   // today's block may include make-up work: later days continue after it
   c[k]=a;c[g.k]=Math.max(c[g.k],g.e);out[key]='Hôm nay '+g.lab.toLowerCase()+': '+g.text}});
 out.real=real;return out}
// ---- past blocks: what was planned, what was logged, logging late
const nowMin=()=>new Date().getHours()*60+new Date().getMinutes(),ended=(d,s)=>d<iso(new Date())||d==iso(new Date())&&mins(s.e)<=nowMin();
// log entries that belong to block s on date d: entries made from that block, else one typed in Nhật ký (same day, same book)
function logsOf(d,s){const L=live().filter(l=>l.d==d),mine=L.filter(l=>l.slot==s.id);if(mine.length||!L.length||!ended(d,s))return mine;
 const day_=daySlots(d),ids=day_.map(x=>x.id),loose=L.filter(l=>l.b==s.b&&!ids.includes(l.slot)),free=day_.filter(x=>x.b==s.b&&ended(d,x)&&!L.some(l=>l.slot==x.id)).sort((a,b)=>mins(a.s)-mins(b.s)),i=free.findIndex(x=>x.id==s.id);
 return i<0?[]:i==free.length-1?loose.slice(i):loose.slice(i,i+1)}
function span(u,a,amt){if(amt<=1e-9)return'';const e=a+amt,pc=v=>Math.round(v*100),cur=Math.floor(a+1e-9)+1,base=cur-1;
 if(amt>=2){const A=Math.round(a)+1,Z=Math.round(e);return`${u} ${A}${Z>A?'–'+Z:''}`}
 if(e<=cur+1e-9)return pc(a-base)<1&&pc(e-base)>99?`${u} ${cur}`:`${u} ${cur} (từ ${pc(a-base)}% đến ${pc(e-base)}%)`;
 return`${u} ${cur}${pc(a-base)>0?' (từ '+pc(a-base)+'%)':''} đến ${pc(e-cur)>99?'hết ':pc(e-cur)+'% của '}${u} ${cur+1}`}
// units of kind k finished before date d
function doneBefore(b,k,d){const M=main(b),L=live().filter(l=>l.b==b.id&&l.d<d&&(k==M?!l.k||l.k=='h'||l.k==M:l.k==k));
 return Math.min(b.total,sum(L,l=>l.u)+(k==M?Object.entries(S.ticks).filter(([key,v])=>key.startsWith(b.id+':')&&v[0]&&(!v[1]||iso(new Date(v[1]))<d)).length:0))}
// the plan of a past day, rebuilt from the progress before that day
function planned(d){const out={},st={};daySlots(d).filter(s=>book(s.b)).sort((a,b)=>mins(a.s)-mins(b.s)).forEach(s=>{const b=bookOf(s);if(d<BS(b))return;
 const c=st[b.id]??={h:doneBefore(b,'h',d),t:doneBefore(b,'t',d),o:doneBefore(b,'o',d)},M=main(b),k0=kk(s);let k=k0;if(k!=M&&c[M]<b.total&&c[M]-c[k]<=.5&&fits(b,M,s))k=M;
 const a=c[k],amt=Math.max(0,Math.min(hrs(s)*S.eff/(HPU(b)*rr(b,k)),(k==M?b.total:c[M])-a)),L=logsOf(d,s);
 // a block that was logged moves the progress by what was really done
 if(L.length){const kl=L[0].k||'h',kd=kl=='h'?M:kl;c[kd]=Math.min(b.total,c[kd]+sum(L,l=>l.u))}else c[k]=a+amt;
 const text=a>=b.total-1e-9?'đã xong phần này':k!=M&&!c[M]?'chưa học lý thuyết nên chưa có gì để '+KL[k].toLowerCase():amt<=1e-9?'hết phần đã học để '+KL[k].toLowerCase():span(b.unit,a,amt);
 out[s.id]={k,q:amt>=1?Math.max(1,Math.round(amt)):+amt.toFixed(2),lab:KL[k],text}});return out}
// "Đã ghi 3/4 page (page 1–3), 40 phút"
function loggedText(d,s){const L=logsOf(d,s);if(!L.length)return'';const b=book(L[0].b);if(!b)return'';const k=L[0].k||'h',M=main(b),same=l=>k==M||k=='h'?!l.k||l.k=='h'||l.k==M:l.k==k;
 const at=l=>{const x=S.slots.find(x=>x.id==l.slot);return l.d+' '+(x?x.s:'99:99')+' '+l.id},first_=L.map(at).sort()[0];
 const before=sum(live().filter(l=>l.b==b.id&&same(l)&&at(l)<first_),l=>l.u)+(k==M||k=='h'?Object.entries(S.ticks).filter(([key,v])=>key.startsWith(b.id+':')&&v[0]&&(!v[1]||iso(new Date(v[1]))<=d)).length:0);
 const u=sum(L,l=>l.u),g=sum(L,l=>l.tg||0),h=sum(L,l=>l.h||0),r=span(b.unit,before,u);
 return`Đã ghi ${f(u)}${g?'/'+f(g):''} ${b.unit}${r?' ('+r+')':''}, ${h<1?Math.round(h*60)+' phút':f(h)+' giờ'}`}
const planOf=(d,s)=>d==iso(new Date())?tgt(s):planned(d)[s.id];
function entry(d,s){const b=bookOf(s),p=planOf(d,s);if(!b||!p)return'';
 return`<div class="back" style="flex-basis:100%"><b>Ghi bù ${d.split('-').reverse().join('/')}, ${s.s}–${s.e}</b> · ${esc(b.name)} [${p.lab}]<div class="m">Dự kiến: ${esc(p.text.replace(/<[^>]*>/g,''))}</div>Số ${esc(b.unit)} đã học <input id="bu" type="number" step="0.5" min="0" style="width:80px" value="${p.q}"> Giờ học thật <input id="bh" type="number" step="any" min="0" style="width:80px" value="${tShow(hrs(s)*S.eff)}"> ${tSel('bh')} <button onclick="backLog('${d}',${s.id})">Ghi</button></div>`}
let openMiss=null;
const OFF_=0.2,NEED=5;
// per kind of work: typed time per unit against the last 10 entries made since that time was typed
function misfit(b){return['h','t','o'].flatMap(k=>{if(!(ratio(b,k)>0)||!(hours(b,k)>0))return[];const M=main(b),since=b.tm?.[k]||0;
 const L=live().filter(l=>l.b==b.id&&l.id>since&&l.u>0&&l.h>0&&(k==M?!l.k||l.k=='h'||l.k==M:l.k==k)).sort((x,y)=>x.id-y.id).slice(-10);if(L.length<NEED)return[];
 const set=hours(b,k),real=sum(L,l=>l.h)/sum(L,l=>l.u);return Math.abs(real/set-1)>OFF_+1e-9?[{k,set,real,n:L.length}]:[]})}
const perUnit=(b,h)=>b.un=='m'?+(h*60).toFixed(1)+' phút':f(h)+' giờ';
const advice=b=>misfit(b).map(x=>`<div class="bad" style="flex-basis:100%;font-size:14px">⚠ ${KL[x.k]}: đặt ${perUnit(b,x.set)}, thực tế <b>${perUnit(b,x.real)}</b>/${esc(b.unit)} (${x.n} lần ghi). Sửa ô "${x.k=='h'?'Học lý thuyết':KL[x.k]}" nếu thấy đúng.</div>`).join('');
function misfitNote(){const L=S.books.filter(b=>misfit(b).length);return L.length?`<div class="row"><span class="bad">⚠ Có sách cần chỉnh thời gian: ${L.map(b=>esc(b.name)).join(', ')}.</span> <button onclick="tab='Sách';draw();scrollTo(0,0)">Xem</button></div>`:''}
function backLog(d,id){const s=daySlots(d).find(x=>x.id==id);if(!s||logsOf(d,s).length)return;const p=planOf(d,s),u=+$('bu').value,h=tRead('bh');if(!(u>=0&&h>=0))return alert('Số không hợp lệ.');
 S.log.push({id:Date.now(),d,slot:id,b:s.b,u,h,tg:p.q||0,k:p.k||'h'});openMiss=null;save();draw()}
function missed(){const T=iso(new Date()),rows=[];for(let i=1;i<=7;i++){const d=plus(T,-i);daySlots(d).filter(s=>book(s.b)&&d>=BS(book(s.b))&&!logsOf(d,s).length).sort((a,b)=>mins(a.s)-mins(b.s)).forEach(s=>rows.push([d,s]))}
 if(!rows.length)return'';const P={};
 return`<h2>Chưa ghi, 7 ngày trước (${rows.length})</h2>`+rows.map(([d,s])=>{const b=book(s.b),p=(P[d]??=planned(d))[s.id],key=d+'|'+s.id;
  return`<div class="row miss">${openMiss==key?entry(d,s)+`<button onclick="openMiss=null;draw()">Đóng</button>`:`<b>${wd(d)} ${d.slice(8)}/${d.slice(5,7)} ${s.s}–${s.e}</b> ${dot(b)}[${p.lab}] ${esc(b.name)} <span class="m">${esc(p.text)}</span> <button onclick="openMiss='${key}';draw()">Ghi</button>`}</div>`}).join('')}
let selSlot=null,openEdit=null;
// fix a block that was already logged; the old entries are kept as deleted so that sync does not bring them back
function editBox(d,s){const L=logsOf(d,s),b=book(L[0].b),u=sum(L,l=>l.u),h=sum(L,l=>l.h||0);
 return`<div class="back" style="flex-basis:100%"><b>Sửa kết quả ${d.split('-').reverse().join('/')}, ${s.s}–${s.e}</b> · ${esc(b.name)} [${KL[L[0].k||'h']}]<br>Số ${esc(b.unit)} đã học <input id="eu" type="number" step="0.5" min="0" style="width:80px" value="${+u.toFixed(2)}"> Giờ học thật <input id="eh" type="number" step="any" min="0" style="width:80px" value="${tShow(h)}"> ${tSel('eh')} <button onclick="saveEdit('${d}',${s.id})">Lưu</button> <button onclick="openEdit=null;draw()">Hủy</button></div>`}
function saveEdit(d,id){const s=daySlots(d).find(x=>x.id==id),L=s?logsOf(d,s):[];if(!L.length){openEdit=null;return draw()}
 const u=+$('eu').value,old=sum(L,l=>l.h||0),same=+$('eh').value==+($('eh_u').value=='m'?Math.round(old*60):f(old)),h=same?old:tRead('eh');
 if($('eu').value===''||$('eh').value===''||!(u>=0&&h>=0))return alert('Số không hợp lệ.');
 const first_=L[0];L.forEach(l=>l.x=1);S.log.push({id:first_.id+.01,d,slot:id,b:first_.b,u,h,tg:sum(L,l=>l.tg||0),k:first_.k||'h'});openEdit=null;save();draw()}
const editBtn=(d,s)=>`<button onclick="openEdit='${d}|${s.id}';draw()">Sửa</button>`;
V['Bây giờ']=()=>{const n=new Date(),m=n.getHours()*60+n.getMinutes(),T=iso(n),td=daySlots(T).filter(s=>book(s.b)&&started(book(s.b))).sort((a,b)=>mins(a.s)-mins(b.s)),logged=s=>logsOf(T,s).length>0;
 const cur=td.find(s=>s.id==selSlot)||td.find(s=>m>=mins(s.s)-10&&m<mins(s.e)&&!logged(s))||td.find(s=>mins(s.s)>m),b=cur&&book(cur.b),g=cur&&tgt(cur);
 const card=b?`<div class="now">${cur.id==selSlot&&m>=mins(cur.e)?'Ghi bù khung đã qua':m>=mins(cur.s)-10?'Đang đến giờ':'Khung tiếp theo'}: ${cur.s}–${cur.e}${td.some(x=>m>=mins(x.e)&&!logged(x)&&x.id!=cur.id)?'<div style="margin:6px 0">⚠ Có khung đã qua chưa ghi (xem danh sách Hôm nay). Ghi trước để mục tiêu chính xác.</div>':''}<b>${dot(b)}${esc(b.name)}</b><div style="font-size:20px;margin:4px 0">Hôm nay ${g.lab.toLowerCase()}: ${g.text}</div><div class="m" style="color:#14243a">${g.lab}: ${f(g.d)}/${b.total} ${esc(b.unit)}</div><p>Số ${esc(b.unit)} đã học <input id="du" type="number" step="0.5" value="${g.q}"> Giờ học thật <input id="dh" type="number" step="any" min="0" style="width:80px" value="${tShow(hrs(cur)*S.eff)}"> ${tSel('dh')}</p><button onclick="finish(${cur.id})">Ghi kết quả</button><div class="m" style="color:#14243a;margin-top:8px">Học ít hơn mục tiêu thì sửa số rồi bấm, phần thiếu sẽ được bù dần.</div></div>`:`<div class="now"><b>${offsOn(T).length&&!td.length?'Hôm nay nghỉ':S.books.some(started)?'Hôm nay hết khung học rồi':'Chưa tới ngày bắt đầu ('+first()+')'}</b></div>`;
 return card+misfitNote()+'<h2>Hôm nay</h2>'+offsOn(T).map(o=>`<div class="row m">Nghỉ ${offLabel(o)}${o.note?': '+esc(o.note):''}</div>`).join('')+td.map(s=>{const x=tgt(s);if(openEdit==T+'|'+s.id&&logged(s))return`<div class="row">${editBox(T,s)}</div>`;return`<div class="row"><b>${s.s}–${s.e}</b> ${dot(book(s.b))}[${KL[(logged(s)&&logsOf(T,s)[0].k)||x.k]}] ${esc(book(s.b).name)} ${logged(s)?(()=>{const L=logsOf(T,s),u=sum(L,l=>l.u),g=sum(L,l=>l.tg||0);return`<b>✓ đã ghi ${f(u)}${g?'/'+f(g):''} ${esc(book(s.b).unit)}</b>`+(g&&u<g*.95?' '+bad('thiếu '+f(g-u)+', sẽ bù dần'):g&&u>g*1.05?' vượt '+f(u-g):'')+' '+editBtn(T,s)})():`<span class="m">${x.text}</span> ${m>=mins(s.e)?bad('Chưa ghi')+` <button onclick="selSlot=${s.id};draw();scrollTo(0,0)">Ghi</button>`:m>=mins(s.s)?'<b>Đang diễn ra</b>':''}`}</div>`}).join('')+missed()};
let simple=localStorage.getItem('simple')!=='0';
const tabs=()=>simple?['Bây giờ','Lịch','Sách','Khác']:Object.keys(V);
function setMode(v){simple=v;localStorage.setItem('simple',v?'1':'0');tab='Khác';draw()}
const strip=(h,names)=>h.replace(new RegExp('<label>('+names.join('|')+')[\\s\\S]*?</label>','g'),'');
const nowF=V['Bây giờ'],lichF=V['Lịch'],sachF=V['Sách'],khacF=V['Khác'];
V['Bây giờ']=()=>simple?warn()+nowF().split('<h2>Tiến độ theo ngày</h2>')[0]:nowF();
V['Lịch']=()=>{if(!simple)return lichF();const p=plan(1),L=p.r.map(x=>[x,x.got-x.alloc/S.eff]).filter(([x,c])=>x.left&&x.alloc&&Math.abs(c)>.25),w=S.slots.filter(wrong).length;
 return shortage()+grid()+lockList()+'<h2>Tình trạng lịch</h2>'+(L.length||w?L.map(([x,c])=>`<div class="row">${esc(x.b.name)}: ${c<0?bad('thiếu '+(-c).toFixed(1)+' giờ lịch/tuần'):'dư '+c.toFixed(1)+' giờ lịch/tuần'}</div>`).join('')+(w?`<div class="row bad">${w} khung xếp sai loại việc</div>`:''):'<div class="row">Lịch đã đủ giờ cho mọi sách.</div>')+'<p class="m">Thiếu thì tô thêm giờ hoặc bấm Tự xếp sách. Dư thì có thể xóa bớt khung.</p>'};
V['Sách']=()=>simple?strip(sachF(),['Ưu tiên 0-5','Giờ học thật']):sachF();
V['Khác']=()=>{const sw=simple?'<div class="row" style="display:block"><b>Chế độ đơn giản</b> đang bật. <button onclick="setMode(false)">Chuyển sang đầy đủ</button></div><details class="row" style="display:block"><summary><b>Cách dùng nhanh</b></summary><ol><li><b>Sách</b>: nhập tên, đơn vị (từ, trang...), tổng số, giờ/đơn vị, deadline nếu có.</li><li><b>Lịch</b>: tô giờ học được, bấm Tự xếp sách.</li><li>Đến giờ có thông báo (xem mục bên dưới), mở <b>Bây giờ</b> xem phần cần học.</li><li>Học xong bấm <b>Xong</b>. Học ít hơn thì sửa số trước khi bấm.</li><li>Dòng đầu trang Bây giờ cho biết xong tất cả khi nào và có sách nào không kịp.</li></ol></details>':'<div class="row" style="display:block">Chế độ <b>đầy đủ</b> đang bật. <button onclick="setMode(true)">Chuyển sang đơn giản</button></div>';
 return sw+(simple?strip(khacF(),['Hệ số hiệu quả','Cách chia giờ']):khacF())};
const nkF=V['Nhật ký'];V['Nhật ký']=()=>today()+nkF();
for(const k of ['Bây giờ','Kế hoạch','Lịch','Nhật ký','Sách','Khác','Hướng dẫn']){const v=V[k];delete V[k];V[k]=v}
if(typeof document!='undefined'){lastCfg=snapNow();mouseSelect();draw();sync();setInterval(()=>{if((tab=='Bây giờ'&&!openMiss&&!document.getElementById('eu')||tab=='Lịch'&&!pick&&!pickPast&&!pickLock&&!anchor&&!picked.size&&!drag)&&document.activeElement.tagName!='INPUT')draw()},30000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){draw();sync()}});
 addEventListener('beforeunload',e=>{const g=gh();if(g.repo&&g.token&&localStorage.getItem('dirty')=='1'){e.preventDefault();e.returnValue=''}});
 navigator.serviceWorker?.register('sw.js')}
