# 화면결 실행기 · 개발과 재현

[플러그인으로 사용](../README.md#시작하기)할 때는 URL과 목적만 전달하세요. 아래는 에이전트가 내부에서 하는 작업을 개발자가 직접 재현할 때 쓰는 명령입니다. 전역 CLI 설치는 필요하지 않습니다.

저장소를 직접 개발할 때만 Node.js 22.18 이상에서 `npm ci`와 `npx playwright install chromium --only-shell`로 준비합니다. 저장소 루트에서 `npm run gyol -- <명령>`을 실행합니다. JSON만 받을 때는 `npm run -s gyol --`을 사용하세요. 설치된 플러그인은 작업 폴더를 바꾸지 않고 번들 안의 `src/cli/hwamyeon-gyeol.ts`를 실행합니다.

[동작 대조 예제](#behavior) · [화면 수집](#collect) · [입력 자동 검사](#probe-inputs) · [저장과 검토](#review) · [원본 검수](#feedback) · [추가 도구](#tools) · [개발](#checks)

<a id="behavior"></a>
## 동작 대조 예제

```sh
npm run gyol -- review --examples --out out/examples
```

`behavior.html`에서 한 사례를 펼치면 **검수 기준 / 원본 / 설계안**을 조작 순서대로 볼 수 있습니다. `behavior.json`은 같은 실행의 기록입니다. 원본과 제안은 각각 새 Chromium 환경에서 실행합니다. 외부 사이트나 로그인 세션을 열지 않습니다.

- 숫자 입력 두 사례는 로컬 원본을 조작해 관계를 찾고 내보낸 모듈에 예제의 계산식을 연결합니다. 나머지는 기본 웹 요소로 만든 원본과 화면결 부품을 조합한 모듈을 비교합니다. [예제 6쌍의 조작 순서와 예상 결과](../src/review/behavior-cases.ts)를 확인하세요.
- 복사는 문단과 표에서 키보드와 클릭을 각각 시험합니다. 권한을 거절했을 때 마지막 안내가 맞아도 도중에 ‘복사 완료’ 문구가 잠깐 나타났다면 실패입니다. **복사 전후와 판정 근거 보기**에서 같은 인용 반복, 무조건 재사용, 무조건 보류를 비교할 수 있습니다. 실제 모델 점수가 아닙니다.
- 정상 예제 12개마다 결함 하나씩을 따로 넣습니다. 예를 들어 두 번째 카드를 골랐을 때 첫 선택이 사라지거나, 기록이 없는 날짜를 정상으로 표시하는 경우입니다. **고장 낸 경우 보기**에서 예상한 첫 차이와 실제 결과를 확인하세요. 예상한 단계·항목·값이 모두 맞아야 결함을 발견한 것으로 셉니다. 정상본을 확인하지 못한 사례는 결함 검사를 건너뜁니다.
- **합계와 선택 안내:** 입력을 바꾸거나 항목을 선택·해제하고 초기화하는 동안 값, 선택 수, 안내 문구, 키보드 초점을 자동으로 확인합니다. 두 화면이 똑같이 틀려도 기준과 다르면 불일치입니다. 조작이 막히거나 관찰값이 빠진 경우에는 검사 불가로 표시합니다. 별도로 같은지 답할 필요가 없습니다.
- 종료 코드는 `0` 정상 예제 일치 및 지정한 결함 발견, `1` 불일치 또는 결함 누락, `2` 실행 환경이나 입력 오류입니다. 브라우저나 권한 조건을 준비하지 못한 결과는 기존 정상 기록과 섞이지 않게 `invalid/`에 저장합니다.

<a id="collect"></a>
## 화면 수집

```sh
npm run gyol -- review --url https://example.org/ --out out/site
npm run gyol -- review --help
```

`review`는 같은 출처의 링크를 따라가고 `127.0.0.1`에서 검토 보드를 엽니다. 주소가 없으면 관찰 JSON을 고르는 화면이 열립니다. `Ctrl+C`로 종료합니다.

| 목적 | 옵션 |
| --- | --- |
| 지정한 주소만 조사 | `--scope listed`와 반복 가능한 `--url URL` |
| 메뉴 밖의 경로 추가 | `--routes routes.txt`에 같은 출처의 경로나 URL을 한 줄씩 기입 |
| 화면 수·크기 지정 | `--max-screens 20`, `--viewport 390x844` (기본 1365×900) |
| 광고 영역 제외 | `--hide-ads` |
| 입력 조작과 설계안 생성 | `--probe-inputs` (새로 방문한 화면만) |
| 수동으로 관찰한 상태 추가 | `--screen '오류=error.json'` (같은 프로젝트·크기의 단일 화면) |
| 자동으로 창을 열지 않기 | `--no-open`, 필요하면 `--port 8080` |
| 서버 없이 파일로 저장 | `--static --out DIR` |

권한이 있는 공개 화면만 사용하세요. 기본 조사는 임의로 클릭하거나 제출하지 않습니다. 로그인·사람 확인·민감한 입력이 있으면 조사를 제한합니다. **관찰 범위**에서 미방문·실패·가림·구조만 수집한 화면을 구분합니다. 자동 감지에 의존하지 말고 주소와 자료에서 개인정보·인증 정보를 먼저 제외하세요.

<a id="probe-inputs"></a>
## 입력 자동 검사

```sh
npm run gyol -- probe https://example.org/editor https://example.org/convert --out out/probe
```

링크를 따라가지 않고 주소마다 새 브라우저를 사용합니다. 화면을 연 뒤 네트워크를 차단합니다. 이미지가 필요한 편집기에는 자체 생성한 PNG만 넣습니다. 서버 처리가 필요한 동작은 검증할 수 없습니다. 동의 창 등에 가려진 입력은 조작하지 않고 `effects.unreachable`에 그 수를 남깁니다. 가려진 화면이나 개인정보 보호로 구조만 수집한 화면을 예제로 대체하지 않습니다.

- **DimensionInput**: 잠금 상태에서 너비와 높이를 각각 바꾸고, 해제하면 서로 독립적인지 확인합니다.
- **SliderInput**: 슬라이더와 숫자 칸을 각각 조작해 한 값이 양방향으로 바뀌는지 확인합니다.
- **HexColorInput**: 브라우저의 색상 입력을 바꾼 뒤 따라 바뀐 HEX 입력만 반대로 시험합니다. `#` 유무와 대소문자를 구분하지 않고 RGB를 비교합니다. 한 화면에서 최대 4쌍을 시도합니다. 시작값이 같은 것만으로 묶지 않으며, 운영체제 선택 창과 서비스의 계산 규칙은 검증 범위가 아닙니다.
- **입력 반응**: 서로 다른 두 시험값에 두 번 모두 다르게 반응하고 매번 원상복구된 방향만 기록합니다. 숫자·결과·CSS 코드 외에 미리보기의 스타일, SVG 경로, 정지 캔버스도 대조합니다. 생성한 CSS 자체를 실행해 일치 여부를 판정하지는 않습니다.

한 화면에서 비율 조합 최대 3곳, 슬라이더 최대 32곳을 검사합니다. 추가 반응 탐색은 최대 32곳을 관찰하고 8곳을 조작합니다. 복원에 실패한 조작은 제외하고 중단합니다. 미시도는 실패나 독립 동작의 증거가 아닙니다.

<a id="task-checks"></a>
### 합계와 선택·해제를 원본과 비교하기

```sh
npm run gyol -- probe --example inputs --out out/trip
npm run gyol -- review out/trip/1/screens.json --static --out out/trip-again
```

첫 명령은 동봉된 **탐방 준비** 화면을 오프라인에서 엽니다. 오전 인원과 오후 인원을 각각 바꾸고, 지도와 나침반을 고른 뒤 하나씩 해제합니다. `out/trip/index.html`에서 **유지한 동작**을 선택하면 원본과 설계안의 단계별 값과 초점을 비교할 수 있습니다. 두 번째 명령은 저장한 원본 기록만 읽어 설계안을 새로 만들고 검사합니다.

조작 권한이 있는 공개 페이지에서는 아래처럼 확인할 동작을 지정하세요. 주소와 동작이 다르면 각각 실행합니다.

```sh
npm run gyol -- probe https://example.org/total --task sum --out out/total
npm run gyol -- probe https://example.org/checklist --task selection --out out/items
```

- **`--task sum`**: 숫자 입력 2~6개가 다른 칸을 바꾸지 않고 같은 결과 하나만 바꾸는지 봅니다. 표시 자릿수를 알아낼 때 쓰지 않은 값으로, 첫 칸부터 넣고 되돌린 뒤 마지막 칸부터 다시 넣습니다. 같은 값을 다른 순서로 넣어도 매번 합계가 맞아야 합니다. 가중치·할인 등 단순 덧셈과 다른 계산은 적용하지 않습니다.
- **`--task selection`**: 처음에 모두 비어 있고 `0/2`처럼 개수가 표시된, 이름이 있는 체크박스 묶음 2~4항목을 검사합니다. 키보드로 선택 순서를 바꾸고 같은 항목을 해제·재선택합니다. 개수가 맞더라도 `준비 완료`가 그대로 남으면 일치로 보지 않습니다. 안내는 미리 정한 짧은 문구만 기록하며, 원본에 안내가 없으면 만들지 않습니다. 동의·결제·설정·제출 양식, 가려진 입력은 건너뜁니다.
- 두 동작이 모두 필요할 때만 `--task sum --task selection`을 함께 씁니다. `review --url URL --task …`도 직접 지정한 주소만 검사합니다. 일반 `probe`와 `--probe-inputs`는 선택 검사를 실행하지 않습니다.

원본 기록은 `screens.json`의 `inputProbes[].effects.sums`와 `inputProbes[].selections`에 있습니다. `inventory.json`의 `taskDesigns[].replay`에는 설계안에서 처음 달라진 단계와 양쪽 값이 남습니다. **설계안 초기화**는 원본과 비교한 단계가 아니라, 값을 바꾼 뒤 설계안이 시작 상태로 돌아오는지 확인한 추가 검사입니다. 원본을 복원하지 못하면 뒤의 검사를 중단하고, 규칙이 불확실하거나 재실행에 실패한 설계안은 코드로 제공하지 않습니다.

<a id="unit-conversion"></a>
### 연결과 계산을 구분하기

원본의 입력 두 칸이 함께 바뀌어도 계산이 맞는지는 따로 확인해야 합니다. 예를 들어 길이 입력에서 1m를 1cm로 그대로 복사하면 연결은 동작해도 계산은 틀립니다. 보드의 **계산 기능 → 원본 범위와 환산식 보기**에서 단위, 최솟값·최댓값·입력 간격, 방향별 환산식과 표시 자릿수를 확인하세요.

1. 서로 다른 모든 칸 사이의 직접 반응과 원상복구를 확인한 숫자 입력 묶음만 추가로 검사합니다. 레이블·접근 가능한 이름·입력 힌트에서 인식한 온도, 길이, 질량, 속도 단위를 후보로 삼습니다. 소수 입력용 텍스트 칸은 힌트만으로 단위를 정하지 않고 레이블이나 접근 가능한 이름을 확인합니다. 임의의 웹사이트 코드를 가져오지 않습니다.
2. 각 칸에 원본의 선언 범위 안에서 값을 입력합니다. 표준 단위 환산과 일치하는지 확인하고 소수 자릿수와 끝자리 0 표시 방식을 고릅니다. 이때 쓰지 않은 값으로 모든 방향을 다시 시험합니다. 한 화면에서 추가 시험은 최대 48회입니다.
3. 별도 시험에서 일치한 결과만 저장하고, 격리된 브라우저에서 내보낼 모듈에 같은 값을 넣습니다. 숫자뿐 아니라 표시 문자열, 입력 속성, 직접 비우기, 초기화, 초점을 확인합니다. 모듈 대조가 실패하면 잘못된 환산 코드의 다운로드를 보류합니다.

`inputProbes[].effects.units`에는 정규화한 단위·범위와 판정, 확인한 경우 방향별 규칙과 별도 시험값·결과가 들어갑니다. 원본의 초기 입력값이나 임의의 레이블은 환산 근거로 저장하지 않습니다. 예전에 수집한 방향 정보만으로 계산을 복원할 수 없으므로 원본을 새로 `probe`해야 합니다.

표준식과 다른 계산, 불명확한 단위, 일방향 연결, 입력과 다른 출력이 섞인 경우는 환산기로 만들지 않습니다. 확인하지 않은 수치까지 같은 결과를 보장하지는 않습니다.

<a id="unit-recovery"></a>
### 입력 오류와 복구

정상 환산을 확인한 뒤 원본이 명시한 최솟값·최댓값·입력 간격을 각각 시험합니다. 한 화면에 최대 16개 절차를 실행합니다. 각 절차는 **모두 비운 상태 → 정상 입력 → 잘못된 입력 → 처음과 다른 정상 입력** 순서입니다. 정상 입력 사이에 초기화하거나 초점을 강제로 되돌리지 않습니다.

마지막에 처음과 다른 정상값을 입력해야 오류 전 결과가 남은 경우를 발견할 수 있습니다. 검토 보드의 **입력 오류와 복구**에서 원본과 설계안의 값, 초점, 오류가 난 칸과 안내가 연결된 칸을 함께 볼 수 있습니다.

- **검사 전에 정하는 차이:** 설계안은 잘못된 값으로 환산하지 않습니다. 다른 칸에는 이전 결과를 남기고 해당 사실과 수정 방법을 오류가 난 입력란에 연결합니다. 키보드로 값을 고치면 초점은 유지되고 오류는 사라져야 합니다. 이 기준을 지켰지만 원본이 다르게 반응하면 `intentional`(의도한 개선)로 구분합니다. 사람이 승인했다는 뜻은 아닙니다.
- **판정:** `match`는 기록한 동작 일치, `mismatch`는 값·초점·오류 안내 등의 불일치, `invalid`는 조작이나 관찰 중단, `unverified`는 범위가 없거나 이전 관찰이라 비교할 수 없는 경우입니다. 범위가 없는 칸에 임의의 한계를 만들지 않습니다. 정상 환산이 틀리거나, 시험할 수 있는 오류 절차를 끝내지 못했거나, 복구에 실패하면 환산 코드와 설정을 내보내지 않습니다.
- **기록:** `screens.json`의 `inputProbes[].effects.units[].recovery`에 입력 순서와 관찰을, `inventory.json`의 `inputDesigns[].replay.recovery`에 새 모듈과 대조한 결과를 남깁니다. 원래 입력돼 있던 개인 값이나 페이지의 안내 문구는 검사 기록에 복사하지 않습니다. 시험값이나 계산으로 확인할 수 없는 값은 `?`로 가립니다. 원본을 복구할 수 없으면 그 화면의 추가 검사를 멈춥니다.

저장한 절차를 다시 실행할 때는 새 폴더에 결과를 만드세요. [저장과 검토](#review)의 첫 명령은 원본을 다시 방문하지 않고 현재 버전의 컴포넌트를 생성해 같은 값으로 대조합니다.

<a id="input-designs"></a>
### 설계안 사용하기

`out/probe/index.html`에서 **설계안**을 엽니다. 연결된 입력과 결과를 화면별로 묶습니다. `LinkedInputs`는 연동 입력, `LiveResult`는 입력과 결과, `PreviewEditor`는 같은 입력에 코드와 미리보기가 모두 반응한 경우입니다. **사용 근거**에서 번호를 눌러 원본을 확인합니다.

**컴포넌트 코드 받기**는 `hwamyeon-gyeol`과 스타일을 가져오는 ES 모듈을 저장합니다. 패키지를 빌드하고 사용하는 프로젝트에서 연결하세요.

**검증한 단위 변환**은 `unitInputs`를 사용합니다. `inputDesigns[].conversion`에 해당 입력의 단위와 환산 설정이 있고 내려받은 모듈에 계산이 포함됩니다. 별도 `derive`는 필요 없습니다.

```js
import { linkedInputs } from './linkedInputs.js';

const converter = linkedInputs({
  label: '길이 환산',
  onChange: (source, values) => console.log(source, values),
});
document.body.append(converter.element);
```

**연결만 검증한 예시**는 `inputComposition`을 사용합니다. `fields`의 `min`, `max`, `step`을 실제 범위로 바꾸고, `label`과 `values`로 시작합니다. 입력의 계산은 `derive`, 결과 표시는 `render`, 변경 알림은 `onChange`가 맡습니다. 예시 값과 계산은 모듈에 포함되지 않습니다.

- `1 → 2`, `2 → 3`만 확인했다면 1번을 편집해도 3번까지 연쇄 계산하지 않습니다. 반응만 확인한 입력은 읽기 전용입니다. **초기화**는 처음 값과 결과를 복원합니다.
- `system.json`과 `inventory.json`의 `inputDesigns`에 조합(`definition`), 편집 상태(`state`), Props와 근거(`evidence`)를 저장합니다. `definition`을 `inputComposition`에 직접 넘길 수도 있습니다. 근거 번호는 `screens.json`의 같은 화면 `inputProbes[].effects.nodes`를 0부터 가리키며 보드에는 1부터 표시합니다.

**입력 관계 대조**는 `probe` 또는 `review`로 보드를 만들 때 자동으로 실행합니다. 별도의 오프라인 브라우저에서 **컴포넌트 코드 받기**와 같은 모듈을 불러옵니다. 원본 사이트를 다시 방문하지 않습니다.

1. 값을 두 번 연속 편집하고, 매 단계에서 직전 상태와 대조합니다. 숫자 칸과 슬라이더가 한 쌍이면 양쪽을 각각 시험합니다.
2. 입력을 직접 처음 값으로 되돌립니다. 입력만 돌아오고 코드나 미리보기가 남으면 여기서 중단합니다.
3. 다시 값을 바꾼 뒤 초기화 버튼을 누릅니다. 직접 되돌리기와 버튼 초기화는 별개입니다.

같은 위치가 반응해도 원본은 모서리, 설계안은 배경만 바뀌면 불일치입니다. `inputDesigns[].replay.steps`에는 단계별 반응과 미리보기 속성 이름을 남깁니다.

**계산 기능**은 `inputDesigns[].replay.functional`에 따로 기록합니다. `match`는 별도 시험값 일치, `mismatch`는 환산 규칙이나 실행 결과가 다름, `unverified`는 근거 부족 또는 지원하지 않는 계산, `invalid`는 검사를 실행하지 못했다는 뜻입니다. 모듈의 값이 다를 때는 `first`에 첫 차이를 남깁니다. 아래 표는 계산 기능과 별개인 **입력 관계**의 판정입니다.

| 표시 | 의미 |
| --- | --- |
| `match` 일치 | 기록한 반응 방향·미리보기 속성과 예제의 초점·복원 검사를 통과했습니다. |
| `partial` 부분 일치 | 기록한 범위는 맞지만 원본에서 한도에 걸렸거나 복원 실패로 중단한 조작이 있습니다. |
| `mismatch` 불일치 | 확인한 동작과 다르거나 설계안에서 필수 조작이 되지 않습니다. |
| `invalid` 실행 무효 | 브라우저나 모듈을 준비하지 못했습니다. |

<a id="standards"></a>
## 컴포넌트 접근성

[KWCAG 2.2](https://www.rra.go.kr/ko/reference/kcsList_view.do?nb_seq=5247&nb_type=6)와 [WCAG 2.2 A·AA](https://www.w3.org/TR/WCAG22/)는 제안한 컴포넌트와 사용 화면 양쪽에 적용합니다. 원본에서 관찰한 색상은 기록에 보존하되, 그대로 쓰면 읽거나 조작하기 어려운 경우 제안에 사용할 색을 따로 정합니다.

- 실제 배경 위에서 일반 글자 4.5:1, 큰 글자와 조작에 필요한 비텍스트 표시 3:1 이상인지 확인합니다. 선택·오류 상태는 색만으로 구별하지 않습니다.
- Tab과 Shift+Tab으로 이동하고, 키보드로 선택·취소·복귀합니다. 초점 표시가 가려지지 않는지, 좁은 화면이나 확대 상태에서 조작이 가능한지 확인합니다.
- 표시된 이름과 단위, 선택 상태, 오류 원인과 정정 방법이 해당 입력에 연결되는지 확인합니다. 잘못된 값에서 유효한 값으로 돌아오면 이전 오류는 없어져야 합니다.

로컬 HTML은 `audit render FILE [SELECTOR] --standard both|kwcag|wcag`로 검사합니다. 기본값 `both`에서는 WCAG 2.2 A/AA 자동 검사와 `kwcag`의 국내 검사항목 33개를 구분합니다. `review-evidence`는 관련 자동 검사에서 단서가 발견된 항목, `manual`은 그 밖에 사람이 검토할 항목입니다. 적용 여부와 예외는 직접 판단합니다. **자동 검사 통과는 KWCAG 통과나 인증이 아닙니다.** 종료 코드 1은 WCAG 자동 위반, 2는 실행 오류, 3은 KWCAG 단독 검사에서 검토할 자동 단서가 있는 경우입니다. 0이어도 수동 확인은 남습니다.

<a id="review"></a>
## 저장과 검토

```sh
# 저장한 관찰을 다시 열거나, 사이트에 접근하지 않고 정적 보드 생성
npm run gyol -- review out/site/screens.json --out out/site
npm run gyol -- review out/probe/1/screens.json --static --out out/design

# 두 상태 대조
npm run gyol -- review --screen 목록=list.json --screen 상세=detail.json --static --out out/pair
```

| 파일 | 내용 |
| --- | --- |
| `screens.json` | 원본 관찰. URL 수집 또는 여러 화면을 합친 기록 |
| `index.html`, `current.json`, `inventory.json` | 정적 보드, 현행 구성과 관찰 목록 |
| `system.json`, `system.css` | 승인 전 설계안·토큰·스타일 |
| `review.json`, `approved.css` | 검토 서버나 CLI로 저장한 결정과 승인한 스타일 |

`probe`는 주소별 하위 폴더에 정적 보드를 만듭니다. 캡처와 문구가 들어가는 `out/`은 로컬에 보관하세요. 검토 결과를 다른 원본에 적용하지 마세요.

<a id="component-loop"></a>
## 컴포넌트 검토와 재검증

`npm run gyol -- review --components`로 [검토 웹](http://127.0.0.1:43812/)을 엽니다. 판단과 메모는 예시 입력값이나 원본 화면과 별개로 이 주소의 `localStorage`에만 저장합니다. 다른 프로필·브라우저·포트 또는 `localhost`는 같은 저장소가 아닙니다. 창을 닫아도 일반 브라우저에서는 기록이 남지만 사이트 데이터를 지우면 사라집니다.

**내 판단 보기**에서 확인한 뒤 채팅에 “화면결 판단 읽어”라고 요청하세요. 요청하기 전에는 전송하거나 수집하지 않습니다. 수정된 버전에는 이전 판단을 참고용으로만 표시합니다. ‘유지’는 해당 예시에 대한 의견이지 공용화나 배포 승인이 아닙니다.

에이전트가 동작을 재현하려면 다음과 같이 실행합니다. 사용자 판단은 이 명령의 입력이 아닙니다.

```sh
npm run -s gyol -- review --components --check unitInputs --out out/first
npm run -s gyol -- review --components --check unitInputs --against out/first/check.json --baseline out/first/run.json --out out/second
```

- `check.json`은 시험할 조작과 기대 결과, `run.json`은 실제 관찰값과 장면입니다. `preview.html`은 동작하는 해당 예시, `index.html`은 단계별 비교입니다. 매번 새 경로를 사용하세요. 시험값과 화면이 기록되므로 비식별 예시만 쓰세요.
- 사용자 의견을 새 조건으로 바꿀 때는 `check.json`의 `change` 사례와 바꾸면 안 되는 `guard` 사례를 각각 작성합니다. `target`은 역할과 화면에 표시된 접근 가능한 이름, `press`에서 대상을 생략하면 현재 초점입니다. 예측한 코드 모양이 아니라 사용자가 받는 결과를 검사합니다.
- 같은 검토 조건일 때만 `--baseline`으로 비교합니다. 종료 0은 자동 일치, 1은 자동 불일치, 2는 실행 무효 또는 입력 오류입니다. 새 기준을 도입한 경우 변경 전부터 같은 기준으로 다시 실행하세요.
- [Anthropic의 독립 평가와 대조 사례](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents), [OpenAI의 실행 기록→사용자 피드백→회귀 검사](https://developers.openai.com/cookbook/examples/agents_sdk/agent_improvement/guides/agent_improvement_loop/readme)를 적용합니다. 화면의 이해도와 선호는 사람이 판단합니다.

<a id="actions"></a>
**컴포넌트**에서 미리보기·사용 코드·Props를 확인합니다. **원본 표본**에서 글자, 그림, 여백 중 실제로 누를 수 있는 위치를 대조합니다. 클릭 가능한 위치를 찾은 것과 동작을 확인한 것은 다릅니다. **UX 근거**에서는 화면에 해당하는 연구와 검토 질문을 봅니다.

### 과업을 처음부터 끝까지 보기

[동작 기록](../tests/fixtures/screen-evidence.ts)에 `journey: true`를 지정하고 `required`에 단계명을 순서대로 적습니다. 각 단계의 조작(`trigger`)과 결과(`outcome`)를 쓰고 직전 `after`를 다음 `before`로 연결합니다. `--evidence-dir DIR`로 비식별 PNG 폴더를 지정하면 **전체 과정 보기**에서 원본을 확인할 수 있습니다.

<a id="retention"></a>
**상태 유지**가 필요한 과업은 선택 직후 [rememberState](../src/screen/state-check.ts)로 기준을 잡고, 복귀 후 비교 결과를 해당 단계의 `retention`에 넣습니다. [검사 예시](../tests/review.test.ts)처럼 실패·미확인·중간 단계 누락을 구분하세요.

**승인 관리**에서는 같은 버전의 독립적인 사용처와 반례를 검토합니다. 자동 설계나 한 과업의 여러 상태가 공용화를 승인하지 않습니다. 터미널에서는 `review FILE list`로 번호를 찾고 `show ID`, `discuss ID`, `approve ID`, `reject ID`, `pending ID`, `merge NAME ID...`, `disposition ID MODE`, `export`를 사용합니다. 저장 위치는 `--out DIR`로 통일하세요.

<a id="feedback"></a>
## 원본 검수와 독립 판정

```sh
npm run gyol -- review out/site/screens.json discover --out out/site
npm run gyol -- review --image before.png --image after.png discover --out out/states
```

`discovery.html`에서 **확인한 사실 적기**로 위치와 근거를 기록합니다. 떨어진 요소는 **연결 위치 추가**, 상태 변화는 **조작 후 원본**으로 연결합니다. **검수 파일 저장**으로 받은 `feedback.json`은 같은 원본·순서에 `--against feedback.json`으로 다시 엽니다.

<a id="models"></a>
판정 대조는 선택 사항입니다. `review FILE discover`는 질문을, `review FILE discover first.json second.json`은 제출한 답변의 차이를 출력합니다. `--against feedback.json`으로 먼저 사실만 전달하고 누락과 경계 이견을 구분하세요. 원본을 외부로 보내거나 모델을 호출하지 않습니다. [판정 절차](../skills/design-change/references/component-inventory.md#독립-평가)

### 외형과 동작을 따로 검토하기

[동작 대조 예제](#behavior)를 실행한 뒤, 복사 전후의 같은 위치에서 외형과 동작을 따로 묻는 질문을 확인할 수 있습니다.

```sh
npm run -s gyol -- review --image out/examples/copy-before.png --image out/examples/copy-after.png discover --against out/examples/feedback.json
```

**확인한 사실 적기 → 판정 단위·필수 근거·남은 확인·반례**에서 필수 근거와 아직 확인할 조건을 한 줄씩 적으세요. 답변자에게는 관찰과 확인할 조건만 전달됩니다. 검토자가 정한 판정·허용안·반례·메모는 전달하지 않습니다.

- 답변은 질문의 `response` 형식을 따릅니다. `citations`에 해당 단위의 `factId`, 1부터 시작하는 근거 번호 `requirement`, 관찰 원문 `quote`, 그 구절이 판단을 뒷받침하는 이유 `basis`를 씁니다. 조작 설명을 인용할 때만 `stage`를 `after`로 지정합니다. 확인하지 못한 번호는 인용 대신 `unanswered`에 씁니다.
- 다른 단위의 근거를 인용하면 제출을 거절합니다. 필수 근거를 지정하지 않은 항목은 ‘근거 미검증’입니다. 인용이 맞아도 판단의 타당성은 사람이 검토합니다.
- 같은 관찰 구절을 서로 다른 요구 번호에 썼다면 **같은 인용 재검토**에 표시합니다. 한 문장이 두 조건을 모두 뒷받침할 수 있으므로 오답으로 단정하지 않습니다. `counts.repeated`는 이런 답변 수입니다.
- `counts.unsupported`는 근거 기준이 있는 단정(`claims`) 중 필수 인용이 빠졌거나 검토자가 보류한 항목을 단정한 수입니다. `unnecessaryHolds`는 검토자가 근거를 지정하고 보류 사유를 남기지 않은 항목(`decidable`) 중 보류한 답입니다. 두 수는 검토할 항목이지 모델 점수가 아닙니다.

<a id="tools"></a>
## 추가 도구

기본 조사에는 필요하지 않습니다. `npm run gyol -- help tools`로 목록을 봅니다. 아래는 `hwamyeon-gyeol` 뒤에 붙이는 명령입니다. 제품 저장소 대상 명령은 신뢰하는 프로젝트 루트에서 실행하세요.

| 명령 | 용도 |
| --- | --- |
| `capture URL --out FILE` / `capture --snippet` | 단일 화면 직접 캡처 / 개발자 도구에서 사용할 관찰 코드. 민감한 화면은 제외하세요. |
| `audit field META CASES` | Figma의 전체 `canvas` 메타데이터와 [필드 사례](../tests/fixtures/field-cases.json)로 기본·오류 화면의 레이블과 오류 문구 비교 |
| `audit dialog TRACE` | [실습 화면](../src/audit/dialog-audit.html)에서 키보드로 열기, 양방향 Tab 순환, 닫기, 초점 복귀를 기록한 JSON 판정. 종료 0 관찰, 1 불일치, 2 입력 오류, 3 근거 부족 |
| `audit render FILE [SELECTOR] [--standard 기준]` | 로컬 HTML의 [KWCAG · WCAG 검토](#standards). 실제 낭독·키보드 사용은 별도 확인 |
| `figma compare BASE [TARGET]` / `figma capture DIR URL --plan` | 메타데이터 비교 / 저장한 `metadata.txt`와 `index.json`의 누락 확인. 지정한 노드만 캡처하려면 `--plan` 대신 노드 ID 사용 |
| `svg INPUT OUTPUT` | 검토 근거와 PNG를 [비교용 SVG](../tests/review-board.test.ts)로 내보내기 |
| `inspect BASE`, `search BASE QUERY`, `spec BASE --format md` | 기준 커밋의 변경 계약, 기존 부품과 명세 조회 |
| `consumers BASE HEAD --module PATH FILE.tsx` | 두 커밋에서 지정한 모듈의 직접 호출부 대조 |
| `verify BASE HEAD` | 기준 커밋의 계약으로 변경 범위와 필수 검사 확인. 제품 코드를 실행하므로 자격증명이 없는 격리 환경 사용. [재고 화면 예제](../example/) · [허용과 거절 사례](../tests/verify.test.ts) |

<a id="checks"></a>
## 개발과 웹 운영

루트에서 `npm run typecheck`, `npm test`, `npm run build`를 사용합니다. 빌드에는 Bun이 필요합니다. [기본 컴포넌트 카탈로그](../system/index.html)는 빌드 후 엽니다.

<a id="web"></a>
공개 사례 웹은 로컬 검토와 별개입니다. `web/`에서 `bun install --frozen-lockfile` 후 `bun run build`로 비공개 R2의 [사례 자료](../web/cases/assets.json)를 복원하고 번들링합니다. Wrangler 인증이 필요합니다. [운영 명령](../web/package.json)에서 `assets:verify`로 원격 자료를 대조하세요. `upload:cases`는 기본 로컬 대상이고 `--remote`는 운영 발행입니다.

**[디자인 시스템 추출 비교](https://gyol.ethansup.net/#plugin-comparison)** · `web/`에서 `bun run recheck:extraction`을 실행하면 저장된 알라딘 목록·상세의 처음 시안과 변경 후 시안을 오프라인으로 다시 검사합니다. 한 조건만 보려면 `bun run recheck:extraction astra-on`처럼 지정하세요. 모델을 다시 호출하거나 결과를 덮어쓰지 않습니다.

[평점과 평가 수](https://gyol.ethansup.net/plugin-comparison/aladin/?model=opus&part=rating)나 [예약 도서의 출고 예외](https://gyol.ethansup.net/plugin-comparison/aladin/?model=astra&part=dispatch)는 화면에 나오는 것과 설계 기록에서 역할을 설명한 것을 구분합니다. 한 상품 행에 포함됐다는 사실만으로 안쪽 규칙까지 찾았다고 보지 않습니다. 반대로 별도 이름이 없어도 상위 부품이 조건과 예외를 설명했다면 그 근거를 인정합니다.

처음 선택된 책을 기록한 뒤 체크박스로 선택을 비우고 『매거진 조이』와 『가호』를 고릅니다. [선택 합계](https://gyol.ethansup.net/plugin-comparison/aladin/?model=astra&part=books-total&tab=tokens)의 색과 판매가의 색을 정한 변수가 같은지 대조합니다. 처음에 네 권 모두 체크된 시안에서 두 번 누른 결과를 처음부터 비어 있던 시안과 비교하지 않습니다.

[다른 한 권의 담기](https://gyol.ethansup.net/plugin-comparison/aladin/?part=row-cart)를 지원하는 시안에서는 확인창에 『싯다르타』 7,200원만, 창을 닫은 목록에는 처음 두 권과 39,150원이 남아야 합니다. 개별 담기 버튼이 없는 시안은 미제공으로 구분합니다. [선택 묶음](https://gyol.ethansup.net/plugin-comparison/aladin/?model=opus&part=books-dialog)과 전자책 상세도 각각 책과 금액을 대조합니다. 실제 주문은 하지 않습니다.

[장바구니의 공통 스타일](https://gyol.ethansup.net/plugin-comparison/aladin/?model=sol&part=detail-cart)은 목록·상세에서 같은 설계 항목으로 기록한 경우와 실제로 장바구니 전용 클래스를 공유한 경우를 나눕니다. [서지와 속성 배지](https://gyol.ethansup.net/plugin-comparison/aladin/?model=astra&part=edition-badges&edition=set)는 『듄』과 『버지니아 울프 산문선』을 오가며 옮긴이와 ePub 표시를 확인합니다. [할인 변경 후](https://gyol.ethansup.net/plugin-comparison/aladin/?model=opus&phase=change&part=books-dialog)에는 확인창의 책별·합계·전자책 구매 절약액과 대여 시 표시 여부도 대조합니다.

같은 목록에서 네 번 그린 부품은 한 화면에서 쓴 것입니다. 두 화면에 같은 선택자가 있어도 공통 구현인지는 코드를 따로 확인해야 합니다. 토큰도 변수의 선언과 실제 쓰임을 구분합니다. 예를 들어 목록 판매가가 원본과 같은 크기인지 보려면 본문의 아무 글자나 찾지 말고, 판매가를 그린 요소의 글자 크기와 그 값을 정한 변수를 확인해야 합니다.

**공개 시안 재검사:** `web/`에서 빌드한 뒤 `bun run recheck`를 실행합니다. 특정 모델만 확인하려면 `bun run recheck aladin opus`처럼 서비스와 모델을 지정하세요. 일부만 실행하면 공개 검사 기록을 덮어쓰지 않습니다.

새 시안을 만들 때는 **처음 생성한 파일을 고치기 전에** `bun run recheck --draft aladin opus`처럼 검사합니다. 기록된 생성물과 파일이 다르면 초안으로 받지 않습니다. 단독 표본과 두 과업을 따로 시도해 한 곳에서 막혀도 다른 화면의 결과를 남깁니다. 처음 다른 값이 나오면 조작과 기대값·관찰값을, 값을 읽지 못하면 검사 중단 사유를 `out/recheck-drafts/`에 한 번만 저장합니다. 실패 시 종료 코드는 0이 아니며 공개 기록은 바뀌지 않습니다.

교정 후 `bun run bundle`과 `bun run recheck`를 실행하세요. 전체 검사를 통과해야 각 시안의 [변경 근거](https://gyol.ethansup.net/?case=books&view=proof)에 표시되는 검사 결과가 갱신됩니다. 초안과 검사 기준이 같은 기록만 연결하며, 다른 기준으로 다시 검사한 결과와 비교하지 않습니다. 공개된 시안은 교정본일 수 있으므로 이를 새 초안으로 다시 기록하지 마세요.

[알라딘 가격](https://gyol.ethansup.net/components/aladin#price), [따릉이 갤러리](https://gyol.ethansup.net/components/bikeseoul#imageGallery), [KAMIS 비교표](https://gyol.ethansup.net/components/kamis#comparisonTable)는 단독 표본에서 먼저 시험합니다. 같은 모델의 두 과업에서 같은 부품을 쓰고 화면마다 달라야 할 결과까지 맞아야 두 사용처의 검사 기록을 함께 표시합니다. 한 목록의 반복 행이나 다른 화면 폭은 별도 사용처로 세지 않습니다. 원래 서비스의 소스 코드나 사용자 조사 결과를 확인했다는 뜻은 아닙니다.

**신청 사례와 이전 시안:** `bun run recheck naver seoulyeyak kongjak`은 세 서비스의 저장된 시안만 열어 확인합니다. 네이버에서 언론사를 넘겨도 쇼핑 선택이 유지되는지, 서울시 공공서비스예약의 기록된 날짜와 안내가 구별되는지, 포트폴리오의 두 앱에서 이미지가 따로 바뀌는지 확인합니다. 현재 예약 가능 여부를 조회하거나 실제 요청을 제출하지 않습니다. [공개 분석 기록](https://gyol.ethansup.net/#reports)에서 원본 관찰 시점과 플러그인 버전을, 시안의 **변경 근거**에서 재검사 버전과 결과를 볼 수 있습니다.

[참고한 하네스와 감사의 말](roadmap.md#참고한-하네스와-감사의-말)에서 과업을 나누고 검사 기준을 정한 배경을 확인할 수 있습니다.

글꼴은 Paperlogy, SUITE와 로컬 KoPub 돋움을 사용합니다. [KoPub 이용 조건](https://www.kopus.org/biz-electronic-font2-2/)에 따라 사용 등록과 서버 탑재 승인을 받기 전에는 글꼴 파일을 배포하지 않습니다.
