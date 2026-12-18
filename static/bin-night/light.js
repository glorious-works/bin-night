// Geometric elevation at St Albans, using Sundial's day and twilight boundaries.
const observer=new Astronomy.Observer(51.752,-0.339,0)
function sunPosition(date){
 const eq=Astronomy.Equator(Astronomy.Body.Sun,date,observer,true,true)
 return Astronomy.Horizon(date,observer,eq.ra,eq.dec)
}
function updateLight(now=new Date()){
 const mode=$('light').value
 const sun=sunPosition(now)
 const alt=mode==='auto'?sun.altitude:{dawn:-2,day:20,dusk:-2,night:-18}[mode]
 // East of the meridian before local solar noon.
 const rising=mode==='auto'?sun.azimuth<180:mode==='dawn'
 const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
 const daylight=smooth((alt+.833)/6.833)
 const glow=smooth((alt+12)/10)
 const scene=document.querySelector('.hero')
 scene.style.setProperty('--lit',Math.max(glow,daylight))
 scene.style.setProperty('--day',daylight)
 scene.style.setProperty('--glow',rising?0:glow)
 scene.style.setProperty('--dawn',rising?glow:0)
 scene.style.setProperty('--moon',1-smooth((alt+9)/6))
 // Full daylight covers the dusk and dawn scenes, so they wait until the light fades.
 if(daylight>0)scene.classList.add('day')
 if(glow>0&&daylight<1)scene.classList.add(rising?'dawn':'dusk')
 $('lightName').textContent=$('light').selectedOptions[0].text
}
$('light').onchange=()=>{render();updateLight()}
updateLight()
setInterval(()=>updateLight(),30000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)updateLight()})
