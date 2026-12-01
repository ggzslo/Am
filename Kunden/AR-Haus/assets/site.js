{
const WA='https://wa.me/4915115584083?text=';
const wa=t=>WA+encodeURIComponent(t);
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const root=document.documentElement;
const go=u=>{const a=document.createElement('a');a.href=u;a.target='_blank';a.rel='noopener';document.body.appendChild(a);a.click();a.remove()};
const WD=['Sonntag','Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag'];
const MO=['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
const MOK=['Jan.','Feb.','März','Apr.','Mai','Juni','Juli','Aug.','Sep.','Okt.','Nov.','Dez.'];
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const day=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const lang=d=>WD[d.getDay()]+', '+d.getDate()+'. '+MO[d.getMonth()];
const kurz=d=>d.getDate()+'. '+MOK[d.getMonth()];
const now=new Date(), today=iso(now);
const euro=n=>n.toFixed(2).replace('.',',')+' €';
const SPA=!!window.SPA;
const L=h=>{if(!SPA)return h;const f=h.split('#')[0].replace('.html','');return '#'+(f==='index'?'start':f)};
const ico=id=>`<svg aria-hidden="true"><use href="#${id}"/></svg>`;

$$('[data-wa]').forEach(a=>{a.href=wa(a.dataset.wa);a.target='_blank';a.rel='noopener'});

/* Handy-Menü */
const mb=$('.menu-btn');
if(mb)mb.addEventListener('click',()=>{root.style.setProperty('--hb',Math.round($('header').getBoundingClientRect().bottom)+'px');const o=root.classList.toggle('open');mb.setAttribute('aria-expanded',o);mb.querySelector('span').textContent=o?'Schließen':'Menü'});
$$('nav.main a').forEach((a,i)=>{a.style.setProperty('--i',i);const t=a.textContent;a.innerHTML=`<span data-t="${t.replace(/"/g,'&quot;')}">${a.innerHTML}</span>`});

/* Sonntage */
const sundays=[];{const d=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  d.setDate(d.getDate()+((7-d.getDay())%7));
  if(iso(d)===today&&now.getHours()>=19)d.setDate(d.getDate()+7);
  for(let i=0;i<6;i++){sundays.push(new Date(d));d.setDate(d.getDate()+7)}}
const rs=$('#res-d');
if(rs){rs.innerHTML=sundays.map(d=>`<option value="${iso(d)}">${iso(d)===today?'Heute, ':''}${lang(d)}</option>`).join('');
 $('#res').addEventListener('submit',e=>{e.preventDefault();
  const d=day(rs.value),n=Math.max(1,+$('#res-n').value||1);
  go(wa(`Hallo Ralph, wir möchten am ${lang(d)} zum BBQ-Buffet kommen, mit ${n} ${n===1?'Person':'Personen'}. `))})}


/* Live-Status und Countdown zum Buffet */
const live=$('#live');
if(live){const tick=()=>{const n=new Date(),dw=n.getDay(),m=n.getHours()*60+n.getMinutes();let h,s;
  if(dw===0&&m>=990&&m<1170){h='Das Buffet läuft';s='Bis 19:30 Uhr, komm vorbei'}
  else if(dw===0&&m>=780&&m<990){h='Heute geöffnet';s='Buffet ab 16:30 Uhr'}
  else{const t=new Date(sundays[0]);t.setHours(16,30,0,0);const ms=Math.max(0,t-n),d=Math.floor(ms/864e5),hh=Math.floor(ms/36e5)%24,mm=Math.floor(ms/6e4)%60;
   live.innerHTML=`<span class="tag">Nächstes Buffet · ${lang(sundays[0])}</span><div class="clock"><span><b>${String(d).padStart(2,'0')}</b>Tage</span><span><b>${String(hh).padStart(2,'0')}</b>Std</span><span><b>${String(mm).padStart(2,'0')}</b>Min</span></div>`;return}
  live.innerHTML=`<span class="tag">${lang(n)}</span><b>${h}</b><small>${s}</small>`};
 tick();setInterval(tick,3e4)}

/* Kopf: Zustand beim Scrollen */
let lastY=0;const headState=()=>{const y=scrollY;root.classList.toggle('scrolled',y>40);root.classList.toggle('hide-head',y>lastY&&y>500&&!root.classList.contains('open'));lastY=y};
addEventListener('scroll',headState,{passive:true});headState();

/* Termine */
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
const up=EV.filter(e=>e.d>=today), past=EV.filter(e=>e.d<today).reverse();
const fimg=f=>'img/'+f+'.jpg';
if($('#events')){
 $('#events').innerHTML=up.length?up.map(e=>{const d=day(e.d);return `<article class="ev" id="t-${e.d}">
  <div class="day">${kurz(d)}<small>${WD[d.getDay()]}${d.getFullYear()!==now.getFullYear()?' '+d.getFullYear():''}</small></div>
  <div><h3>${e.t}</h3><dl>${e.i.map(x=>`<div><dt>${x[0]}</dt><dd>${x[1]}</dd></div>`).join('')}</dl><p>${e.p}</p>
  <a class="more" target="_blank" rel="noopener" href="${wa(e.w)}">Per WhatsApp anmelden ${ico('i-arr')}</a></div>
  <button class="flyer" aria-label="Flyer ${e.t} groß ansehen"><img loading="lazy" src="${fimg(e.f)}" alt="Flyer: ${e.t}" width="760" height="1140"></button>
 </article>`}).join(''):'<p>Die nächsten Termine stehen bald hier.</p>';
 $('#past').innerHTML=past.slice(0,3).map(e=>{const d=day(e.d);return `<li><button class="flyer" aria-label="Flyer ${e.t} groß ansehen"><img loading="lazy" src="${fimg(e.f)}" alt="Flyer: ${e.t}" width="520" height="780"></button><div><b>${e.t}</b><span>${kurz(d)}, ${e.s||e.k}</span></div></li>`}).join('');
 if(!past.length)$('.past').hidden=true;
}
if($('#next')){
 const s=sundays[0],rows=[{d:s,h:L('buffet.html'),t:'Sonntagsbuffet',k:'16:30 bis 19:30 Uhr, 29,50 €',f:'bbq-flyer'}]
  .concat(up.slice(0,3).map(e=>({d:day(e.d),h:L('termine.html#t-'+e.d),t:e.t,k:e.k,f:e.f}))).sort((a,b)=>a.d-b.d);
 $('#next').innerHTML=rows.map(r=>`<a href="${r.h}" data-peek="${fimg(r.f)}"><span class="d">${iso(r.d)===today?'Heute':kurz(r.d)}<small>${WD[r.d.getDay()]}</small></span><b>${r.t}</b><span class="k">${r.k}</span>${ico('i-arr')}</a>`).join('');
}

/* Räume */
const ROOMS=[
 {id:'grosse-kneipe',t:'Große Kneipe',p:'Unser Restaurant mit langen Tischen, Bar und Buffet-Station. Hier steht sonntags das BBQ-Buffet, und hier feiern Geburtstage, Vereine und Weihnachtsfeiern.',
  f:[['grosse-1','Große Kneipe mit langen Tischen und roten Bänken'],['grosse-2','Die Bar der Großen Kneipe mit Hockern'],['grosse-3','Buffet-Station, für einen Geburtstag geschmückt']]},
 {id:'kleine-kneipe',t:'Kleine Kneipe und Biergarten',p:'Das Dorfcafé von Großer Sand: gute Musik, ein kühles Getränk, gemütlich eben. Im Sommer sitzt du draußen im Biergarten unter den Lichterketten.',
  f:[['kleine-5','Theke und großer Holztisch in der Kleinen Kneipe'],['kleine-4','Biergarten am Abend mit Lichterketten'],['kleine-1','Sitzecke mit Blechschildern in der Kleinen Kneipe'],['kleine-3','Bierbänke im Biergarten'],['kleine-7','Lounge-Ecke im Biergarten'],['kleine-2','Eingang zum Biergarten in der Dämmerung']]},
 {id:'im-laden',t:'Im Laden',p:'Unser Partyraum für Feiern und Live-Musik, mit eigener Licht- und Tontechnik. Hier spielen die Bands, und hier kannst du so gut wie jede Feier machen.',
  f:[['laden-5','Partyraum „Im Laden“ mit Stehtischen und Lichttechnik'],['laden-1','Band spielt live vor Publikum im Partyraum'],['laden-3','Tanzfläche mit Lichtanlage'],['laden-6','Konzertabend im Partyraum'],['laden-7','Gäste an der Bar während eines Konzerts']]}
];
if($('#rooms'))$('#rooms').innerHTML=ROOMS.map(r=>`<section class="room" id="${r.id}"><div class="wrap"><div class="idx"><b>Raum ${String(ROOMS.indexOf(r)+1).padStart(2,'0')}</b><i></i><span>von 03</span></div></div><div class="wrap room-h"><h2>${r.t}</h2><p>${r.p}</p></div>
 <div class="strip" tabindex="0" aria-label="Fotos: ${r.t}">${r.f.map((f,i)=>`<figure style="--i:${i}"><img loading="lazy" src="img/${f[0]}.jpg" alt="${f[1]}"></figure>`).join('')}</div><div class="wrap strip-meta"><span>${String(r.f.length).padStart(2,'0')} Fotos</span><span class="pg"><i></i></span><span>Ziehen oder wischen</span></div></section>`).join('');

/* BBQ-Menüs */
const MENUS=[
 ['Probier den Grill',34.5,'Spareribs, Sweet-Chili-Hähnchen, Spieß (zur Hälfte in Erdnusssauce), Nackensteak, Bratkartoffeln mit Zwiebeln und Speck, Asje’s Salat, Tomaten-Gurken-Salat, Kräutersalat, Brot, Kräuterbutter'],
 ['Ribs & More',29.5,'Spareribs, Rauchwurst, Nackensteak, Bratkartoffeln mit Zwiebeln und Speck, Asje’s Salat, Tomaten-Gurken-Salat, Brot, Kräuterbutter'],
 ['Steak & Fire',29.5,'Rauchwurst, Rindersteak (175 g), Sweet-Chili-Hähnchen, frisches Knoblauchbrot, Kräuterbutter, Pfeffersauce, Bratkartoffeln mit Zwiebeln und Speck, Asje’s Salat, verschiedene Saucen'],
 ['T-Bone-Menü',34.5,'T-Bone-Steak (375 g), Bratkartoffeln mit Zwiebeln und Speck, weiße Bohnen in frischer Tomatensauce, frisches Knoblauchbrot, Kräuterbutter, verschiedene Saucen'],
 ['Twentse BBQ',29,'Nackensteak, Hamburger, Spieß (zur Hälfte in Erdnusssauce), Bratkartoffeln mit Zwiebeln und Speck, gegrilltes Gemüse (Zucchini, Paprika, Aubergine), Tomaten-Gurken-Salat, Brot, Kräuterbutter, verschiedene Saucen'],
 ['Western BBQ',27.5,'Spareribs, Mini-Schweinshaxe, Sweet-Chili-Hähnchen, Bratkartoffeln mit Zwiebeln und Speck, Asje’s Salat, Tomaten-Gurken-Salat, Brot, Kräuterbutter'],
 ['Sommer BBQ',27.5,'Hamburger, Spieß (zur Hälfte in Erdnusssauce), Nackensteak, Nudelsalat, Kräutersalat, Kartoffelsalat, Asje’s Salat, Brot, Kräuterbutter']
];
if($('#menus')){
 $('#menus').innerHTML=MENUS.map(m=>`<div class="menu"><h3>${m[0]}<span>${euro(m[1])}</span></h3><p>${m[2]}</p></div>`).join('');
 $('#a-menu').innerHTML='<option value="">Besprechen wir noch</option>'+MENUS.map((m,i)=>`<option value="${i}">${m[0]}, ${euro(m[1])}</option>`).join('');
 const est=()=>{const m=MENUS[$('#a-menu').value],n=Math.max(1,+$('#a-n').value||0);
  $('#est').innerHTML=m?`<b>ca. ${euro(m[1]*n)}</b>${n} Personen mal ${euro(m[1])} für „${m[0]}“. Das ist ein Richtwert, den genauen Preis nennt dir Ralph.`:'Wähle ein BBQ-Menü, dann rechnen wir dir einen Richtwert aus.'};
 ['a-menu','a-n'].forEach(i=>$('#'+i).addEventListener('input',est));est();
 $('#a-dat').min=today;
 $('#ask').addEventListener('submit',e=>{e.preventDefault();
  const m=MENUS[$('#a-menu').value],dt=$('#a-dat').value,l=['Hallo Ralph, ich möchte eine Feier anfragen.','Anlass: '+$('#a-was').value,'Wo: '+$('#a-wo').value,
   'Datum: '+(dt?lang(day(dt))+' '+day(dt).getFullYear():'noch offen'),'Personen: '+$('#a-n').value,'BBQ-Menü: '+(m?m[0]:'besprechen wir noch')];
  if($('#a-msg').value.trim())l.push('Außerdem: '+$('#a-msg').value.trim());
  if($('#a-name').value.trim())l.push('Viele Grüße, '+$('#a-name').value.trim());
  go(wa(l.join('\n')))});
}

/* Flyer groß */
const dlg=$('#dlg');
if(dlg){document.addEventListener('click',e=>{const b=e.target.closest('.flyer');if(!b)return;
  const im=b.querySelector('img');$('#dlg-img').src=im.src;$('#dlg-img').alt=im.alt;dlg.showModal?dlg.showModal():dlg.setAttribute('open','')});
 dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()})}

/* Vorschau: Seiten per #name */
const views=$$('.view');
const show=n=>{const v=views.find(x=>x.dataset.view===n)||views[0];views.forEach(x=>x.classList.toggle('on',x===v));
 document.title=v.dataset.title;const id=v.dataset.view==='start'?'index':v.dataset.view;
 $$('nav.main a').forEach(a=>a.toggleAttribute('aria-current',a.getAttribute('href')==='#'+v.dataset.view));
 root.classList.remove('open');if(mb){mb.setAttribute('aria-expanded',false);mb.querySelector('span').textContent='Menü'}
 scrollTo({top:0,behavior:'instant'})};
if(SPA){show(location.hash.slice(1));addEventListener('hashchange',()=>show(location.hash.slice(1)))}

/* Bewegung */
try{
 const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
 const fine=matchMedia('(hover:hover) and (pointer:fine)').matches;
 if(calm||!('IntersectionObserver' in window))root.classList.add('all-in');
 /* Preloader nur beim ersten Besuch */
 const pre=$('.pre');
 if(pre){let seen=0;try{seen=sessionStorage.getItem('arh-pre')}catch(_){}
  if(seen||calm){root.classList.add('no-pre')}else{try{sessionStorage.setItem('arh-pre',1)}catch(_){}
   root.style.setProperty('--pd','1.5s');setTimeout(()=>root.style.removeProperty('--pd'),4000);
   const n=pre.querySelector('.n'),bi=pre.querySelector('.bar-l i'),t0=performance.now(),D=1500;
   const st=t=>{const p=Math.min(1,(t-t0)/D),e=1-Math.pow(1-p,3);n.textContent=String(Math.round(e*100)).padStart(3,'0');bi.style.transform=`scaleX(${e})`;if(p<1)requestAnimationFrame(st);else pre.classList.add('out')};requestAnimationFrame(st)}}


 /* Überschriften Wort für Wort */
 $$('h1,h2').forEach(h=>{let i=0;const walk=n=>{[...n.childNodes].forEach(c=>{
   if(c.nodeType===3){const f=document.createDocumentFragment();c.textContent.split(/(\s+)/).forEach(t=>{
     if(!t)return;if(/^\s+$/.test(t)){f.append(' ');return}
     const o=document.createElement('span'),k=document.createElement('span');o.className='w';k.textContent=t;k.style.setProperty('--i',i++);o.append(k);f.append(o)});c.replaceWith(f)}
   else if(c.nodeType===1&&c.tagName!=='BR')walk(c)})};walk(h)});

 /* Laufband */
 const tape=$('#tape');
 if(tape){const T=['Spareribs','Rauchwurst','Nackensteak','Bratkartoffeln','Asje’s Salat','Kräuterbutter','Sweet-Chili-Hähnchen','T-Bone'];
  tape.innerHTML=T.concat(T,T).map(t=>`<span>${t}</span><em></em>`).join('')}

 if(!root.classList.contains('all-in')){
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.15,rootMargin:'0px 0px -5% 0px'});
  $$('h1,h2,.rv,.hero-pic,.ph,.strip,.idx,.ev,.bonbox,.time,.menu,.stats').forEach(el=>io.observe(el));
 }


 /* Manifest: Wörter leuchten beim Scrollen auf */
 const man=$('.manifest p');
 if(man&&!calm){const ws=[];const walk=n=>[...n.childNodes].forEach(c=>{if(c.nodeType===3){const f=document.createDocumentFragment();c.textContent.split(/(\s+)/).forEach(t=>{if(!t)return;if(/^\s+$/.test(t)){f.append(t);return}const k=document.createElement('span');k.className='mw';k.textContent=t;ws.push(k);f.append(k)});c.replaceWith(f)}else walk(c)});walk(man);
  const lit=()=>{const r=man.getBoundingClientRect(),vh=innerHeight,p=Math.min(1,Math.max(0,(vh*.85-r.top)/(r.height+vh*.35)));const k=Math.round(p*ws.length);ws.forEach((w,i)=>w.classList.toggle('lit',i<k))};
  addEventListener('scroll',()=>requestAnimationFrame(lit),{passive:true});lit()}

 /* Zahlen zählen hoch */
 $$('.stats b[data-n]').forEach(b=>{const io2=new IntersectionObserver(es=>{if(!es[0].isIntersecting)return;io2.disconnect();const to=+b.dataset.n,suf=b.dataset.s||'',t0=performance.now();
  const st=t=>{const p=Math.min(1,(t-t0)/1600),e=1-Math.pow(1-p,4);b.textContent=(calm?to:Math.round(to*e))+suf;if(p<1&&!calm)requestAnimationFrame(st)};requestAnimationFrame(st)});io2.observe(b)});
 $$('.stats div').forEach((d,i)=>d.style.setProperty('--i',i));

 /* Raumkarten: die untere schiebt sich über die obere */
 const cards=$$('.card');
 const stack=()=>{if(calm)return;cards.forEach((c,i)=>{const nx=cards[i+1];if(!nx){c.style.transform='';return}const r=nx.getBoundingClientRect(),top=c.getBoundingClientRect().top,p=Math.min(1,Math.max(0,1-(r.top-top)/innerHeight));c.style.transform=`scale(${(1-p*.07).toFixed(4)})`;c.style.filter=`brightness(${(1-p*.55).toFixed(3)})`})};
 if(cards.length){addEventListener('scroll',()=>requestAnimationFrame(stack),{passive:true});stack()}

 /* Galerie-Fortschritt */
 $$('.strip').forEach(s=>{const bar=s.nextElementSibling&&s.nextElementSibling.querySelector('.pg i');if(!bar)return;const u=()=>{const m=s.scrollWidth-s.clientWidth;bar.style.transform=`scaleX(${(.15+.85*(m?s.scrollLeft/m:1)).toFixed(3)})`};s.addEventListener('scroll',u,{passive:true});u()});

 /* Scroll: Fortschritt, Parallax, Laufband */
 const pic=$('.hero-pic picture'),bar=$('.prog');let tick=0;
 const move=()=>{tick=0;const y=scrollY,vh=innerHeight;
  if(bar)bar.style.transform=`scaleX(${Math.min(1,y/Math.max(1,root.scrollHeight-vh))})`;
  if(calm)return;
  if(pic&&y<vh*1.4)pic.style.transform=`translate3d(0,${(y*.32).toFixed(1)}px,0) scale(${(1+y/vh*.08).toFixed(4)})`;
  const phi=document.querySelector(SPA?'.view.on .ph-img img':'.ph-img img');
  if(phi){const r=phi.parentElement.getBoundingClientRect();if(r.bottom>0&&r.top<vh)phi.style.transform=`translate3d(0,${(-(r.top+r.height)/(vh+r.height)*14).toFixed(2)}%,0)`}
  if(tape){const r=tape.parentElement.getBoundingClientRect();if(r.top<vh&&r.bottom>0)tape.style.transform=`translate3d(${(-(vh-r.top)*.5-30).toFixed(1)}px,0,0)`}};
 addEventListener('scroll',()=>{if(!tick)tick=requestAnimationFrame(move)},{passive:true});move();

 if(fine&&!calm){

  /* Cursor-Punkt und magnetische Knöpfe */
  const cur=document.createElement('div');cur.className='cur';document.body.append(cur);
  let cx=0,cy=0,kx=0,ky=0;addEventListener('pointermove',e=>{cx=e.clientX;cy=e.clientY;cur.classList.add('on')},{passive:true});
  const cl=()=>{kx+=(cx-kx)*.2;ky+=(cy-ky)*.2;cur.style.transform=`translate3d(${kx.toFixed(1)}px,${ky.toFixed(1)}px,0)`;requestAnimationFrame(cl)};cl();
  document.addEventListener('pointerover',e=>{const t=e.target;cur.classList.toggle('big',!!t.closest('a,button,select,input,label'));cur.classList.toggle('hide',!!t.closest('.strip,#next,.card'))});
  $$('.btn,.cta i,.seal,.card i').forEach(b=>{b.addEventListener('pointermove',e=>{const r=b.getBoundingClientRect();b.style.translate=`${((e.clientX-r.left-r.width/2)*.22).toFixed(1)}px ${((e.clientY-r.top-r.height/2)*.3).toFixed(1)}px`});b.addEventListener('pointerleave',()=>{b.style.translate=''});b.style.transition='translate .6s cubic-bezier(.16,1,.3,1),transform .5s cubic-bezier(.16,1,.3,1),color .5s,background .5s,box-shadow .5s'});
  /* Flyer folgt dem Mauszeiger */
  const box=$('#next');
  if(box){const pk=document.createElement('div');pk.className='peek';pk.innerHTML='<img alt="">';document.body.append(pk);
   const pim=pk.firstChild;let tx=0,ty=0,x=0,y=0,run=0;
   const loop=()=>{x+=(tx-x)*.16;y+=(ty-y)*.16;pk.style.transform=`translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;run=Math.abs(tx-x)+Math.abs(ty-y)>.5?requestAnimationFrame(loop):0};
   box.addEventListener('pointermove',e=>{tx=e.clientX+28;ty=e.clientY-150;if(!run)run=requestAnimationFrame(loop)});
   box.querySelectorAll('a').forEach(a=>a.addEventListener('pointerenter',e=>{pim.src=a.dataset.peek;if(!pk.classList.contains('on')){x=tx=e.clientX+28;y=ty=e.clientY-150}pk.classList.add('on')}));
   box.addEventListener('pointerleave',()=>pk.classList.remove('on'))}
  /* Galerien zum Ziehen */
  const strips=$$('.strip');
  if(strips.length){const dm=document.createElement('div');dm.className='dragme';dm.textContent='Ziehen';document.body.append(dm);
   strips.forEach(s=>{let down=0,sx=0,sl=0,moved=0;
    s.addEventListener('pointerenter',()=>dm.classList.add('on'));
    s.addEventListener('pointerleave',()=>{dm.classList.remove('on','down');if(down){down=0;s.classList.remove('drag')}});
    s.addEventListener('pointermove',e=>{dm.style.transform=`translate3d(${e.clientX}px,${e.clientY}px,0)`;if(!down)return;const dx=e.clientX-sx;if(Math.abs(dx)>3)moved=1;s.scrollLeft=sl-dx});
    s.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse')return;down=1;moved=0;sx=e.clientX;sl=s.scrollLeft;s.classList.add('drag');dm.classList.add('down');e.preventDefault()});
    addEventListener('pointerup',()=>{if(!down)return;down=0;dm.classList.remove('down');const l=s.scrollLeft;s.classList.remove('drag');s.scrollLeft=l});
   })}
 }

 /* Vorhang beim Seitenwechsel */
 if(!calm){
  document.addEventListener('click',e=>{const a=e.target.closest('a');if(!a||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||a.target)return;
   const h=a.getAttribute('href')||'';
   if(SPA&&/^#[a-z]+$/.test(h)&&!a.hasAttribute('data-down')){e.preventDefault();const cur=$('.view.on');if(cur&&cur.dataset.view===h.slice(1)){scrollTo({top:0,behavior:'smooth'});return}
     root.classList.add('leaving');setTimeout(()=>{history.pushState(null,'',h);show(h.slice(1));const c=$('.curtain');root.classList.remove('leaving');c.style.animation='none';c.firstChild.style.animation='none';void c.offsetWidth;c.style.animation='';c.firstChild.style.animation='';move()},430);return}if(!/^[a-z-]+\.html(#.*)?$/.test(h))return;
   const here=location.pathname.split('/').pop()||'index.html';if(h.split('#')[0]===here)return;
   e.preventDefault();root.classList.add('leaving');setTimeout(()=>{location.href=h},430)});
  addEventListener('popstate',()=>SPA&&show(location.hash.slice(1)));
  addEventListener('pageshow',e=>{if(e.persisted)root.classList.remove('leaving')});
 }
}catch(err){root.classList.add('all-in');root.classList.remove('leaving')}
}
