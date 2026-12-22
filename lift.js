;(()=>{
const root=document.documentElement
let stored,theme
try{stored=localStorage.getItem('labs-language');theme=localStorage.getItem('labs-theme')}catch{}
const lang=[new URLSearchParams(location.search).get('lang'),stored,...navigator.languages,navigator.language].map(x=>x?.toLowerCase().split('-')[0]).find(x=>['ko','en','ja'].includes(x))||'en'
root.lang=lang
const T=(ko,en,ja)=>({ko,en,ja})[lang]
const phases=['탑승','하차','로봇 하역','화물 하역','대기','상차','하역','복귀','상승','로봇','화물']
const names=T(phases,['Board','Exit','Robot unload','Freight unload','Idle','Load','Unload','Return','Up','Bot','Cargo'],['乗車','降車','ロボット荷降ろし','貨物荷降ろし','待機','積込','荷降ろし','帰還','上昇','ロボ','貨物'])
const phase=x=>names[phases.indexOf(x)]
const set=(q,x)=>document.querySelector('#console '+q).textContent=x
const sec=T('초','s','秒')
const get=id=>document.getElementById(id),slider=get('timeline'),play=get('play'),panels=[...document.querySelectorAll('#console aside')]
let runs,timer
const person='<svg aria-hidden="true"><use href="#person"/></svg>'
function paint(dark){
 root.dataset.theme=dark?'dark':'light'
 const label=dark?T('밝은 화면','Light theme','ライト表示'):T('어두운 화면','Dark theme','ダーク表示')
 get('theme').title=label
 get('theme').setAttribute('aria-label',label)
 set('#theme',dark?'☀':'☾')
}
paint(theme==='dark')
get('theme').onclick=()=>{paint(root.dataset.theme!=='dark');try{localStorage.setItem('labs-theme',root.dataset.theme)}catch{}}
set('h1',T('출근 시간 배차 비교','Morning dispatch','朝の配車比較'))
set('a',T('고층 피크','High-rise','高層棟')+' ↗')
get('console').querySelector('a').search='?lang='+lang
set('#seed',T('5분간 유입 · 모의','5 min · simulated','5分間・模擬'))
set('.clock small',T('모의 운행 시각','Simulation clock','運行時刻（模擬）'))
set('#jumpTitle',T('장면 이동','Jump to','場面選択'))
const cursor=document.querySelector('.scrub line')
const formatTime=t=>[8+Math.floor(t/3600),Math.floor(t/60)%60,t%60].map(x=>String(x).padStart(2,'0')).join(':')
get('config').onclick=()=>{
 const panel=get('options')
 panel.hidden=!panel.hidden
 get('config').setAttribute('aria-expanded',!panel.hidden)
}
set('#config',T('운행 설정','Settings','運行設定'))
for(const [id,title] of Object.entries({demand:T('5분 유입 인원','Arrivals in 5 min','5分間の到着人数'),limit:T('계산 상한','Time limit','計算上限'),timeline:T('경과 초','Elapsed seconds','経過秒数'),speed:T('속도','Speed','速度')}))get(id).setAttribute('aria-label',title)
;[...get('demand').options].forEach((o,i)=>o.text=T(['출근','혼잡','과부하'],['Peak','Busy','Overload'],['通勤','混雑','過負荷'])[i]+' · '+o.value+T('명','','人'))
for(const o of get('limit').options)o.text=T('상한 ','Limit ','上限 ')+o.value/60+T('분',' min','分')
get('jobs').after(T('로봇 08:01 · 화물 08:02:30','Robot 08:01 · Freight 08:02:30','ロボット 08:01 · 貨物 08:02:30'))
get('low').after(T('저층 집중','Low-floor demand','低層階に集中'))
get('extend').after(T('잔여 승객 처리','Clear remaining riders','全員の降車まで延長'))
set('#baseline',T('10분 시점','10 min','10分時点'))
set('#end',T('계산 끝','End','終了時点'))
set('#study small',T('08:05 유입 종료 · 완료 후 마지막 하차 화면 유지','Arrivals stop at 08:05. Completed runs hold their last frame.','08:05に流入終了。完了後は最終降車画面を保持。'))
set('.notes summary',T('배차 규칙과 지표 읽는 법','Dispatch rules and metric definitions','配車ルールと指標の見方'))
set('footer',T('합성 입력 · 시드 42 · 08:00부터 5분간 1층 유입, 08:10 기본 종료. 각 10인승 3대. 층별 누적 하차, +는 하차 중, 로비 아이콘 최대 10명. 보라색은 예약 후 로비에서 빈 차량의 전용 운행. 전체 P95 하한은 미탑승자의 경과 대기 포함. 탑승 P95와 분포는 탑승자 대기시간 기준이며 막대는 설정 인원 대비 비율입니다. 구역 우선은 A 저층, B 고층, C 최장 대기자 구역을 맡고 75초 이상 대기를 우선합니다.','Synthetic · Seed 42. Lobby arrivals from 08:00 to 08:05. Default end 08:10. Three 10-person cars. Floor totals show exits, + marks current exits. Up to 10 lobby icons. Purple marks reserved trips once a car is empty at the lobby. The P95 lower bound includes ongoing waits. Boarded P95 and bins use waits to boarding, with bars scaled to total demand. A favors low floors, B high floors and C the longest waiter’s zone. Waits of 75 s or more take priority.','合成入力・シード42。08:00から5分間に1階に到着。通常は08:10終了。定員10人の3台。階別の降車累計、＋は降車中、ロビー表示は最大10人。紫は予約後に1階で空車になった車両の専用運転。全体P95の下限には未乗車の経過時間を含みます。乗車済みP95と分布は乗車までの待ち時間で、棒は設定人数に対する割合です。Aは低層、Bは高層、Cは最長待ちの人のゾーンを優先し、75秒以上の待ちを最優先します。'))
const floors=Array.from({length:16},(_,i)=>16-i)
const tower=`
<div class="grid roof"><div>F</div><div>A</div><div>B</div><div>C</div><div>${T('도착','Out','降車')}</div></div>
<div class="grid tower">
 <div>${floors.map(f=>'<div>'+f+'</div>').join('')}</div>
 ${'<div class="track"><b></b></div>'.repeat(3)}
 <div>${floors.map(()=>'<div class="exit"></div>').join('')}</div>
</div>
<div class="grid status"><div></div><div></div><div></div><div></div></div>
<div class="lobby"></div><div class="totals"></div>`
panels.forEach((panel,k)=>{
 panel.innerHTML='<h2>'+T(['01　도착순','02　구역 우선'],['01　Arrival order','02　Zone priority'],['01　到着順','02　ゾーン優先'])[k]+'</h2><div class="summary" hidden></div><article>'+T(['탑승 P95','탑승 누계','대기 중'],['P95 wait','Boarded','Waiting'],['乗車P95','乗車数','待機中']).map(x=>'<div><small>'+x+'</small><strong></strong></div>').join('')+'</article><div class="bound"><span>'+T('전체 P95 하한','All · P95 floor','全体P95下限')+'</span><output></output></div>'+'<div class="layout"><div>'+tower+'</div><div class="data"><small>'+T('대기열 추이 · 명','Queue · people','待ち人数の推移')+'</small><svg class="trend" viewBox="0 0 300 80" preserveAspectRatio="none" aria-hidden="true"><polyline/><line y2="80"/><circle r="4"/></svg><small class="scale"></small><small>'+T('하차 / 차내 / 대기','Out / In / Waiting','降車 / 乗車中 / 待機')+'</small><div class="stack"><i></i><i></i><i></i></div><div class="counts"></div>'+'<small>'+T('대기 시간별 탑승자','Wait to board','待ち時間別の人数')+'</small>'+['0–29'+sec,'30–59'+sec,'60–89'+sec,'90'+sec+'+'].map(x=>'<div class="row">'+x+'<i><em></em></i><span></span></div>').join('')
})
function draw(){
 let t=+slider.value;move(t)
 set('time',formatTime(t))
 slider.setAttribute('aria-valuetext',formatTime(t))
 const [a,b]=runs.map(run=>(run[t]||run.at(-1)).q)
 const lead=a>b?T('구역 우선','Zone priority','ゾーン優先'):T('도착순','Arrival order','到着順')
 set('#delta',a===b?T('두 방식의 대기 인원 동일','Equal queues','待ち人数は同じ'):T(lead+' 대기 '+Math.abs(a-b)+'명 적음',lead+' · '+Math.abs(a-b)+' fewer',lead+'の待ち人数が'+Math.abs(a-b)+'人少ない'))
 get('delta').style.color=a===b?'var(--mut)':a>b?'var(--green)':'var(--blue)'
 panels.forEach((p,k)=>{
  let s=runs[k][t]||runs[k].at(-1)
  const x=t*300/slider.max,y=75-70*s.q/peak
  p.querySelector('line').setAttribute('x1',x)
  p.querySelector('line').setAttribute('x2',x)
  p.querySelector('circle').setAttribute('cx',x)
  p.querySelector('circle').setAttribute('cy',y)
  const counts=[s.done,s.board-s.done,s.q]
  p.querySelector('.counts').textContent=counts.join(' / ')
  p.querySelectorAll('.stack i').forEach((el,i)=>el.style.width=100*counts[i]/get('demand').value+'%')
  p.querySelector('output').textContent=s.arr?s.lower95+sec:'–'
  p.querySelectorAll('strong').forEach((el,i)=>el.textContent=[s.board?s.p95+sec:'–',s.board,s.q][i])
  p.querySelectorAll('b').forEach((el,i)=>{
   const c=s.cabins[i]

   el.className=c.job?'service':''
   el.innerHTML=c.job?phase(c.job):person+c.count
   const label=p.querySelector('.status').children[i+1]
   label.textContent=c.phase==='하역'?T('하역','Drop','荷降'):phase(c.phase)
   label.title=phase(c.phase)
  })
  p.querySelectorAll('.exit').forEach((el,i)=>{
   const floor=16-i
   const leaving=s.cabins.reduce((n,c)=>n+(c.position===floor?c.off:0),0)
   el.classList.toggle('active',leaving>0)
   el.style.setProperty('--fill',100*s.exits[floor]/Math.max(1,...s.exits)+'%')
   el.textContent=leaving?'+'+leaving:s.exits[floor]||'·'
  })
  p.querySelector('.lobby').innerHTML='<span>'+person.repeat(Math.min(10,s.q))+'</span><span>'+T('대기','Waiting','待機')+' '+s.q+'</span>'
  p.querySelector('.totals').textContent=T('차내 ','In ','乗車中 ')+(s.board-s.done)+' · '+T('하차 ','Out ','降車 ')+s.done
  p.querySelectorAll('.row').forEach((el,i)=>{
   el.querySelector('em').style.width=s.bins[i]*100/get('demand').value+'%'
   el.querySelector('span').textContent=s.bins[i]
  })
 })
}
let peak,position
const cars=panels.map(p=>p.querySelectorAll('b'))
function move(t){
 cursor.setAttribute('x1',600*t/slider.max)
 cursor.setAttribute('x2',600*t/slider.max)
 runs.forEach((run,k)=>{
 const i=Math.min(Math.floor(t),run.length-1)
 const a=run[i],b=run[i+1]||a
 cars[k].forEach((car,n)=>{
 const f=a.cabins[n].position
 car.style.bottom=(f-1+(b.cabins[n].position-f)*(t-i))*6.25+'%'
 })
 })
}
function stop(){cancelAnimationFrame(timer);timer=null;play.textContent=T('▶ 재생','▶ Play','▶ 再生')}
function seek(t){stop();slider.value=t;draw()}
function reset(){
 stop()
 const extended=get('extend').checked
 get('limit').disabled=!extended
 get('study').hidden=!extended
 const limit=extended?+get('limit').value:600
 runs=[false,true].map(z=>simulate(+get('demand').value,42,z,get('jobs').checked,get('low').checked,limit))
 slider.max=Math.max(...runs.map(r=>r.length-1))
 peak=Math.max(1,...runs.flatMap(r=>r.map(s=>s.q)))
 panels.forEach((p,k)=>{
 const curve=runs[k].map(s=>600*s.t/slider.max+','+(47-44*s.q/peak))
 document.querySelectorAll('.scrub polyline')[k].setAttribute('points',curve.join(' ')+' 600,'+(47-44*runs[k].at(-1).q/peak))
 slider.title=T('대기 인원 추이 · 끌어서 시각 선택','Queue lengths · drag to seek','待ち人数の推移・ドラッグで時刻を選択')
 const box=p.querySelector('.summary'),run=runs[k],end=run.at(-1)
 p.querySelector('polyline').setAttribute('points',run.map(s=>300*s.t/slider.max+','+(75-70*s.q/peak)).join(' ')+' 300,'+(75-70*end.q/peak))
 p.querySelector('.scale').textContent='0–'+slider.max+sec+' · '+T('최대 ','Max ','最大 ')+peak
 box.hidden=!extended
 if(!extended)return
 const {complete,lastDelivery,final95}=run.drain
 const rows=[
  [T('10분 하한','10 min floor','10分下限'),run[600].lower95+sec],
  [T('최종 P95','Final P95','最終P95'),final95==null?T('미확정','Pending','未確定'):final95+sec],
  [T('하차 완료','Cleared','降車完了'),complete?lastDelivery+sec:T('시간 초과','Time limit','上限到達')]
 ]
 box.innerHTML=rows.map(([label,value])=>'<div><span>'+label+'</span><span>'+value+'</span></div>').join('')+
  '<div><span>'+T('종료 시 대기 / 차내','End queue / in','終了時 待機 / 車内')+'</span><span>'+end.q+' / '+(end.board-end.done)+'</span></div>'

 })
 draw()
 document.querySelectorAll('#jump button').forEach((button,i)=>{
  button.textContent=names[i]
  const t=runs[0].slice(0,601).findIndex((s,t)=>runs.some(run=>run[t].cabins.some(c=>(i<2?c.phase:c.job+' '+c.phase)===phases[i])))
  button.disabled=t<0
  button.title=t<0?names[i]:names[i]+' · '+formatTime(t)
  button.setAttribute('aria-label',button.title)
  button.onclick=()=>seek(t)
 })
}
get('demand').onchange=reset
get('options').onchange=reset
get('baseline').onclick=()=>seek(600)
get('end').onclick=()=>seek(slider.max)
slider.oninput=()=>seek(slider.value)
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
play.onclick=()=>{
 if(timer)return stop()
 if(slider.value===slider.max)seek(0)
 play.textContent=T('Ⅱ 정지','Ⅱ Pause','Ⅱ 停止')
 position=+slider.value
 let prev=performance.now()
 function tick(now){
 position=Math.min(+slider.max,position+Math.max(0,Math.min(100,now-prev))*get('speed').value/1000)
 prev=now
 if(Math.floor(position)!==+slider.value){slider.value=Math.floor(position);draw()}
 if(!reduced.matches)move(position)
 if(position>=+slider.max)return stop()
 timer=requestAnimationFrame(tick)
 }
 timer=requestAnimationFrame(tick)
}
reset()
})()
