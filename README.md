[![화면결 · 디자인 시스템 하네스 — 알라딘 전자책 상세와 KBO 구단 소개 화면](https://gyol.ethansup.net/og/home.jpg)](https://gyol.ethansup.net/)

# 화면결 · Gyol

화면결은 기존 웹 화면의 동작을 분석해 재사용할 컴포넌트와 사용 코드를 제안하는 **Codex·Claude Code 플러그인**입니다.

[시작하기](#시작하기) · [작동 과정](#화면결의-작동-과정) · [공개 사례](https://gyol.ethansup.net/) · [2027년 1분기 로드맵](docs/roadmap.md)

**하네스의 목표**는 팀이 한 번 짚은 문제를 다음 작업에서는 에이전트가 먼저 찾아 고칠 수 있게 하는 것입니다.

**지금은** 단위 환산과 오류 복구, 숫자 합계, 항목 선택·해제에 따른 개수와 안내를 자동으로 대조합니다. 웹 주소와 확인할 동작을 알려 주면 에이전트가 원본을 조작해 검사 기록과 컴포넌트를 만듭니다. 이후에는 원본을 다시 열지 않고도 같은 검사를 실행할 수 있습니다.

## 화면결의 작동 과정

<picture>
  <source media="(max-width: 639px), (min-width: 768px) and (max-width: 919px)" srcset="docs/workflow-mobile.svg">
  <source media="(max-width: 1279px)" srcset="docs/workflow-paired.svg">
  <img src="docs/workflow.svg" width="100%" alt="알라딘 전자책 상세 원본에서 떨어져 있던 가격과 선택지를 설계안에서 한곳에 모았습니다. 90일 대여, 구매, 다시 대여를 고르면 상품금액과 버튼이 10,000원 바로대여, 18,000원 바로구매, 10,000원 바로대여로 함께 바뀝니다. 불일치는 수정 후 재검사하고, 근거가 부족하면 원본을 다시 확인합니다.">
</picture>

**그림 1. 알라딘 『듄』 전자책 상세**　[원본과 화면결의 시안](https://gyol.ethansup.net/?case=aladin&view=compare)을 간추린 그림입니다. 구매를 선택했을 때 버튼만 `바로구매`로 바뀌고 상품금액이 대여료인 `10,000원`으로 남으면 검사에 실패합니다.

검토 보드에서 **유지한 동작**과 **바꾼 동작**을 근거와 함께 확인할 수 있습니다. 검사할 수 없었던 경우는 불일치와 구분합니다. 실제 제품에 어떤 변경을 적용할지는 팀이 결정합니다.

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
