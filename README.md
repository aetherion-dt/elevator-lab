# Aetherion Elevator Lab

[**데모 열기 ↗**](https://labs.atrn.ai/demo/elevator-lab/) · [English guide](https://labs.atrn.ai/elevator-lab/) · [한국어](https://labs.atrn.ai/ko/elevator-lab/) · [日本語](https://labs.atrn.ai/ja/elevator-lab/)

**Morning up-peak elevator dispatch simulation · Synthetic data**

Start playback and drag the clock to compare queues at the same second. The solid blue trace shows arrival order. The dashed green trace shows zone priority. Jump to boarding, exit or a service trip, then extend the run to include the final rider. A smaller queue at the current time can still coincide with a longer wait among people already boarded.

For building operations teams and simulation engineers, the question is simple. **Does floor zoning shorten long waits when robot and freight trips compete with commuters for three elevators?**

Replay first-in, first-out (FIFO) boarding and floor zoning side by side with identical arrivals. The simulator tracks each passenger through boarding and delivery, so you can compare the 95th percentile (P95) for passengers already aboard or delivered with the final P95 for everyone.

**출근 피크 승강기 배차 비교** · 같은 합성 승객을 대상으로 도착순과 구역 우선 배차를 비교한다. 10분 시점에 아직 기다리는 승객까지 추적하면 두 정책의 순위가 달라진다.

![At 08:10, the FIFO tower on the left has 722 waiting and the zoned tower on the right has 712. Both panels show car occupancy, floor deliveries and final waiting times for 900 synthetic arrivals.](docs/dispatch-900.png)

**Reading the snapshot.** At 08:10 the boarded P95 favors FIFO by 5 seconds (512 vs 517). More than 700 people are still waiting in each run. The fixed summaries above the live counts show the reversal after everyone boards. Zoning reduces the final P95 by 48 seconds in this run (2,405 vs 2,357).

## [Morning elevator demand](https://labs.atrn.ai/demo/elevator-lab/campus/peak.html)

Select a tower and floor, then jump to the floor with the longest wait. Results describe the modeled arrival pattern, not measured lift performance.

This interactive example uses simulated operations. It sends no commands to building equipment. · 고층 출근 피크

[![Morning elevator demand](docs/campus.jpg)](https://labs.atrn.ai/demo/elevator-lab/campus/peak.html)

## Station elevator closure notices · 역 승강기 폐쇄 공지

Open [alerts.html](alerts.html) locally alongside the included scripts. The initial view uses a saved response. **최신 조회** requests [public alerts](https://api-v3.mbta.com/docs/swagger/index.html) once. A successful response with zero closure notices does not confirm service. If the request fails or the response contains duplicate IDs, missing alert fields, invalid closure periods or a next page, the view labels the fallback and displays the saved snapshot at its original timestamp. The status line separates the failed attempt time from the snapshot timestamp. For invalid entries, the position counts from 1 in the original response before filtering. Raw error bodies are never displayed. This independent view does not drive the synthetic dispatch model.

Choose **합성 경계 예시**, then **유효 설비 중 누적 영향 최장 보기**. At 10:20 UTC, A has 20 minutes of coverage across two notices. At 10:40, A expires and B becomes the only eligible unit. At 10:50 neither unit is active. Run `node periods.test.js` to check these transitions.

![Synthetic example at 10:40 UTC showing one active notice and two expired notices, with elevator B selected](docs/notice-priority.png)

선택 시각에 유효한 공지가 있는 설비만 비교합니다. 공지 제목의 역명과 승강기 번호로 설비를 추정하고, 분석 시각까지의 구간을 합쳐 겹친 시간은 한 번만 셉니다. 식별할 수 없는 공지는 순위에서 제외됩니다. 조회본의 공지 적용 시간은 실제 정지 시간이나 전체 장애 이력을 의미하지 않습니다.

MassDOT provides the notice data under its [Developers License Agreement](https://www.mass.gov/files/documents/2017/10/27/develop_license_agree_0.pdf). The saved fields in `alerts-data.js` and live records remain subject to those terms and are excluded from the MIT software license. Coverage may be incomplete or outdated. This independent demo is not endorsed by the data provider.

### Changes since the last successful refresh

After **최신 조회**, expand the counts to see new notices, changed titles or active periods, and notices absent from the latest response. The first comparison uses the bundled snapshot. Later comparisons use the last successful response in this tab. Failed requests and switches to saved or synthetic views leave that baseline intact. Reloading resets it. A missing ID does not establish that an elevator is back in service.

The gap indicator shows elapsed time between successful observations and the number of failed requests since the previous success. A notice that appeared and disappeared between checks may be absent from both responses. If the clock repeats or moves backward, the comparison is skipped and the latest response becomes the new baseline.

조회 실패 시 저장본을 표시하고, 복구 후에는 성공 조회 간격과 중간 실패 횟수를 안내합니다. 두 조회 결과가 같아도 그사이에 공지가 없었다고 판단할 수 없습니다.

Expand **두 시각의 설비 변화 비교** to compare the analysis time with another timestamp from the same response. The view orders the endpoints, merges overlapping notices per identified elevator and lists all transitions after the earlier instant through the later instant. Choose the synthetic example and compare 10:00 to 10:50 UTC to see a unit whose coverage starts and ends between checks. Switching snapshots resets the comparison.

**두 시각의 설비 변화 비교**에서 비교 시각을 선택하면 구간 중간에만 공지가 적용된 설비도 표시됩니다. 실제 운행 이력이 아닌 조회본의 일정 비교입니다.

In the two-time comparison, **동시 적용 시작 최다 시점 보기** jumps to the instant when the most distinct elevators enter notice coverage. Ties use the earliest instant. Simultaneous endings appear separately. The earlier endpoint stays fixed, and the first newly affected notice is selected. The starting endpoint is excluded and the ending endpoint is included.

두 시각 사이에서 공지가 동시에 적용되기 시작한 설비가 가장 많은 시각을 선택합니다. 같은 시각에 종료된 설비도 따로 표시합니다. 합성 예시의 10:20~10:50 UTC 구간에서는 10:30에 B호기 적용이 시작됩니다. A호기는 다른 공지가 남아 있어 종료 대수는 0대입니다.

### Recovery review after a notice ends

Expand **복구 점검** to review the latest completed closure per identified elevator at the selected time. Longer continuous intervals appear first, with earlier endings breaking ties. Overlapping and adjacent notices count as one interval. A later active closure keeps the unit off this list. Review marks are reversible, local to the loaded response and specific to each end time. They do not certify service restoration.

합성 예시에서 10:50 UTC를 선택하면 A호기 40분, B호기 20분 순으로 표시됩니다. 공지를 검토한 뒤 표시하거나 취소할 수 있습니다. 새 조회본을 불러오면 표시가 초기화됩니다. 실제 복구 여부는 별도 확인이 필요합니다.

### Synthetic passenger waits around dispatch restoration

[Compare waiting times before and after service resumes](https://labs.atrn.ai/demo/elevator-lab/recovery.html). Select a time window in the chart to inspect the same arrivals with and without the interruption.

Open [recovery.html](recovery.html) with the root model script. Car A finishes any trip in progress but takes no new departures from second 60 until second 180. Compare passengers arriving in [120, 180) and [180, 240) against the same arrivals without the interruption. Each mean uses the longest ceil(0.05 × cohort size) completed waits. P95 is reported separately. This experiment uses synthetic demand and cannot establish passenger waits at stations in the alert feed.

도착순 180명 실험에서 복구 직전 41명과 직후 42명 중 각 3명의 최장 대기 평균은 205.3초에서 241.7초로 변합니다. 중단 없는 동일 시간대에도 182.7초에서 222.3초로 늘어납니다. 전후 차이 전체를 장애 탓으로 해석할 수 없습니다.

### Before and after a closure

In **복구 점검**, compare the ten minutes before a continuous closure began with the ten minutes after it ended. The percentage is the share of elevator-time without a closure notice across all identified units in the same response, including other stations. Overlapping notices on one unit count once. The result is a snapshot-based proxy, not measured uptime or confirmation of restoration. Missing historical notices can inflate the percentage. The comparison waits until both the selected time and public response time cover the full second window.

합성 예시에서 10:50 UTC를 선택하면 A호기 공지 전후 조회본 두 대의 공지 없는 시간 비율이 100%에서 50%로 바뀝니다. B호기 공지가 겹치기 때문입니다. 11:00 UTC에는 B호기 전후도 비교할 수 있습니다. 실제 운행 기록이나 역 전체 가용성을 나타내지 않습니다.

### Multiple elevator closures at one station

At the selected instant, stations with at least two distinct elevators under active notices appear in a review queue. More affected units come first. Ties favor stations with more units carrying an open-ended notice. Duplicate notices for one unit count once. Select a unit to inspect its notice. Unmatched active notices are counted separately. Station names inferred from titles cannot establish accessibility or repair urgency.

합성 예시에서 10:30 UTC를 선택하면 합성역의 A·B호기 공지를 바로 확인할 수 있습니다. 10:40에는 A호기 적용이 끝나 복수 적용 목록에서 빠집니다. 목록이 비어 있어도 정상 운행을 뜻하지 않습니다.

### Departure windows · 이동 시간대 비교

Open **이동 시간대 비교** and choose a trip duration. Each range lists the earliest and latest departure that fits entirely inside a gap in one elevator’s closure notices within the next hour. Arriving exactly at a closure start is allowed. Open-ended closures block the rest of the hour. Equipment at different stations is not interchangeable. Check actual service and route accessibility separately.

합성 예시에서 10:20 UTC 기준으로 10분 이동을 선택하면 B호기는 10:20에 출발해 폐쇄 시작 시각에 도착할 수 있습니다. 15분으로 바꾸면 B호기의 첫 출발 후보는 10:50입니다. 표시된 범위는 도착 시각이 아닌 출발 시각이며 실제 운행을 보장하지 않습니다.

### Detour-only departures · 우회 시간대

In the synthetic example, A and B connect the same endpoints. The comparison subtracts departures that fit on A from those that fit on B, using whole UTC seconds and equal travel durations. The entire trip must fit on one route. No detour is inferred from public notices because they do not establish equivalent routes.

합성 예시에서 **이동 시간대 비교**를 펼치면 기본 A호기로 이동을 마칠 수 없지만 B호기로 가능한 출발 시각을 확인할 수 있습니다. 10:20 UTC 기준 5분 이동은 10:20~10:25, 10분 이동은 10:20 한 시점만 해당합니다. 15분 이동은 B호기만 가능한 출발 시각이 없습니다.

### Hourly peak

Expand **향후 1시간** to find the earliest interval with the most distinct elevators under closure notices in the hour starting at the selected instant. The interval ends when the set changes or the hour ends. Open-ended notices count through the horizon. Unidentified equipment is excluded. This is schedule coverage, not a forecast of actual outages.

The one-hour comparison recalculates the peak after excluding only open-ended periods. Check both times because the peak can move. The equipment list flags units supported only by open-ended notices at the original peak start. This count may differ from the change in peak size. Neither scenario establishes service availability.

종료 미정 구간을 포함하거나 제외했을 때의 최대 대수와 시간대를 각각 계산합니다. 설비 목록에서 미정 공지만 있는 항목을 먼저 확인하세요. 설비를 식별하지 못한 공지는 별도로 집계합니다.

**향후 1시간**에서 설비 목록을 펼치고 최대 구간으로 이동할 수 있습니다. 합성 예시의 10:20 UTC 기준 최대 구간은 10:30부터 10:40까지입니다. 같은 설비의 공지가 여러 건이어도 한 대로 셉니다.

**다음 전환으로 이동** previews the next scheduled change after the selected UTC instant. Expand **대상 보기** to inspect simultaneous starts and ends, even when the total stays flat. Jumping selects the first affected notice. Open-ended notices have no assumed end. The preview only covers schedules in the displayed response.

선택 시각 이후의 첫 공지 전환을 미리 보고 해당 시각으로 이동할 수 있습니다. 합성 예시에서 10:30 UTC에는 한 건이 끝나고 다른 한 건이 시작돼 유효 건수는 두 건으로 유지됩니다.

**기간 전환** counts unchanged notices whose scheduled coverage started or ended after the previous successful check and up to the current check. Expand the list for UTC timestamps. A short interval entirely between checks counts once and shows both events. Overlapping or consecutive intervals remain continuous. These are schedule boundaries, not observations of equipment operation.

조회 사이에 제목과 일정이 그대로인 공지만 기간 전환으로 집계합니다. 짧은 적용 구간이 두 조회 사이에 시작되고 끝나도 공지 한 건에 두 시각을 표시합니다.

For a changed notice, the list shows the previous and revised end in UTC when a period has the same unique start instant in both responses. It distinguishes later, earlier, newly scheduled and open-ended revisions. A shifted or ambiguous start gets no inferred end comparison.

같은 공지에서 시작 시각이 일대일로 일치하는 구간만 종료 연장·단축·미정 전환·시각 지정을 구분합니다. 공지 종료는 실제 운행 재개를 보장하지 않습니다.

**최신 조회** 후 신규·변경·목록 이탈 건수를 누르면 해당 공지와 비교 기준 시각을 확인할 수 있습니다. 공지 ID를 기준으로 비교하며 목록 이탈만으로 운행 재개를 판단할 수 없습니다.

## Quick start

1. Open [index.html](index.html) with [model.js](model.js), [lift.js](lift.js) and [lift.css](lift.css) alongside it. The simulation runs offline and opens at 08:03 with 180 arrivals. Controls follow your browser language in English, Korean and Japanese.
2. To reproduce the screenshot, choose **Overload · 900**. Open **Settings**. Keep the robot and freight trips enabled and **Low-floor demand** off. Enable **Clear remaining riders**, keep the 60-minute limit and select **10 min**.
3. Select **End** to see the last delivery. Drag the timeline to pause and seek. Press **Play** at the end to replay. Expand **Dispatch rules and metric definitions** below the charts for the simulation assumptions.

### Reproduce the overload comparison from the command line

Use Node.js in the repository root (verified with v25.4.0). The model and tests use only local files and built-in modules. No package installation is needed. Run the following in a POSIX shell. The first command runs the regression suite and exits with status 0 on success.

```sh
node test.js
node -e 'const simulate = require("./model.js")
for (const zoned of [false, true]) {
  const run = simulate(900, 42, zoned, true, false, 3600)
  const {q, p95, lower95} = run[600]
  console.log(zoned ? "Zoned" : "FIFO", q, p95, lower95, run.drain.final95, run.drain.lastDelivery)
}'
```

The second command prints policy, queue at 600 seconds, boarded P95, all-arrival P95 lower bound, final P95 and last delivery time. Times are in seconds.

```text
FIFO 722 512 519 2405 2881
Zoned 712 517 518 2357 2842
```

## Reading the synchronized building sections

Both panels use the same elapsed second. Each shaft shows the car's passenger count or its dedicated job in purple. The labels beneath A, B and C show boarding, ascent, unloading, return or idle time. The lobby shows up to ten silhouettes alongside the full queue count. Floor bars scale to the busiest destination in each panel. During a stop, a highlighted +N replaces the cumulative floor count with the number leaving that car or cars at that floor. Riders count as boarded or delivered at the start of the corresponding dwell.

Use the four buttons to seek to the first occurrence in either policy. For the default 180 arrivals, boarding starts at second 5, passenger unloading at 20, robot unloading at 164 and freight unloading at 202. Switching off dedicated service disables both service shortcuts. Dragging the timeline pauses playback. The display samples one-second frames, including half-floor positions between stops. It shows aggregate counts, not individual routes or physical door motion.

## Dispatch model

Three cars each carry up to ten passengers from the lobby. Seed 42 generates uniform arrival seconds from 0 to 299 and destinations from floors 2 to 16. Selecting **저층 집중** restricts destinations to floors 2–8. Each second, arrivals enter the queue before cars A, B and C dispatch in order. FIFO boards the oldest requests first. Zoning prioritizes waits of at least 75 seconds, then the preferred zone, then other riders, preserving arrival order within each group. A prefers floors 2–8, B prefers 9–16 and C follows the oldest request.

Cars take 5 seconds to board, 2 seconds per floor and 4 seconds per destination in ascending order. At the next available lobby dispatch from second 60, B takes a dedicated robot trip to floor 9 with 8 seconds loading and 12 unloading. From second 150, C serves freight to floor 14 with 20 seconds loading and 35 unloading.

## Passenger waiting times at 600 seconds

| Arrivals | FIFO waiting | Zoned waiting | FIFO boarded P95 | Zoned boarded P95 | FIFO lower bound | Zoned lower bound |
|---:|---:|---:|---:|---:|---:|---:|
| 180 | 7 | 0 | 266 s | 235 s | 274 s | 235 s |
| 450 | 267 | 257 | 459 s | 446 s | 462 s | 453 s |
| 900 | 722 | 712 | 512 s | 517 s | 519 s | 518 s |

At time t, count each passenger with arrival time a ≤ t once. Use boarding time minus a for those already boarded and t − a for everyone still waiting. Sort those values and take rank ceil(0.95 × arrivals), starting at 1. This bounds the eventual P95 from below for that same cohort. Future arrivals are excluded. A dash denotes an empty cohort. The histogram still covers boarded passengers only.

### Optional clearance comparison

The original stream ends after second 299. No additional riders or recurring service jobs enter during clearance. The summary stays fixed while the live metrics follow the slider. **10분 시점** jumps to the baseline and **계산 끝** to the later endpoint. Each completed panel holds its last frame. The time cap runs from 08:00, including the original ten minutes.

Call `simulate(900,42,zoned,true,false,3600)` with either policy flag. The sixth argument defaults to 600 and accepts integer seconds through 3600. With an extension, `run.drain.final95` stays null until all passengers board. Delivery completion requires everyone to exit, even if all waits are already known. The 1200-second cap leaves 542 waiting and zero riding for FIFO, versus 522 waiting and eight riding for zoning. Neither final percentile is known then.

## Verification

[Regression tests](test.js) print one baseline row per scenario. Each row gives arrivals, zoning flag, waiting count, boarded P95 in seconds and counts for 0–29, 30–59, 60–89 and 90+ seconds. The flag is false for FIFO and true for zoning. A dash means no one boarded. The last two lines report capped queues, riders still aboard and full clearance results.

The test run passed for both policies at 0, 180, 450 and 900 arrivals. Checks cover repeatability, passenger accounting, histogram totals, capacity, floor bounds, service trips and overload backlog. A separate service-off check passed.

The simulation result exposes passenger records in `run.history` with synthetic ID, arrival second `t`, floor `f`, and timestamps `boarded` and `delivered` when observed. Frames expose `p95` and `lower95`. Tests reconstruct both percentiles and the waiting, onboard and delivered counts from timestamps at every second for both policies and all four demand levels including zero.

The 900-arrival regression checks both policies across 601 frames each. At every second, arrivals equal the queue plus onboard and delivered passengers. Destination totals equal deliveries. Dedicated trips carry no passengers. Tests also check unloading durations and exact end counts, P95 and histogram bins.

### Manual browser check

The repository includes no automated UI test suite. Use the quick start in a browser at widths of 375 and 1440 CSS pixels. Compare both queues with the screenshot, seek to the end and restart. Switch the cap to 20 minutes and confirm both panels show 미완료 (incomplete). No browser testing packages are required.

At 375 and 1440 CSS pixels, browser checks compared car positions, occupancy labels, passenger totals and metrics against the selected frame during event jumps, replay and seeking. Both widths also passed replay and horizontal overflow checks.

## Assumptions and limitations

Wait ends at boarding. Boarded P95 uses the nearest rank among boarded riders only. People still waiting are excluded, so compare P95 with queue size. The single seed and fixed horizon cannot establish a general policy advantage. The simulation omits downward demand, acceleration and door reopening. No building observations were used for calibration. Mobile checks used a simulated viewport.

## 한국어 실험 안내

브라우저에서 index.html을 열고 재생하거나 시간 막대를 움직인다. 첫 화면은 08시 03분이다. 끝에서 재생하면 처음으로 돌아간다. Node 환경에서 `node test.js`로 재현한다.

### 합성 실험

시드 42의 32비트 선형 합동 생성기로 승객마다 도착 초(0~299)와 목적층(2~16층, 저층 집중 시 2~8층)을 균등 추출한다. 두 정책은 동일한 승객을 사용한다. 1초 단위로 도착 처리 후 A, B, C 순서로 배차한다. 도착순은 가장 오래 기다린 10명까지 태운다. 구역 우선은 75초 이상 대기자, 선호 구역, 나머지 순으로 각 그룹 안에서 도착순을 유지한다. A는 8층 이하, B는 9층 이상, C는 맨 앞 승객과 같은 구역을 선호한다.

로비 탑승 즉시 대기시간을 확정한다. 승차 5초, 층당 2초, 오름차순 정차당 4초 후 로비로 직행한다. B는 60초부터 로봇(9층, 상차 8초, 하차 12초), C는 150초부터 화물(14층, 상차 20초, 하역 35초)을 다음 로비 배차 때 우선 처리한다. 전용 운행 중에는 승객을 받지 않는다.

### 600초 결과

기본 운행 일정, 전 층 수요. 각 칸은 미탑승 인원 / 탑승자 P95 초다.

|유입|도착순|구역 우선|
|---|---|---|
|180|7 / 266|0 / 235|
|450|267 / 459|257 / 446|
|900|722 / 512|712 / 517|

900명에서는 두 방식 모두 대부분을 태우지 못한다. 구역 우선은 10명을 더 태웠지만 P95가 5초 길다. 탑승자 P95는 탑승 대기시간을 정렬해 인원 × 0.95를 올림한 순위로 구한다. 미탑승자가 빠져 전체 대기 경험을 과소평가할 수 있다. 단일 시드이며 하행 수요, 가감속, 문 재개방, 실제 건물 관측치는 반영하지 않았다.

### 단면 조작법

탑승·하차·로봇 하역·화물 하역 버튼은 두 정책 중 해당 사건이 먼저 발생하는 시점으로 함께 이동한다. 각 승강기 아래에 운행 단계가 표시된다. 층별 도착 막대는 각 정책에서 도착 인원이 가장 많은 층을 기준으로 그린다. 하차 중에는 누계 대신 해당 층에서 내리는 인원을 +로 표시한다. 로비 그림은 최대 10명이며 옆 숫자가 실제 대기 인원이다. 승차와 하차는 문이 열리는 시점에 일괄 집계한다.

### 전체 도착자 대기시간 하한

전체 P95 하한은 탑승자의 확정 대기시간과 미탑승자의 현재까지 경과 시간을 합친 표본의 95백분위다. 아직 도착하지 않은 사람은 제외한다. 900명 실험에서 구역 우선은 도착순보다 탑승자 P95가 5초 길고 전체 P95 하한은 1초 낮다. 각각 712명과 722명이 대기 중이므로 최종 P95 순위는 확정할 수 없다.

### 잔여 승객 처리

기본 10분 결과는 그대로 유지된다. 잔여 승객 처리를 켜면 고정 요약에서 10분 하한과 최종 대기 P95를 비교할 수 있다. 상한은 시작부터 20분 또는 60분이다. 대기자가 남으면 최종 P95는 미확정으로 표시한다. 전원 탑승 후에도 차내 승객이 있으면 하차는 미완료다. 최종 대기는 승차까지의 시간이며 목적층까지의 이동 시간은 포함하지 않는다. 단일 합성 수요가 끝난 뒤의 결과이므로 지속 유입 조건으로 일반화할 수 없다.

900명·시드 42·전용 운행 활성화·저층 집중 해제 조건에서 60분 상한으로 계산하면 최종 대기 P95는 도착순 2,405초, 구역 우선 2,357초다. 마지막 하차는 시작 후 각각 2,881초와 2,842초에 발생한다.

## License

[MIT License](LICENSE) · Copyright 2026 Aetherion.
