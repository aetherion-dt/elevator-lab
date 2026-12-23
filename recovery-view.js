;(()=>{
 const core=document.getElementById('core')
 if(!window.createSpatial)return
 const title=tr('A호기 복구 · 합성 단면','Car A recovery · Simulation','A号機の復旧・模擬断面')
 const choices=tr(['중단 후 복구','중단 없음'],['Pause and restore','No pause'],['停止・復旧','停止なし'])
 const play=tr('▶ 재생','▶ Play','▶ 再生')
 const wait=tr('대기','Waiting','待機')
 const off=tr('하차','Exited','降車')
 const rider=tr('차내','Aboard','乗車中')
 const count=n=>n+tr('명','','人')
 const states={
  '대기':tr('대기','Idle','待機'),'탑승':tr('탑승','Boarding','乗車'),'하차':tr('하차','Exiting','降車'),
  '복귀':tr('복귀','Returning','帰還'),'상승':tr('상승','Going up','上昇'),
  '상차':tr('상차','Loading','積込'),'하역':tr('하역','Unloading','荷降ろし'),
  '로봇':tr('로봇','Robot','ロボット'),'화물':tr('화물','Freight','貨物')
 }
 core.innerHTML=`<div class="heading"><h2>${title}</h2>
 <select aria-label="${tr('운행 조건','Service scenario','運行条件')}">${choices.map(x=>'<option>'+x+'</option>').join('')}</select></div>
 <div id="compare">
 <button type="button"><span>08:02 · ${tr('직전','Before','直前')}</span><b></b></button>
 <button type="button"><span>08:03 · ${tr('복구 시각','Restore time','復旧時刻')}</span><b></b></button>
 <p></p></div>
 <div id="cutaway" translate="no"></div>
 <div class="transport"><time></time><button type="button">${play}</button>
 <input type="range" min="0" step="1" value="180" aria-label="${tr('경과 초','Elapsed seconds','経過秒数')}">
 <select aria-label="${tr('배속','Playback speed','再生速度')}"><option value="1">1×</option><option value="5" selected>5×</option><option value="15">15×</option></select></div>
 <div class="jump"><button>08:01</button><button>08:03</button><button>${tr('대기 최대','Peak queue','待機最多')}</button><button>${tr('마지막 하차','Last exit','最終降車')}</button></div>
 <div class="feedback"></div><div class="fleet"><span></span><span></span><span></span></div>
 <div class="balance"></div>
 <details><summary>${tr('층별 누적 하차','Cumulative exits by floor','階別の降車累計')}</summary><div class="floorCounts"></div></details>
 <p>${tr('08:03에 다시 배차해도 이미 기다리던 승객은 바로 타지 못할 수 있습니다. 아래 그래프에서 도착한 분을 선택해 당시 로비를 살펴보세요.','Even after dispatch resumes at 08:03, riders may still have to wait. Choose an arrival minute in the chart below to revisit the lobby.','08:03に配車が再開しても、待っていた人がすぐに乗れるとは限りません。下のグラフで到着時刻を選び、その時のロビーを確認できます。')}</p>
 <p>${tr('로비 모형은 최대 24명 · 양옆 막대는 층별 누적 하차 · 보라색은 전용 운행','Up to 24 lobby figures · Side bars show cumulative exits per floor · Purple marks reserved trips','ロビー表示は最大24人・両側の棒は階別降車累計・紫は専用運転')}</p>`
 const $=s=>core.querySelector(s)
 core.hidden=false
 const view=window.createSpatial($('#cutaway'),{lang:language,title,target:[0,0,7.8],yaw:-13,pitch:14,span:[24,20],distance:48,panLimit:10,aspect:1.12,mobileAspect:1.08})
 if(!view){core.hidden=true;return}
 const mode=$('.heading select'),line=$('input'),toggle=$('.transport button'),speed=$('.transport select')
 const fleet=core.querySelectorAll('.fleet span')
 const comparisons=core.querySelectorAll('#compare button')
 comparisons.forEach((b,i)=>b.onclick=()=>seek(120+i*60))
 const jumps=core.querySelectorAll('.jump button')
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let time=180,raf=0,last=0,peak=0,end=0
 const run=()=>recoveryRuns[mode.selectedIndex]
 const stamp=t=>'08:'+String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')
 const paused=t=>!mode.selectedIndex&&t>=60&&t<180
 function scene(s,next,fraction){
  view.draw(g=>{
   const box=(...args)=>g.box(...args)
   const steel=0x58758a,stone=0xd2e1e6,teal=0x079d90,night=0x233e54,amber=0xf69c39
   box(-10,-4,-.52,20,7.5,.5,steel)
   box(-9.9,-3.9,-.04,19.8,7.3,.1,stone)
   box(-4,1.45,0,8,.25,16.3,night)
   for(const side of [-1,1]){
    const x=side<0?-9:4
    box(x,1.6,0,5,.18,16,0x829eac)
    for(let i=0;i<4;i++)box(x+.15+i*1.45,-1,0,.09,2.6,16,0xbcd2dc)
    for(let floor=1;floor<=16;floor++){
     box(x,-1.55,floor-.14,5,3.5,.14,stone)
     box(x,-1.56,floor-.16,5,.12,.08,floor%4?steel:night)
     const n=s.exits[floor]
     if(n){
      const width=4.75*n/exitMax
      box(side<0?-4-width:4,-1.69,floor-.84,width,.18,.43,teal)
     }
    }
   }
   for(let n=0;n<4;n++)box(-4+n*2.6,-1.24,0,.19,2.85,16.2,steel)
   box(-4.14,-1.5,16.14,8.3,3.5,.25,stone)
   s.cabins.forEach((c,i)=>{
    const x=(i-1)*2.6,z=c.position-1+(next.cabins[i].position-c.position)*fraction
    const paint=c.job?0x9060cc:i===0?(paused(s.t)?amber:teal):0x4780cd
    for(const d of [-1,1])box(x+d*.81,.3,0,.08,.12,16,0xb5ccd4)
    box(x-.05,0,z+.9,.09,.08,16-z,steel)
    box(x-1,-1.48,z+.04,2,2,.91,paint)
    box(x-.83,-1.51,z+.12,1.66,.04,.68,night)
    for(const d of [-1,1]){
     const open=['탑승','하차','상차','하역'].includes(c.phase)
     const w=open ? .31 : .79
     box(x+(d<0?-.82:.82-w),-1.56,z+.14,w,.04,.63,0xc4dde5)
    }
    box(x-1,-1.64,z+.82,2,.16,.13,paint)
    for(let j=0;j<c.count;j++)box(x-.71+(j%5)*.31,-1.75,z+.24+Math.floor(j/5)*.26,.18,.16,.18,amber)
    g.label('cab'+i,[x,-1.7,16.45],'ABC'[i],'',paint)
   })
   for(let j=0;j<Math.min(24,s.q);j++){
    const x=(j%12-5.5)*.77,y=-2.2-Math.floor(j/12)*.88
    g.cylinder(x,y,.07,.14,.42,[teal,steel,amber,night][j%4],6)
    g.cylinder(x,y,.49,.1,.17,0xe9bd94,6)
   }
   const leaving=s.cabins.find(c=>c.off)
   if(leaving)g.label('exit',[7,-1.8,leaving.position-.4],leaving.position+'F','+'+leaving.off,teal)
  })
 }
 const exitMax=Math.max(1,...recoveryRuns[0].at(-1).exits)
 function render(force=false){
  const t=Math.floor(time),r=run(),s=r[t]
  if(force||+line.value!==t){
   line.value=t
   $('time').textContent=stamp(t)
   line.setAttribute('aria-valuetext',stamp(t))
   const minute=Math.min(4,Math.floor(t/60))
   if(selected!==minute){selected=minute;inspectMinute()}
   comparisons.forEach((b,i)=>b.setAttribute('aria-pressed',String(t>=120+i*60&&t<180+i*60)))
   jumps.forEach((b,i)=>b.setAttribute('aria-pressed',String(t===[60,180,peak,end][i])))
   const status=mode.selectedIndex?choices[1]:paused(t)?tr('신규 배차 중단','New trips paused','新規配車停止'):t>=180?tr('배차 재개','Dispatch resumed','配車再開'):tr('정상 운행','In service','通常運転')
   $('.feedback').textContent='A · '+status+'　'+wait+' '+count(s.q)+' · '+rider+' '+count(s.board-s.done)+' · '+off+' '+count(s.done)
   s.cabins.forEach((c,i)=>{
    fleet[i].innerHTML='<b>'+'ABC'[i]+' · '+c.position+'F</b>'+states[c.phase]+' · '+(states[c.job]||count(c.count))
   })
   $('.floorCounts').textContent=s.exits.slice(2).map((n,i)=>(i+2)+'F · '+count(n)).join('　')
   const other=recoveryRuns[1-mode.selectedIndex]
   $('.balance').textContent=choices[1-mode.selectedIndex]+' · '+wait+' '+count((other[t]||other.at(-1)).q)+(t>=300?tr(' · 유입 종료, 그래프는 마지막 도착분',' · Arrivals ended. Chart shows last arrival minute.',' · 流入終了。グラフは最終到着分。'):'')
  }else if(reduced.matches)return
  scene(s,r[t+1]||s,reduced.matches?0:time-t)
 }
 function stop(){
  cancelAnimationFrame(raf);raf=0;toggle.textContent=play
 }
 function seek(t){
  stop();time=Math.max(0,Math.min(t,end));render(true)
 }
 function reset(){
  const r=run()
  const pair=series[mode.selectedIndex].slice(2,4)
  comparisons.forEach((b,i)=>b.querySelector('b').textContent=format(pair[i].mean))
  const diff=pair.some(v=>v.mean==null)?null:pair[1].mean-pair[0].mean
  $('#compare p').textContent=tr('각 1분 도착자 중 최장 대기 5% 평균','Mean wait · longest 5% per arrival minute','各分の到着者の待ち時間上位5%平均')+' · Δ '+(diff>0?'+':'')+format(diff)
  comparisons[1].querySelector('span').textContent='08:03 · '+(mode.selectedIndex?tr('비교 시각','Reference','比較時刻'):tr('복구 시각','Restore time','復旧時刻'))
  end=r.drain.lastDelivery??r.at(-1).t
  line.max=end
  peak=r.reduce((a,b)=>a.q>=b.q?a:b).t
  seek(time)
 }
 function tick(now){
  time=Math.min(end,time+Math.min(100,Math.max(0,now-last))*Number(speed.value)/1000)
  last=now;render()
  if(time>=end)stop()
  else raf=requestAnimationFrame(tick)
 }
 toggle.onclick=()=>{
  if(raf)return stop()
  if(time>=end)seek(0)
  toggle.textContent=tr('Ⅱ 일시정지','Ⅱ Pause','Ⅱ 一時停止')
  last=performance.now()
  raf=requestAnimationFrame(tick)
 }
 line.oninput=()=>seek(+line.value)
 jumps.forEach((b,i)=>b.onclick=()=>seek([60,180,peak,end][i]))
 columns.forEach((b,i)=>b.addEventListener('click',()=>seek(i*60)))
 policy.addEventListener('change',reset)
 mode.onchange=reset
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
 reset()
})()
