const D=['CN','T2','T3','T4','T5','T6','T7'],LV={'Điện thoại':1,'Ở nhà':2,'Công ty (tool)':3},WL={'Điện thoại':1,'Lý thuyết':2,'Thực hành (tool)':3};
let S=JSON.parse(localStorage.getItem('planner')||'null')||SEED,tab='Bây giờ',msg='';
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
const iso=d=>new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10),day=s=>new Date(s+'T00:00'),mins=t=>+t.slice(0,2)*60+ +t.slice(3);
const hrs=s=>Math.max(0,(mins(s.e)-mins(s.s))/60),book=id=>S.books.find(b=>b.id==id),f=n=>+n.toFixed(2);
const done=b=>S.log.filter(l=>l.b==b.id&&!l.x).reduce((a,l)=>a+l.u,0)+Object.entries(S.ticks).filter(([k,v])=>k.startsWith(b.id+':')&&v[0]).length;
function plan(){
 const today=iso(new Date()),start=day(S.start>today?S.start:today),cap=S.slots.reduce((a,s)=>a+hrs(s),0)*S.eff;
 const r=S.books.filter(b=>b.total>0).map(o=>{const b={...o,hpu:HPU(o)},d=done(b),left=Math.max(0,b.total-d);return{b,d,left,h:left*b.hpu,need:0}});
 const by=id=>r.find(x=>x.b.id==id),up=x=>{const seen=new Set([x]);for(let p=by(x.b.after);p&&!seen.has(p);p=by(p.b.after)){if(p.left)return p;seen.add(p)}};
 r.forEach(x=>x.prev=x.left?up(x):undefined);
 const chains=r.filter(x=>x.left&&!x.prev).map(h=>{const c=[h];for(let n;(n=r.find(x=>x.left&&x.prev==c[c.length-1]&&!c.includes(x)));)c.push(n);return c});
 chains.forEach(c=>{let cum=0;c.forEach(x=>{cum+=x.h;if(x.b.dl&&c[0].b.pri)c[0].need=Math.max(c[0].need,cum/Math.max((day(x.b.dl)-start)/6048e5,1/7))})});
 const need=r.reduce((a,x)=>a+x.need,0),pri=r.reduce((a,x)=>a+(x.left&&!x.prev?x.b.pri:0),0);
 r.forEach(x=>{const p=x.b.pri;x.alloc=!x.left||x.prev||!p?0:S.mode=='Theo ưu tiên'?cap*p/pri:need>=cap?cap*x.need/need:x.need+(cap-need)*p/pri;
  x.got=S.slots.filter(s=>s.b==x.b.id).reduce((a,s)=>a+hrs(s),0);x.rate=x.alloc;x.pre=0;x.end=null;x.cn=x.need;x.st=x.left?'Chưa được chia giờ':'Xong'});
 chains.forEach(c=>{const h=c[0];let cum=0;c.forEach((x,i)=>{x.rate=h.alloc;x.pre=cum;x.cn=h.need;cum+=x.h;x.end=h.alloc?new Date(+start+cum/h.alloc*6048e5):null;
  const late=x.b.dl&&x.end&&x.end>day(x.b.dl);
  x.st=!h.b.pri?'Tạm dừng':!x.end?'Chưa được chia giờ':late?'Trễ '+Math.ceil((x.end-day(x.b.dl))/6048e5)+' tuần':x.b.dl?'Kịp deadline':'Đang chạy';
  if(i)x.st='Chờ học xong '+x.prev.b.name+(x.end?', xong khoảng '+iso(x.end)+(late?' (Trễ)':''):'')})});
 return{r,cap,need}
}
function roll(){let ch=0;S.slots.forEach(s=>{let b=book(s.b),k=0;while(b&&b.total>0&&done(b)>=b.total&&k++<50){const n=S.books.find(x=>x.after==b.id);if(!n)break;b=n;s.b=n.id;ch=1}});if(ch)save(1)}
function save(cfg){if(cfg)S.cfgAt=Date.now();localStorage.setItem('planner',JSON.stringify(S));clearTimeout(save.t);save.t=setTimeout(sync,1500)}
function merge(a,b){const c=(b.cfgAt>a.cfgAt)?b:a,log={},ticks={...a.ticks};
 [...a.log,...b.log].forEach(l=>{if(!log[l.id]||l.x)log[l.id]=l});
 for(const[k,v]of Object.entries(b.ticks))if(!ticks[k]||v[1]>ticks[k][1])ticks[k]=v;
 return{...c,log:Object.values(log),ticks}}
const gh=()=>JSON.parse(localStorage.getItem('gh')||'{}');
async function sync(){const g=gh();if(!g.repo||!g.token||sync.busy)return;sync.busy=1;
 try{const url=`https://api.github.com/repos/${g.repo}/contents/planner.json`,h={Authorization:'Bearer '+g.token};
  const r=await fetch(url,{headers:h,cache:'no-store'});if(!r.ok&&r.status!=404)throw r.status;
  let sha,old='';if(r.ok){const j=await r.json();sha=j.sha;old=new TextDecoder().decode(Uint8Array.from(atob(j.content.replace(/\n/g,'')),c=>c.charCodeAt(0)));S=merge(S,JSON.parse(old));localStorage.setItem('planner',JSON.stringify(S))}
  const now=JSON.stringify(S);
  if(now!=old){const p=await fetch(url,{method:'PUT',headers:h,body:JSON.stringify({message:'sync',sha,content:btoa(String.fromCharCode(...new TextEncoder().encode(now)))})});if(!p.ok)throw p.status}
  msg='Đã đồng bộ lúc '+new Date().toLocaleTimeString('vi')}
 catch(e){msg='Chưa đồng bộ được (lỗi '+(e.message||e)+'). Kiểm tra mạng, repo và token.'}
 sync.busy=0;if(!/INPUT|SELECT/.test(document.activeElement.tagName))draw()}
const sel=(v,opts,on)=>`<select onchange="${on}">${opts.map(o=>{const[a,t]=[].concat(o);return`<option value="${esc(a)}" ${a==v?'selected':''}>${esc(t??a)}</option>`}).join('')}</select>`;
const inp=(label,type,v,on)=>`<label>${label}<input type="${type}" value="${esc(v)}" onchange="${on}" ${type=='number'?'step="any" style="width:80px"':''}></label>`;
const V={
'Bây giờ'(){const n=new Date(),m=n.getHours()*60+n.getMinutes(),td=S.slots.filter(s=>s.d==D[n.getDay()]).sort((a,b)=>mins(a.s)-mins(b.s));
 const cur=td.find(s=>m>=mins(s.s)-10&&m<mins(s.e)&&!S.log.some(l=>!l.x&&l.slot==s.id&&l.d==iso(n)))||td.find(s=>mins(s.s)>m),b=cur&&book(cur.b);
 let h='';if(b){let u=1;while(S.ticks[b.id+':'+u]?.[0])u++;
  h=`<div class="now">${m>=mins(cur.s)-10?'Đang đến giờ':'Khung tiếp theo'}: ${cur.s}–${cur.e}<b>${esc(b.name)}</b>${esc(b.unit)} ${u}/${b.total}<p>Số ${esc(b.unit)} <input id="du" type="number" step="0.5" value="0"> Giờ <input id="dh" type="number" step="0.25" value="${hrs(cur)}"></p><button onclick="finish(${cur.id})">Xong</button></div>`}
 else h='<div class="now"><b>Hôm nay hết khung học rồi</b></div>';
 return h+'<h2>Hôm nay</h2>'+td.map(s=>`<div class="row"><b>${s.s}–${s.e}</b> ${esc(book(s.b)?.name||'(trống)')} ${S.log.some(l=>!l.x&&l.slot==s.id&&l.d==iso(n))?'✓':''}</div>`).join('')},
'Kế hoạch'(){const p=plan();return`<h2>Kế hoạch</h2><p>${f(p.cap)} giờ hiệu quả/tuần. ${p.need?p.need<=p.cap?'Đủ cho các deadline, dư '+f(p.cap-p.need):'<span class="bad">Thiếu '+f(p.need-p.cap)+'</span>':'Chưa có deadline'} giờ.</p>`+p.r.map(x=>`<details class="row"><summary><b>${esc(x.b.name)}</b> <span class="${/Trễ|Chưa/.test(x.st)?'bad':''}">${x.st}</span><br><span class="m">${f(x.d)}/${x.b.total} ${esc(x.b.unit)}. Nên học ${f(x.alloc)} giờ/tuần, đã xếp ${f(x.got)}. ${x.end?'Xong khoảng '+iso(x.end):''}</span><progress value="${x.d}" max="${x.b.total}"></progress></summary>${Array.from({length:x.b.total},(_,i)=>`<button class="u ${S.ticks[x.b.id+':'+(i+1)]?.[0]?'on':''}" onclick="tick('${x.b.id}:${i+1}')">${i+1}</button>`).join(' ')}</details>`).join('')},
'Lịch'(){return'<h2>Khung giờ từng ngày</h2>'+[...D.slice(1),'CN'].map(d=>{const L=S.slots.map((s,i)=>[s,i]).filter(x=>x[0].d==d).sort((a,b)=>mins(a[0].s)-mins(b[0].s));
 return`<h3>${d}: ${f(L.reduce((a,x)=>a+hrs(x[0]),0))} giờ</h3>`+L.map(([s,i])=>{const b=book(s.b),u=`upd('slots',${i},`;return`<div class="row">${sel(s.d,D,u+"'d',this.value)")}<input type="time" value="${s.s}" onchange="${u}'s',this.value)"><input type="time" value="${s.e}" onchange="${u}'e',this.value)">${sel(s.t,Object.keys(LV),u+"'t',this.value)")}${sel(s.b,[['','(trống)'],...S.books.map(x=>[x.id,x.name])],u+"'b',this.value)")}${b&&LV[s.t]<WL[b.type]?'<span class="bad">Sai loại: cần '+b.type+'</span>':''}<button onclick="S.slots.splice(${i},1);save(1);draw()">Xóa</button></div>`}).join('')+`<p><button onclick="add('slots',{d:'${d}',s:'20:00',e:'21:00',t:'Ở nhà',b:''})">Thêm khung ${d}</button></p>`}).join('')},
'Sách'(){return`<h2>Sách và khóa học (${S.books.length})</h2>`+S.books.map((b,i)=>{const F=(l,k,t)=>inp(l,t,k=='hpu'&&!b[k]?'':b[k],`upd('books',${i},'${k}',${t=='number'?'+this.value':'this.value'})`);return`<div class="row">${F('Tài liệu','name','text')}${F('Đơn vị','unit','text')}${F('Tổng số','total','number')}${F('Giờ/đơn vị (trống = tự tính)','hpu','number')}${F('Ưu tiên 0-5','pri','number')}${F('Deadline','dl','date')}<label>Loại việc${sel(b.type,Object.keys(WL),`upd('books',${i},'type',this.value)`)}</label><label>Học sau cuốn${sel(b.after||'',[['','(học song song)'],...S.books.filter(o=>canFollow(b,o)).map(o=>[o.id,o.name])],`upd('books',${i},'after',this.value?+this.value:'')`)}</label><button onclick="delBook(${i})">Xóa sách</button></div>`}).join('')+'<p><button onclick="add(\'books\',{name:\'Sách mới\',unit:\'chương\',total:10,hpu:0,pri:3,dl:\'\',type:\'Lý thuyết\'})">Thêm sách</button></p>'},
'Khác'(){const g=gh(),w={};S.log.filter(l=>!l.x).forEach(l=>{const d=day(l.d);d.setDate(d.getDate()-(d.getDay()+6)%7);const k=iso(d);w[k]??=[0,0];w[k][0]+=l.u;w[k][1]+=l.h});
 const al={};S.slots.forEach(s=>(al[s.s]??=new Set).add(s.d));
 return`<h2>Cài đặt</h2><div class="row">${inp('Ngày bắt đầu','date',S.start,"set('start',this.value)")}${inp('Hệ số hiệu quả','number',S.eff,"set('eff',+this.value)")}<label>Cách chia giờ${sel(S.mode,['Deadline trước','Theo ưu tiên'],"set('mode',this.value)")}</label></div>
 <h2>Đồng bộ GitHub</h2><div class="row">${inp('Repo riêng tư (user/repo)','text',g.repo||'',"setGh('repo',this.value)")}${inp('Token','password',g.token||'',"setGh('token',this.value)")}<button onclick="sync()">Đồng bộ</button><span class="m">${esc(msg)}</span></div>
 <h2>Nhắc giờ</h2><p><button onclick="ics()">Xuất lịch .ics</button></p><p class="m">Hoặc đặt báo thức:</p>${Object.keys(al).sort().map(t=>`<div class="row"><b>${t}</b> ${D.filter(d=>al[t].has(d)).join(', ')}</div>`).join('')}
 <h2>Nhật ký tuần</h2>${Object.keys(w).sort().reverse().map(k=>`<div class="row">Tuần ${k}: ${f(w[k][0])} đơn vị, ${f(w[k][1])} giờ</div>`).join('')||'<p class="m">Bấm Xong ở màn Bây giờ để ghi.</p>'}
 ${S.log.filter(l=>!l.x).slice(-15).reverse().map(l=>`<div class="row">${l.d} ${esc(book(l.b)?.name)}: ${l.u} đv, ${l.h} giờ <button onclick="del(${l.id})">Xóa</button></div>`).join('')}`}
};
function draw(){roll();$('v').innerHTML=V[tab]();$('n').innerHTML=Object.keys(V).map(k=>`<button class="${k==tab?'on':''}" onclick="tab='${k}';draw();scrollTo(0,0)">${k}</button>`).join('')}
function upd(a,i,k,v){S[a][i][k]=(k=='b'||k=='after')&&v?+v:v;save(1);draw()}
function set(k,v){S[k]=v;save(1);draw()}
function add(a,o){S[a].push({id:Date.now(),...o});save(1);draw()}
function setGh(k,v){localStorage.setItem('gh',JSON.stringify({...gh(),[k]:v.trim()}));sync()}
function tick(k){S.ticks[k]=[S.ticks[k]?.[0]?0:1,Date.now()];save();const open=[...document.querySelectorAll('details')].map(d=>d.open);draw();document.querySelectorAll('details').forEach((d,i)=>d.open=open[i])}
function finish(id){const s=S.slots.find(x=>x.id==id);S.log.push({id:Date.now(),d:iso(new Date()),slot:id,b:s.b,u:+$('du').value||0,h:+$('dh').value||0});save();draw()}
function del(id){S.log.find(l=>l.id==id).x=1;save();draw()}
function canFollow(b,o){if(o.id==b.id||S.books.some(x=>x!=b&&x.after==o.id))return false;for(let p=o,k=0;p&&k<50;p=book(p.after),k++)if(p.id==b.id)return false;return true}
function delBook(i){const b=S.books[i];if(!delBook.ok||delBook.ok!=b.id){delBook.ok=b.id;alert('Bấm Xóa sách lần nữa để xóa '+b.name);return}
 S.slots.forEach(x=>{if(x.b==b.id)x.b=''});S.books.forEach(x=>{if(x.after==b.id)x.after=b.after||''});S.books.splice(i,1);save(1);draw()}
function ics(){const L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//planner//VI'],today=iso(new Date()),from=S.start>today?S.start:today;
 S.slots.forEach(s=>{const b=book(s.b);if(!b)return;const d=day(from);while(D[d.getDay()]!=s.d)d.setDate(d.getDate()+1);
  const t=x=>iso(d).replace(/-/g,'')+'T'+x.replace(':','')+'00';
  L.push('BEGIN:VEVENT','UID:slot'+s.id+'@planner','DTSTAMP:'+new Date().toISOString().replace(/[-:]|\.\d+/g,''),'DTSTART:'+t(s.s),'DTEND:'+t(s.e),'RRULE:FREQ=WEEKLY','SUMMARY:'+b.name.replace(/[\\,;]/g,'\\$&'),'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Đến giờ học','TRIGGER:PT0M','END:VALARM','END:VEVENT')});
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([L.concat('END:VCALENDAR').join('\r\n')],{type:'text/calendar'}));a.download='planner.ics';a.click()}
S.books.forEach(b=>b.g??=SEED.books.find(x=>x.id==b.id)?.g||'');
const q={day:iso(new Date())},tbl=(h,r)=>`<div style="overflow-x:auto"><table><tr>${h.map(x=>`<th>${esc(x)}</th>`).join('')}</tr>${r.map(c=>`<tr>${c.map(x=>`<td>${x}</td>`).join('')}</tr>`).join('')}</table></div>`;
const wd=d=>D[day(d).getDay()],live=()=>S.log.filter(l=>!l.x),sum=(a,k)=>a.reduce((t,x)=>t+k(x),0),bad=t=>`<span class="bad">${t}</span>`,plus=(d,n)=>{const x=day(d);x.setDate(x.getDate()+n);return iso(x)};
const wrong=s=>book(s.b)&&LV[s.t]<WL[book(s.b).type];
function check(){const p=plan(),need=x=>x.alloc/S.eff;
 return'<h2>Kiểm tra lịch</h2>'+tbl(['Sách','Cần xếp','Đã xếp','Kết luận','Sai loại'],p.r.map(x=>{const c=x.got-need(x);return[esc(x.b.name),f(need(x)),f(x.got),!x.left?'Xong':x.prev?'Chờ':!x.b.pri?'Tạm dừng':Math.abs(c)<=.25?'Vừa đủ':c<0?bad('Thiếu '+(-c).toFixed(1)+' giờ'):'Dư '+c.toFixed(1)+' giờ',S.slots.filter(s=>s.b==x.b.id&&wrong(s)).length]}))+`<p>Tổng khung ${f(sum(S.slots,hrs))} giờ/tuần, cần xếp ${f(sum(p.r,need))}, chưa xếp việc ${f(sum(S.slots.filter(s=>!book(s.b)),hrs))}, ${S.slots.filter(wrong).length} khung sai loại.</p>`}
function byDay(){return'<h2>Giờ mỗi môn theo thứ</h2>'+tbl(['Sách',...D.slice(1),'CN'],[...S.books.map(b=>[esc(b.name),...[...D.slice(1),'CN'].map(d=>f(sum(S.slots.filter(s=>s.b==b.id&&s.d==d),hrs)))]),['Tổng',...[...D.slice(1),'CN'].map(d=>f(sum(S.slots.filter(s=>s.d==d),hrs)))]])}
function today(){return`<h2>Tiến độ theo ngày</h2>${inp('Ngày','date',q.day,"q.day=this.value;draw()")}`+tbl(['Sách','Giờ','Mục tiêu','Đã học','Trạng thái'],S.books.map(b=>{const h=sum(S.slots.filter(s=>s.b==b.id&&s.d==wd(q.day)),hrs);if(!h)return null;const t=h/HPU(b),u=sum(live().filter(l=>l.b==b.id&&l.d==q.day),l=>l.u);return[esc(b.name),f(h),f(t)+' '+esc(b.unit),f(u),u>=t*.95?'✓ xong':u>0?'Một phần':bad('Chưa')]}).filter(Boolean))}
function miles(){const p=plan(),t=iso(new Date()),from=S.start>t?S.start:t,n=Math.min(60,Math.max(1,...p.r.map(x=>x.rate?Math.ceil((x.pre+x.h)/x.rate):0)));
 return'<h2>Mốc cần đạt cuối mỗi tuần</h2>'+tbl(['Tuần','Từ ngày',...p.r.map(x=>x.b.name)],Array.from({length:n},(_,i)=>[i+1,plus(from,i*7),...p.r.map(x=>!x.left?'✓':!x.rate||!x.b.hpu||x.rate*(i+1)<=x.pre?'-':Math.min(x.b.total,x.d+Math.ceil((x.rate*(i+1)-x.pre)/x.b.hpu-1e-9)))]))}
function total(){const p=plan(),t=iso(new Date()),from=S.start>t?S.start:t,left=sum(p.r,x=>x.h),w=p.cap?left/p.cap:0,tg=S.target||'2027-12-01',n=left/Math.max((day(tg)-day(from))/6048e5,1/7),cmp=v=>v<=p.cap?'Đủ, dư '+f(p.cap-v):bad('Thiếu '+f(v-p.cap));
 return`<h2>Tổng kết</h2><p>Còn ${f(left)} giờ, ${f(p.cap)} giờ hiệu quả/tuần, cần ${f(w)} tuần, xong tất cả khoảng ${p.cap?plus(from,Math.round(w*7)):'?'}. Kịp mọi deadline cần ${f(p.need)} giờ/tuần: ${p.need?cmp(p.need):'chưa có deadline'}.</p>${inp('Muốn xong tất cả trước ngày','date',tg,"set('target',this.value)")}<p>Cần ${f(n)} giờ/tuần (${f(n/7)} giờ/ngày): ${cmp(n)} giờ.</p>`}
function addLog(){const g=id=>$(id).value;if(!g('ld'))return;S.log.push({id:Date.now(),d:g('ld'),b:+g('lb'),u:+g('lu')||0,h:+g('lh')||0});save();draw()}
V['Kế hoạch']=()=>{const p=plan();return'<h2>Kế hoạch</h2>'+p.r.map(x=>`<details class="row"><summary><b>${esc(x.b.name)}</b> <span class="${/Trễ|Chưa/.test(x.st)?'bad':''}">${x.st}</span><br><span class="m">${esc(x.b.g)} · ${f(x.d)}/${x.b.total} ${esc(x.b.unit)} (${Math.round(Math.min(1,x.d/x.b.total)*100)}%), còn ${f(x.left)} = ${f(x.h)} giờ. Phân bổ ${f(x.alloc)} giờ, ${f(x.b.hpu?x.alloc/x.b.hpu:0)} ${esc(x.b.unit)}/tuần. ${x.alloc?'Cần '+f(x.h/x.alloc)+' tuần, xong '+iso(x.end)+'.':''} ${x.need?'Kịp deadline cần '+f(x.need)+' giờ/tuần.':''}</span><progress value="${x.d}" max="${x.b.total}"></progress></summary>${Array.from({length:x.b.total},(_,i)=>`<button class="u ${S.ticks[x.b.id+':'+(i+1)]?.[0]?'on':''}" onclick="tick('${x.b.id}:${i+1}')">${i+1}</button>`).join(' ')}</details>`).join('')+total()+miles()};
const lich=V['Lịch'];V['Lịch']=()=>check()+byDay()+lich();
const now=V['Bây giờ'];V['Bây giờ']=()=>now()+today();
V['Nhật ký']=()=>{const p=plan(),L=live(),days=[...new Set(L.map(l=>l.d))].sort().reverse(),monday=d=>plus(d,-((day(d).getDay()+6)%7));
 const first=[monday(S.start),...L.map(l=>monday(l.d))].sort()[0],last=[monday(iso(new Date())),...L.map(l=>monday(l.d))].sort().pop(),weeks=[];for(let k=first;k<=last;k=plus(k,7))weeks.push(k);let acc=0;
 const rows=weeks.map(k=>{const W=L.filter(l=>monday(l.d)==k),h=sum(W,l=>l.h),past=plus(k,6)<iso(new Date());if(past)acc+=h-p.cap;
  return[k,f(p.cap),f(h),p.cap?Math.round(h/p.cap*100)+'%':'',past?h>=p.cap?'✓':bad('Thiếu'):'',past?f(acc):'',...p.r.map(x=>{const u=sum(W.filter(l=>l.b==x.b.id),l=>l.u),t=x.b.hpu?x.alloc/x.b.hpu:0;return past&&u<t*.9?bad(f(u)):f(u)})]}).reverse();
 return`<h2>Ghi nhật ký</h2><div class="row"><label>Ngày<input id="ld" type="date" value="${iso(new Date())}"></label><label>Sách<select id="lb">${S.books.map(b=>`<option value="${b.id}">${esc(b.name)}</option>`).join('')}</select></label><label>Số đơn vị<input id="lu" type="number" step="0.5"></label><label>Giờ thực học<input id="lh" type="number" step="0.25"></label><button onclick="addLog()">Ghi</button></div>
 <h2>Theo ngày</h2>${days.map(d=>{const E=L.filter(l=>l.d==d),h=sum(E,l=>l.h),k=sum(S.slots.filter(s=>s.d==wd(d)),hrs);return`<details class="row"><summary>${d} (${wd(d)}): ${f(h)}/${f(k)} giờ ${h>=k*S.eff?'✓':bad('Thiếu')}</summary>${E.map(l=>`<div>${esc(book(l.b)?.name)}: ${l.u} đơn vị, ${l.h} giờ <button onclick="del(${l.id})">Xóa</button></div>`).join('')}</details>`}).join('')||'<p class="m">Chưa có mục nào. Ghi ở trên hoặc bấm Xong ở màn Bây giờ.</p>'}
 <h2>Theo tuần</h2>${tbl(['Tuần từ','Giờ KH','Giờ thực','% đạt','Kết quả','Chênh dồn',...p.r.map(x=>x.b.name+' (mục tiêu '+f(x.b.hpu?x.alloc/x.b.hpu:0)+')')],rows)}`};
const khac=V['Khác'];V['Khác']=()=>khac().split('<h2>Nhật ký tuần')[0];
const sach=V['Sách'];V['Sách']=()=>sach()+'<h2>Môn / nhóm</h2>'+S.books.map((b,i)=>`<div class="row">${inp(esc(b.name),'text',b.g||'',`upd('books',${i},'g',this.value)`)}</div>`).join('');
function HPU(b){if(b.hpu>0)return b.hpu;const L=S.log.filter(l=>!l.x&&l.b==b.id&&l.u>0&&l.h>0);return L.length?L.reduce((a,l)=>a+l.h,0)/L.reduce((a,l)=>a+l.u,0):2}
const hm=m=>String(m/60|0).padStart(2,'0')+':'+String(m%60).padStart(2,'0'),WEEK=[...D.slice(1),'CN'];
let brush='Ở nhà',anchor=null;
function cells(d){const c={};S.slots.filter(s=>s.d==d).forEach(s=>{for(let m=mins(s.s);m<mins(s.e);m+=15)c[m]={t:s.t,b:s.b}});return c}
function tap(d,m){if(!anchor||anchor.d!=d){anchor={d,m};return draw()}
 const c=cells(d),old=S.slots.filter(s=>s.d==d);for(let k=Math.min(m,anchor.m);k<=Math.max(m,anchor.m);k+=15){if(brush=='Xóa')delete c[k];else c[k]={t:brush,b:c[k]?.b||''}}
 const out=[];Object.keys(c).map(Number).sort((a,b)=>a-b).forEach(k=>{const p=out[out.length-1],v=c[k];if(p&&mins(p.e)==k&&p.t==v.t&&p.b==v.b)p.e=hm(k+15);else out.push({id:old.find(o=>mins(o.s)==k)?.id||Date.now()+k,d,s:hm(k),e:hm(k+15),t:v.t,b:v.b})});
 S.slots=S.slots.filter(s=>s.d!=d).concat(out);anchor=null;save(1);draw()}
function grid(){const all=WEEK.map(cells);let rows='';
 for(let m=300;m<1440;m+=15)rows+=`<tr><th>${m%60?'':hm(m)}</th>${WEEK.map((d,i)=>{const v=all[i][m];return`<td class="c ${v?'l'+LV[v.t]:''} ${anchor&&anchor.d==d&&anchor.m==m?'an':''}" onclick="tap('${d}',${m})"></td>`}).join('')}</tr>`;
 return`<h2>Thời gian học được trong tuần</h2><p class="m">Chọn loại, chạm block đầu rồi chạm block cuối trong cùng một ngày. Muốn một block thì chạm hai lần.</p><p>${[...Object.keys(LV),'Xóa'].map(t=>`<button class="${LV[t]?'l'+LV[t]:''} ${brush==t?'an':''}" onclick="brush='${t}';draw()">${t}</button>`).join(' ')}</p><table class="g"><tr><th></th>${WEEK.map((d,i)=>`<th>${d}<br>${f(Object.keys(all[i]).length/4)}h</th>`).join('')}</tr>${rows}</table><p><button onclick="auto()">Tự xếp sách vào khung</button></p>`}
function auto(){if(!confirm('Xếp lại sách cho toàn bộ khung giờ?'))return;const p=plan(),want=p.r.filter(x=>x.alloc).map(x=>({b:x.b,w:x.alloc/S.eff}));
 [...S.slots].sort((a,b)=>LV[a.t]-LV[b.t]||hrs(b)-hrs(a)).forEach(s=>{const c=want.filter(x=>WL[x.b.type]<=LV[s.t]).sort((a,b)=>b.w-a.w)[0];s.b=c?c.b.id:'';if(c)c.w-=hrs(s)});save(1);draw()}
function warn(){const p=plan(),left=sum(p.r,x=>x.h),t=iso(new Date()),from=S.start>t?S.start:t;
 const late=p.r.filter(x=>x.left&&x.b.dl&&x.b.pri&&(!x.end||x.end>day(x.b.dl))),est=p.r.filter(x=>x.left&&!(S.books.find(b=>b.id==x.b.id).hpu>0));
 return`<div class="row" style="display:block"><b>${!left?'Đã xong hết':p.cap?'Xong tất cả khoảng '+plus(from,Math.ceil(left/p.cap*7)):'Chưa có khung giờ học'}</b>${late.map(x=>`<div class="bad">Không kịp: ${esc(x.b.name)} (hạn ${x.b.dl}). Cần ${f(x.cn)} giờ/tuần, mới được ${f(x.rate)}.</div>`).join('')}${!late.length&&p.r.some(x=>x.need)?'<div>Kịp mọi deadline.</div>':''}${est.length?`<div class="m">${est.length} sách đang dùng giờ/đơn vị tự ước (từ nhật ký, chưa có thì 2 giờ).</div>`:''}</div>`}
const l0=V['Lịch'];V['Lịch']=()=>grid()+l0();
const k0=V['Kế hoạch'];V['Kế hoạch']=()=>warn()+k0();
const s0=V['Sách'];V['Sách']=()=>warn()+s0();
brush='Sửa';let pick=null;
const tap0=tap;tap=(d,m)=>{if(brush!='Sửa'){pick=null;return tap0(d,m)}pick=S.slots.find(s=>s.d==d&&m>=mins(s.s)&&m<mins(s.e))?.id??null;draw()};
function edit(){const i=S.slots.findIndex(s=>s.id==pick),s=S.slots[i];if(!s)return'';const u=`upd('slots',${i},`;
 return`<div class="row ed"><b>${s.d}</b><input type="time" step="900" value="${s.s}" onchange="${u}'s',this.value)"><input type="time" step="900" value="${s.e}" onchange="${u}'e',this.value)">${sel(s.t,Object.keys(LV),u+"'t',this.value)")}${sel(s.b,[['','(chưa xếp sách)'],...S.books.map(x=>[x.id,x.name])],u+"'b',this.value)")}${wrong(s)?bad('Sai loại: sách cần '+book(s.b).type):''}<button onclick="S.slots.splice(${i},1);pick=null;save(1);draw()">Xóa</button><button onclick="pick=null;draw()">Đóng</button></div>`}
grid=function(){const all=WEEK.map(cells);let rows='';
 for(let m=300;m<1440;m+=15)rows+=`<tr><th>${m%60?'':hm(m)}</th>${WEEK.map((d,i)=>{const v=all[i][m],s=S.slots.find(x=>x.d==d&&mins(x.s)==m);
  return`<td class="c ${v?'l'+LV[v.t]:''} ${anchor&&anchor.d==d&&anchor.m==m?'an':''}" onclick="tap('${d}',${m})">${s?`<div class="nm ${s.id==pick?'an':''} ${wrong(s)?'wr':''}" style="height:${Math.round(hrs(s)*4)*23-2}px">${esc(book(s.b)?.name||'')}</div>`:''}</td>`}).join('')}</tr>`;
 return`<h2>Lịch tuần</h2><p>${['Sửa',...Object.keys(LV),'Xóa'].map(t=>`<button class="${LV[t]?'l'+LV[t]:''} ${brush==t?'an':''}" onclick="brush='${t}';anchor=pick=null;draw()">${t}</button>`).join(' ')} <button onclick="auto()">Tự xếp sách</button></p><p class="m">${brush=='Sửa'?'Chạm vào một khung để đổi sách, giờ, loại hoặc xóa.':'Chạm block đầu rồi block cuối trong cùng một ngày.'}</p><table class="g"><tr><th></th>${WEEK.map((d,i)=>`<th>${d}<br>${f(Object.keys(all[i]).length/4)}h</th>`).join('')}</tr>${rows}</table>${edit()}`};
V['Lịch']=()=>grid()+check()+byDay();
auto=function(){if(!confirm('Xếp lại sách cho toàn bộ lịch tuần? Khung có thể bị cắt nhỏ.'))return;
 const want=plan().r.filter(x=>x.alloc).map(x=>({b:x.b,q:x.alloc/S.eff*4,days:[]}));
 const target=Math.min(sum(S.slots,hrs)*4,Math.round(sum(want,x=>x.q)));
 want.forEach(x=>x.n=Math.floor(x.q+1e-9));
 let extra=target-sum(want,x=>x.n);[...want].sort((a,b)=>(b.q-b.n)-(a.q-a.n)).forEach(x=>{if(extra>0){x.n++;extra--}});
 want.forEach(x=>x.c=Math.min(6,Math.max(2,Math.ceil(x.n/7))));
 const free=S.slots.map(s=>({id:s.id,d:s.d,t:s.t,a:mins(s.s),n:Math.round(hrs(s)*4)})).filter(s=>s.n>0),out=[];let id=Date.now();
 const put=(s,n,b)=>{out.push({id:s.id||++id,d:s.d,t:s.t,s:hm(s.a),e:hm(s.a+n*15),b});s.id=0;s.a+=n*15;s.n-=n};
 const gap=(x,d)=>Math.min(7,...x.days.map(e=>{const k=Math.abs(WEEK.indexOf(e)-WEEK.indexOf(d));return Math.min(k,7-k)}));
 for(const lv of [3,2,1]){const G=want.filter(x=>WL[x.b.type]==lv).sort((a,b)=>b.n-a.n);
  for(let more=true;more;){more=false;for(const x of G){if(!x.n)continue;
   const size=x.n-x.c<2?x.n:x.c,room=d=>sum(free.filter(s=>s.d==d&&LV[s.t]>=lv),s=>s.n);
   const score=s=>gap(x,s.d)*1000+Math.min(s.n,size)*100+room(s.d)-LV[s.t];
   const s=free.filter(s=>s.n&&LV[s.t]>=lv).sort((a,b)=>score(b)-score(a))[0];if(!s)continue;
   const n=Math.min(s.n,size);x.n-=n;x.days.push(s.d);put(s,n,x.b.id);more=true}}}
 free.forEach(s=>{if(s.n)put(s,s.n,'')});S.slots=out;pick=null;save(1);draw()};
function ring(){if(!('Notification' in window)||Notification.permission!='granted')return;const n=new Date(),m=n.getHours()*60+n.getMinutes();
 S.slots.forEach(s=>{const b=book(s.b),k=iso(n)+' '+s.s;if(!b||s.d!=D[n.getDay()]||m<mins(s.s)||m>=mins(s.s)+5||localStorage.getItem('rang')==k)return;localStorage.setItem('rang',k);
  const x=new Notification(s.s+'–'+s.e+': '+b.name,{body:'Đến giờ học rồi',icon:'icon.png',requireInteraction:true});x.onclick=()=>{window.focus();tab='Bây giờ';draw();x.close()}})}
function allow(){if(!('Notification' in window))return alert('Máy này không hỗ trợ thông báo ở đây');Notification.requestPermission().then(p=>{if(p=='granted'){new Notification('Đã bật nhắc giờ',{body:'Giữ app mở, thu nhỏ cũng được'});ring()}else alert('Thông báo đang bị chặn, hãy cho phép trong cài đặt trang của trình duyệt')})}
const khac2=V['Khác'];V['Khác']=()=>'<h2>Thông báo trên máy này</h2><p><button onclick="allow()">Bật thông báo</button></p>'+khac2();
if(typeof window!='undefined')setInterval(ring,20000);
for(const k of ['Bây giờ','Kế hoạch','Lịch','Nhật ký','Sách','Khác']){const v=V[k];delete V[k];V[k]=v}
if(typeof document!='undefined'){draw();sync();setInterval(()=>{if(tab=='Bây giờ'&&document.activeElement.tagName!='INPUT')draw()},30000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){draw();sync()}});navigator.serviceWorker?.register('sw.js')}
