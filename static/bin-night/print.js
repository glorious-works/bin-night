function almanac(){
 if(!pattern)return
 wood('recycling')
 const m=new Date(list[0].date)
 m.setUTCDate(1)
 const monthName=d=>d.toLocaleDateString('en-GB',{month:'long',timeZone:'UTC'})
 const stamp=d=>monthName(d)+' '+d.getUTCFullYear()
 const last=new Date(m)
 last.setUTCMonth(last.getUTCMonth()+11)
 const keys=list.slice(0,2).map(c=>c.paused?list.find(other=>other.recycle===c.recycle&&!other.paused):c).sort((a,b)=>Number(b.recycle)-Number(a.recycle))
 let html=`<div class="cover">
 <svg viewBox="0 0 1900 480" aria-hidden="true">
 <defs><linearGradient id="fade"><stop stop-color="#041747"/><stop offset="1" stop-color="#041747" stop-opacity="0"/></linearGradient></defs>
 <rect width="1900" height="480" fill="#041747"/>
 <use href="#wood-recycling" transform="translate(896 -189.33) scale(.65365)"/>
 <rect x="895" width="160" height="480" fill="url(#fade)"/>
 </svg>
 <div><b>St Albans and District</b><h2>Bin Night<span>.</span></h2><p>${stamp(m)} to ${stamp(last)}</p></div></div>
 <div class="keys">${keys.map(c=>`<div>${icons(c)}<p><strong>${c.name}</strong>${c.text}</p></div>`).join('')}</div>
 <div id="months">`
 for(let i=0;i<12;i++){
  const start=+m
  html+=`<section><h3>${monthName(m)} <span>${m.getUTCFullYear()}</span></h3>`
  m.setUTCMonth(m.getUTCMonth()+1)
  for(const c of list.filter(c=>c.date>=start&&c.date<m)){
   const date=label(c.date).split(' ').slice(0,2).join(' ')
   const mark=c.christmas?'*':c.flag?'†':''
   html+=`<p><b class="${mark?'changed':''}">${date}<em>${mark}</em></b>${icons(c)}<span>${c.name}${c.garden?' + garden':''}</span></p>`
  }
  html+='</section>'
 }
 const edition=new Date(today).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
 const seasonal=list.filter(c=>c.christmas&&c.date<m).at(-1)?.season
 const short=t=>new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
 const gardenBreak=list.find(c=>c.paused&&c.date<m)?.season
 $('year').innerHTML=html+`</div><div class="notes">
 ${seasonal?'<a class="qr" aria-label="Council Christmas timetable" href="'+seasonal.source+'">'+seasonal.qr+'</a>':''}
 <div><strong>Put bins out the evening before collection.</strong><span class="maker">Glorious Works<span class="dot">.</span></span></div>
 <p>${edition} edition · ${$('source').textContent} Unmarked dates are projected. <em>†</em> Bank holiday change.</p>
 ${seasonal?`<p><em>*</em> <a href="${seasonal.source}">Council Christmas changes</a> confirmed through ${short(seasonal.changes.at(-1)[1])}. Normal rounds resume ${short(seasonal.normal)}.</p>`:''}
 ${gardenBreak?`<p>Garden waste pauses from ${short(gardenBreak.gardenStop)} and resumes from ${short(gardenBreak.gardenRestart)}.</p>`:''}</div>`
}
