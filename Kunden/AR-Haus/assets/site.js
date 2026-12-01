{
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const root=document.documentElement;
const WD=['Sonntag','Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag'];
const MO=['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const day=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const lang=d=>WD[d.getDay()]+', '+d.getDate()+'. '+MO[d.getMonth()];
const num=d=>d.getDate()+'.'+(d.getMonth()+1)+'.';
const now=new Date(), today=iso(now);
const euro=n=>n.toFixed(2).replace('.',',')+' €';
const ico=id=>`<svg aria-hidden="true"><use href="#${id}"/></svg>`;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* Handy-Menü */
const mb=$('.menu-btn');
if(mb)mb.addEventListener('click',()=>{root.style.setProperty('--hb',Math.round($('header').getBoundingClientRect().bottom)+'px');const o=root.classList.toggle('open');mb.setAttribute('aria-expanded',o);mb.textContent=o?'Schließen':'Menü'});

/* Kopf */
const headState=()=>root.classList.toggle('scrolled',scrollY>30);
addEventListener('scroll',headState,{passive:true});headState();

/* Sonntage */
const sundays=[];{const d=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  d.setDate(d.getDate()+((7-d.getDay())%7));
  if(iso(d)===today&&now.getHours()>=19)d.setDate(d.getDate()+7);
  for(let i=0;i<8;i++){sundays.push(new Date(d));d.setDate(d.getDate()+7)}}

/* Status auf dem Preisschild */
const live=$('#live');
if(live){const tick=()=>{const n=new Date(),dw=n.getDay(),m=n.getHours()*60+n.getMinutes();
  if(dw===0&&m>=990&&m<1170)live.textContent='Das Buffet läuft gerade';
  else if(dw===0&&m>=780&&m<990)live.textContent='Heute geöffnet, Buffet ab 16:30';
  else{const t=new Date(sundays[0]);t.setHours(16,30,0,0);const d=Math.ceil((t-n)/864e5);live.textContent='Nächstes Buffet '+(d<=1?'morgen':'in '+d+' Tagen')}};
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

/* Termine-Seite: Plakate */
if($('#events')){
 $('#events').innerHTML=up.length?up.map(e=>{const d=day(e.d);return `<article class="ev" id="t-${e.d}">
  <button class="flyer" aria-label="Flyer ${e.t} groß ansehen"><img loading="lazy" src="${fimg(e.f)}" alt="Flyer: ${e.t}" width="760" height="1140"></button>
  <div class="rv"><div class="date">${num(d)}<small>${WD[d.getDay()]}${d.getFullYear()!==now.getFullYear()?' '+d.getFullYear():''}</small></div>
  <h3>${e.t}</h3><p class="facts">${e.i.map(x=>`<span>${x[0]} ${x[1]}</span>`).join('')}</p><p>${e.p}</p>
  <a class="btn" href="${resLink(e.t,e.d)}"><span>Plätze reservieren</span><i>${ico('i-arr')}</i></a></div>
 </article>`}).join(''):'<p>Die nächsten Termine stehen bald hier.</p>';
 $('#past').innerHTML=past.slice(0,3).map(e=>{const d=day(e.d);return `<li><button class="flyer" aria-label="Flyer ${e.t} groß ansehen"><img loading="lazy" src="${fimg(e.f)}" alt="Flyer: ${e.t}" width="520" height="780"></button><div><b>${e.t}</b><span>${num(d)} ${d.getFullYear()}, ${e.s||e.k}</span></div></li>`}).join('');
 if(!past.length)$('.past').hidden=true;
}

/* Startseite: Pinnwand */
if($('#next')){
 const s=sundays[0],rows=[{d:s,h:'buffet.html',t:'Sonntagsbuffet',k:'16:30 bis 19:30 Uhr, 29,50 €',f:'bbq-flyer'}]
  .concat(up.slice(0,3).map(e=>({d:day(e.d),h:'termine.html#t-'+e.d,t:e.t,k:e.k,f:e.f}))).sort((a,b)=>a.d-b.d);
 $('#next').innerHTML=rows.map(r=>`<a class="pin rv${iso(r.d)===today?' today':''}" href="${r.h}"><span class="pic"><img loading="lazy" src="${fimg(r.f)}" alt=""><span class="when"><b>${num(r.d)}</b><span>${iso(r.d)===today?'Heute':WD[r.d.getDay()]}</span></span></span><h3>${r.t}</h3><p>${r.k}</p></a>`).join('');
}

/* Räume-Seite */
if($('#rooms'))$('#rooms').innerHTML=ROOMS.map(r=>`<section class="room" id="${r.id}"><div class="wrap room-h"><h2>${r.t}</h2><p>${r.p}</p></div>
 <div class="strip" tabindex="0" aria-label="Fotos: ${r.t}">${r.f.map(f=>`<figure><img loading="lazy" src="img/${f[0]}.jpg" alt="${f[1]}"><figcaption>${f[1]}</figcaption></figure>`).join('')}</div></section>`).join('');

/* Feiern: Menüs und Anfrage */
if($('#menus')){
 $('#menus').innerHTML=MENUS.map(m=>`<div class="menu rv"><h3>${m[0]}<i></i><span>${euro(m[1])}</span></h3><p>${m[2]}</p></div>`).join('');
 $('#a-menu').innerHTML='<option value="">Besprechen wir noch</option>'+MENUS.map((m,i)=>`<option value="${i}">${m[0]}, ${euro(m[1])}</option>`).join('');
 const est=()=>{const m=MENUS[$('#a-menu').value],n=Math.max(1,+$('#a-n').value||0);
  $('#est').innerHTML=m?`<b>ca. ${euro(m[1]*n)}</b>${n} Personen mal ${euro(m[1])} für „${m[0]}“. Ein Richtwert, den genauen Preis nennt dir Ralph.`:'Wähle ein BBQ-Menü, dann rechnen wir dir einen Richtwert aus.'};
 ['a-menu','a-n'].forEach(i=>$('#'+i).addEventListener('input',est));est();
 $('#a-dat').min=today;
}

/* Reservierung */
const rf=$('#resform');
if(rf){
 const q=new URLSearchParams(location.search),an=$('#r-anlass'),dt=$('#r-datum'),zt=$('#r-zeit');
 const opts=[['Sonntagsbuffet','Sonntagsbuffet „Ribs & More“'],['Tisch','Tisch in der Kneipe']].concat(up.map(e=>[e.t,e.t+', '+num(day(e.d))]));
 an.innerHTML=opts.map(o=>`<option value="${esc(o[0])}">${esc(o[1])}</option>`).join('');
 const want=q.get('anlass');if(want&&opts.some(o=>o[0]===want))an.value=want;
 const fill=()=>{const v=an.value,ev=up.find(e=>e.t===v&&(!q.get('datum')||e.d===q.get('datum')))||up.find(e=>e.t===v);
  if(v==='Sonntagsbuffet'){dt.innerHTML=sundays.map(d=>`<option value="${iso(d)}">${iso(d)===today?'Heute, ':''}${lang(d)}</option>`).join('');zt.innerHTML=['16:30','17:00','17:30','18:00','18:30','19:00'].map(t=>`<option>${t} Uhr</option>`).join('')}
  else if(ev){const d=day(ev.d);dt.innerHTML=`<option value="${ev.d}">${lang(d)} ${d.getFullYear()}</option>`;zt.innerHTML=`<option>${ev.k}</option>`}
  else{const ds=[];const d=new Date(now);for(let i=0;i<42;i++){ds.push(new Date(d));d.setDate(d.getDate()+1)}
   dt.innerHTML=ds.map(d=>`<option value="${iso(d)}">${lang(d)}</option>`).join('');zt.innerHTML=['13:00','15:00','17:00','18:00','19:00','20:00'].map(t=>`<option>${t} Uhr</option>`).join('')}};
 an.addEventListener('change',fill);fill();
 rf.addEventListener('submit',e=>{e.preventDefault();if(!rf.reportValidity())return;
  const d=day(dt.value),n=+$('#r-n').value,nr=String(Math.floor(Math.random()*9000)+1000);
  $('#r-bon').innerHTML=`<div class="bon"><div class="top"><i>AR Haus</i><b>Reservierung</b>Anfrage Nr. ${nr}</div><ul>
   <li><span>${esc(an.options[an.selectedIndex].text)}</span><span></span></li>
   <li><span>${lang(d)}</span><span>${esc(zt.value)}</span></li>
   <li><span>Personen</span><span>${n}</span></li>
   <li><span>Name</span><span>${esc($('#r-name').value)}</span></li></ul>
   <div class="sum"><span>Status</span><b style="font-size:30px">Angefragt</b></div>
   <div class="foot">Ralph bestätigt dir die Reservierung<br>per E-Mail oder Anruf. Danke!</div></div>
   <p class="note" style="margin-top:28px">Entwurf: Hier wird noch nichts verschickt. Auf der fertigen Seite geht die Anfrage per E-Mail an Ralph.</p>`;
  rf.hidden=true;$('#r-bon').hidden=false;$('#r-bon').scrollIntoView({behavior:'smooth',block:'center'})});
}
const af=$('#ask');
if(af)af.addEventListener('submit',e=>{e.preventDefault();af.innerHTML=`<h2>Danke!</h2><p class="lead">Deine Anfrage ist bei Ralph angekommen. Er meldet sich in der Regel am selben Tag mit einem Angebot.</p><p class="note">Entwurf: Hier wird noch nichts verschickt.</p>`});

/* Flyer groß */
const dlg=$('#dlg');
if(dlg){document.addEventListener('click',e=>{const b=e.target.closest('.flyer');if(!b)return;
  const im=b.querySelector('img');$('#dlg-img').src=im.src;$('#dlg-img').alt=im.alt;dlg.showModal?dlg.showModal():dlg.setAttribute('open','')});
 dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()})}

/* Bewegung: wenig, aber sauber */
try{
 const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
 if(calm||!('IntersectionObserver' in window))root.classList.add('all-in');
 const tape=$('#tape');
 if(tape){const T=['Spareribs','Rauchwurst','Nackensteak','Bratkartoffeln','Asje’s Salat','Kräuterbutter','Sweet-Chili-Hähnchen','T-Bone'];tape.innerHTML=T.concat(T,T).map(t=>`<span>${t}</span><em></em>`).join('')}
 if(!root.classList.contains('all-in')){
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.12});
  $$('.rv,.bonbox').forEach(el=>io.observe(el));
 }
 const pic=$('.hero-pic picture'),bar=$('.prog'),cards=$$('.card');let tk=0;
 const move=()=>{tk=0;const y=scrollY,vh=innerHeight;
  if(bar)bar.style.transform=`scaleX(${Math.min(1,y/Math.max(1,root.scrollHeight-vh))})`;
  if(calm)return;
  if(pic&&y<vh*1.3)pic.style.transform=`translate3d(0,${(y*.3).toFixed(1)}px,0)`;
  cards.forEach((c,i)=>{const nx=cards[i+1];if(!nx)return;const p=Math.min(1,Math.max(0,1-(nx.getBoundingClientRect().top-c.getBoundingClientRect().top)/vh));c.style.transform=`scale(${(1-p*.06).toFixed(4)})`;c.style.filter=`brightness(${(1-p*.5).toFixed(3)})`})};
 addEventListener('scroll',()=>{if(!tk)tk=requestAnimationFrame(move)},{passive:true});move();
 /* Galerien mit der Maus ziehen */
 $$('.strip').forEach(s=>{let down=0,sx=0,sl=0;
  s.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse')return;down=1;sx=e.clientX;sl=s.scrollLeft;s.classList.add('drag');e.preventDefault()});
  addEventListener('pointermove',e=>{if(down)s.scrollLeft=sl-(e.clientX-sx)});
  addEventListener('pointerup',()=>{if(!down)return;down=0;const l=s.scrollLeft;s.classList.remove('drag');s.scrollLeft=l})});
}catch(err){root.classList.add('all-in')}
}
{const t=document.querySelector('.memo-toggle');if(t){const r=document.documentElement;let off=0;try{off=localStorage.getItem('arh-memos')==='off'}catch(e){}
 const set=o=>{r.classList.toggle('memos-off',o);t.textContent=o?'Notizen einblenden':'Notizen ausblenden';t.setAttribute('aria-pressed',!o);try{localStorage.setItem('arh-memos',o?'off':'on')}catch(e){}};
 set(off);t.addEventListener('click',()=>set(!r.classList.contains('memos-off')))}}
