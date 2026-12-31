[![화면결 · 디자인 시스템 하네스 — 알라딘 전자책 상세와 KBO 구단 소개 화면](https://gyol.ethansup.net/og/home.jpg)](https://gyol.ethansup.net/)

# 화면결 · Gyol

화면결은 기존 웹사이트의 동작을 분석해 재사용할 컴포넌트와 사용 코드를 제안하는 **Codex·Claude Code 플러그인**입니다.

[시작하기](#시작하기) · [설치 없이 사례 둘러보기](https://gyol.ethansup.net/) · [2027년 1분기 로드맵](docs/roadmap.md)

웹 주소와 확인할 동작을 알려 주세요. 에이전트가 브라우저에서 직접 조작한 뒤, 내 컴퓨터에 검토 보드를 만듭니다. 보드에서 컴포넌트를 써 보면서 코드와 설계 이유를 함께 확인할 수 있습니다.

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

설치 후 새 대화에 아래 요청을 붙여 넣으세요. 처음에는 에이전트가 필요한 패키지와 Chromium을 설치해도 되는지 물을 수 있습니다. 별도 서버나 추가 모델 API 키는 필요하지 않습니다.

```text
화면결로 이 온도 변환기를 살펴봐 줘.
https://www.w3schools.com/howto/howto_js_temperature_converter.asp

섭씨 칸에 25를 넣었다가 지우면 화씨와 켈빈 칸은 어떻게 바뀌어?
직접 값을 바꿔 볼 수 있는 컴포넌트를 만들고 원본과 결과를 비교해 줘.
```

보드가 열리면 섭씨 칸에 `25`를 입력해 보세요. 원본과 같다면 화씨는 `77.00`, 켈빈은 `298.15`로 바뀝니다. 섭씨 값을 지우면 나머지 두 칸도 비워집니다.

세 칸이 함께 바뀌어도 계산은 틀릴 수 있습니다. 화면결은 다른 값으로도 [환산 결과와 소수점 아래 자릿수](docs/cli.md#unit-conversion)가 일치할 때만 계산식을 코드에 넣습니다. 확인할 수 없다면 제품의 계산 함수를 어디에 연결할지 보여 줍니다.

## 검토 보드 예시

아래는 여러 프로젝트를 고르는 화면입니다. 카드 안쪽 어디를 눌러도 체크 표시가 바뀌는 동작은 **카드형 체크박스**에 넣고, 프로젝트를 몇 개까지 고를 수 있는지는 **각 화면**에서 정하도록 했습니다.

![화면결 보드에서 프로젝트 카드를 여러 개 선택하고 오른쪽에서 사용 코드를 확인하는 모습](docs/review-preview.png)

## 이런 요청도 해 보세요

| 하고 싶은 일 | 에이전트에게 보낼 요청 |
| --- | --- |
| 공통 컴포넌트 찾기 | “목록과 상세 화면에서 가격을 표시하는 부분을 비교해 줘. 함께 쓸 수 있는 코드와 각 화면에서 따로 정해야 할 규칙을 나눠 줘.” |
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

- **설계와 검토** · [컴포넌트 설계 기준](skills/design-change/references/component-criteria.md) · [검토 흐름 한눈에 보기](docs/workflow.svg) · [원본 검수](docs/cli.md#feedback)
- **개발과 재현** · [개발 환경](docs/cli.md#checks) · [내부 실행기와 결과 파일](docs/cli.md) · [기본 컴포넌트](system/) · [화면 관찰](src/screen/) · [공개 사례 웹](web/)

소스 코드는 [Apache License 2.0](LICENSE)을 따릅니다. 외부 서비스의 화면·로고·사진·글꼴과 제3자 의존성에는 각 권리자의 이용 조건이 적용됩니다.
