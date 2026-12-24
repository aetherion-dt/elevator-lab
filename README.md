# Aetherion Elevator Lab

[**데모 열기 ↗**](https://labs.atrn.ai/demo/elevator-lab/) · [English guide](https://labs.atrn.ai/elevator-lab/) · [한국어](https://labs.atrn.ai/ko/elevator-lab/) · [日本語](https://labs.atrn.ai/ja/elevator-lab/)

**When can robots and freight share the lifts at rush hour? · Simulated passengers**

Choose a departure time for a robot or a freight trip and see, for the same simulated morning, how much longer passengers wait and how late the trip runs. One chart covers every departure time, and a click opens the matching replay.

**로봇과 화물을 언제 태울까** · 같은 모의 승객을 두고 출발 시각마다 승객이 얼마나 더 기다리는지, 로봇이 얼마나 늦는지를 한 그래프에서 비교한다.

![Departure planner. The upper chart shows added passenger wait for each robot departure between 08:00 and 08:10:45, the lower one how late the robot leaves. The replay on the right compares arrival order with zone priority at the same second.](docs/planner.png)

**Reading the picture.** With 180 passengers and arrival-order dispatch, a robot sent at 08:01:00 leaves 1 min 24 s late and adds 15 seconds to the average passenger wait. From 08:06:45 on, the added wait stays under 5 seconds.

## Pages

| Page | Question | Data |
|---|---|---|
| [Robots & freight](https://labs.atrn.ai/demo/elevator-lab/) | When can a robot or freight trip leave without making people wait? | Simulated |
| [After an outage](https://labs.atrn.ai/demo/elevator-lab/recovery.html) | Who waits longer when one lift stops for two minutes? | Simulated |
| [High-rise](https://labs.atrn.ai/demo/elevator-lab/campus/peak.html) | Which floors gain from zoning in a 20, 32 or 48-floor building? | Simulated |
| [By role](https://labs.atrn.ai/demo/elevator-lab/campus/index.html) | What does the same morning look like to the control desk, a field inspector, the owner, an office worker or a visitor? | Simulated |
| [Station closures](https://labs.atrn.ai/demo/elevator-lab/alerts.html) | Which stations have closed elevators, and for how long? | Public MBTA notices |

Every page is available in Korean, English and Japanese. No lift, robot or booking system is connected.

## Quick start

Open [index.html](index.html) in a browser with the other files next to it. There is nothing to install or build.

1. Pick **Robot** or **Freight** and click or drag in the chart. The replay moves to that departure.
2. Switch **Arrival order** and **Zone priority** to see how the dispatch rule changes the good windows.
3. Choose **Overload · 900** to see why ten minutes are not enough: 722 people are still in the lobby at 08:10 under arrival order.

Settings are kept in the address, so a link reopens the same view.

| Page | Parameters |
|---|---|
| `index.html` | `passengers` 180, 450, 900 · `floors=low` · `policy=zone` · `trip=freight` · `robot`, `freight` as `08:06:45` or `off` · `within` seconds · `range` · `t` |
| `recovery.html` | `policy=zone` · `case=none` · `measure=p95` |
| `campus/peak.html` | `building` A, B, C · `measure` · `floor` · `role` |
| `campus/index.html` | `role` desk, field, owner, staff, guest · `passengers` · `floors=low` · `policy=zone` · `robot` · `floor` |
| `alerts.html` | `data=example` · `tool` trip, ended, pair · `at` as an ISO time |

Add `lang=ko`, `lang=en` or `lang=ja` to any page.

## Dispatch model

Seed 42 generates uniform arrival seconds from 0 to 299 and destinations on floors 2 to 16. Three cars carry up to ten people each from the lobby. The clock advances one second at a time: arrivals join the queue, then cars A, B and C dispatch in order.

- **Arrival order** boards the ten people who came first.
- **Zone priority** boards anyone who has waited 75 seconds, then the preferred zone, then everyone else. A prefers floors 2–8, B floors 9–16 and C the zone of the longest waiter.
- Boarding takes 5 seconds, each floor 2 seconds and each stop 4 seconds.
- **Robot**: car B to floor 9, 8 seconds loading, 12 unloading. **Freight**: car C to floor 14, 20 seconds loading, 35 unloading. The car makes a dedicated trip the next time it is in the lobby at or after the departure time.

A wait runs from reaching the lobby to boarding. P95 is the time within which 95% of passengers boarded, taken at rank ceil(0.95 × count).

### Departure times

Added wait is the average over all passengers with the trip minus the average without it. Lateness is the time between the chosen departure and the moment the car is ready.

| Passengers | Dispatch | Robot at 08:01:00 | Freight at 08:02:30 |
|---:|---|---|---|
| 180 | Arrival order | +15 s, 84 s late | +27 s, 6 s late |
| 180 | Zone priority | +20 s, 80 s late | +26 s, 55 s late |
| 450 | Arrival order | +16 s, 64 s late | +31 s, 46 s late |
| 450 | Zone priority | +16 s, 60 s late | +31 s, 30 s late |

Compare any departures from the command line with Node.js:

```sh
node -e 'const simulate = require("./model.js")
const {rows} = simulate.sweep({n: 180, zoned: false, robot: 60, freight: 150}, "robot", [0, 60, 240, 405, 495])
for (const r of rows) console.log(r.due, r.extra.toFixed(1), r.late)'
```

```text
0 5.9 0
60 15.1 84
240 9.0 86
405 3.2 91
495 3.2 1
```

### Ten minutes and beyond

| Passengers | Dispatch | Waiting at 08:10 | P95 of those aboard | P95 including those waiting | P95 of everyone | Last exit |
|---:|---|---:|---:|---:|---:|---:|
| 180 | Arrival order | 7 | 266 s | 274 s | 274 s | 667 s |
| 180 | Zone priority | 0 | 235 s | 235 s | 235 s | 622 s |
| 450 | Arrival order | 267 | 459 s | 462 s | 1,080 s | 1,462 s |
| 450 | Zone priority | 257 | 446 s | 453 s | 1,039 s | 1,446 s |
| 900 | Arrival order | 722 | 512 s | 519 s | 2,405 s | 2,881 s |
| 900 | Zone priority | 712 | 517 s | 518 s | 2,357 s | 2,842 s |

At 08:10 the 900-passenger run looks 5 seconds better under arrival order, because people still in the lobby are not counted. Once everyone has boarded, zone priority is 48 seconds shorter. `simulate(900, 42, zoned, true, false, 3600)` reproduces both runs, and `run.history` lists the arrival, boarding and exit second of every passenger.

## After an outage

Car A takes no new passengers from 08:01 to 08:03. With 180 passengers and arrival-order dispatch, the longest-waiting 5% of people who arrived at 08:02 wait 3 min 25 s, against 3 min 3 s without the stop. For arrivals at 08:03, after the car is back, it is 4 min 2 s against 3 min 42 s. Waits rise through the rush in both cases, so the whole before-and-after gap is not caused by the stop.

## High-rise

![Time within which 95% of passengers boarded, for every floor of a 48-floor building, with a shared lobby and with four zones](docs/high-rise.png)

A separate model sends 24 people to each floor of a 20, 32 or 48-floor building with three 16-person cars per zone. In the 48-floor building, zoning cuts the time within which 95% of passengers board from 18 min 6 s to 3 min 27 s for floors 2–13, and from 18 min 2 s to 17 min 1 s for floors 38–48. The average for floors 38–48 is 8 seconds longer with zones, 9 min 40 s against 9 min 32 s.

## By role

Five screens share one plan. The control desk compares queues and reschedules the robot, the field check follows lift B, the owner sees the total lobby wait up to a chosen time, and passengers see how long a trip to their floor takes. Averages use 21 simulated mornings, seeds 42 to 62. On those averages, waits in the 16-floor building differ by only 22 seconds between floors under arrival order, so the page does not name a worst floor from one morning.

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

`test.js` rebuilds the queue, occupancy, deliveries and percentiles from passenger timestamps at every second. `planner.test.js` checks that each point of the departure chart equals the full replay it opens. `periods.test.js` covers notice periods and transitions. `campus/test.js` covers the tall buildings and the averages over 21 mornings. Verified with Node.js 25.4.0; no packages are needed.

## Limits

One seed describes one arrival sequence, so a small gap between two departures or two rules can reverse on another morning. Only trips up from the lobby are modeled. Downward demand, acceleration, door reopening and people riding with a robot are left out. No building measurements were used for calibration.

## 한국어 안내

[index.html](index.html)을 브라우저로 열면 바로 실행된다. 설치나 빌드는 필요 없다.

- **로봇·화물 배차**: 출발 시각마다 승객 평균 대기가 얼마나 늘고 로봇이 얼마나 늦는지 보여준다. 그래프를 누르거나 끌면 그 시각의 재생이 열린다. 180명·도착순에서 08:01:00에 보낸 로봇은 1분 24초 늦게 타고 승객 평균 대기를 15초 늘린다. 08:06:45부터는 5초 미만이다.
- **고장 후 복구**: 승강기 한 대가 2분 멈췄을 때 도착 시각별 대기를 멈추지 않은 경우와 비교한다.
- **고층 건물**: 20·32·48층 건물에서 구역을 나누면 어느 층의 대기가 줄어드는지 비교한다. 48층 건물에서 승객의 95%가 탑승한 시간은 2–13층이 18분 6초에서 3분 27초로, 38–48층이 18분 2초에서 17분 1초로 줄어든다. 평균으로 보면 38–48층은 8초 더 기다린다.
- **역할별 화면**: 같은 모의 아침을 관리실, 현장 점검, 건물 소유주, 입주사 직원, 방문객에 맞춰 나눠 보여준다.
- **역 폐쇄 공지**: MBTA 공개 공지로 승강기가 닫힌 역과 기간을 보여준다. 공지는 일정이며 실제 운행 상태를 확인한 기록이 아니다.

승객은 모두 난수로 만든 모의 데이터다. P95는 승객의 95%가 탑승한 시간이다. 10분 시점에 아직 기다리는 승객을 빼고 비교하면 순위가 뒤바뀔 수 있어, 전원이 탑승할 때까지의 결과를 함께 표시한다. 시드 하나의 결과이므로 실제 건물이나 다른 날의 성능으로 일반화할 수 없다.

## License

[MIT License](LICENSE) · Copyright 2026 Aetherion.
