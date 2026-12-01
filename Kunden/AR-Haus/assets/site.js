{
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const root=document.documentElement;
const WD=['Sonntag','Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag'];
const WK=['So','Mo','Di','Mi','Do','Fr','Sa'];
const MO=['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
const MK=['Jan.','Feb.','März','Apr.','Mai','Juni','Juli','Aug.','Sep.','Okt.','Nov.','Dez.'];
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const day=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const lang=d=>WD[d.getDay()]+', '+d.getDate()+'. '+MO[d.getMonth()];
const num=d=>d.getDate()+'.'+(d.getMonth()+1)+'.';
const now=new Date(), today=iso(now);
const euro=n=>n.toFixed(2).replace('.',',')+' €';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const CHEV='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7"/></svg>';
const OK='<svg viewBox="0 0 24 24"><path fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

/* Handy-Menü */
const mb=$('.menu-btn');
if(mb)mb.addEventListener('click',()=>{const o=root.classList.toggle('open');mb.setAttribute('aria-expanded',o);mb.textContent=o?'Schließen':'Menü'});

/* Notizen ein/aus */
{const t=$('.memo-toggle');if(t){const set=o=>{root.classList.toggle('memos-off',o);t.textContent=o?'Notizen einblenden':'Notizen ausblenden';t.setAttribute('aria-pressed',!o);try{localStorage.setItem('arh-memos',o?'off':'on')}catch(e){}};
 set(root.classList.contains('memos-off'));t.addEventListener('click',()=>set(!root.classList.contains('memos-off')))}}

/* Sonntage */
const sundays=[];{const d=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  d.setDate(d.getDate()+((7-d.getDay())%7));
  if(iso(d)===today&&now.getHours()>=19)d.setDate(d.getDate()+7);
  for(let i=0;i<8;i++){sundays.push(new Date(d));d.setDate(d.getDate()+7)}}

/* Live-Status im Startbild */
if($('#liveH')){const tick=()=>{const n=new Date(),dw=n.getDay(),m=n.getHours()*60+n.getMinutes(),dot=$('#liveDot');let h,s,on=1;
  if(dw===0&&m>=990&&m<1170){h='Das Buffet läuft';s='Noch bis 19:30 Uhr'}
  else if(dw===0&&m>=780&&m<990){h='Heute geöffnet';s='Buffet ab 16:30 Uhr'}
  else{on=0;const t=new Date(sundays[0]);t.setHours(16,30,0,0);const d=Math.ceil((t-n)/864e5);h='Nächstes Buffet '+(d<=1?'morgen':'in '+d+' Tagen');s=lang(sundays[0])+', 16:30 Uhr'}
  $('#liveH').textContent=h;$('#liveS').textContent=s;dot.classList.toggle('off',!on)};
 tick();setInterval(tick,6e4)}
const EV=[
 {d:'2026-10-03',t:'Highway 34',s:'Live im AR Haus, Eintritt frei',f:'flyer-1'},
 {d:'2026-10-31',t:'Bohemian Royalty',s:'Queen-Coverband, Eintritt frei',f:'flyer-2'},
 {d:'2026-11-14',t:'Oliver Roth goes unplugged',s:'Peter-Maffay-Abend, Eintritt frei',f:'flyer-3'},
 {d:'2026-12-26',t:'Weihnachtsfeier mit Big Rey',f:'flyer-5',k:'Menü ab 12 Uhr, Big Rey ab 20 Uhr',
  i:[['Mittags','ab 12 Uhr'],['Abends','ab 20 Uhr'],['Menü','34,50 € pro Person']],
  p:'Mittags gibt es das Weihnachtsmenü vom Grill: Spareribs, Sweet-Chili-Hähnchen, Spieß (zur Hälfte in Erdnusssauce), Nackensteak, Pommes oder Bratkartoffeln, zwei Salate, Brot, Kräuterbutter und Saucen. Vorspeisen und Desserts kannst du gegen Aufpreis dazubestellen. Abends singt Big Rey, der Partysänger aus den Niederlanden.',
  w:'Hallo Ralph, wir möchten zur Weihnachtsfeier am 26. Dezember kommen. Personen: '},
 {d:'2026-12-31',t:'Silvester im AR Haus',f:'flyer-7',k:'Beginn 20 Uhr, 69 € pro Person',
  i:[['Beginn','20 Uhr'],['Preis','69 € pro Person']],
  p:'Wir verabschieden das alte Jahr zusammen. Den ganzen Abend gibt es Snacks und Häppchen, die Getränke sind im Preis drin.',
  w:'Hallo Ralph, wir möchten Silvester im AR Haus feiern. Personen: '},
 {d:'2027-02-20',t:'Boßelparty',f:'flyer-8',k:'18 bis 1 Uhr, 69 € pro Person',
  i:[['Zeit','18 bis 1 Uhr'],['Preis','69 € pro Person']],
  p:'Nach der Tour geht es bei uns weiter: BBQ-Grünkohl-Buffet, DJ und Getränke sind im Preis drin.',
  w:'Hallo Ralph, wir möchten zur Boßelparty am 20. Februar kommen. Personen: '},
 {d:'2027-02-27',t:'Boßelparty',f:'flyer-8',k:'18 bis 1 Uhr, 69 € pro Person',
  i:[['Zeit','18 bis 1 Uhr'],['Preis','69 € pro Person']],
  p:'Der zweite Termin, gleiches Programm: BBQ-Grünkohl-Buffet, DJ und Getränke sind im Preis drin.',
  w:'Hallo Ralph, wir möchten zur Boßelparty am 27. Februar kommen. Personen: '}
];
const ROOMS=[
 {id:'grosse-kneipe',t:'Große Kneipe',p:'Unser Restaurant mit langen Tischen, Bar und Buffet-Station. Hier steht sonntags das BBQ-Buffet, und hier feiern Geburtstage, Vereine und Weihnachtsfeiern.',
  f:[['grosse-1','Große Kneipe mit langen Tischen und roten Bänken'],['grosse-2','Die Bar der Großen Kneipe mit Hockern'],['grosse-3','Buffet-Station, für einen Geburtstag geschmückt']]},
 {id:'kleine-kneipe',t:'Kleine Kneipe und Biergarten',p:'Das Dorfcafé von Großer Sand: gute Musik, ein kühles Getränk, gemütlich eben. Im Sommer sitzt du draußen im Biergarten unter den Lichterketten.',
  f:[['kleine-5','Theke und großer Holztisch in der Kleinen Kneipe'],['kleine-4','Biergarten am Abend mit Lichterketten'],['kleine-1','Sitzecke mit Blechschildern in der Kleinen Kneipe'],['kleine-3','Bierbänke im Biergarten'],['kleine-7','Lounge-Ecke im Biergarten'],['kleine-2','Eingang zum Biergarten in der Dämmerung']]},
 {id:'im-laden',t:'Im Laden',p:'Unser Partyraum für Feiern und Live-Musik, mit eigener Licht- und Tontechnik. Hier spielen die Bands, und hier kannst du so gut wie jede Feier machen.',
  f:[['laden-5','Partyraum „Im Laden“ mit Stehtischen und Lichttechnik'],['laden-1','Band spielt live vor Publikum im Partyraum'],['laden-3','Tanzfläche mit Lichtanlage'],['laden-6','Konzertabend im Partyraum'],['laden-7','Gäste an der Bar während eines Konzerts']]}
];
const MENUS=[
 ['Probier den Grill',34.5,'Spareribs, Sweet-Chili-Hähnchen, Spieß (zur Hälfte in Erdnusssauce), Nackensteak, Bratkartoffeln mit Zwiebeln und Speck, Asje’s Salat, Tomaten-Gurken-Salat, Kräutersalat, Brot, Kräuterbutter'],
 ['Ribs & More',29.5,'Spareribs, Rauchwurst, Nackensteak, Bratkartoffeln mit Zwiebeln und Speck, Asje’s Salat, Tomaten-Gurken-Salat, Brot, Kräuterbutter'],
 ['Steak & Fire',29.5,'Rauchwurst, Rindersteak (175 g), Sweet-Chili-Hähnchen, frisches Knoblauchbrot, Kräuterbutter, Pfeffersauce, Bratkartoffeln mit Zwiebeln und Speck, Asje’s Salat, verschiedene Saucen'],
 ['T-Bone-Menü',34.5,'T-Bone-Steak (375 g), Bratkartoffeln mit Zwiebeln und Speck, weiße Bohnen in frischer Tomatensauce, frisches Knoblauchbrot, Kräuterbutter, verschiedene Saucen'],
 ['Twentse BBQ',29,'Nackensteak, Hamburger, Spieß (zur Hälfte in Erdnusssauce), Bratkartoffeln mit Zwiebeln und Speck, gegrilltes Gemüse (Zucchini, Paprika, Aubergine), Tomaten-Gurken-Salat, Brot, Kräuterbutter, verschiedene Saucen'],
 ['Western BBQ',27.5,'Spareribs, Mini-Schweinshaxe, Sweet-Chili-Hähnchen, Bratkartoffeln mit Zwiebeln und Speck, Asje’s Salat, Tomaten-Gurken-Salat, Brot, Kräuterbutter'],
 ['Sommer BBQ',27.5,'Hamburger, Spieß (zur Hälfte in Erdnusssauce), Nackensteak, Nudelsalat, Kräutersalat, Kartoffelsalat, Asje’s Salat, Brot, Kräuterbutter']
];

const up=EV.filter(e=>e.d>=today), past=EV.filter(e=>e.d<today).reverse();
const fimg=f=>'img/'+f+'.jpg';
const resLink=(a,d)=>'reservieren.html?anlass='+encodeURIComponent(a)+(d?'&datum='+d:'');
if($('#nextEv')&&up[0]){const d=day(up[0].d);$('#nextEv').textContent=up[0].t;$('#nextEvS').textContent=lang(d)}

/* Termine-Seite */
if($('#events')){
 $('#events').innerHTML=up.length?up.map(e=>{const d=day(e.d);return `<article class="ev" id="t-${e.d}">
  <button class="flyer rv" aria-label="Flyer ${e.t} groß ansehen"><img loading="lazy" src="${fimg(e.f)}" alt="Flyer: ${e.t}" width="760" height="1140"></button>
  <div class="rv" style="--d:.08s"><div class="date">${num(d)}<small>${WD[d.getDay()]}${d.getFullYear()!==now.getFullYear()?' '+d.getFullYear():''}</small></div>
  <h3>${e.t}</h3><p class="facts">${e.i.map(x=>`<span>${x[0]} ${x[1]}</span>`).join('')}</p><p>${e.p}</p>
  <div class="acts" style="margin-top:22px"><a class="btn red" href="${resLink(e.t,e.d)}">Plätze reservieren${CHEV}</a></div></div>
 </article>`}).join(''):'<p>Die nächsten Termine stehen bald hier.</p>';
 $('#past').innerHTML=past.slice(0,3).map(e=>{const d=day(e.d);return `<li><button class="flyer" aria-label="Flyer ${e.t} groß ansehen"><img loading="lazy" src="${fimg(e.f)}" alt="Flyer: ${e.t}" width="520" height="780"></button><div><b>${e.t}</b><span>${num(d)} ${d.getFullYear()} · ${e.s||e.k}</span></div></li>`}).join('');
 if(!past.length)$('.past').hidden=true;
}

/* Startseite: Pinnwand */
if($('#next')){
 const s=sundays[0],rows=[{d:s,h:'buffet.html',t:'Sonntagsbuffet',k:'16:30 bis 19:30 Uhr · 29,50 €',f:'bbq-flyer'}]
  .concat(up.slice(0,3).map(e=>({d:day(e.d),h:'termine.html#t-'+e.d,t:e.t,k:e.k,f:e.f}))).sort((a,b)=>a.d-b.d);
 $('#next').innerHTML=rows.map((r,i)=>`<a class="pin rv" style="--d:${i*.08}s" href="${r.h}"><span class="pic"><img loading="lazy" src="${fimg(r.f)}" alt=""><span class="when glass dk"><b>${iso(r.d)===today?'Heute':num(r.d)}</b>${WD[r.d.getDay()]}</span></span><h3>${r.t}</h3><p>${r.k}</p></a>`).join('');
}

/* Räume-Seite */
if($('#rooms'))$('#rooms').innerHTML=ROOMS.map(r=>`<section class="room" id="${r.id}"><div class="wrap room-h"><h2>${r.t}</h2><p>${r.p}</p></div>
 <div class="strip" tabindex="0" aria-label="Fotos: ${r.t}">${r.f.map(f=>`<figure><img loading="lazy" src="img/${f[0]}.jpg" alt="${f[1]}"><figcaption class="glass dk">${f[1]}</figcaption></figure>`).join('')}</div></section>`).join('');

/* Feiern */
if($('#menus')){
 $('#menus').innerHTML=MENUS.map((m,i)=>`<div class="menu rv" style="--d:${(i%3)*.06}s"><h3>${m[0]}<span>${euro(m[1])}</span></h3><p>${m[2]}</p></div>`).join('');
 $('#a-menu').innerHTML='<option value="">Besprechen wir noch</option>'+MENUS.map((m,i)=>`<option value="${i}">${m[0]}, ${euro(m[1])}</option>`).join('');
 const est=()=>{const m=MENUS[$('#a-menu').value],n=Math.max(1,+$('#a-n').value||0);
  $('#est-what').textContent=m?m[0]:'BBQ-Menü wählen';
  $('#est').innerHTML=m?`<b>ca. ${euro(m[1]*n)}</b>${n} Personen × ${euro(m[1])}. Den genauen Preis nennt dir Ralph.`:'Wähle links ein Menü, dann rechnen wir dir hier einen Richtwert aus.'};
 ['a-menu','a-n'].forEach(i=>$('#'+i).addEventListener('input',est));est();
 $('#a-dat').min=today;
 $('#ask').addEventListener('submit',e=>{e.preventDefault();$('#ask-in').innerHTML=`<div class="done"><div class="ok">${OK}</div><h2>Danke!</h2><p>Deine Anfrage ist bei Ralph angekommen. Er meldet sich mit einem Angebot.</p><p style="font-size:14px">Entwurf: Hier wird noch nichts verschickt.</p></div>`});
}

/* Reservierung: Auswahl-Knöpfe, Zähler, Zusammenfassung */
const rf=$('#resform');
if(rf){
 const q=new URLSearchParams(location.search);
 const A=[{v:'Sonntagsbuffet',t:'Sonntagsbuffet',s:'Ribs & More, 29,50 €'},{v:'Tisch',t:'Tisch in der Kneipe',s:'Einfach so vorbeikommen'}].concat(up.map(e=>({v:e.t+'|'+e.d,t:e.t,s:lang(day(e.d)),ev:e})));
 const st={a:A[0],d:null,z:null,n:2};
 const wantA=q.get('anlass'),wantD=q.get('datum');
 if(wantA){const f=A.find(a=>a.v===wantA||(a.ev&&a.ev.t===wantA&&(!wantD||a.ev.d===wantD)));if(f)st.a=f}
 const seg=(el,items,cur,on)=>{el.innerHTML=items.map((it,i)=>`<button type="button" aria-pressed="${it.v===cur}" data-i="${i}">${esc(it.t)}${it.s?`<small>${esc(it.s)}</small>`:''}</button>`).join('');
  el.onclick=e=>{const b=e.target.closest('button');if(b)on(items[+b.dataset.i])}};
 const render=()=>{
  seg($('#seg-anlass'),A,st.a.v,a=>{st.a=a;st.d=st.z=null;render()});
  let D,Z;
  if(st.a.v==='Sonntagsbuffet'){D=sundays.map(d=>({v:iso(d),t:WK[d.getDay()]+' '+num(d),s:MK[d.getMonth()]}));Z=['16:30','17:00','17:30','18:00','18:30','19:00'].map(t=>({v:t+' Uhr',t:t}))}
  else if(st.a.ev){const d=day(st.a.ev.d);D=[{v:st.a.ev.d,t:WK[d.getDay()]+' '+num(d),s:String(d.getFullYear())}];Z=[{v:st.a.ev.k,t:st.a.ev.k}]}
  else{D=[];const d=new Date(now);for(let i=0;i<28;i++){D.push({v:iso(d),t:(i===0?'Heute':WK[d.getDay()]+' '+num(d)),s:i===0?num(d):MK[d.getMonth()]});d.setDate(d.getDate()+1)}Z=['15:00','17:00','18:00','19:00','20:00'].map(t=>({v:t+' Uhr',t:t}))}
  if(!st.d||!D.some(x=>x.v===st.d))st.d=D[0].v;
  if(!st.z||!Z.some(x=>x.v===st.z))st.z=Z[0].v;
  seg($('#seg-datum'),D,st.d,x=>{st.d=x.v;render()});
  seg($('#seg-zeit'),Z,st.z,x=>{st.z=x.v;render()});
  $('#r-n').textContent=st.n;
  $('#s-what').textContent=st.a.t;$('#s-day').textContent=lang(day(st.d));$('#s-time').textContent=st.z;$('#s-n').textContent=st.n+(st.n===1?' Person':' Personen');
  $('#s-est').innerHTML=st.a.v==='Sonntagsbuffet'?`<b>${euro(29.5*st.n)}</b>für ${st.n} × Buffet, zahlbar vor Ort`:''};
 rf.addEventListener('click',e=>{const b=e.target.closest('[data-step]');if(!b)return;st.n=Math.min(80,Math.max(1,st.n+ +b.dataset.step));render()});
 render();
 rf.addEventListener('submit',e=>{e.preventDefault();if(!rf.reportValidity())return;
  $('#rf-in').innerHTML=`<div class="done"><div class="ok">${OK}</div><h2>Angefragt.</h2><p>${esc(st.a.t)}, ${lang(day(st.d))}, ${esc(st.z)}, ${st.n} ${st.n===1?'Person':'Personen'}.</p><p>Ralph bestätigt dir die Reservierung per E-Mail oder Anruf. Bis bald, ${esc($('#r-name').value.split(' ')[0])}!</p><p style="font-size:14px">Entwurf: Hier wird noch nichts verschickt.</p></div>`;
  $('#rf-in').scrollIntoView({behavior:'smooth',block:'center'})});
}

/* Flyer groß */
const dlg=$('#dlg');
if(dlg){document.addEventListener('click',e=>{const b=e.target.closest('.flyer');if(!b)return;
  const im=b.querySelector('img');$('#dlg-img').src=im.src;$('#dlg-img').alt=im.alt;dlg.showModal?dlg.showModal():dlg.setAttribute('open','')});
 dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()})}

/* Bewegung */
try{
 const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
 if(calm||!('IntersectionObserver' in window))root.classList.add('all-in');
 if(!root.classList.contains('all-in')){
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.12});
  $$('.rv').forEach(el=>io.observe(el));
 }
 /* Buffet-Schritte: der mittlere leuchtet auf */
 const steps=$$('.step');
 if(steps.length){if(calm)steps.forEach(s=>s.classList.add('on'));else{const so=new IntersectionObserver(es=>es.forEach(e=>e.target.classList.toggle('on',e.isIntersecting)),{rootMargin:'-40% 0px -40% 0px'});steps.forEach(s=>so.observe(s));steps[0].classList.add('on')}}
 /* Aussage: Wörter hellen sich beim Scrollen auf */
 const say=$('#say');let ws=[];
 if(say&&!calm){const walk=n=>[...n.childNodes].forEach(c=>{if(c.nodeType===3){const f=document.createDocumentFragment();c.textContent.split(/(\s+)/).forEach(t=>{if(!t)return;if(/^\s+$/.test(t)){f.append(t);return}const k=document.createElement('span');k.className='mw'+(n.classList&&n.classList.contains('r')?' r':'');k.textContent=t;ws.push(k);f.append(k)});c.replaceWith(f)}else walk(c)});walk(say)}
 /* Startbild wächst beim Scrollen auf volle Breite */
 const hm=$('#heroMedia');
 const move=()=>{const vh=innerHeight;
  if(hm&&!calm){const r=hm.getBoundingClientRect();const p=Math.min(1,Math.max(0,(vh-r.top)/(vh*.9)));hm.style.setProperty('--in',(1-p).toFixed(3))}
  if(ws.length){const r=say.getBoundingClientRect(),p=Math.min(1,Math.max(0,(vh*.8-r.top)/(r.height+vh*.3)));const k=Math.round(p*ws.length);ws.forEach((w,i)=>w.classList.toggle('lit',i<k))}};
 let tk=0;addEventListener('scroll',()=>{if(!tk)tk=requestAnimationFrame(()=>{tk=0;move()})},{passive:true});move();
 /* Räume-Karussell */
 const rail=$('#rail');
 if(rail){const bs=$$('[data-rail]');const upd=()=>{bs[0].disabled=rail.scrollLeft<10;bs[1].disabled=rail.scrollLeft>rail.scrollWidth-rail.clientWidth-10};
  bs.forEach(b=>b.addEventListener('click',()=>rail.scrollBy({left:+b.dataset.rail*Math.min(560,rail.clientWidth*.8),behavior:'smooth'})));rail.addEventListener('scroll',upd,{passive:true});upd()}
 /* Galerien ziehen */
 $$('.strip').forEach(s=>{let down=0,sx=0,sl=0;
  s.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse')return;down=1;sx=e.clientX;sl=s.scrollLeft;s.classList.add('drag');e.preventDefault()});
  addEventListener('pointermove',e=>{if(down)s.scrollLeft=sl-(e.clientX-sx)});
  addEventListener('pointerup',()=>{if(!down)return;down=0;const l=s.scrollLeft;s.classList.remove('drag');s.scrollLeft=l})});
}catch(err){root.classList.add('all-in')}
}
