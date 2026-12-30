# 화면결 CLI 안내

[README에서 설치하기](../README.md#quickstart) · [화면 수집](#collect) · [컴포넌트와 사용 근거](#review) · [원본 검수](#feedback) · [독립 판정](#models) · [검사와 빌드](#checks) · [사례 웹 운영](#web)

사례 웹 운영을 제외한 명령은 저장소 루트에서 실행합니다. 화면을 수집하면 별도 모델이나 검수 파일 없이도 컴포넌트와 근거를 확인할 수 있습니다.

<a id="collect" name="collect"></a>
## 화면 수집

### 공개 사이트 조사

`START_URL`을 조사 권한이 있는 공개 주소로 바꾸세요. `--out`을 지정하면 관찰 기록을 남기고 `127.0.0.1`에서 검토 보드를 엽니다. 브라우저를 자동으로 열지 않으려면 `--no-open`을 붙입니다. 서버는 `Ctrl+C`로 종료합니다.

```sh
START_URL=https://example.org/
node src/review/review.ts --url "$START_URL" --out out/site
```

기본값 `--scope site`는 로그인하지 않은 새 브라우저에서 **같은 출처의 명시적 링크**를 하위 분기까지 방문합니다. 메뉴를 임의로 클릭하거나 인증을 우회하거나 양식을 제출하지 않습니다. 링크만으로 전체 화면을 확인할 수 없으므로 라우터·사이트맵·테스트와 대조하세요.

| 옵션 | 언제 쓰나요? |
| --- | --- |
| `--routes routes.txt` | 메뉴 밖의 실제 주소를 한 줄에 하나씩 적습니다. `/`로 시작하는 경로나 같은 출처의 URL을 사용합니다. 시작 주소와 지정 경로를 먼저 방문합니다. |
| `--max-screens 100` | 방문 한도를 지정합니다. 기본값은 100과 지정 주소 수 중 큰 값입니다. 한도 밖의 경로도 보드에 남습니다. |
| `--scope listed` | 링크를 따라가지 않고 지정한 주소만 엽니다. 같은 출처의 `--url`을 여러 번 지정할 수 있습니다. |
| `--screen '빈 결과=evidence/empty.json'` | URL로 재현하기 어려운 상태를 추가합니다. 같은 화면 크기로 수집한 비식별 단일 화면 기록을 사용합니다. |
| `--viewport 390x844` | CSS 픽셀 기준으로 화면 크기를 지정합니다. 기본값은 `1365x900`입니다. 기기나 터치 동작을 흉내 내지는 않습니다. |
| `--hide-ads` | 광고로 명시된 영역을 측정과 캡처에서 제외합니다. |
| `--probe-inputs` | [입력 자동 검사](#probe-inputs)를 방문할 각 화면에서 실행합니다. 저장한 기록이나 수동 상태는 조작하지 않습니다. |

```sh
node src/review/review.ts --url "$START_URL" --routes routes.txt --max-screens 100 \
  --screen '빈 결과=evidence/empty.json' --hide-ads --out out/site
```

### 일부 화면이나 좁은 폭만 조사

`LIST_URL`과 `DETAIL_URL`에는 같은 서비스의 실제 목록·상세 주소를 넣습니다. 결과는 크기별로 다른 폴더에 보관하세요.

```sh
node src/review/review.ts --scope listed --url "$LIST_URL" --url "$DETAIL_URL" --out out/wide
node src/review/review.ts --scope listed --url "$LIST_URL" --url "$DETAIL_URL" --viewport 390x844 --out out/narrow
```

이미 별도로 수집한 두 기록을 합치려면 프로젝트와 화면 크기가 같아야 합니다. `capture-screen.ts`는 지정한 화면을 직접 캡처하므로 **개인정보가 없는 화면에서만** 실행합니다.

```sh
node src/screen/capture-screen.ts "$LIST_URL" evidence/list.json --project 서점
node src/screen/capture-screen.ts "$DETAIL_URL" evidence/detail.json --project 서점
node src/screen/screen-system.ts --combine out/compare 목록=evidence/list.json 상세=evidence/detail.json
node src/review/review.ts out/compare/screens.json --out out/compare
```

### 확인 범위와 개인정보

- 보드의 **관찰 범위**에서 제외·실패·한도 초과 사유를 확인합니다. 화면 번호를 누르면 해당 출처의 구성 목록으로 이동합니다. 같은 구성이 여러 주소에 나타나도 초기 선택이나 이후 동작이 같다는 뜻은 아닙니다.
- 열린 대화상자·로딩·오류 안내가 본문을 가리면 확인한 부분만 표시합니다. 단계 목록과 진행 표시가 일치하면 **양식 4단계 중 1단계만 확인**처럼 기록합니다. 접근할 수 없는 나머지 단계는 수동 상태로 보완합니다.
- 사람 확인이나 로그인이 필요한 화면에서는 링크 탐색도 멈춥니다. 수집한 화면이 하나도 없으면 기존 기록을 덮어쓰지 않고 원인별 건수를 출력합니다. 빈 문서와 정상적인 ‘검색 결과 없음’ 안내는 구별합니다.
- `--url` 조사에서는 쿼리와 해시 경로를 구분하지만 경로 이름에 쿼리값은 표시하지 않습니다. 본문·안내의 이메일이나 휴대전화 번호, 미선택 체크박스·라디오의 내부 값에만 반영된 쿼리는 **구조만** 관찰합니다. 하위 링크는 따라가되 `--labels`를 켜도 이미지와 문구를 수집하지 않습니다.
- 비밀번호 입력, 입력값에 담긴 연락처, 본문이나 선택한 값에 드러난 검색 조건은 제외합니다. 자동 검출에 의존하지 말고 인증 정보·개인정보·민감한 검색 조건이 포함된 주소와 자료는 처음부터 넣지 마세요.

<a id="review" name="review"></a>
## 컴포넌트와 사용 근거

저장한 관찰을 첫 번째 명령으로 다시 열거나 두 번째 명령으로 정적 보드를 만듭니다. 정적 보드는 서버 없이 `index.html`을 열어 확인할 수 있습니다.

```sh
node src/review/review.ts out/site/screens.json --out out/site
node src/screen/screen-system.ts out/site/screens.json out/site
```

| 파일 | 생성 시점과 내용 |
| --- | --- |
| `screens.json` | URL 수집과 `--out`을 함께 쓰거나 여러 화면을 합쳤을 때의 원본 관찰 기록 |
| `current.json` · `inventory.json` | 정적 보드 생성 시 기록하는 현행 디자인 시스템과 구성 목록 |
| `index.html` · `system.json` · `system.css` | 정적 보드와 승인 전 후보·토큰·제안 스타일 |
| `review.json` · `approved.css` | 검토 서버나 CLI에서 결정을 저장한 뒤의 기록과 승인한 스타일 |

**컴포넌트**에서 원하는 역할을 고릅니다. 구현 예시는 화면결이 제공하는 코드이고, 원본과 검증한 동작은 아래 **사용 근거**로 구분합니다. 해당 화면에서 관찰한 역할 중 구현이 있는 것만 표시합니다. 구현이 없는 관계와 표본도 **원본 표본**에서 확인할 수 있습니다.

- **미리보기와 사용 코드**: 예시를 직접 조작하고 **Props**에서 입력 이름·타입·필수 여부·기본값과 콜백을 확인합니다. 서비스에서 HTML을 그대로 쓴 경우 새 API가 아니라 해당 요소의 속성과 이벤트를 표시합니다.
- **카드형 선택**: 첫 카드의 `label`, `value`, `hint`와 그룹의 `name`, 선택·비활성 상태를 바꾸면 미리보기와 코드가 함께 바뀝니다. 체크박스만 `indeterminate`를 지원합니다. `onChange`는 체크박스에서 `(checked, value)`, 라디오에서 새로 선택한 `value`를 전달합니다. 이 조작은 원본이나 승인 내역을 바꾸지 않습니다.
- **사용 근거**: 화면별 원본과 관련 과업을 대조합니다. 상위 양식의 기록은 개별 입력의 독립적인 검증과 다릅니다. **원본 보기**에서 이전·다음 표본과 출처별 변형을 확인하세요. 표본 수는 저장한 대표 조각의 수이고 관찰 횟수는 반복까지 포함합니다. 사진이 없으면 원본 좌표로 확인합니다.

**승인 관리**에서는 실제 사용처를 대조하고 결정을 저장합니다. 같은 구현·버전의 독립 호출부가 둘 이상이고 서로 다른 과업과 출처에서 동작·반례를 확인해야 공통 추출을 검토할 수 있습니다. 한 클래스의 여러 메서드나 한 사용처의 상태 변화는 한 곳입니다. [호출부 검증 기준](../skills/design-change/references/system-review.md#호출부-검증)을 참고하세요.

- **원본 요소 보기**에서 역할별 개수를 확인합니다. 사진의 **요소** 모드에서는 같은 모양의 항목도 위치별로 확인할 수 있습니다. 하위 조작 자체에 동작 기록이 있을 때만 별도 검토 항목으로 엽니다.
- 같은 과업에서 반복한 횟수나 한 번 성공한 동작만으로 구현 방식을 추천하지 않습니다. 실제 영역을 측정하고 공통 추출 조건을 충족한 조합에만 제안합니다. 기존 재사용·조합에는 새 API를 붙이지 않습니다. 별도 구현을 검토할 때는 **원본 구조 보기 → 구현 방식 직접 검토**에서 직접 선택할 수 있습니다.

<a id="actions" name="actions"></a>
### 어디를 눌러야 하나요?

**컴포넌트 → 원본 보기**에서 사용 화면별 원본이 나란히 나타납니다. 원본을 고르면 해당 화면의 표본으로 이동합니다.

- **카드형 체크박스**(`CardCheckbox`)는 여러 항목을 함께 고르고, **카드형 라디오**(`CardRadio`)는 한 묶음에서 하나만 고릅니다. `#choices`로 두 유형을 모아 보거나 `#component-cardCheckbox`와 `#component-cardRadio`로 구현을 바로 엽니다. `#kind-cardCheckbox`와 `#kind-cardRadio`는 사진을 엽니다. 표시 옆의 글자나 여백을 눌러도 선택되는지 카드에서 직접 확인하세요.
- **누를 수 있는 곳**은 아이콘과 이를 담은 버튼처럼 크기가 다른 두 부분을 대조합니다. 카드마다 같은 질문을 따로 붙이지 않습니다. 안쪽에 독립된 링크가 있다면 그 링크를 눌렀을 때도 같은 기능이 실행된다고 가정하지 않습니다.
- **조작 제약**은 현재 보이는 영역에서 중앙과 주변 지점에 포인터가 닿는지 확인합니다. 전체·부분 가림, 기본 비활성, ARIA 비활성 표시, `inert`, `pointer-events: none`을 구분합니다. 같은 스타일이라도 위치마다 검사합니다.
- 기본 URL 수집은 화면을 넘기거나 버튼을 눌러 보지 않습니다. 화면 밖과 대화상자 뒤의 본문, 실제 이벤트와 키보드 동작은 확인한 것으로 세지 않습니다. `discover`의 `actionScope`·`actionLimit`는 관련 위치를 찾는 단서이며, 인용하지 않아도 서비스 역할 누락으로 세지 않습니다.

[과업 배치 검사](../src/screen/task-layout.ts)의 `action`에 아이콘이나 글자를 지정해도 바깥 카드가 아니라 가장 가까운 조작 요소를 측정합니다. 대상이 없거나 여러 개면 선택자를 고치고, 가림·비활성이라면 해당 상태의 전제부터 확인하세요.

### 한 화면에서만 보이는 복합 역할

- `StatusBanner`는 상태 제목, 지금 할 수 있는 일과 하나의 후속 행동이 같은 영역에 있는 경우입니다. 링크가 하나 있다고 전체를 메뉴로 보지 않습니다. 링크와 버튼, 홍보용 닫기, 여러 개의 대안이 있는 패널을 구별하세요.
- `DimensionInput`은 **너비·높이 두 값과 비율 잠금**입니다. 비율을 잠그고 너비를 바꾼 뒤 잠금을 풀고 다시 바꿔 보세요. 한 칸을 자동 계산해 편집할 수 없게 만들거나 단순히 가로·세로를 나열한 경우와 구분합니다.
- `SliderInput`은 **슬라이더와 숫자 칸으로 한 값**을 바꿉니다. 음수 위치·소수 불투명도·이미지 품질은 용도와 단위가 다른 사용 예입니다. 읽기 전용 숫자가 붙은 일반 슬라이더와는 다릅니다. 보드에서는 실제 입력을 조작하고 원본 위치를 확인할 수 있습니다.
- 편집 도구에서는 **이미지 분할 비교**와 **파일 내보내기 결과**도 찾습니다. 제어가 접혀 있으면 펼친 상태를 별도 수집합니다. 전체 화면을 덮는 비교면과 그 안의 작은 손잡이도 각각의 위치로 대조합니다.
- 같은 범위·현재값은 두 입력을 같이 살펴볼 단서입니다. 한쪽을 바꿔 다른 쪽도 바뀌는지, 비율을 풀면 따로 고칠 수 있는지, 저장한 파일의 실제 형식·용량·치수가 맞는지 확인해야 동작 근거로 쓸 수 있습니다. 관찰만으로 새 공용 부품을 승인하지 않습니다.

<a id="probe-inputs" name="probe-inputs"></a>
### 입력 자동 검사

검사 권한이 있는 공개 URL만 지정합니다. 사이트별 선택자, 입력할 값, 클릭 순서, 사용자 파일은 받지 않습니다.

```sh
# 서로 다른 서비스도 각각 독립된 브라우저와 보드에서 확인
npm run probe -- "$FIRST_URL" "$SECOND_URL" --out out/probe

# 한 사이트의 경로 조사와 함께 실행하고 로컬 보드 열기
npm run review -- --url "$START_URL" --probe-inputs --out out/site
```

첫 명령은 지정한 주소만 확인하고 종료합니다. `out/probe/index.html`에서 각 화면의 컴포넌트와 실제 검사 내역을 엽니다. 두 번째는 기존 링크 조사 범위를 따릅니다. 해당 주소만 확인하려면 `--scope listed`를 붙이세요.

1. 로그인하지 않은 임시 브라우저에서 읽기 전용으로 화면을 엽니다. 개인정보 보호로 구조만 허용된 화면과 로딩·가림 상태는 조작하지 않습니다.
2. 네트워크를 끊은 뒤 이미지 크기 편집기에 필요한 경우 하네스가 만든 PNG를 넣습니다. 사용자 파일을 읽거나 동의·로그인·저장 버튼을 누르지 않습니다. 서버 전송이 필요한 편집은 확인할 수 없습니다.
3. 슬라이더를 움직였을 때 함께 바뀐 숫자 칸을 찾아 원래 숫자를 직접 입력합니다. 슬라이더도 돌아와야 한 쌍으로 확인합니다. 여러 값이 함께 움직여 짝이 모호하면 임의로 고르지 않습니다.
4. 비율 입력은 잠금·해제 상태에서 너비와 높이를 각각 바꿉니다. 포커스가 있을 때 늦게 계산하는 경우와 포커스가 빠질 때 계산하는 경우를 모두 살펴봅니다. 잠근 경우만 반대쪽이 비율에 맞게 바뀌고 처음 값과 잠금 상태로 돌아와야 확인합니다.
5. **입력 반응**에서는 나머지 숫자 칸과 슬라이더를 하나씩 바꿉니다. 같은 입력에 서로 다른 두 값을 넣었을 때 다른 입력이나 결과 표시가 각각 다르게 바뀌고 매번 원상복구돼야 한 방향으로 기록합니다. 입력 1을 바꿔 2와 3이 바뀌었다면 `1 → 2`, `1 → 3`입니다. `2 → 1`도 따로 확인해야 1과 2를 양방향으로 표시합니다. 이 결과만으로 계산 공식이나 구현 방식을 정하지 않습니다.
6. **자동 입력 검증**에서 조작 전 원본, 확인 결과, 실패와 미시도를 구분합니다. 한 화면당 슬라이더 최대 32개, 비율 조합 최대 3곳을 검사합니다. 추가 반응 탐색은 최대 32곳을 관찰하면서 최대 8곳을 조작합니다. 복원에 실패하면 해당 화면의 추가 검사를 멈추고 브라우저를 폐기합니다. 사이트의 전체 입력 개수나 검출률을 추정하지 않습니다.

`입력 반응 보기`에서 번호별 원본과 반응 방향을 확인하세요. 숫자 칸 외에도 읽기 전용 결과, `output`과 입력 근처에 짧은 숫자·단위로 표시한 결과를 관찰합니다. 용도를 알 수 없는 빈 일반 텍스트 칸에는 값을 넣지 않습니다.

입력한 시험값은 저장하지 않습니다. `screens.json`의 `inputProbes[].effects.nodes`에는 원본 좌표와 종류, 반응한 위치의 인덱스(`affects`, 화면별 0부터 시작)를 남깁니다. 보드에는 1부터 표시합니다. `discover`의 `inputResponse`는 이 조작으로 확인한 관계이며, 화면 구조에서만 찾은 `linked`와 구분합니다.

직접 작성한 별도의 사용자 여정을 관찰할 때만 `captureSliderFlow(page, exercise)`를 사용합니다. 이 기록은 URL 자동 검사 건수에 포함되지 않습니다.

### 상태별 동작 원본

동작 기록이 있으면 **사용 근거**나 **승인 관리 → 상태별 동작 기록 보기**에서 사용처별 필수 상태, 실패·미확인 상태와 대조 사례를 확인합니다. 파일 이름만 보이면 비식별 PNG를 모아 둔 폴더를 지정하세요.

```sh
node src/review/review.ts out/site/screens.json --out out/site --evidence-dir captures
node src/screen/screen-system.ts out/site/screens.json out/site --evidence-dir captures
```

같은 전후 경로 쌍을 반대로 써도 별도 검증으로 세지 않습니다. 이름이 달라도 다른 출처에서 같은 두 PNG를 썼거나 사진이 빠졌으면 **사진 확인 필요**로 표시합니다. 한 사용처에서 펼쳤다 접어 처음 모습으로 돌아온 경우와 구분합니다. 경고는 저장한 판정을 바꾸지 않습니다. 구조만 수집한 화면에는 동작 원본을 연결할 수 없습니다.

### 과업을 처음부터 끝까지 보기

한 과업의 전체 경로를 검증할 때는 동작 기록에 `journey: true`를 지정하고 `required`에 **시작부터 최종 결과까지** 필요한 단계명을 순서대로 적습니다. 각 단계의 `trigger`에는 실제 조작을, `outcome`에는 확인한 결과를 남깁니다. 직전 단계의 `after` 사진은 다음 단계의 `before`로 이어져야 합니다. 단계가 빠지거나 순서가 바뀌거나 결과가 없으면 승인할 수 없습니다. 서로 독립인 테스트에는 이 설정을 쓰지 않습니다.

**전체 과정 보기**에서 각 단계의 원본과 결과를 대조합니다. 보드 주소 뒤에 `#flow-1`을 붙이면 1번 후보에 기록한 첫 과업이 바로 열립니다. 사진 파일은 명시한 `--evidence-dir` 안에서만 읽습니다.

- [조작 위치 측정](../src/screen/action-scope.ts)으로 얻은 `probe`의 그림·입력과 실제 조작 영역은 GUI-TELL의 관점에서 대조합니다. 동일 대상을 조작 전후에 측정했다면 `probe.after`에 다음 관찰의 `state`를 기록해 ClickWise의 도달 조건을 확인합니다.
- WebsiteBench처럼 실행 결과와 상태 유지를 구별합니다. 파일 저장은 저장 안내만 보지 말고 실제 파일 내용을 확인하고, 닫은 뒤의 초점이나 화면 복귀도 필요한 단계에 넣습니다. 원문과 개인정보는 비식별 처리한 뒤 기록하세요.

<a id="retention" name="retention"></a>
### 단계 간 상태 유지

링크로 다음 화면을 방문한 기록은 상태가 이어졌다는 증거가 아닙니다. **유지돼야 하는 상태만** 기존 Playwright 검증에 연결하세요. 초기화가 정상인 동작은 제외합니다.

```ts
import { rememberState } from './src/screen/state-check.ts';

// 허가된 로컬 과업에서 ‘선택’ 단계가 끝난 직후
const compare = await rememberState(page, '선택', '#delivery', 'checked');
await page.getByRole('button', { name: '다음' }).click();
await page.getByRole('button', { name: '이전' }).click();
await page.locator('#delivery').waitFor();
returnStep.retention = await compare();
```

`returnStep`은 기존 동작 기록의 복귀 단계입니다. [실행 가능한 검증 예시](../tests/review.test.ts)처럼 `transitions`에 실제 순서대로 기록하고 직전 `after`를 다음 `before`로 사용합니다. 기준부터 복귀까지 모든 조작을 확인해야 합니다. 새로고침이나 재시작도 필요한 과업은 그 단계를 별도로 기록하고, 새 페이지에서는 `compare(newPage)`를 호출합니다.

- 같은 항목 하나를 다시 찾을 수 있는 선택자를 씁니다. `checked`·`pressed`·`selected`·`expanded`·`open`·`value` 중 확인할 속성을 지정합니다. 결과에는 기준 단계, 속성, 유지 여부만 남고 선택자와 실제 값은 기록되지 않습니다.
- **상태별 동작 기록 보기**에서 중간 화면과 **유지 기준과 비교**를 번갈아 봅니다. 유지 실패·미확인·단계 연결 미확인이면 승인과 공통 추출을 보류합니다. 이름만 같은 파일이 진짜 연속 화면인지는 원본을 직접 대조하세요.
- `show ID`에서도 유지 결과를 읽을 수 있습니다. 유지 검사를 지정하지 않은 독립 동작은 기존대로 검토하며, 상태가 유지됐다고 표시하지 않습니다.

### 터미널에서 후보 확인

`list`에 나온 번호를 `show`나 `discuss`에 넘기세요. `discuss`는 캡처와 원문을 뺀 구조 요약을 출력합니다.

```sh
node src/review/review.ts out/site/screens.json --out out/site list
node src/review/review.ts out/site/screens.json --out out/site show 1
node src/review/review.ts out/site/screens.json --out out/site discuss 1
```

### UX 근거 대조

보드의 **UX 근거**에는 해당 화면에서 관찰된 구성과 관련된 질문만 나옵니다. **위치 보기**는 해당 원본 영역으로, 구성 이름은 해당 화면의 목록으로 연결됩니다. 다른 제품의 사례가 이 서비스에도 맞는다는 뜻은 아닙니다. [작업 중인 화면 검토 기준](../skills/design-change/references/system-review.md#작업-중인-화면)에 따라 빈 값, 긴 값, 오류 복구와 작업 전환을 확인하세요.

```sh
node src/review/review.ts out/site/screens.json research
```

<a id="feedback" name="feedback"></a>
## 원본 검수와 피드백

**원본 표본 → 서비스 특화 역할 찾기**에서 요청에 없던 관계도 확인합니다. 같은 질문이 반복되면 위치를 바꾸거나 **위치 고정**으로 두 원본을 나란히 봅니다. `1 / 31`은 질문 안의 순서이고 `영역 35`는 원본의 고유 위치입니다. 달력의 날짜 칸처럼 주변 맥락을 보여 주는 조각은 별도 관찰로 세지 않습니다.

원본 위에 직접 기록하려면 `discover --out`으로 `discovery.html`을 만듭니다. 모델 판정 파일은 없어도 됩니다. 이미지로 시작하면 DOM에서 도출한 질문 없이 원본을 봅니다.

```sh
node src/review/review.ts out/site/screens.json discover --out out/site
node src/review/review.ts --image before.png --image after.png discover --out out/states
```

1. **관찰 제한**에서 일부만 보인 화면을 확인합니다. 원본 위의 밑줄 친 제목은 같은 HTML에서 현재 위치를 다시 여는 링크입니다. 미수집 주소의 사유는 로컬 보드의 **관찰 범위**에 있습니다.
2. **확인한 사실 적기**에서 역할·관찰·판단을 나눠 적습니다. 이미지에서는 끌어 범위를 정하거나 방향키로 이동하고 Shift와 방향키로 크기를 조절합니다. 확대된 터치 화면에서는 **사진 이동**과 **범위 지정**을 구분하세요.
3. 떨어진 부분을 한 역할로 볼 때는 **연결 위치 추가**를 씁니다. 실선은 편집 중인 위치, 점선은 함께 기록할 위치입니다. 두 위치 사이의 다른 조작은 포함하지 않습니다.
4. 상태 변화를 기록할 때는 **조작 후 원본**에서 다른 이미지를 선택해 조작과 결과를 적습니다. 전과 후의 위치와 개수는 달라도 됩니다. 한 과업의 두 상태는 두 사용처가 아닙니다.
5. 같은 위치에서 외형과 동작의 판단이 갈릴 때만 **판정 단위**를 **보이는 구성** 또는 **조작과 상태**로 나눕니다. 다른 판단도 타당하면 추가로 허용하고, 근거가 모자라면 보류합니다.
6. **관찰 메모**에서 수정·제외한 뒤 **검수 파일 저장**으로 `feedback.json`을 내려받습니다. 이미지와 모델 답변은 저장되지 않습니다. 내려받은 파일을 명령을 실행할 폴더로 옮긴 후 같은 원본으로 다시 열 수 있습니다.

```sh
node src/review/review.ts out/site/screens.json discover --against feedback.json --out out/site
node src/review/review.ts --image before.png --image after.png discover --against feedback.json --out out/states
```

위 두 명령 중 검수 파일을 만들 때 쓴 원본 형식과 일치하는 명령만 실행하세요. 이미지 순서도 같아야 합니다. 새로 편집한 위치의 링크는 검수 파일을 저장하고 HTML을 다시 생성한 뒤 사용합니다. 검수 HTML에는 원본과 판정문이 포함될 수 있으므로 로컬에서만 사용하세요.

<a id="models" name="models"></a>
## 모델별 독립 판정 대조

`discover`는 모델을 호출하거나 원본을 업로드하지 않습니다. 필요한 경우에만 원하는 모델이나 독립 세션에 같은 원본과 질문을 제공합니다. [서비스 역할 발견 절차](../skills/design-change/references/component-inventory.md#서비스-역할-발견)와 [부품 경계 판정 기준](../skills/design-change/references/component-criteria.md#부품-경계-판정)을 참고하세요.

### 원본에서 무엇을 찾았나?

```sh
node src/review/review.ts out/site/screens.json discover > out/site/packet.json
node src/review/review.ts out/site/screens.json discover first.json
node src/review/review.ts out/site/screens.json discover first.json second.json --out out/site
```

첫 명령으로 만든 질문 파일에는 원본 이미지와 페이지 문구가 없습니다. 공유 가능한 원본을 따로 준비하세요. 각 답변은 `response` 형식으로 저장합니다. `model`은 자유 형식이며 같은 모델을 반복하면 실행별로 구분합니다. 파일 하나에서는 미검토 위치를, 여러 파일에서는 모든 쌍의 위치와 판정 차이를 확인합니다.

- `regions`는 원본에서 찾은 구조 단서, `targets`는 연결 위치입니다. 같은 화면에서 관련된 영역을 함께 인용하려면 `screen`·`box` 대신 `regionIds: [1, 3]`을 씁니다. 한 목록을 가리키는 여러 버튼은 목록 좌표만으로 모두 확인했다고 보지 않습니다.
- `variant`는 기존 부품의 변형, `compose`는 화면에서의 조합, `composite`는 범용 복합 부품 후보, `domain`은 서비스 특화 후보입니다. `discovered`는 요청 밖에서 발견한 `domain` 후보 수이지 점수가 아닙니다.
- **모두 미대조**와 **일부 미대조**에서 누락을 확인합니다. **기본 구성 차이**는 기존 요소 재사용과 화면 조합 사이의 차이입니다. 이것만으로 우선 검토에 올리지 않습니다. 표 전체와 한 행처럼 범위만 다른 경우도 판정 충돌과 구분합니다.
- 이미지 판정의 **점선으로 비교**에서 실선은 현재 판정, 점선은 다른 판정의 범위입니다. 다른 판정의 점선은 메모에 들어가지 않습니다. **모든 화면**에서 나머지 결과와 반례를 확인하세요.

### 같은 사실을 줘도 판단이 다른가?

처음 조사할 때는 검수 기준을 주지 않습니다. 발견 누락과 구현 경계의 차이를 구분해야 할 때만 `--against`를 사용합니다.

```sh
node src/review/review.ts out/site/screens.json discover --against feedback.json > facts.json
node src/review/review.ts out/site/screens.json discover --against feedback.json discovery.json boundary.json --out out/site
```

- `feedback.json`은 원본의 `fingerprint`와 검수한 `findings`를 담습니다. 위치·역할·관찰문·판단을 기록하고, 추가 허용은 `accept`, 미합의는 `decision: "hold"`로 남깁니다.
- `facts.json`에는 직접 쓴 관찰문과 조작, 위치, 지정한 판정 단위가 포함됩니다. 판단과 메모는 제외되므로 관찰문에도 정답이나 민감한 내용을 쓰지 마세요.
- `discovery.json`은 처음 원본을 보고 낸 답변, `boundary.json`은 별도 세션에 `facts.json`만 주고 받은 답변입니다. 둘 중 하나만 대조해도 됩니다. 관찰이나 판정 단위를 바꾸면 새 질문으로 답변을 다시 받으세요.

**경계 이견**에서 같은 사실을 확인한 뒤에도 검수 기준과 다른 판단을 먼저 봅니다. 허용 범위 안에 있어도 근거가 틀렸다면 [실패 원인별 개선 절차](../skills/design-change/references/component-inventory.md#독립-평가)를 따릅니다. 결과는 `review.json`이나 승인 CSS를 변경하지 않습니다.

<a id="checks" name="checks"></a>
## 검사와 빌드

저장소 루트에서 `npm run typecheck`로 타입을, `npm test`로 회귀 검사를 실행합니다. Bun이 설치되어 있으면 `npm run build` 후 [기본 컴포넌트 카탈로그](../system/index.html)를 브라우저에서 열 수 있습니다.

<a id="web" name="web"></a>
## 사례 웹 운영

**아래 절차는 공개 사례 웹을 운영할 때만 필요합니다.** 로컬 검토와 별도입니다. Cloudflare Workers에서 HTML을 렌더링하고, 공개 HTTPS 주소 신청은 운영자가 승인한 뒤 분석합니다. 분석 결과 공개는 별도 단계입니다. 신청 메모와 사례 피드백은 공개 목록에 표시하지 않습니다.

저장소 루트의 의존성을 설치한 뒤 Bun과 비공개 R2 자료를 읽을 수 있는 Wrangler 인증을 준비하세요. 서비스별 구현·수집 데이터·이미지는 Git에 넣지 않습니다. `build`는 [복원 목록](../web/cases/assets.json)에 따라 누락된 자료를 받아 SHA-256을 확인합니다. 작업 중인 파일은 덮어쓰지 않습니다. CI에도 읽기 권한이 필요합니다.

```sh
cd web
bun install --frozen-lockfile
bun run build
bun run typecheck
bunx wrangler d1 execute gyol-requests --local --file=schema.sql
bun run upload:cases
bunx wrangler dev --local --port 8791
```

다른 터미널에서 `web/`으로 이동해 렌더링과 비교 이미지의 크기·색상 차이, 부품의 줄바꿈과 화면 넘침을 검사합니다. `check:studies`는 로컬 Worker에서 카탈로그·모델 전환·확대 보기를 조작합니다.

```sh
bun run check:cases aladin
bun run check:cases --catalog-only aladin kbo llm-community
bun run check:studies
```

- **백업**: 표지·포스터 등 미리보기에 쓰는 이미지는 사례 데이터에 포함합니다. 시간표·좌석 배치도 등의 원본은 `dist/<화면 ID>/originals/`에 따로 보관합니다. `bun run assets:push`로 변경 묶음을 저장하고 `bun run assets:verify`로 원격 자료를 대조합니다.
- **이전 이미지 복구**: 원하는 버전의 `web/cases/assets.json`에서 `images` 해시를 찾아 `node example-assets.ts recover-images <SHA256>`을 실행합니다. 현재 이미지를 바꾸지 않고 `dist/recovery/<SHA256>/`에 풉니다.
- **발행**: `bun run upload:cases`의 기본 대상은 로컬 R2입니다. 운영 R2에는 검토를 마친 화면만 `bun run upload:cases --case=editions --remote`처럼 지정해 올리세요. 비공개 백업만으로 사이트나 비교 이미지가 바뀌지 않습니다.
- **글꼴**: 본문에는 [KoPub 2.0 돋움 Medium](https://www.kopus.org/biz-electronic-font2-2/), 제목에는 Paperlogy, 숫자·UI와 본문 대체 글꼴에는 SUITE를 씁니다. [라이선스](https://www.kopus.org/wp-content/uploads/2021/04/서체_라이선스.pdf)와 공식 안내에 따라 사용 등록 및 서버 탑재 별도 승인 전에는 설치된 글꼴만 참조합니다. 승인 후에만 공식 배포본의 `KoPub Dotum Medium.ttf`를 변환 없이 `web/public/fonts/KoPubDotum-Medium.ttf`에 놓고 `bun run bundle`을 실행하세요. 글꼴 파일은 저장소에 포함하지 않습니다.
