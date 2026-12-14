# 화면결

여러 화면에서 반복되는 구성과 미묘한 차이를 나뭇결처럼 읽어, 무엇을 하나의 컴포넌트로 묶을지 판단한다.

[짝 프로젝트인 DaleUI 리뷰 하네스](https://github.com/SimYunSup/daleui-review-harness)는 구현과 한국어 문서를, 화면결은 화면 구성과 추출 규칙을 검토한다. 두 프로젝트 모두 **관찰 → 후보 제안 → 사람의 판단 → 회귀 사례로 검증** 순서로 개선한다. 화면에서 관찰한 구조는 동작 계약이 아니다. 두 하네스는 별도로 실행하며 검토 자료를 자동 전송하지 않는다.

여러 제품에서 디자인 패턴의 재사용·추출·분리 유지를 판단하는 하네스. 정적 비교와 관찰 기록 판정은 Node 22.18+에서 모델·네트워크 없이 동작한다. Git 소비자 비교는 제품에 설치된 TypeScript를 사용한다. 별도의 기존 변경 계약 CLI에만 Python 3.10+가 필요하다.

Node 22.18 이상에서 `.ts`를 직접 실행한다. `npm ci`로 설치하고 `npm run typecheck`, `npm test`로 검사한다. 카탈로그 번들에만 Bun이 필요하다. 제품 비교 시에는 제품 쪽 TypeScript를 사용한다.

## 저장소 구조

- `src/screen/` — 화면 수집, 컴포넌트 추출, 토큰과 검토 보드
- `src/review/` — 검토 CLI와 로컬 서버. `npm run review -- --help`로 시작한다.
- `src/figma/`, `src/audit/`, `src/cli/` — 시안 비교, 접근성 검토, 제품 명세와 사용처 조회
- `system/` — 공용 컴포넌트와 카탈로그
- `tests/` — TypeScript 테스트와 `fixtures/` 예제 자료
- `python/` — 변경 계약 CLI와 테스트. `python -m unittest discover -s python`으로 검사한다.
- `docs/`, `example/`, `skills/` — [검토 흐름](docs/pattern-discovery.svg), 계약 예제와 에이전트 검토 절차

## 대화로 판정 기준 개선하기

[컴포넌트 시안 검토 기준](skills/design-change/SKILL.md#컴포넌트-시안-검토-기준)에 합의한 규격과 검증 방법을 기록한다. 개별 부품뿐 아니라 같은 줄에 조합했을 때의 높이와 정렬, 검색 범위 유무에 따른 일관성도 확인한다.

`node src/review/review.ts evidence/screen.json list`로 후보를 찾고 `node src/review/review.ts evidence/screen.json discuss 1`로 한 후보의 구조를 추린다. 웹에서 `--out`을 지정했다면 같은 경로를 사용한다. 화면 이름, 캡처, 주소, 원문, CSS 대신 조합 방식·역할·관찰 횟수만 출력한다. 이 명령은 결정이나 서버 상태를 바꾸지 않는다.

예를 들어 “이 카드의 이동 링크와 실행 버튼이 섞여 보여. 분리 기준부터 같이 정하자”처럼 관찰한 문제를 설명한다. 필요하면 위에서 만든 구조 요약을 함께 검토한다. 원본 캡처나 제품별 프로필은 공유하지 않는다.

1. 잘못 묶인 예와 계속 함께 묶여야 할 반례를 비교한다. 사용자가 판단할 차이 한 가지를 먼저 확인한다.
2. 결정한 기준을 제품명·문구에 의존하지 않는 작은 합성 입력과 기대 결과로 옮긴다.
3. 두 사례를 모두 검사하고 차이를 확인한 뒤, 요청한 경우에만 PR로 남긴다. 단일 화면의 승인·거절이 공용 규칙을 자동 변경하지 않는다.

정리한 사례는 이슈나 코드 리뷰에서도 같은 형식으로 사용할 수 있다.

## 디자인 시스템

`npm run build` 후 [컴포넌트 카탈로그](system/index.html)를 연다. `system/styles.css`는 CSS 변수와 네이티브 HTML 클래스, `system/index.ts`는 프레임워크 없이 사용하는 DOM 컴포넌트다. 빌드 결과는 `dist/index.js`와 `dist/index.d.ts`다. 스타일만 쓰려면 상위 요소에 `ds-root`, 네이티브 버튼에 `ds-button` 및 `data-variant="outline"`을 지정한다.

```ts
import './system/styles.css';
import { button, field, card } from './system/index.ts';

const title = field({ id: 'title', label: '제목', required: true });
const save = button('저장', {
  onClick: () => title.setError(title.input.value.trim() ? '' : '제목을 입력해 주세요.'),
});
document.querySelector('.ds-root')!.append(card(title.root, save));
```

공용 스타일은 무채색으로 시작한다. 카탈로그에서 기본색을 바꾸고 **CSS 저장**을 누른 뒤 `styles.css` 다음에 `theme.css`를 불러온다. `createTheme('#RRGGBB')`도 같은 CSS와 토큰을 반환한다. 생성기는 기본·호버·누름 배경마다 흰색 또는 검은색 글자를 선택하고, 옅은 배경의 강조 글자는 따로 조정한다. 표시된 대비는 세 버튼 상태의 글자에 한정된다. `.ds-root`나 `[data-ds-theme]`의 변수를 직접 덮어쓰면 대비를 다시 확인한다.

제품별 시안·프로필·캡처는 로컬에만 두고 공용 패키지에 넣지 않는다.

## 처음 보는 웹 화면에서 추출하기

### 실제 UI 위에서 검토하기

```sh
npm ci
npx playwright install chromium --only-shell
node src/review/review.ts --url "https://example.org/"
```

새 브라우저 세션에서 접근 가능한 화면만 수집한다. 설치된 브라우저를 쓰려면 `--channel chrome` 또는 `--channel msedge`를 지정한다. 카드와 **구조·API 설계**에서 캡처 위에 마우스를 올리면 해당 영역의 실제 경계가 빨간색으로 표시된다. **요소**로 전환하면 내부 컨트롤별로 볼 수 있다. 클릭·탭으로 고정하고 다시 누르거나 Esc로 해제한다. 캡처 안에서는 제품 동작이 실행되지 않는다.

같은 시점의 화면으로 계속 검토하려면 `node src/screen/capture-screen.ts URL evidence/screen.json`으로 한 번 저장하고 `node src/review/review.ts evidence/screen.json`으로 연다. 이미지가 포함된 파일과 보드에는 화면에 표시된 문구와 개인 정보가 들어갈 수 있다. 권한이 있는 공개·테스트 화면에서만 사용하고 공유 전 확인한다. 매번 URL로 다시 수집하면 동적 콘텐츠에 따라 지문이 바뀔 수 있다.

### 여러 화면에서 같은 구성 찾기

`node src/review/review.ts`에서 관찰 JSON 여러 개를 함께 선택하거나, 같은 뷰포트로 수집한 파일에 화면 이름을 붙인다.

```sh
node src/review/review.ts --screen 목록=evidence/list.json --screen 상세=evidence/detail.json
node src/review/review.ts --url "$LIST_URL" --url "$DETAIL_URL"
node src/screen/screen-system.ts --combine out/compare 목록=evidence/list.json 상세=evidence/detail.json
```

마지막 명령은 `screens.json`과 오프라인 보드, 전체 CSS·명세를 만든다. `node src/review/review.ts out/compare/screens.json`으로 다시 열 수 있다. 하나의 화면 안에서 반복된 횟수와 여러 화면에서 등장한 횟수는 별도로 본다. 같은 원본을 두 번 지정하거나 뷰포트가 다르면 비교하지 않는다.

자동 병합은 같은 수집 회차에서 같은 역할·동작·결과와 상태별 입력을 검증한 후보만 대상으로 한다. 색, 크기, 반복 횟수는 원본값을 유지하며 동작 계약의 동일성을 결정하지 않는다. 같은 화면에 대응하는 경계가 둘 이상이면 자동으로 합치지 않는다. **화면 비교**에서 원본을 나란히 볼 수 있다.

서로 다른 제품의 화면은 별도로 실행한다. `node src/screen/capture-screen.ts URL 파일.json --project "제품 이름" --labels`로 프로젝트를 기록하면 이름이 다른 파일은 한 보드에 합칠 수 없다. `--labels`는 공개 화면의 짧은 링크 문구를 검토할 때만 사용한다.

**링크 조사**에서 항목을 누르면 해당 링크의 원본 위치가 표시된다. 내부·외부 이동, 문서 내 이동, 실행형 링크, 다운로드와 새 창 여부는 마크업 관찰값이다. 강조 클래스는 선택 확정이 아닌 힌트다. 실제 주소와 이벤트 핸들러 코드는 저장하지 않는다.

**하위 후보**에서 `Button`, `Link` 등을 선택하면 해당 영역의 변형만 별도 검토할 수 있다. 상위 구성의 상태는 그대로 유지된다. 실행형 앵커는 버튼 후보로 제안하고, 이동 링크와 구분한다. 이미 추가한 후보는 중복 생성하지 않고 해당 카드로 이동한다.

### 이미지 없이 스타일만 수집하기

1. `node src/screen/screen-system.ts --snippet`으로 수집 코드를 출력한다. 관찰할 권한이 있는 페이지를 열고 글꼴과 목록이 로드된 뒤 브라우저 개발자 도구에서 코드를 검토하고 실행한다. `copy()`가 지원되는 콘솔에서 클립보드 결과를 `evidence/screen.json`으로 저장한다.
2. `npm run review`로 로컬 웹 서버를 시작한다. 브라우저에서 관찰 JSON을 선택하거나, `node src/review/review.ts evidence/screen.json`으로 파일을 지정해 바로 연다. `--port 4400`은 포트 지정, `--no-open`은 브라우저 자동 실행 생략이다. 서버는 `127.0.0.1`에서만 동작하고 `Ctrl+C`로 종료한다.
3. **구조·API 설계**에서 반복 단위와 영역별 렌더링 책임을 확인한다. 동작을 검증한 후보는 구현 방식별 타입과 예시도 볼 수 있다. 방식을 바꾸면 검토 대기로 돌아간다.
4. 카드별로 Reuse(기존 구현 사용), Compose(기존 요소 조합), Extract(공통 계약 추출), Local(제품 내부), Hold(근거 부족)를 선택한다. 미확인·실패·보류 후보는 단건·일괄·불러오기 모두에서 승인할 수 없다. 부모와 하위 후보의 승인은 별개다. **선택 합치기**는 확인된 동일 계약에서만 가능하고 원본별 구현 선택을 보존한다. 병합·병합 해제·판정 변경은 검토 대기로 돌아간다.
5. 변경할 때마다 서버가 `review.json`과 `approved.css`를 저장한다. 파일 경로를 지정하면 `out/파일명/`, 웹에서 선택하면 `out/관찰지문/`에 저장한다. `--out DIR`로 지정할 수도 있다. 같은 방식으로 다시 열면 이어서 검토한다. 승인한 후보가 없으면 CSS는 비어 있다. 다른 탭에서 먼저 저장했다면 새로고침 후 다시 검토한다.

정적 수집은 구조와 스타일만 제시한다. 동작을 검토하려면 단일 화면 JSON의 `captures`에 `[{ "run": "회차 ID", "source": "원본 식별자" }]`를 추가하고 해당 `groups[].behavior`, `groups[].partBehavior`(원본 `parts`와 같은 순서, 미관찰은 `null`), 또는 `variants[].behavior`에 현재 회차 근거를 연결한다. [합성 입력 예시](tests/fixtures/screen-evidence.ts)의 `required`에 해제·복귀를 포함한 필수 상태를 나열한다. 각 `confirmed` 전이에 입력과 전후 PNG의 회차 내 상대경로를 기록한다. 보드는 근거의 형식과 일관성을 검사하며 캡처 파일의 진위나 상태 해석은 검토자가 확인한다.

Reuse/Compose는 해당 기존 구현의 식별자가 필요하다. Extract에는 다른 과업·출처의 독립 사용처 둘 이상, 시도한 기존 조합, 남은 문제, 관찰 가능한 개선 기준, 선정에서 제외한 별도 과업·출처의 같은 회차 반례가 필요하다. `expected: 'match'`는 외형이 달라도 같은 계약이어야 함을, `'exclude'`는 외형이 비슷해도 계약이 달라야 함을 뜻한다.

**구현 방식**과 TSX는 원본에서 복원한 API가 아니라 제안이다. 동작이 확인된 후보에만 `review.json`의 원본별 `plan.contract`와 TSX를 제공한다. 미확인 후보는 구조 미리보기만 제공한다. 이전 버전의 원본과 결정 파일은 보존하되, 후보 지문이 다른 경우 `--out`으로 새 검토 경로를 사용한다.

**12단계 토큰**에서 색상 계열(밝음 → 어두움), 글자 크기·굵기·줄 높이, 안쪽 간격, 모서리, 테두리 두께를 확인한다. 같은 단계에 여러 관찰값이 있으면 더 자주 관찰한 값을 우선한다. 밑줄은 실측값, 나머지는 색상 보간 또는 수치 기준값으로 만든 제안이다. 정확히 일치하는 값만 단계 변수에 연결한다. 글꼴 이름과 `normal` 등 순서가 없는 속성과 단계 밖의 원본값은 바꾸지 않는다. 전체 토큰은 CSS·JSON으로 받을 수 있고, 승인 CSS에는 사용한 계열의 12단계가 포함된다.
서버를 시작하지 않고 `list`에 표시된 번호로 개별 명령도 실행할 수 있다. 병합한 후보는 첫 카드의 번호를 유지하며 나머지 번호는 다른 카드에 재할당하지 않는다.

```sh
node src/review/review.ts evidence/screen.json list
node src/review/review.ts evidence/screen.json show 1
node src/review/review.ts evidence/screen.json merge "상품 카드" 1 3
node src/review/review.ts evidence/screen.json disposition 1 local
node src/review/review.ts evidence/screen.json approve 1
node src/review/review.ts evidence/screen.json reject 2
node src/review/review.ts evidence/screen.json export
```

서버 없는 전달용 파일은 `node src/screen/screen-system.ts evidence/screen.json out/screen`으로 생성한다. 이 정적 보드는 브라우저에만 저장하며 같은 관찰·후보 지문의 `review.json`으로 인계한다. `system.css`는 승인 전 전체 관찰 자료다. 구성에 속하지 않은 요소 중 버튼·링크·입력 같은 조작부만 독립 후보로 제안한다. 표·셀·래퍼와 단순 문구·이미지는 `system.json`의 스타일 근거에 남기되 별도 승인 대상으로 올리지 않는다. 관찰 횟수는 독립 사용처 수가 아니다.

현재 문서에서 렌더된 요소를 대상으로 하며 스크롤 아래도 포함한다. 기본 수집은 원문·입력값·이미지·주소를 저장하지 않는다. **공개 화면에서만** `node src/screen/screen-system.ts --snippet --labels`로 링크·버튼·탭·메뉴의 짧은 문구와 줄 배치를 포함할 수 있다. 이때 표본 텍스트는 관찰 JSON과 보드에 남는다. 기존 기록에 없는 문구와 크기는 추측하지 않는다.

표지와 조작 요소가 있는 반복 항목은 작은 아이콘이 나열된 탐색 메뉴와 구별한다. 프레임 내부·가상 요소·상호작용 상태는 추론하지 않는다. 캡처 이미지 분석이나 원본 토큰 복원이 아니다.

## AI 없이 디자인 페이지 비교

같은 Figma 파일에서 내보낸 Desktop MCP `get_metadata` 텍스트를 로컬에 보관하고 `node src/figma/compare-pages.ts 이전페이지.txt 비교페이지.txt > comparison.json`으로 비교한다. 페이지 하나만 넣으면 인벤토리와 동명 충돌만 출력한다. 기본 범위는 바깥쪽 프레임·인스턴스 중 1024×600 이상이며 `--min-width`, `--min-height`로 바꿀 수 있다. 원본 스냅샷과 파일 키는 함께 보관한다.

공백·유니코드 정규화 후 같은 이름이 각 페이지에 **하나씩만** 있을 때 하위 인스턴스 이름별 개수 차이를 계산한다. 중복은 `ambiguous`, 한쪽만 있으면 `unmatched`로 남긴다. 이름 변경을 추측하지 않고, 동일 이름을 동일 메인 컴포넌트·동일 과업·최신 디자인으로 판정하지 않는다. 연도와 채택 상태는 별도 근거가 필요하다. 스크린샷이나 모델 호출은 이 단계에 쓰지 않는다.

`node src/figma/capture.ts <스냅샷 폴더> '<Figma 페이지 URL>' --plan`은 저장된 `index.json`의 파일 키·페이지 ID와 `metadata.txt`의 페이지 ID를 대조하고 PNG 헤더만 확인한다. 네트워크를 쓰지 않는다. 데스크톱 MCP에서 추가 캡처할 때는 `--plan` 대신 특정 노드 ID를 인자로 준다. 기존 캡처는 건너뛰고, 현재 페이지 메타데이터가 달라졌거나 첫 오류가 발생하면 남은 호출을 하지 않는다.

### 이름이 달라진 과업과 실제 구현 비교

화면 이름이 달라졌다면 `--mapping pairs.json`으로 검토한 쌍만 지정한다. JSON은 `pages`(비교 리포트의 이전·이후 SHA-256 배열)와 `pairs`(각각 `task`, `basis`, `base`, `target`을 가진 배열)다. `base`와 `target`은 각 스냅샷의 화면 노드 ID다. 근거가 비어 있거나 스냅샷이 바뀌거나 노드를 중복 사용하면 중단한다. `reviewed-task-pair`는 사람이 같은 과업으로 연결했다는 뜻이지 개선이나 채택의 증거가 아니다.

화면 스냅샷이 없어도 제품 저장소 루트에서 두 커밋의 직접 사용처를 비교할 수 있다.

```sh
node "$HARNESS/src/cli/compare-consumers.ts" "$BASE" "$HEAD" --module ui/Button --export Button src/Header.tsx src/Footer.tsx
```

제품의 TypeScript로 import 바인딩과 JSX 태그를 대조하고 커밋·blob·행·prop 이름을 기록한다. 지정한 TSX 파일만 대상으로 하며 배럴 재수출, 네임스페이스 접근, 런타임 분기는 추적하지 않는다. 결과가 0건이어도 제품 전체에서 쓰지 않는다는 뜻은 아니다.

## 컴포넌트 명세와 검토

제품 루트에서 `node "$HARNESS/src/cli/design-spec.ts" "$BASE" button --format md`로 기준 커밋의 `.design/components.json`을 조회한다. `--profile`은 로컬 초안, 기본 출력은 JSON이다. 각 항목에 `id`, `source`, `useWhen`, `avoidWhen`을 쓴다. `spec`을 제공한다면 `api`, `structure`, `tokens`, `accessibility`마다 `statement`와 근거 파일 배열 `evidence`가 필요하다. 조회 성공은 파일 존재 확인이지 주장 자체의 검증이 아니다.

`node src/review/review-board.ts review.json board.svg`는 캡처와 근거를 한 장에 정리한다. `reuse`와 `extract`는 서로 다른 과업과 소스 경로가 각각 두 개 이상이어야 한다. `extract`는 `extractionEvidence`에 기존 조합(`existingComposition`), 남은 문제(`remainingGap`), 개선 기준(`observableImprovement`), 출처(`evidenceSource`)도 필요하다.

- [필드 비교](docs/field-audit.md): 기본·오류 화면의 레이블과 해당 입력의 오류 문구를 대조한다.
- [모달 검사](docs/dialog-audit.md): 실제 키보드 기록으로 진입, 양방향 순환, 닫기, 복귀를 구분한다.

## 기존 변경 검증 CLI 설치와 작업 순서

```sh
python3 -m venv ~/.venvs/design
~/.venvs/design/bin/pip install .
export PATH="$HOME/.venvs/design/bin:$PATH"
cd <제품-저장소>
hwamyeon-gyeol inspect <검토된-base-SHA>
hwamyeon-gyeol verify <검토된-base-SHA> <작업-head-SHA> > /tmp/design-run.json
```

`example/`은 제품 저장소에 둘 파일의 예다. [계약 검증 예제](docs/EXAMPLE.md)에 독립 실행 방법이 있다. 공용 스킬은 `skills/design-change/SKILL.md`를 복사하거나 기존 에이전트 지침에서 해당 경로를 명시해 사용한다.

1. **기준 PR**: 제품 저장소 책임자가 `.design/contract.json`에서 화면 영역, 정확한 파일 목록, 근거(`basis`), 필수 검사 ID, 검사 명령 배열을 검토한다. 팀이 없으면 에이전트가 초안을 작성할 수 있다. 승인자 없는 제품 규칙은 `draft`로 남긴다. 처음 만든 BASE는 검토 전까지 로컬 실험 기준이지 조직의 승인이 아니다.
2. **구현 PR**: 검토된 BASE를 고정한다. `preserve` 경로와 미등록 파일은 수정 불가, `create`는 이전에 없던 파일만 허용한다. `replace`는 등록 파일의 구현을 바꿀 수 있고 기존 동작은 지정 검사로 보존한다. `figma`는 승인 시안에서 외관을 가져온다는 선언이다. CLI 자체가 Figma를 내려받거나 일치도를 보증하지 않는다. 필요하면 버전 고정 캡처·시각 비교를 제품 필수 검사로 등록한다.
3. **검증**: HEAD가 BASE의 후손인지 확인하고 두 트리의 diff를 검사한다. 이름 변경도 원래 경로 삭제와 새 경로 추가로 본다. 계약은 HEAD가 아니라 BASE에서 읽는다. 범위를 위반하면 제품 코드를 실행하지 않는다. 범위 통과 후에는 detached worktree에서 변경되지 않은 보호 영역의 검사를 포함해 모든 필수 명령을 실행한다. 명령이 없거나 120초 초과, 비정상 종료면 실패다. 하나의 검사가 없으면 다른 검사의 통과로 대체할 수 없다.
4. **인계**: 종료 코드 0=기계 검사 통과, 1=차단, 2=잘못된 입력/실행 환경. `run.json`에는 두 커밋·계약 SHA-256·변경 파일·필수 검사·실행 argv·종료값·출력 끝부분·미해결 오류가 남는다. 코드가 바뀌면 새 HEAD로 다시 검증한다. 실제 렌더링 증거와 사람의 결정은 별도 첨부한다.

## 제품 규칙과 공용 검사

공용 검사는 계약 구조, 범위, 필수 검사 실행 여부를 판정한다. 제품별 경로 금지 규칙은 별도로 적용한다. `draft`는 참고만, `approved`는 위반 경고, `enforced`의 `MUST`만 차단한다. `SHOULD`는 강제 상태에서도 경고다. `approvedBy`, `enforcedBy`는 서로 다른 결정의 기록이며 같은 저장소 책임자가 맡을 수 있다. 문자열이 신원을 증명하지 않는다. 제품 도입 시 CI에서 신뢰할 BASE와 CLI 버전을 지정하고, 계약·검사 코드·CI 파일은 보호 브랜치의 별도 검토 대상으로 둔다. 이 패키지가 호스팅 서비스 권한이나 병합 정책을 바꾸지는 않는다.

## 신뢰와 적용 범위

**worktree는 샌드박스가 아니다.** 제품 명령은 현재 계정 권한으로 실행된다. 신뢰하지 않는 PR은 비밀·배포 권한·쓰기 토큰 없는 격리 러너에서만 실행한다. Git 추적 파일만 새 worktree에 들어가므로 제품 의존성도 러너가 제공해야 한다. 텍스트 근거, 승인자의 실제 신원, 사용성, Figma 유사도, 테스트 자체의 충분성은 자동 인증하지 않는다. 제품 검사를 변경 가능한 영역에 넣으면 결과의 신뢰가 떨어진다. 이 도구는 검증 결과를 제공할 뿐 PR 게시·병합·배포는 하지 않는다.
