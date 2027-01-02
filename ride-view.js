'use strict'
// Both scenarios read the same simulation snapshots. Only motion between samples is interpolated.
function rideView(recovery){
 const {T,lang,people,floor,el,reduced}=lab
 const get=id=>document.getElementById(id)
 const root=get('replay'),host=get('cutaway'),head=el('div',{class:'rideHead'})
 const group=el('div',{class:'lb-seg',role:'group','aria-label':T('승강기 보기','Lift view','表示形式')})
 const planar=el('button',{class:'lb-tab',type:'button'},T('2D 단면','2D section','2D 断面'))
 const model=el('button',{class:'lb-tab',type:'button'},'3D')
 const info=el('span',{class:'rideInfo'})
 group.append(planar,model)
 head.append(group,info)
 root.querySelector('.transport').after(head)
 const cue=replayCues(head,T)
 const title=T('승강기 위치와 층별 하차 인원','Lift positions and exits by floor','号機の位置と階別の降車人数')
 const flat=recovery?el('canvas',{id:'shaftSection',role:'img','aria-label':title}):get('towers')
 if(recovery)host.before(flat)
 const scene=window.createSpatial?.(host,{lang,title,target:[0,0,7.9],yaw:-14,pitch:14,span:[26,20],distance:50,panLimit:12,aspect:1.55,mobileAspect:1.19})
 const board=el('div',{class:'carReadings',hidden:true})
 host.before(board)
 let use3D=!!scene,last,eventKey='',lost=false
 const status=el('div',{class:'rideStatus'})
 const cards=[T('1층 대기','Lobby','1階待ち'),T('탑승 중','On board','乗車中'),T('하차 누계','Exited','降車累計')].map(label=>{
  const n=el('b')
  status.append(el('span',{},label,n))
  return n
 })
 if(!recovery)host.after(status)
 const tips=el('p',{class:'rideKey'},T('층 옆 막대는 누적 하차 인원입니다.','Bars beside each floor show total exits.','各階の棒は降車人数の累計です。'))
 host.after(tips)
 get('play').addEventListener('click',()=>{
  if(selected())return
  const shown=use3D?host.querySelector('.spatialStage'):flat
  const r=shown.getBoundingClientRect(),top=root.getBoundingClientRect().top
  const edge=innerHeight-10
  if(r.bottom>edge&&top>62)window.scrollBy({top:Math.min(r.bottom-edge+12,top-62),behavior:reduced.matches?'instant':'smooth'})
 })
 const selected=()=>root.querySelector('.transport #play').getAttribute('aria-pressed')==='true'
 function switchMode(on){
  use3D=on&&!!scene&&!lost
  host.hidden=!use3D
  board.hidden=!use3D||!board.childElementCount
  if(recovery)flat.hidden=use3D
  else flat.classList.toggle('sectionOff',use3D)
  model.disabled=!scene||lost
  model.setAttribute('aria-pressed',String(use3D))
  planar.setAttribute('aria-pressed',String(!use3D))
  tips.hidden=!use3D&&!recovery
  if(last)paint(...last)
 }
 model.onclick=()=>switchMode(true)
 planar.onclick=()=>switchMode(false)
 host.querySelector('canvas')?.addEventListener('webglcontextlost',()=>{lost=true;switchMode(false)})
 if(recovery)new ResizeObserver(()=>{if(!use3D&&last)paint(...last)}).observe(flat)
 switchMode(lab.params.get('view')!=='2d')
 const gate=phase=>['탑승','하차','상차','하역'].includes(phase)
 const char=i=>String.fromCharCode(65+i)
 const service=c=>c.job==='로봇'?T('로봇','Robot','ロボット'):T('화물','Cargo','貨物')
 function paint(run,t,zoned,restricted,destination=0,rider=null){
  last=[run,t,zoned,restricted,destination,rider]
  const k=Math.min(run.length-1,Math.floor(t)),s=run[k],next=run[k+1]||s,prev=run[k-1]||s
  const u=reduced.matches||k===run.length-1?0:t-k
  const top=s.exits.length-1,N=s.cabins.length
  const accent=zoned?0x058779:0x275ed8,orange=0xc25016
  const cars=s.cabins.map((c,i)=>{
   const f=c.position+(next.cabins[i].position-c.position)*u
   const open=gate(c.phase)?(reduced.matches?1:Math.min(1,gate(prev.cabins[i].phase)?1:u*2,gate(next.cabins[i].phase)?1:(1-u)*2)):0
   const lock=!i&&restricted
   const stopped=lock&&c.position===1&&c.phase==='대기'
   return {...c,f,open,lock,stopped,i,paint:lock?orange:c.job?0x895629:accent}
  })
  const key=run===paint.run&&paint.t===k
  if(!key){
   paint.run=run;paint.t=k
   const slots=N>4?N:0
   if(board.childElementCount!==slots){
    board.replaceChildren(...cars.slice(0,slots).map(c=>el('span',{},el('b',{},char(c.i)),el('small'))))
    board.hidden=!use3D||!slots
   }
   if(slots)cars.forEach((c,i)=>{
    const symbol=c.phase==='상승'?'↑':c.phase==='복귀'?'↓':''
    const cell=board.children[i]
    cell.lastChild.textContent=floor(Math.round(c.f))+symbol
    cell.dataset.active=String(gate(c.phase))
    cell.title=c.job?service(c):people(c.count)
   })
   const e=cars.filter(c=>gate(c.phase)).map(c=>c.i+c.phase).join()
   if(selected()){
    if(recovery&&(k===60||k===180)&&run===paint.before&&paint.was!==restricted)cue(restricted?'stop':'ready')
    else if(e!==eventKey&&e)cue('door')
   }
   paint.before=run;paint.was=restricted;eventKey=e
   const counts=[s.q,s.board-s.done,s.done]
   cards.forEach((b,i)=>b.textContent=people(counts[i]))
   const car=cars.find(c=>c.job&&c.phase!=='복귀')
   info.textContent=restricted?T('A · 탑승 중단','A · No pickup','A · 乗車停止'):car?char(car.i)+' · '+service(car):T('모의 운행','Simulation','模擬運行')
   info.classList.toggle('limited',restricted)
   if(recovery)flat.setAttribute('aria-label',title+' · '+cars.map(c=>char(c.i)+' '+floor(Math.round(c.f))).join(' · '))
  }
  if(!use3D){
   if(recovery)drawSection(flat,s,cars,top,zoned)
   return
  }
  scene.draw(g=>{
   const {box,cylinder,label}=g
   const steel=0x516a80,edge=0x9ab2c3,stone=0xd8e5eb,night=0x233e54
   const step=16/top,pitch=Math.min(3.95,13.6/N),half=pitch*N*.5,side=10.6-half
   const high=Math.max(1,...run.at(-1).exits)
   box(-11,-4.45,-.47,22,7,.47,steel)
   box(-10.9,-4.35,-.08,21.8,6.9,.12,stone)
   box(-half,1.15,0,half*2,.28,16.2,night)
   for(const dir of [-1,1]){
    const x=dir<0?-10.6:half
    box(x,1.4,0,side,.16,16,edge)
    for(let i=0;i<3;i++)box(x+side*(i+.5)/3,-1,0,.1,2.4,16,0xb7cbd5)
    for(let f=1;f<=top;f++){
     const z=f*step,w=(side-.16)*s.exits[f]/high
     box(x,-1.46,z-.13*step,side,3,.13*step,stone)
     box(x,-1.51,z-.13*step,side,.08,.085*step,f%4?steel:night)
     if(f===destination){
      box(x,-1.74,z-.98*step,side,.22,.17*step,0xffae25)
      if(dir<0)label('destination',[x+side/2,-1.8,z-.52*step],floor(f),'',0xd47906)
     }
     if(w>0)box(dir<0?-half-w:half,-1.59,z-.78*step,w,.12,.39*step,accent)
    }
   }
   for(let i=0;i<=N;i++)box(-half+i*pitch-.07,-1.26,0,.14,2.46,16.1,steel)
   box(-half,-1.5,16,half*2,3,.25,stone)
   const bot=!recovery&&run.trips?.robot
   const waiting=bot&&t>=bot.due&&(bot.start===null||t<bot.start)
   const bay=Math.min(1,N-1),lane=-half+(bay+.5)*pitch
   function rover(x,y,z,a){
    box(x-.54*a,y-.36*a,z+.08*a,1.08*a,.72*a,.61*a,0xffb646)
    box(x-.48*a,y-.38*a,z+.44*a,.96*a,.76*a,.22*a,night)
    for(const d of [-1,1]){
     box(x+d*.24*a-.06*a,y-.41*a,z+.5*a,.12*a,.06*a,.1*a,0x55ffe3)
     cylinder(x+d*.34*a,y,z,.15*a,.15*a,night,8)
    }
    cylinder(x,y,z+.69*a,.27*a,.11*a,0xffdf8a,10)
   }
   if(waiting){
    box(lane-.86,-4.22,.05,1.72,2.46,.03,night)
    for(const d of [-1,1])box(lane+d*.79,-4.22,.09,.07,2.46,.03,0xffb646)
    rover(lane,-3.53,.1,1.48)
    label('holding',[-8,-3.4,1.5],T('로봇 대기','Robot waiting','ロボット待機'),lab.span(k-bot.due),orange)
   }
   for(const c of cars){
    const {i,open,paint}=c,x=-half+(i+.5)*pitch,z=(c.f-1)*step,w=pitch*.84
    for(const d of [-1,1])box(x+d*w*.38,.23,0,.065,.09,16,edge)
    box(x-.04,0,z+.92*step,.08,.08,16-z-.9*step,steel)
    box(x-w/2,-1.52,z+.04*step,w,2,.91*step,paint)
    box(x-w*.43,-1.58,z+.1*step,w*.86,.14,.72*step,night)
    const door=w*(.416-.31*open)
    for(const d of [-1,1])box(x+(d<0?-w*.43:w*.43-door),-1.62,z+.12*step,door,.06,.67*step,0xbad0de)
    box(x-w/2,-1.65,z+.8*step,w,.14,.11*step,open>.5?0x15bd9e:paint)
    if(c.job&&c.phase!=='복귀'){
     if(c.job==='로봇'&&bot){
      const entering=c.phase==='상차'&&!reduced.matches?Math.max(0,1-(k+u-bot.start)/1.5):0
      rover(x,-1.86-entering*1.67,z+.1*step,Math.min(.9*step,1.05)+entering*.43)
     }else{
     box(x-.2*w,-1.89,z+.13*step,.4*w,.25,.39*step,0xffbc60)
     if(c.job==='로봇')box(x-.12*w,-1.91,z+.55*step,.24*w,.17,.14*step,night)
    }
    }
    const content=c.stopped?T('정지','Idle','停止'):c.job&&c.phase!=='복귀'?service(c):people(c.count)
    // Keep signs above the hoistway, clear of moving doors and passengers.
    if(N<=4)label('cab'+i,[x,-.65,17.14],char(i)+' · '+floor(Math.round(c.f)),content,paint)
    else label('cab'+i,[x,-.58,16.65],char(i),'',paint)
    if(!c.job){
     const radius=Math.min(.14,w/13,.145*step)
     for(let j=0;j<Math.min(c.count-(rider&&rider.car===i&&k>=rider.boarded&&k<rider.delivered?1:0),10);j++){
      const px=x+(j%5-2)*radius*2.28,y=-1.83,z0=z+.16*step+Math.floor(j/5)*.31*step
      cylinder(px,y,z0,radius,.17*step,0x78f3d8,6)
      cylinder(px,y,z0+.17*step,radius*.74,.085*step,0xffd4a0,6)
     }
    }
    // A short landing highlights the actual drop-off, including multiple riders.
    if(!recovery&&c.off){
     box(x-w*.5,-2.58,z+.015*step,w,1.03,.065*step,0x13b99e)
     const n=Math.min(6,c.off),size=Math.min(w/(3*n),step*.14)
     for(let j=0;j<n;j++){
      const px=x+(j-(n-1)/2)*size*2.6
      cylinder(px,-2.38,z+.09*step,size,.37*step,0x185270,8)
      cylinder(px,-2.38,z+.46*step,size*.81,.18*step,0xffce93,8)
     }
    }
    // Door threshold lights follow the boarding and unloading phases.
    if(open>0){
     box(x-w*.48,-1.9,z+.01*step,w*.96,.3,.08*step,0x73f0c5)
     if(!reduced.matches){
      const f=(t*1.35)%1,d=c.phase==='하차'||c.phase==='하역'?f:1-f
      for(const j of [-1,0,1])box(x+w*j*.21-.08,-2-d*.7,z+.06*step,.16,.12,.08*step,0x039a83)
     }
    }
   }
   // One highlighted passenger replaces a figure in the queue or cabin.
   if(rider&&k>=rider.t){
    const inLobby=k<rider.boarded,exited=k>=rider.delivered
    const x=-half+(rider.car+.5)*pitch
    const px=inLobby?0:exited?half+side*.48:x
    const py=inLobby?-4.16:exited?-1.91:-2.05
    const z=inLobby ? .07:((exited?rider.f:cars[rider.car].f)-1)*step+.1
    cylinder(px,py,z,.46,.06,night,16)
    cylinder(px,py,z+.06,.38,.055,0xffbc15,16)
    cylinder(px,py,z+.12,.2,.43,0xc52264,12)
    cylinder(px,py,z+.55,.16,.22,0xffd29b,12)
    const tag=inLobby?T('대기','Waiting','待機'):exited?T('하차','Exited','降車'):char(rider.car)
    label('rider',[px,py,z+2.3],'● '+tag,'',0xc52264)
   }
   // A bounded sample keeps the queue legible for runs with thousands of arrivals.
   for(let j=0;j<Math.min(s.q-(rider&&k>=rider.t&&k<rider.boarded?1:0),160);j++){
    const col=j%32,row=Math.floor(j/32)
    const base=(col%2?1:-1)*(Math.floor(col/2)+.5)*.59+(row%2)*.11
    const clear=waiting||bot&&bot.start!==null&&k>=bot.start&&k<bot.start+2
    const x=clear?base*.9+(base<lane?-1:1)+lane*.1:base,y=-2.12-row*.46
    cylinder(x,y,.06,.15,.4,[accent,steel,0x85aabb,night][j%4],6)
    cylinder(x,y,.46,.12,.19,0xf3bd91,6)
   }
   if(s.q>0)label('queue',[8.5,-3.15,.55],T('대기 ','Lobby ','待ち ')+people(s.q),'',steel)
  })
 }
 return paint
}

// A section view shares the exact cabin heights, door phases and queue clock with WebGL.
function drawSection(canvas,s,cars,top,zoned){
 const w=canvas.clientWidth,h=canvas.clientHeight
 if(!w||!h)return
 const d=Math.min(2,devicePixelRatio||1)
 if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
  canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
 }
 const g=canvas.getContext('2d')
 g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h)
 const light=getComputedStyle(canvas),ink=light.color,rule=light.getPropertyValue('--line'),rail=light.getPropertyValue('--soft')
 const zone=zoned?'#00786a':'#225bd6',max=Math.max(1,...s.exits)
 const spacing=(h-46)/top,base=h-12,col=(w-36)*.68/3,railW=col*.80
 function block(x,y,b,a,c){g.fillStyle=c;g.fillRect(x,y,b,a)}
 function txt(x,y,msg,c=ink){g.fillStyle=c;g.fillText(msg,x,y)}
 g.font='600 12px system-ui';g.textAlign='center';g.textBaseline='middle'
 for(let i=0;i<3;i++)block(34+col*i,32,railW,h-42,rail)
 for(let f=1;f<=top;f++){
  const y=base-spacing*(f-.5)
  block(27,y+spacing*.5,w-35,1,rule)
  txt(14,y,String(f))
  if(s.exits[f]){
   block(34+col*3,y-spacing*.25,(w-36-col*3-29)*s.exits[f]/max,spacing*.5,zone)
   txt(w-15,y,String(s.exits[f]))
  }
 }
 cars.forEach((c,i)=>{
  const x=34+col*i,y=base-(c.f-.5)*spacing,r=spacing*.49
  const fill=c.lock?'#bb461b':c.job?'#956026':zone
  txt(x+railW/2,16,String.fromCharCode(65+i)+(c.phase==='상승'?' ↑':c.phase==='복귀'?' ↓':''))
  block(x,y-r,railW,r*2,fill)
  const wing=railW*(.22-.17*c.open)
  for(const x0 of [x+1,x+railW-1-wing])block(x0,y-r+1,wing,2*r-2,'#ffffff55')
  txt(x+railW/2,y,c.stopped?'Ⅱ':c.job&&c.phase!=='복귀'?(c.job==='로봇'?'R':'▣'):String(c.count),'#fff')
 })
}
