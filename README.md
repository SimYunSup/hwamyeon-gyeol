# 화면결 · Gyol

화면결은 여러 화면을 조사해 **실제로 조작할 수 있는 컴포넌트와 사용 코드, 설계 근거**를 연결합니다. 같은 화면에서 Props를 확인하고, 어떤 동작을 컴포넌트에 넣고 어떤 규칙을 서비스에 남겼는지 원본과 대조합니다.

[로컬에서 시작하기](#quickstart) · [하네스 구조](#structure) · [참고 연구](#research) · [실측 결과](#measurements) · [CLI 안내](docs/cli.md) · [사례 웹](https://gyol.ethansup.net/)

## 컴포넌트와 사용 근거

![화면결 컴포넌트 보드. 카드형 입력을 조작하고 같은 화면에서 사용 코드와 Props를 확인합니다.](docs/review-preview.png)

| 확인할 것 | 어디서 보나요? |
| --- | --- |
| 어떤 경로를 방문했고 어디까지 확인했나? | **관찰 범위**에서 중복·미수집 경로와 대화상자나 양식의 한 단계만 본 화면을 확인합니다. |
| 어떤 컴포넌트를 어떻게 쓰나? | **컴포넌트**에서 동작과 사용 코드, Props의 타입·필수 여부·기본값·이벤트를 확인합니다. 실제 구현을 연결하지 못한 항목은 **원본 표본**에만 남깁니다. |
| 왜 이렇게 나눴나? | **이렇게 나눈 이유**에서 컴포넌트와 화면이 맡는 일을 구분합니다. **사용 근거**에서 각 화면의 원본을 엽니다. |
| 어떤 근거로 설계를 바꿀까? | **UX 근거**에서 관찰한 구성과 관련된 연구를 읽고 해당 위치로 돌아가 검증합니다. |
| 과업이 끝까지 이어졌나? | 관련 동작 기록이 있으면 **전체 과정 보기**에서 [단계별 조작·결과와 원본](docs/cli.md#과업을-처음부터-끝까지-보기)을 대조합니다. |
| 무엇을 공통으로 쓸까? | **승인 관리**에서 실제 사용처와 반례를 대조합니다. 구현 예시를 조작하는 것만으로 승인되지 않습니다. 결정은 `review.json`에, 승인한 스타일만 `approved.css`에 남습니다. |

## 설계 원칙

- **서비스 전체를 먼저 봅니다.** 라우터·사이트맵·메뉴·테스트에서 화면과 상태를 목록화하고 실제 수집 결과와 대조합니다. 링크로 갈 수 없거나 일부만 보인 화면은 확인한 범위까지만 기록합니다.
- **발견과 추출을 구분합니다.** 요청에 없던 역할도 찾되, 기본 요소로 의미와 동작을 보존할 수 있으면 그대로 씁니다. 데이터에 따라 바뀌는 문구와 업무 규칙은 화면이 맡습니다.
- **같이 바뀌어야 하는 부분만 묶습니다.** 외형과 조작을 따로 판단합니다. 한 화면에만 있어도 고유한 표시나 동작이 필요하면 그 화면의 후보로 남깁니다.
- **공용화는 실제 사용처로 검증합니다.** 같은 구현·버전을 쓰는 독립 호출부 두 곳 이상에서 필수 상태와 반례를 확인합니다. 반복 항목, 화면 폭 차이, 한 조작의 여러 상태는 별도 사용처가 아닙니다.

[설계 절차](skills/design-change/SKILL.md) · [컴포넌트 판정 기준](skills/design-change/references/component-criteria.md) · [조사 목록](skills/design-change/references/component-inventory.md) · [전체 화면 검토 기준](skills/design-change/references/system-review.md)

<a id="structure" name="structure"></a>
## 하네스 구조

화면을 수집하면 관찰한 역할에 맞는 [기본 구현](system/index.ts)을 보드에서 바로 써 볼 수 있습니다. 이는 원본 서비스의 소스 코드를 복원한 결과가 아닙니다. 놓친 관계가 있거나 판단이 갈릴 때만 `discover`로 [원본을 다시 확인합니다](docs/cli.md#feedback). 모델 없이도 검수할 수 있습니다.

![수집한 화면의 구성과 사용처를 검토하고 사람이 승인한 스타일만 내보냅니다. 선택 사항인 원본 검수에서는 직접 제공한 이미지도 쓸 수 있습니다. 사실과 판단을 나눠 기록하고, 독립 판정에서 발견한 누락과 이견은 원본에서 다시 확인한 뒤 검토에 반영합니다.](docs/workflow.svg)

| 경로 | 역할 |
| --- | --- |
| [`src/screen/`](src/screen) | [경로 탐색](src/screen/screen-survey.ts) · [화면 관찰](src/screen/observe-screen.ts) · [관계 탐색](src/screen/domain-discovery.ts) · [보드 생성](src/screen/screen-system.ts) |
| [`src/review/`](src/review) | [CLI](src/review/review.ts) · [검토 서버와 저장](src/review/review-server.ts) · [독립 판정 대조](src/review/domain-eval.ts) · [원본 검수](src/review/discovery-report.ts) |
| [`skills/design-change/`](skills/design-change) | 컴포넌트 설계 기준과 [독립 사용처 검사](skills/design-change/scripts/consumers.ts) |
| [`system/`](system) | [기본 컴포넌트](system/index.ts)와 [테마](system/theme.ts) |
| [`src/cli/`](src/cli) · [`src/audit/`](src/audit) · [`src/figma/`](src/figma) | 변경 범위 검증, 입력·대화상자 점검, Figma 대조 |
| [`web/`](web) | 분석 신청과 공개 기록, 별도로 구현한 사례와 컴포넌트 카탈로그 |

<a id="research" name="research"></a>
## 참고 연구와 적용 방식

**함께 읽어야 하는 요소를 꼭 하나의 컴포넌트로 만들 필요는 없습니다.** 이 경계를 검토할 때 참고한 연구입니다. arXiv 링크는 공개 원고로 연결됩니다.

- **후보 찾기** — [DesignEvo](https://arxiv.org/abs/2611.32020) (2026.11)는 DOM·좌표·스타일로 후보 영역을 좁히고, [GUIGroup](https://doi.org/10.1109/TSE.2026.3688725) (IEEE TSE, 2026.06)은 기능을 기준으로 요소를 묶습니다. 화면결은 원본에서 위치를 먼저 확인하고, 떨어져 있어도 함께 해석해야 하는 값과 조작을 연결합니다.
- **공용화 판단** — [ComUICoder](https://arxiv.org/abs/2602.19276) (2026.02)는 여러 페이지에서 비슷한 구조를 찾습니다. [Lamine·Cheng](https://doi.org/10.1007/s10664-022-10181-y) (2022)은 실제 제품에서 공통 요소를 뽑아내는 실무를 조사했습니다. 독립 사용처 두 곳 이상에서 동작과 반례를 확인하는 것은 **화면결이 정한 기준**입니다.
- **동작 확인** — [UI2App](https://arxiv.org/abs/2607.06306v2) (2026.07)에서는 외관을 잘 재현한 모델과 상호작용을 잘 구현한 모델이 달랐습니다. 화면결도 겉모양만으로 동작을 확정하지 않고 [조작 전후의 상태](docs/cli.md#review)를 별도로 대조합니다.
- **판정 대조** — [FigmaEval](https://arxiv.org/abs/2611.32321) (2026.11)은 요구사항을 고정하되 여러 설계 해법을 허용합니다. 화면결도 타당한 대안을 함께 기록합니다. [독립 판정](docs/cli.md#models)에서는 검토자의 결론을 가리고 사실만 제공해, 관계를 놓쳤는지 같은 관계를 다른 방식으로 나눴는지 구분합니다.

### 2026년 12월 연구를 적용한 검사

| 연구 | 화면결에서 확인하는 것 |
| --- | --- |
| [ClickWise](https://arxiv.org/abs/2612.11116) · 12.07 | **조작 제약**에서 다른 요소가 가로챈 위치, 일부만 닿는 위치, 비활성 상태와 포인터 제한을 구분합니다. |
| [GUI-TELL](https://arxiv.org/abs/2612.19140) · 12.07 | 아이콘만 눌러야 하는지, 글자나 여백을 눌러도 되는지 확인합니다. `CardCheckbox`와 `CardRadio`는 각각 여러 개와 한 개를 고르는 카드형 입력입니다. |
| [WebsiteBench](https://arxiv.org/abs/2612.39766) · 12.23 | [상태 유지 검사](docs/cli.md#retention)를 지정하면 이전 단계와 복귀 후의 값을 대조합니다. 값이 달라지거나 확인이 불가능하거나 중간 기록이 끊기면 승인을 보류합니다. |

기본 URL 조사는 클릭하지 않고 [현재 위치의 단서](docs/cli.md#actions)만 확인합니다. [입력 자동 검사](docs/cli.md#probe-inputs)를 선택하면 별도 브라우저에서 네트워크를 차단하고, 하네스가 입력을 찾아 직접 바꾼 뒤 원상복구까지 확인합니다. 논문의 모델이나 벤치마크 점수를 그대로 사용하지 않습니다.

<a id="measurements" name="measurements"></a>
## 하네스 실측

2026년 12월 30일, 같은 화면에 두 버전의 관찰기를 적용했습니다. 숫자는 **정확히 식별한 수 / 확인 대상 수**입니다. 모델 점수나 새 컴포넌트 수가 아닙니다.

| 검사 항목 | 초기 | 개선 |
| --- | ---: | ---: |
| [USWDS 표](https://designsystem.digital.gov/components/table/)의 본문 행 수가 원본과 일치 | 4/18 | 18/18 |
| USWDS에서 정렬 가능한 표를 일반 표와 구분 | 0/3 | 3/3 |
| CloudBro에서 체크박스 선택 수와 결과 안내를 연결 | 0/4 | 4/4 |
| CloudBro 양식에서 현재 단계와 전체 단계 수를 식별 | 0/6 | 6/6 |

CloudBro는 공개 사이트가 아니라 **로컬 개선판 20개 화면**을 1,365px와 390px에서 각각 조사했습니다. 두 폭의 결과가 같아 한 번만 집계했습니다. 단계 표시를 찾았다고 나머지 단계의 동작까지 확인한 것은 아닙니다.

<a id="quickstart" name="quickstart"></a>
## 로컬에서 시작하기

Node.js 22.18 이상과 npm이 필요합니다. 아래 주소를 조사 권한이 있는 공개 사이트로 바꾸세요.

```sh
git clone https://github.com/SimYunSup/hwamyeon-gyeol.git
cd hwamyeon-gyeol
npm ci
npx playwright install chromium --only-shell
node src/review/review.ts --url https://example.org/ --out out/site
```

브라우저에서 로컬 보드가 열립니다. **관찰 범위**에서 빠진 경로를 먼저 확인하세요. 종료는 `Ctrl+C`, 저장한 자료로 다시 열려면 `node src/review/review.ts out/site/screens.json --out out/site`를 실행합니다.

**입력의 실제 연동을 확인하려면** `npm run probe -- URL [URL ...]`에 검사할 공개 주소를 넣으세요. 주소마다 별도로 조사하고 `out/probe/index.html`에 결과와 컴포넌트 보드를 연결합니다. 선택자나 시나리오를 작성할 필요가 없습니다.

`out/`에는 원본 이미지와 문구가 들어갈 수 있습니다. 로컬에 보관하세요. 로컬 검토에는 공개 웹 계정이나 비공개 사례 저장소 권한이 필요하지 않습니다.

[수집 범위와 모바일 설정](docs/cli.md#collect) · [원본 검수와 피드백](docs/cli.md#feedback) · [모델별 판정 대조](docs/cli.md#models) · [검사와 빌드](docs/cli.md#checks)

<a id="web" name="web"></a>
## 사례 웹과 참고 자료

[사례 웹](https://gyol.ethansup.net/)은 로컬 검토와 별도로 운영합니다. 사례는 화면결이 만든 독립적인 제안이며 원본 서비스의 공식 디자인 시스템이 아닙니다. 로컬에서 승인한 결과는 자동으로 공개되지 않습니다.

- [사례 웹 운영과 자료 복원](docs/cli.md#web) · [공개 분석 기록](https://gyol.ethansup.net/#reports)
- [변경 범위 검증 실습](docs/EXAMPLE.md) · [동작 근거 형식](tests/fixtures/screen-evidence.ts) · [사용처 비교](src/cli/compare-consumers.ts)
- [입력 필드 검토](docs/field-audit.md) · [대화상자와 키보드 초점](docs/dialog-audit.md) · [부품별 검토 자료](skills/design-change/references/index.md)
- [DaleUI 검토 하네스](https://github.com/SimYunSup/daleui-review-harness)는 구현과 한국어 문서를 함께 검토하는 별도 프로젝트입니다.

## 라이선스

화면결의 소스 코드는 [Apache License 2.0](LICENSE)을 따릅니다. 제3자 의존성에는 각자의 라이선스가 적용되며, 사례에 등장하는 외부 서비스의 로고, 사진, 글꼴, 화면과 콘텐츠에는 각 권리자의 이용 조건이 적용됩니다.
