[![화면결 · 디자인 시스템 하네스 — 알라딘 전자책 상세와 서울자전거 따릉이 안전 수칙](https://gyol.ethansup.net/og/home.jpg?v=20270101-replay)](https://gyol.ethansup.net/)

# 화면결 · Gyol

화면결은 기존 웹 화면의 동작을 분석해 재사용할 컴포넌트와 사용 코드를 제안하는 **Codex·Claude Code 플러그인**입니다.

[시작하기](#시작하기) · [전체 과정](#화면결의-작동-과정) · [알라딘 적용 예시](#알라딘-적용-예시) · [공개 사례](https://gyol.ethansup.net/) · [로드맵](docs/roadmap.md)

**하네스의 목표**는 팀이 한 번 짚은 문제를 다음 작업에서는 에이전트가 먼저 찾아 고칠 수 있게 하는 것입니다.

**지금은** 단위 환산과 오류 복구, 숫자 합계, 항목 선택·해제에 따른 개수와 안내를 자동으로 대조합니다. 웹 주소와 확인할 동작을 알려 주면 에이전트가 원본을 조작해 검사 기록과 컴포넌트를 만듭니다. 이후에는 원본을 다시 열지 않고도 같은 검사를 실행할 수 있습니다.

## 화면결의 작동 과정

<picture>
  <source media="(max-width: 639px), (min-width: 768px) and (max-width: 919px)" srcset="docs/harness-flow-mobile.svg">
  <source media="(max-width: 1279px)" srcset="docs/harness-flow-paired.svg">
  <img src="docs/harness-flow.svg" width="100%" alt="서비스 목표와 과업을 정한 뒤 원본의 조작 순서, 값, 오류와 초점을 기록합니다. 사용처와 반례를 대조해 공통 동작과 화면별 규칙을 나눕니다. 새 설계안에서 같은 검사를 실행하고 유지한 동작과 의도한 개선을 구분합니다. 불일치하면 수정 후 재검사하고, 미확인이면 원본에서 근거를 보완합니다.">
</picture>

**그림 1. 전체 과정**　실선은 작업 순서입니다. 점선은 **불일치**와 **미확인**의 차이를 보여 줍니다. 값이 달랐다면 처음 어긋난 단계부터 설계안을 고칩니다. 입력란이 가려져 조작하지 못했다면 오류로 단정하지 않고 원본을 다시 확인합니다.

### 알라딘 적용 예시

<picture>
  <source media="(max-width: 639px), (min-width: 768px) and (max-width: 919px)" srcset="docs/workflow-mobile.svg">
  <source media="(max-width: 1279px)" srcset="docs/workflow-paired.svg">
  <img src="docs/workflow.svg" width="100%" alt="알라딘 전자책 상세 원본에서 떨어져 있던 가격과 선택지를 설계안에서 한곳에 모았습니다. 90일 대여, 구매, 다시 대여를 고르면 상품금액과 버튼이 10,000원 바로대여, 18,000원 바로구매, 10,000원 바로대여로 함께 바뀝니다. 불일치는 수정 후 재검사하고, 근거가 부족하면 원본을 다시 확인합니다.">
</picture>

**그림 2. 알라딘 『듄』 전자책 상세**　[원본과 화면결의 시안](https://gyol.ethansup.net/?case=aladin&view=compare)을 간추린 그림입니다. 구매를 선택했을 때 버튼만 `바로구매`로 바뀌고 상품금액이 대여료인 `10,000원`으로 남으면 검사에 실패합니다.

검토 보드에서 **유지한 동작**과 **바꾼 동작**을 근거와 함께 확인할 수 있습니다. 검사할 수 없었던 경우는 불일치와 구분합니다. 실제 제품에 어떤 변경을 적용할지는 팀이 결정합니다.

### 같은 과업, 여섯 가지 설계

Fable 5.2, Opus 5.6, Astra 6.3, Sol 6.2, Neon, Helium이 서비스마다 같은 원본 두 장과 데이터로 **처음부터 따로 설계**했습니다. 이전 시안이나 다른 모델의 코드는 제공하지 않았습니다. 사이트의 머리글과 메뉴는 공통으로 두고, 본문과 컴포넌트를 비교합니다.

| 사용처 | 함께 쓰는 부품 | 화면에 남긴 규칙 |
| --- | --- | --- |
| [알라딘 · 도서 목록과 전자책 상세](https://gyol.ethansup.net/components/aladin#price) | 정가와 판매가를 대조하는 가격 표시 | 90일 대여료는 구매가의 할인이 아닙니다. 카드 혜택가도 주문 금액에서 빼지 않습니다. |
| [따릉이 · 추가요금 결제와 안전 수칙](https://gyol.ethansup.net/components/bikeseoul#imageGallery) | 그림·설명·현재 순서를 함께 바꾸는 갤러리 | 안전 수칙은 마지막에서 처음으로 돌아가지만 결제 절차는 마지막에서 멈춥니다. |
| [KAMIS · 주간 가격과 유통비용](https://gyol.ethansup.net/components/kamis#comparisonTable) | 행과 열의 기준을 유지하는 비교표 | 지역 변경은 즉시 적용합니다. 품목을 바꾸면 검색을 누르기 전까지 직전 조사 결과를 유지합니다. |

**첫 시도와 공개본을 구분합니다.** [도서 네 권을 모두 고른 뒤 『싯다르타』만 해제](https://gyol.ethansup.net/?case=books&view=proof)하면 3권에 58,950원입니다. 같은 자리에서 Space를 다시 누르면 4권에 66,150원으로 돌아와야 합니다. 금액이 달랐던 경우와 조작을 끝내지 못한 경우를 구분하고, 같은 순서로 다시 검사합니다.

**‘이전 시안’은 당시 설계를 그대로 둔 사례입니다.** 설계할 때 사용한 플러그인 버전과 나중에 동작을 재검사한 버전을 따로 표시합니다. 설계 버전은 기록이 있을 때만 표시합니다. [신청한 사이트의 최근 분석](https://gyol.ethansup.net/#reports)은 원본에서 관찰한 결과이며, 시안을 새로 만들었다는 뜻은 아닙니다.

[모델별 시안](https://gyol.ethansup.net/#designs) · [조작과 검사 결과](https://gyol.ethansup.net/#rechecks) · [참고한 하네스와 감사의 말](docs/roadmap.md#참고한-하네스와-감사의-말)

## 시작하기

로컬에서 실행하려면 **Node.js 22.18 이상**이 필요합니다. 사용하는 에이전트에 맞는 설치 명령을 터미널에서 한 번 실행하세요. 이후에는 채팅으로 요청하면 됩니다.

### Codex

```sh
codex plugin marketplace add SimYunSup/hwamyeon-gyeol
codex plugin add gyol@hwamyeon-gyeol
```

### Claude Code

```sh
claude plugin install gyol --marketplace SimYunSup/hwamyeon-gyeol
```

<details>
<summary>플러그인 메뉴로 설치하기 · 다른 에이전트에서 사용하기</summary>

플러그인 메뉴에서 저장소를 추가할 수 있다면 `SimYunSup/hwamyeon-gyeol`을 마켓플레이스로 등록하고 `gyol`을 설치하세요. Claude Code 대화창에서는 `/plugin install gyol --marketplace SimYunSup/hwamyeon-gyeol`로도 설치할 수 있습니다.

다른 [Agent Plugins](https://agent-plugins.org/specification) 호환 에이전트에서는 [plugin.json](plugin.json)이 있는 저장소 전체를 플러그인으로 불러오세요. [스킬](skills/design-change/SKILL.md)만 복사하면 브라우저를 조작하는 코드가 빠집니다.

[Codex 설치 안내](https://developers.openai.com/plugins/build/plugins#add-a-marketplace-from-the-cli) · [Claude Code 설치 안내](https://code.claude.com/docs/en/plugins/install#add-and-install-from-your-shell)

</details>

## 처음 써 보기

설치 없이 [알라딘 전자책 시안](https://gyol.ethansup.net/#astra)에서 **90일 대여 → 구매 → 90일 대여** 순으로 선택해 보세요. 상품금액과 주문 버튼이 함께 바뀌고, 카드 혜택가는 상품금액과 구분됩니다. 실제 주문은 발생하지 않습니다.

플러그인을 설치했다면 새 대화에서 아래처럼 요청하세요.

```text
화면결로 알라딘 전자책 시안을 확인해 줘.
https://gyol.ethansup.net/#astra
90일 대여 → 구매 → 90일 대여로 바꿔 봐.
상품금액과 주문 버튼 문구가 함께 바뀌어?
주문은 하지 말고 원본과의 차이도 알려 줘.
```

[저장한 기록으로 다시 검사](docs/cli.md#task-checks)하려면 “화면결의 탐방 준비 예제로 인원 합계와 준비물 선택·해제를 검사한 뒤, 원본을 다시 열지 말고 저장한 기록으로 한 번 더 확인해 줘”라고 요청하세요. 이 예제는 오프라인에서 실행됩니다. 처음에는 필요한 패키지와 Chromium을 설치해도 되는지 물을 수 있습니다.

## 검토 보드 예시

아래는 여러 프로젝트를 고르는 화면입니다. 카드 안쪽 어디를 눌러도 체크 표시가 바뀌는 동작은 **카드형 체크박스**에 넣고, 프로젝트를 몇 개까지 고를 수 있는지는 **각 화면**에서 정하도록 했습니다.

![화면결 보드에서 프로젝트 카드를 여러 개 선택하고 오른쪽에서 사용 코드를 확인하는 모습](docs/review-preview.png)

## 이런 요청도 해 보세요

조사할 수 있는 공개 웹사이트가 있다면 **주소와 확인할 동작**을 함께 알려 주세요. 동의 창 등에 가려진 입력은 조작하지 않고 확인하지 못한 이유를 표시합니다.

| 하고 싶은 일 | 에이전트에게 보낼 요청 |
| --- | --- |
| [공통 컴포넌트 찾기](https://gyol.ethansup.net/components/aladin#price) | “목록과 상세 화면에서 가격을 표시하는 부분을 비교해 줘. 함께 쓸 수 있는 코드와 각 화면에서 따로 정해야 할 규칙을 나눠 줘.” |
| [입력 오류와 복구](docs/cli.md#unit-recovery) | “오프라인 단위 변환 예제에서 범위를 벗어난 값을 넣었다가 고쳐 봐. 이전 결과가 새 결과처럼 보이지 않는지 확인해 줘.” |
| [키보드 조작 확인](docs/cli.md#standards) | “마우스 없이 입력 오류를 고쳐 봐. 어느 칸이 잘못됐는지 알 수 있는지, 수정한 뒤 초점이 어디에 있는지 알려 줘.” |
| [예제로 오류 찾기](docs/cli.md#behavior) | “사이트를 열지 말고 복사 예제로 보여 줘. 복사 권한을 거절했을 때 잠깐이라도 ‘복사 완료’가 뜨는지 확인해 줘.” |
| 저장한 결과 다시 보기 | “원본 사이트를 다시 열지 말고 저장한 기록으로 검토해 줘. 기록만으로 확인할 수 없는 동작은 따로 알려 줘.” |

## 컴포넌트에 의견 남기기

1. **“화면결 컴포넌트 검토 열어 줘”**라고 요청하세요. [로컬 검토 페이지](http://127.0.0.1:43812/)에서 비율 잠금, 선택 카드, 대화상자 등 11개 예시를 직접 써 볼 수 있습니다.
2. **이대로 유지 / 수정 필요 / 판단 보류** 중 하나를 고르고, 필요하면 메모를 남기세요. 판단과 메모는 현재 브라우저에만 저장됩니다.
3. 검토를 마치면 **“화면결 판단 읽어”**라고 요청하세요. 에이전트는 이 요청을 받았을 때만 같은 브라우저에서 기록을 읽습니다. 수정 후에는 [같은 동작을 다시 시험해](docs/cli.md#component-loop) 요청한 부분만 바뀌었는지 확인합니다.

## 공개 화면을 조사할 때

조사할 권한이 있는 공개 페이지에서만 사용하세요. 에이전트는 페이지를 불러온 뒤 네트워크를 끊고 입력을 바꿔 봅니다. 로그인 정보나 개인정보가 포함된 화면은 사용하지 말고, 원본 이미지나 문구가 담긴 결과는 로컬에 보관하세요.

[공개 사례](https://gyol.ethansup.net/)는 화면결의 제안이며 해당 서비스의 공식 디자인 시스템이 아닙니다. 어떤 컴포넌트를 실제로 함께 쓸지는 팀에서 결정합니다.

## 더 알아보기

- **설계와 검토** · [컴포넌트 설계 기준](skills/design-change/references/component-criteria.md) · [원본 검수](docs/cli.md#feedback)
- **개발과 재현** · [개발 환경](docs/cli.md#checks) · [내부 실행기와 결과 파일](docs/cli.md) · [기본 컴포넌트](system/) · [화면 관찰](src/screen/) · [공개 사례 웹](web/)

소스 코드는 [Apache License 2.0](LICENSE)을 따릅니다. 외부 서비스의 화면·로고·사진·글꼴과 제3자 의존성에는 각 권리자의 이용 조건이 적용됩니다.
