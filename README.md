# Aetherion Elevator Lab

[**데모 열기 ↗**](https://labs.atrn.ai/demo/elevator-lab/) · [English guide](https://labs.atrn.ai/elevator-lab/) · [한국어](https://labs.atrn.ai/ko/elevator-lab/) · [日本語](https://labs.atrn.ai/ja/elevator-lab/)

**Can the lifts cope with the morning, and when can a robot go? · Simulated passengers**

Enter a building: floors, lifts, people per lift, people who work there and how many of them arrive in the busiest five minutes. The page says first whether the lifts can carry everyone, then when to send a robot or a freight trip so that passengers do not wait longer. One chart covers every departure time, and a click opens the matching replay.

**우리 건물 승강기로 충분할까, 로봇은 언제 보낼까** · 층수와 승강기, 근무 인원을 넣으면 출근 승객을 다 태울 수 있는지, 로봇이나 화물을 언제 보내야 승객이 더 기다리지 않는지 모의 승객으로 계산한다.

Switch between the two dispatch diagrams and a 3D section of the selected policy at the same clock time. Door lights indicate boarding, unloading or a service stop. When a building has five or more lifts, a row above the section shows floor and direction by lift. For the totals, use the counters. The illustration shows up to 160 people waiting and up to ten per car. Short door and service cues are opt-in.

![Eight-floor dispatch replay with lift positions and simultaneous lobby counts](docs/planner.png)

**Watch in 30 seconds:** [Why does the faster elevator policy flip after 10 minutes?](https://www.youtube.com/shorts/yNSkeFBwzhI) · [한국어](https://www.youtube.com/shorts/VFDkm4RDAJI) · [日本語](https://www.youtube.com/shorts/cEqAGa_dVnQ)

**Reading the picture.** An 8-floor building with two 13-person lifts and 400 people gets 48 arrivals in five minutes and can carry 59. A robot sent at 08:02:45 adds 5 seconds to the average passenger wait. From 08:05:30 on it adds less than half a second.

## Compare two lobby queues

[Replay the outage](https://labs.atrn.ai/demo/elevator-lab/recovery.html?lang=en) · [고장 후 복구](https://labs.atrn.ai/demo/elevator-lab/recovery.html?lang=ko) · [停止と復旧](https://labs.atrn.ai/demo/elevator-lab/recovery.html?lang=ja)

Select **Longest queue** under arrival-order dispatch with an outage. At 08:04:22 the simulation has 105 people waiting, compared with 95 at the same instant without the outage. Select either line key to switch the 3D view while keeping the clock fixed. Each figure in the lobby represents one waiting passenger. Positions illustrate the queue size, not assigned lifts or tracked people.

In the [2D section](https://labs.atrn.ai/demo/elevator-lab/recovery.html?lang=en&view=2d), read the number in each car and the cumulative exits to the right. Orange marks the pickup restriction on A. Passengers already on board can finish their trip.

![Lift A at the start of the pickup restriction, with the two queue curves](docs/queue-section.png)

![Queue comparison with 105 simulated passengers in the lobby and the two waiting curves](docs/queue.png)

## Pages

| Page | Question | Data |
|---|---|---|
| [Robots & freight](https://labs.atrn.ai/demo/elevator-lab/) | Can the lifts of my building cope, and when can a robot or freight trip leave? | Simulated |
| [After an outage](https://labs.atrn.ai/demo/elevator-lab/recovery.html) | Who waits longer when one lift stops for two minutes? | Simulated |
| [High-rise](https://labs.atrn.ai/demo/elevator-lab/campus/peak.html) | Does zoning help in a 20, 32 or 48-floor building, and on which floors? | Simulated |
| [By role](https://labs.atrn.ai/demo/elevator-lab/campus/index.html) | What does the same morning look like to the control desk, a field inspector, the owner, an office worker or a visitor? | Simulated |
| [Station closures](https://labs.atrn.ai/demo/elevator-lab/alerts.html) | Which stations have closed elevators, and for how long? | Public MBTA notices |

Every page is available in Korean, English and Japanese. No lift, robot or booking system is connected.

## Quick start

Open [index.html](index.html) in a browser with the other files next to it. There is nothing to install or build.

1. Start from an example building or type your own numbers. **Details** holds the travel, door and boarding times.
2. Read the answer. If more people arrive than the lifts can carry, it says so first, with how long the queue lasts or how many people are still waiting at 08:10.
3. Pick **Robot** or **Freight** and the added wait you accept, then click or drag in the chart. The replay moves to that departure.
4. Switch **Arrival order** and **Zone priority** to compare dispatch rules, or save every departure as CSV.

Settings are kept in the address, so a link reopens the same view.

| Page | Parameters |
|---|---|
| `index.html` | `building` low, mid, high, overload · or `top` 3–40, `lifts` 1–8, `capacity` 4–30, `people` 10–8000, `share` 1–20 (%), `robotfloor`, `freightfloor`, `times` · `floors=low` · `policy=zone` · `trip=freight` · `robot`, `freight` as `08:05:30` or `off` · `within` 0, 5, 10, 20 seconds · `range` · `t` |
| `recovery.html` | `policy=zone` · `case=none` · `measure=p95` |
| `campus/peak.html` | `building` A, B, C · `perfloor` 40, 200 · `measure` · `floor` · `role` |
| `campus/index.html` | `role` desk, field, owner, staff, guest · `passengers` · `floors=low` · `policy=zone` · `robot` · `floor` |
| `alerts.html` | `data=example` · `tool` trip, ended, pair · `at` as an ISO time |

`times` lists eight numbers in seconds: per floor, per stop, lobby stop, per person, robot in, robot out, freight in, freight out. Addresses of the first version with `passengers=180`, `450` or `900` still open the same building, 16 floors and three 10-person lifts.

Add `lang=ko`, `lang=en` or `lang=ja` to any page.

## Dispatch model

A random seed gives every passenger an arrival second between 08:00 and 08:05 and a floor from 2 to the top. The planner averages seeds 42 to 62, 21 mornings, and replays seed 42. Arrivals join the queue in the lobby, then the lifts dispatch in order.

- **Arrival order** fills a lift with the people who came first.
- **Zone priority** boards anyone who has waited 75 seconds, then the preferred zone, then everyone else. Lifts work in pairs: one prefers the lower half of the floors, the other the upper half. With an odd number, the last lift follows the zone of the longest waiter.
- **Robot** takes lift B, or A if there is only one. **Freight** takes the last lift. The lift makes a dedicated trip the next time it is in the lobby at or after the departure time.

A wait runs from reaching the lobby to boarding. Added wait is the average with the trip minus the average without it. Lateness is the time between the chosen departure and the moment the lift is ready. P95 is the time within which 95% of passengers boarded, taken at rank ceil(0.95 × count).

The chart runs until at least a minute after the last passenger has left the lift on every one of the 21 mornings, so it always reaches departures that delay nobody.

### Example buildings

The 12% arrival rate, the door times and the mid-rise building come from the worked example in Richard D. Peters, [The Application of Simulation to Traffic Design and Dispatcher Testing](https://liftescalatorlibrary.org/paper_indexing/papers/00000049.pdf), 3rd Symposium on Lift and Escalator Technologies, 2013. The paper notes that a system managing 12% of the design population in five minutes may be enough in most buildings. Its 2.5 m/s lifts, 3.8 m floors and doors that take 1.8 s to open, 2 s to dwell and 2.9 s to close give 1.5 s per floor and 10.5 s per stop, plus 1.2 s per person in and out. The size and travel time of the low and high examples are assumptions.

| Example | Floors | Lifts | People | Arrive in 5 min | Carried, simulated | Carried, formula | Difference |
|---|---:|---|---:|---:|---:|---:|---:|
| Low | 8 | 2 × 13 | 400 | 48 | 59.2 | 58.8 | +0.8% |
| Mid | 15 | 5 × 13 | 672 | 81 | 109.8 | 112.8 | −2.7% |
| High | 25 | 8 × 21 | 1,400 | 168 | 198.3 | 196.5 | +0.9% |
| Overload | 16 | 3 × 10 | 7,500 | 900 | 98.9 | 98.7 | +0.2% |

*Simulated* counts the people who board per five minutes while the queue never empties. *Formula* is the standard up-peak round trip time, 2·H·t<sub>floor</sub> + S·t<sub>stop</sub> + t<sub>lobby</sub> + 2·P·t<sub>person</sub>, with S the expected stops and H the expected highest floor for P people. Both fill every lift to its limit. The paper loads lifts to 80%: with that load and its 5% losses the formula gives an interval of 32.4 s, against 33.3 s published. A real building therefore has less to spare than the page shows. `planner.test.js` keeps these comparisons.

In the first three buildings one robot trip adds at most 5 seconds to the average wait, and one freight trip at most 9. With enough lifts, the departure time matters mainly to the robot, which can wait more than a minute for its lift.

The overload example is the first version of this demo, with 2 s per floor, 4 s per stop and 5 s in the lobby. Nine hundred people for three lifts is far beyond what they can carry.

Compare departures for any building from the command line with Node.js:

```sh
node -e 'const simulate = require("./model.js")
const building = {...simulate.buildings.low, lifts: 3}
const steps = simulate.across({n: simulate.arrivals(building), zoned: false, building}, "robot", [0, 60, 165, 330])
let step; do step = steps.next(); while (!step.done)
for (const r of step.value.rows) console.log(r.due, r.extra.toFixed(1), r.late.toFixed(0))'
```

```text
0 0.3 0
60 0.9 38
165 1.4 41
330 0.0 24
```

### Ten minutes and beyond

The overload example shows why ten minutes are not enough. These are the figures of the replayed morning, seed 42, with a robot at 08:01:00 and freight at 08:02:30.

| Dispatch | Waiting at 08:10 | P95 of those aboard | P95 including those waiting | P95 of everyone | Last exit |
|---|---:|---:|---:|---:|---:|
| Arrival order | 722 | 512 s | 519 s | 2,405 s | 2,881 s |
| Zone priority | 712 | 517 s | 518 s | 2,357 s | 2,842 s |

At 08:10 arrival order looks 5 seconds better, because people still in the lobby are not counted. Once everyone has boarded, zone priority is 48 seconds shorter. `simulate(900, 42, zoned, true, false, 3600)` reproduces both runs, and `run.history` lists the arrival, boarding and exit second of every passenger.

## After an outage

A 16-floor building has three 10-person lifts and 180 arrivals. Lift A takes no new passengers from 08:01 to 08:03. Under arrival-order dispatch, the longest-waiting 5% of people who arrived at 08:02 wait 3 min 25 s, against 3 min 3 s without the stop. For arrivals at 08:03, after the car is back, it is 4 min 2 s against 3 min 42 s. Waits rise through the rush in both cases, so the whole before-and-after gap is not caused by the stop.

## High-rise

![Time within which 95% of passengers boarded, for every floor of a 48-floor building with 40 people per floor, with a shared lobby and with four zones](docs/high-rise.png)

A separate model gives a 20, 32 or 48-floor building three 16-person lifts per zone and lets 12% of the people on each floor arrive in five minutes. Results pool 21 mornings.

| 48 floors, 12 lifts | Shared | Zoned |
|---|---:|---:|
| 40 people per floor, average wait | 28 s | 50 s |
| 40 per floor, 95% boarded | 1 min 14 s | 2 min 32 s |
| 200 per floor (overload), average wait | 9 min 24 s | 5 min 46 s |
| 200 per floor, 95% boarded | 18 min 2 s | 14 min 15 s |

With 40 people per floor the lifts can just carry everyone, and zoning helps only the lowest zone: 95% of the people for floors 2–13 board within 31 s instead of 1 min 11 s, but floors 38–48 need 2 min 59 s instead of 1 min 16 s, because only three lifts serve them. Zoning gives the shorter average from 7 arrivals per floor (10 with 32 floors, 13 with 20). 200 people per floor is an overload, not a building anyone would open: 688 of 1,128 people are still in the lobby at 08:10.

## By role

Five screens share one plan. They use the 16-floor building with three 10-person lifts. The control desk compares queues and reschedules the robot, the field check follows lift B, the owner sees the total lobby wait up to a chosen time, and passengers see how long a trip to their floor takes. Averages use 21 simulated mornings, seeds 42 to 62. On those averages, waits in the 16-floor building differ by only 22 seconds between floors under arrival order, so the page does not name a worst floor from one morning.

## Station closures

![One time axis with a row for each elevator in the synthetic example, at 10:40 UTC](docs/closures.png)

The page opens on a saved response from the [MBTA V3 API](https://api-v3.mbta.com/docs/swagger/index.html). **Check now** requests the current notices once and lists what is new, changed or gone since the last successful check. If the request fails or the response is incomplete, the page says so and keeps showing the saved copy with its own time.

- Elevators are identified from the station name and number in the notice title. Notices without them are counted separately.
- Overlapping notices for one elevator count once. A notice without an end date never gets an assumed end.
- **Trip** lists departures within the next hour that finish between closures. **Ended** collects closures to check on site. **Compare** shows every start and end between two times.

A closure notice is a schedule, not a sensor reading. No notice does not prove that an elevator is running, and an ended notice does not prove that it is back.

The synthetic example can be checked by hand. At 10:20 UTC only elevator A is closed, under two overlapping notices. At 10:30 A and B are both closed, at 10:40 only B, and from 10:50 none. A 10-minute trip leaving at 10:20 fits on B but not on A.

MassDOT provides the notice data under its [Developers License Agreement](https://www.mass.gov/files/documents/2017/10/27/develop_license_agree_0.pdf). The saved fields in `alerts-data.js` and live records remain subject to those terms and are excluded from the MIT software license. Coverage may be incomplete or outdated. This demo is not endorsed by the data provider.

## Tests

```sh
node test.js
node planner.test.js
node periods.test.js
(cd campus && node test.js)
```

`test.js` rebuilds the queue, occupancy, deliveries and percentiles from passenger timestamps at every second. `planner.test.js` checks that each point of the departure chart equals the full replay it opens, for buildings from 3 to 40 floors and 1 to 8 lifts, and compares the carried passengers with the round trip formula. `periods.test.js` covers notice periods and transitions. `campus/test.js` covers the tall buildings at both demands and the averages over 21 mornings. Verified with Node.js 25.4.0; no packages are needed.

## Limits

The planner models one group of up to 8 lifts in which every lift serves every floor, up to 40 floors. Enter a larger building one group at a time. People arrive evenly within the five minutes, and lifts fill to their limit. Only trips up from the lobby are modeled: people going down, door reopening and people riding with a robot are left out. Lunchtime traffic is not covered. No building measurements were used for calibration, so the results do not replace a traffic study.

## 한국어 안내

[index.html](index.html)을 브라우저로 열면 바로 실행된다. 설치나 빌드는 필요 없다.

- **로봇·화물 배차**: 건물 조건을 넣으면 승강기가 출근 승객을 다 태울 수 있는지, 로봇이나 화물을 언제 보내면 좋은지 먼저 알려준다. 8층·13인승 2대·400명 예시에서는 5분에 48명이 오고 59명까지 태울 수 있다. 로봇을 08:02:45에 보내면 승객 평균 대기가 5초 늘고, 08:05:30부터는 거의 늘지 않는다. 모든 출발 시각의 결과를 CSV로 저장할 수 있다.
- **고장 후 복구**: 승강기 한 대가 2분 멈췄을 때 도착 시각별 대기를 멈추지 않은 경우와 비교한다.
- **고층 건물**: 20·32·48층 건물에서 구역을 나누는 편이 나은지 비교한다. 층당 40명이 근무하는 48층 건물은 승강기 12대를 함께 쓰는 편이 빨라 평균 대기가 28초이고, 구역을 나누면 50초다. 층당 200명이 근무하는 과부하 조건에서는 9분 24초가 5분 46초로 줄어든다.
- **역할별 화면**: 같은 모의 아침을 관리실, 현장 점검, 건물 소유주, 입주사 직원, 방문객에 맞춰 나눠 보여준다.
- **역 폐쇄 공지**: MBTA 공개 공지로 승강기가 닫힌 역과 기간을 보여준다. 공지는 일정이며 실제 운행 상태를 확인한 기록이 아니다.

승객은 모두 난수로 만든 모의 데이터이고, 배차 화면은 아침 21번의 평균을 보여준다. 5분에 근무 인원의 12%가 온다는 값과 문 여닫는 시간은 Peters의 승강기 설계 논문을 따랐고, 저층·고층 예시의 규모는 가정이다. 5분 수송 능력은 승강기 설계에서 쓰는 왕복 시간 식과 네 예시에서 3% 이내로 같다. 모든 승강기가 모든 층에 서는 묶음 하나를 40층, 8대까지 계산하며, 내려가는 승객은 넣지 않았다. 실제 건물의 교통 분석을 대신하지 않는다.

## License

[MIT License](LICENSE) · Copyright 2026 Aetherion.

### Follow the lobby queue

In the recovery replay, choose **Biggest 30s rise** or **Biggest 30s drop** to jump to the end of the highlighted interval. With arrival order and the outage, the queue grows from 62 to 87 between 08:03:20 and 08:03:50. All 25 arrivals are still waiting at the end of that interval. From 08:05:44 to 08:06:14, 30 people board and the queue falls from 97 to 67.

The readout follows the selected simulation in both views. It counts arrivals and boardings after the starting frame through the current second. The first 30 seconds use the available history. The shortcuts compare complete 30-second intervals and select the earliest tie. Run `node test.js` to verify both policies with and without the outage.

### Replay one robot trip

[Open the 15-second delivery example](index.html?lang=en&fromFloor=1&toFloor=2&rideSec=10&waitSec=5&job=delivery). Press **Play** or choose a phase to seek. The example waits on floor 1 for five seconds, boards at 5 s, travels at 6 s, starts exiting at 14 s and finishes on floor 2 at 15 s. Use **Robot routes** to return to the wayfinding demo on the hosted site, or **Dispatch demo** to run the passenger simulation.

This schematic uses the supplied schedule only. It does not dispatch a lift or predict passenger waits. Boarding and exit each take the smaller of one second and 20% of the supplied ride time for illustration. The clock always ends at `waitSec + rideSec`. Long sections omit intermediate floor labels.

Supply distinct integer floors `fromFloor` and `toFloor` from 1 to 100, integer seconds `waitSec` from 0 to 3600 and `rideSec` from 1 to 3600, and `job=delivery`, `cleaning` or `patrol`. Optional `lang` accepts `ko`, `en` or `ja`. Missing required fields, duplicated trip fields or invalid values keep the standard demo. Run `node test.js` to check input limits and phase boundaries.

### Who boards lift B first?

[Compare boarding order](index.html?lang=en&passengers=180&t=144#replay) · [로봇 양보 비교](index.html?lang=ko&passengers=180&t=144#replay) · [乗車順の比較](index.html?lang=ja&passengers=180&t=144#replay)

Select **Pickup**, then switch between **Robot first** and **One passenger trip first**. The clock stays fixed. The amber robot waits in a marked lane while the car serves one passenger trip. **Yield · exit** jumps to the first passenger drop-off on that trip. A green landing marks an exit, with up to six figures per stop.

In the simulated 180-person example with arrival order and seed 42, lift B is free at 08:02:24. Sending the robot leaves 39 people waiting. Giving ten riders the next trip leaves 29 at that instant. They make seven stops, starting at 08:02:37 on floor 5. The robot boards at 08:03:53, 89 seconds later.

This switch changes the replay and its wait counters only. Departure recommendations and exported planning results still use robot priority. If no one is waiting when the robot can board, the page links to the example instead. Run `node test.js` for timing, stop counts and passenger conservation checks.

When a pickup is contested, the replay opens in **Focus**. The clock, playback slider, two boarding choices and cutaway stay together. **Lobby change if yielding** subtracts the robot-first queue from the passenger-first queue at the displayed second. At 08:02:24 this is 29 − 39 = −10 people. The robot delay refers to the full trip decision, so it stays at 89 seconds as the queue changes. Choose **Chart & scenes** for the full timeline, speed and scene menu. **Focus** returns to the same second and boarding order.

### Trace a destination through time

In **Focus**, select **To 15F** and press **Max gap**. In the 180-person arrival-order example the first largest difference is at 08:02:24. Three fewer people bound for floor 15 are waiting in the ground-floor lobby if the robot yields. The full lobby counts remain 39 and 29. The amber strip marks the destination in 3D. Scrub to 08:03:16 and the floor 15 difference returns to zero.

The step chart counts simulated arrivals through each second, excluding riders who have boarded by then. It subtracts the robot-first count from the passenger-first count. Below the center line means fewer waiting when the robot yields. The vertical scale follows the selected destination's largest absolute difference. Ties use the earliest second. This measures queue length, not time saved. The expanded chart compares dispatch policies across all destinations.

### Follow the longest individual wait

In [the recovery replay](recovery.html?lang=en), select **Longest wait**. Use **Call**, **Board** and **Exit** to jump between events or press Play. Blue marks waiting and green marks the ride. A pink marker follows the rider from the lobby to the assigned car and destination. Switch dispatch rules or choose **No outage** at the same clock time. **Queue** restores the 30-second queue controls.

The source is the local simulation in `model.js` (180 synthetic riders, seed 42). The longest-waiting passenger in all four runs is bound for floor 2 and arrives at 08:04:51. Under arrival order the rider boards C at 08:10:31 and exits at 08:10:38. Without the outage they board A at 08:10:12. The wait increases by 19 seconds. Under zone priority the increase is 40 seconds. During the 08:01–08:03 pickup restriction A boards zero passengers versus ten normally. Later car availability also depends on the intervening stops.

Lobby arrival stands in for a call. The recorded car index and exit second come from dispatch events. Marker positions within the lobby, car and landing are illustrative. No live calls, building logs or passenger locations are used. The comparison is for a single simulated rider, distinct from the minute chart’s tail mean and P95. Run `node test.js` to verify timings and per-car occupancy.
