// Night scenes include the pavement beneath the bins. In the other light
// states, keep the sunlit pavement and show the same engraved silhouettes.
const contours={
 recycling:'M350 854L384 844L441 847L434 789L429 785L431 776L437 774L441 765L473 758L482 753L539 755L544 763L552 766L549 776L542 780L534 868L540 861Q545 835 561 840L579 841Q591 842 596 861L601 865V875L596 876L593 907L571 914L540 910L536 905L495 920L441 911L440 902L404 911L355 901Z',
 rubbish:'M449 775L455 768L468 766Q473 753 492 758L526 751L561 758L566 768L576 770V784L568 787L561 841Q602 810 610 858L615 861L613 871L608 873L604 905L575 911L546 906L515 912L469 903Q448 902 460 872L455 788L449 785Z',
 garden:'M440 786V772L449 768L455 760L501 748L504 739L573 743L581 757L573 771L566 777L559 875Q587 883 570 911L556 920L461 907L453 790Z'
}
document.getElementById('printDefs').insertAdjacentHTML('beforeend',Object.entries(contours).map(([name,path])=>
 `<clipPath id="edge-${name}"><path d="${path}"/></clipPath>`).join(''))

// Each bin's picture downloads the first time the kerb or the printed year shows it.
function wood(name){
 const image=document.getElementById('wood-'+name)
 if(!image.ready){
  image.ready=new Promise(done=>{image.onload=image.onerror=done})
  image.setAttribute('href',name+(matchMedia('(max-width:740px)').matches?'-1152':'')+'.webp')
 }
 return image.ready
}
function printBin(name){
 return `<use href="#wood-${name}" clip-path="url(#edge-${name})"/>`
}
function kerb(c){
 if(!c)return ''
 const kind=c.recycle?'recycling':'rubbish'
 wood(kind)
 if(c.garden)wood('garden')
 const garden=c.garden?`<g transform="translate(${c.recycle? -85:-68} 74) scale(.89)">
 <path fill="#061335" opacity=".8" d="M463 891L315 888 395 903 535 917Z"/>
 ${printBin("garden")}</g>`:''
 return ` <use href="#wood-${kind}" class="nightPrint"/>
 ${garden}
 <g class="dayShadow" fill="#071737"><path d="M${c.recycle?350:461} 885L298 879 437 908 580 913 548 890Z"/></g>
 ${printBin(kind)}`
}
