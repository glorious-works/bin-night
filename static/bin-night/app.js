const $=id=>document.getElementById(id)
const day=86400000, iso=t=>new Date(t).toISOString().slice(0,10)
const label=(t,weekday='short',month='short')=>new Date(t).toLocaleDateString('en-GB',{weekday,month,day:'numeric',timeZone:'UTC'})
const weekdays=['Monday','Tuesday','Wednesday','Thursday','Friday']
let pattern=null,offset=0,today,monday,list
try{pattern=JSON.parse(localStorage.getItem('bin-night-local-v1'))}catch{}
let seasons=[],holidays=[],revised=new Map()
function install(data){
 if(!data.seasons.length||!data.holidays.length)throw Error('Missing calendar')
 const map=new Map(data.seasons.flatMap(s=>s.changes))
 seasons=data.seasons
 revised=map
 holidays=data.holidays
}
async function refresh(){
 try{
  const response=await fetch('dates.json',{cache:'no-store',signal:AbortSignal.timeout(12000)})
  if(!response.ok)throw Error('Missing calendar')
  const data=await response.json()
  install(data)
  render()
 }catch{
  if(!seasons.length){
   $('answer').textContent='Dates unavailable.'
   $('next').innerHTML='<a style="color:inherit" href="https://www.stalbans.gov.uk/rubbish-collections">Check the council’s collection dates ↗</a>'
  }
 }
}
function collectionDate(base){
 const christmas=revised.get(iso(base))
 if(christmas)return Date.parse(christmas)
 const monday=base-(new Date(base).getUTCDay()-1)*day
 return holidays.some(h=>Date.parse(h)<=base&&Date.parse(h)>=monday)?base+day:base
}
function collection(base){
 const p=pattern
 const recycle=(base-p.anchor)%(14*day)===0
 const christmas=revised.get(iso(base))
 const date=collectionDate(base)
 const late=!christmas&&date!==base
 const shift=(date-base)/day
 const flag=shift?['','One day','Two days','Three days','Four days'][shift]+' later':''
 const scheduled=p.garden==='both'||p.garden===(recycle?'recycling':'rubbish')
 const season=seasons.find(s=>base>=Date.parse(s.changes[0][0])&&base<Date.parse(s.normal))
 const paused=scheduled&&seasons.some(s=>date>=Date.parse(s.gardenStop)&&date<Date.parse(s.gardenRestart))
 const garden=scheduled&&!paused
 const bins=[...(recycle?['Black bin','paper box']:['Brown bin']),...(garden?['green garden bin']:[]),'food caddy']
 const text=bins.slice(0,-1).join(', ')+' and food caddy.'
 const reason=christmas?flag+' for Christmas.':late?'One day later for the bank holiday.':''
 return {season,base,date,recycle,garden,text,name:recycle?'Recycling':'Rubbish',flag,christmas,paused,reason:reason+(paused?' No garden waste this round.':'')}
}
function icons(c){
 const kind=c.recycle?'recycling':'rubbish'
 const left=c.recycle?350:449
 const start=left-(c.garden?119:0)
 const end=c.recycle?602:615
 const green=c.garden?`<g transform="translate(${start-402} 75) scale(.91)">${printBin('garden')}</g>`:''
 return `<svg viewBox="${start-6} 739 ${end-start+12} 190" aria-hidden="true">
 <path fill="#142a7a" opacity=".18" d="M${start} 910l48-9 ${end-start-48} 5 -29 8 -86 7Z"/>
 ${green}${printBin(kind)}</svg>`
}
function render(now=new Date()){
 const local=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',hourCycle:'h23'})
 const fields=Object.fromEntries(local.formatToParts(now).map(a=>[a.type,+a.value]))
 today=Date.UTC(fields.year,fields.month-1,fields.day)
 monday=today-((new Date(today).getUTCDay()+6)%7)*day
 const a=Astronomy.MoonPhase(now)*Math.PI/180, k=Math.cos(a)
 $('shadow').setAttribute('d',`M50 1A49 49 0 0 ${a<Math.PI?0:1} 50 99A${Math.abs(k)*49} 49 0 0 ${(k>0)===(a<Math.PI)?0:1} 50 1`)
 $('today').textContent=label(today,'long','long')
 $('results').hidden=!pattern
 $('start').hidden=!!pattern
 if(!pattern){
  if(!$('homeSearch').firstChild){
   $('homeSearch').append($('search').content.cloneNode(true))
   bindSearch()
  }
  $('round').textContent='Find my round'
  $('answer').innerHTML='Which bins <br>tonight<span>?</span>'
  $('next').textContent=''
  $('what').textContent=''
  $('warning').textContent=''
  $('kerb').innerHTML=''
  $('year').innerHTML=''
  return
 }
 $('homeSearch').replaceChildren()
 const weekday=pattern.weekday
 list=Array.from({length:60},(_,i)=>collection(monday+(weekday+(i-1)*7)*day)).filter(c=>c.date>today||(c.date===today&&fields.hour<12))
 const c=list[0],n=(c.date-today)/day
 $('kerb').innerHTML=n===1?kerb(c):''
 $('round').textContent=weekdays[weekday]+' round'
 $('answer').innerHTML=(n>1?'Nothing out <br>tonight':c.name+' <br>'+(n?'out tonight':'this morning'))+'<span>.</span>'
 $('next').textContent=n===0?'':n===1?'Collection tomorrow, '+label(c.date,'long','long')+'.':n===2?c.name+' goes out tomorrow evening.':c.name+' goes out on '+label(c.date-day,'long','long')+'.'
 $('what').textContent=c.text
 $('warning').textContent=c.reason
 $('source').textContent='Based on your '+weekdays[weekday]+' round.'
 schedule()
}
function schedule(){
 const seasonal=list.slice(offset,offset+5).find(item=>item.christmas)?.season
 $('council').href=seasonal?seasonal.source:'https://www.stalbans.gov.uk/about-my-bins'
 $('council').textContent=seasonal?'Council Christmas timetable ↗':'Check with the council ↗'

 $('heading').textContent=offset?new Date(list[offset].date).toLocaleDateString('en-GB',{month:'long',year:'numeric',timeZone:'UTC'}):'Next collections'
 $('prev').disabled=!offset;$('more').disabled=offset>=50
 $('dates').innerHTML=list.slice(offset,offset+5).map((c,i)=>`<button class=date data-i="${offset+i}"><strong class="${c.flag?'changed':''}">${label(c.date)}</strong>${icons(c)}<b>${c.name}</b>${c.flag?'<small>'+c.flag+'</small>':''}</button>`).join('')
}
$('prev').onclick=()=>{offset-=5;schedule()};$('more').onclick=()=>{offset+=5;schedule()}
function show(title,html){$('title').textContent=title;$('content').innerHTML=html;$('modal').showModal()}
document.querySelector('.close').onclick=()=>$('modal').close()
$('dates').onclick=e=>{
 const b=e.target.closest('button');if(!b)return
 const c=list[b.dataset.i]
 const explanation=c.christmas?`<p class="warn">Moved from ${label(c.base,'long','long')}. ${c.reason}</p><a href="${c.season.source}">Council Christmas timetable ↗</a>`:c.reason?`<p>${c.reason}</p>`:''
 show(label(c.date,'long','long'),`<div id=detail><p>${c.name} · Your usual round</p>${icons(c)}<p>${c.text}</p><p>Put out on ${label(c.date-day,'long','long')} in the evening.</p>${explanation}</div>`)
}
function save(value){
 pattern=value;offset=0
 try{
  if(pattern)localStorage.setItem('bin-night-local-v1',JSON.stringify(pattern))
  else localStorage.removeItem('bin-night-local-v1')
 }catch{}
 $('modal').close();clearLookup();render()
}
function manual(){
 pending?.abort();pending=null
 const anchor=pattern?.anchor
 show('Your collection round',`<p>For homes in St Albans and District. Use your normal week before any holiday changes. <a href="https://www.stalbans.gov.uk/rubbish-collections" target="_blank" rel="noopener">Check your round ↗</a></p>
 <form id=settings><label>Usual collection day<select id=weekday required><option value="">Choose a weekday</option>${weekdays.map((w,i)=>'<option value="'+i+'">'+w+'</option>').join('')}</select></label>
 <label>Week beginning ${label(monday,'long','long')}<select id=kind required><option value="">Choose a collection</option><option>Recycling</option><option>Rubbish</option></select></label>
 <label>Garden waste<select id=garden><option value=none>No garden collection</option><option value=recycling>With recycling</option><option value=rubbish>With rubbish</option></select></label>
 <button class=primary>Save round</button></form>${pattern?'<button id=reset>Forget my round</button>':''}`)
 $('weekday').value=pattern?.weekday??'';$('kind').selectedIndex=pattern?1+Math.abs(Math.floor((anchor-monday)/(7*day)))%2:0
 $('garden').value=pattern?.garden||'none'
 $('settings').onsubmit=e=>{e.preventDefault();const weekday=+$('weekday').value;save({weekday,anchor:monday+day*(weekday+7*($('kind').selectedIndex-1)),garden:$('garden').value})}
 if($('reset'))$('reset').onclick=()=>save(null)
}
// Give the cover picture up to two seconds to arrive before the print dialog opens.
window.onbeforeprint=almanac;$('print').onclick=()=>Promise.race([wood('recycling'),new Promise(done=>setTimeout(done,2000))]).then(()=>window.print())
$('manual').onclick=manual
$('modal').addEventListener('close',()=>{if(!$('modal').open)clearLookup()})
$('edit').onclick=()=>{
 if(!pattern)return startSearch()
 show('Your collection round',`<div id=options>
 <button class=primary id=change>Change my address</button>
 <button id=adjust>Set my round manually</button>
 <button id=reset>Forget my round</button></div>`)
 $('change').onclick=startSearch
 $('adjust').onclick=manual
 $('reset').onclick=()=>save(null)
}
$('edit').disabled=true
// Show the page once the answer is drawn in its own fonts, or after five seconds if either is slow to arrive.
const reveal=()=>document.documentElement.classList.add('ready')
setTimeout(reveal,5000)
const fonts=Promise.allSettled([...document.fonts].map(font=>font.load()))
refresh().then(()=>{$('edit').disabled=!seasons.length;return fonts}).then(reveal)
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&seasons.length)render()})
let lastHour=Math.floor(Date.now()/3600000)
setInterval(()=>{
 const hour=Math.floor(Date.now()/3600000)
 if(hour!==lastHour&&!$('modal').open){refresh();lastHour=hour}
},30000)
