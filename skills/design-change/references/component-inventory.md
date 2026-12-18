# 기본 컴포넌트 조사 목록

[KRDS 컴포넌트 소개](https://www.krds.go.kr/html/site/component/component_summary.html)에서 확인한 상세 링크를 문서 번호별로 정리했다. 목록은 누락 방지용이며, 해당 제품의 구현 현황이나 채택 의무를 뜻하지 않는다. 분류명과 부품 명칭만 참고하고 색상·치수·사용 정책은 대상 제품에서 확인한다.

## 화면결의 조사 순서

**무엇을 바꾸며, 무엇을 놓치면 안 되는가?** [작업 중인 화면](system-review.md#작업-중인-화면)에서 먼저 확인한다. 13개 역을 13개 버튼으로만 수집하면 구간과 환승 관계가 사라진다. 경로와 각 지점을 데이터로 식별할 수 있는 노선도는 경로 표시와 선택을 한 역할로 관찰하되, 역 선택 목록·검색·운임·열차시각·역사 이미지까지 합치지 않는다. 지점이 없는 래스터 이미지나 서로 독립된 바로가기 목록은 노선도가 아니다.

원본 조각을 분류한 뒤 [UX 근거 대조](system-review.md#ux-근거-대조)로 배치를 결정한다. 원본의 모든 카드·묶음을 그대로 다시 만들지 않는다. 한 화면에서 함께 읽어야 하는 값과 서로 독립된 작업을 구분하고, 기존 구조를 유지하는 안과 바꾸는 안을 실제 입력으로 검증한다.

[컴포넌트와 패턴 판정 기준](component-criteria.md)에서 재사용·변형·조합·신규 추출 중 무엇이 적합한지 확인한다. 하단의 분류표는 관찰한 역할에 이름을 붙일 때 참고한다. 화면의 한 구역이나 전체 과업을 부품 하나로 등록하지 않는다.

먼저 [이 서비스의 디자인 시스템이 해결할 문제](system-review.md)를 한 가지로 정한다. 라우터·사이트맵·메뉴·하위 링크와 실제 동적 경로를 대조해 화면별 과업과 상태(예외·빈 결과·오류·모달·필터·권한 포함)를 먼저 목록화한다. 접근하지 못한 항목과 제한 사유를 남겨 재검토한다. 관찰한 전체에서 토큰·부품·변형·단일 용례·반례를 찾고 각 화면에 남길 정책을 구분한다. 실제 관찰한 독립 사용처 최소 두 곳에서 같은 구현을 검증한 뒤에만 공용으로 판정한다. 사례집에 선별한 과업 수로 조사 범위를 줄이지 않는다. 목적에 직접 관련되지 않는 원본 기능도 없애지 않는다.

**공통 컴포넌트 중 해당 서비스에서 실제 사용 사례가 확인된 것만 디자인 시스템에 포함한다. 사례가 없으면 만들지 않아도 된다.** 한 화면에서만 확인돼도 목록에 남기되 공용 구현으로 확정하지 않는다. 각 부품에 출처 화면을 연결하고, 사례가 없는 부품은 생성·검증 대상에서 제외한다.

**하나의 역할과 동작 단위로 나눈다.** ‘보고싶어·예매·공유’처럼 독립된 동작은 한 줄로 반복되더라도 별도 액션 묶음으로 만들지 않는다. 버튼·링크의 용례로 기록하고 화면이나 카드 안에서 조합한다. 탭, 단일 선택, 캐러셀처럼 같은 선택값이나 표시 위치를 함께 제어할 때만 하나의 조작 부품으로 다룬다. 카드와 캐러셀 예시는 원본에서 각 역할에 쓰인 자료를 구별하고 같은 예시를 중복 등록하지 않는다.

1. **버튼 · 링크 · 배지**부터 찾는다. 구매, 취소, 닫기는 버튼의 용례다. 문구가 같아도 목적지로 이동하면 링크다. 배지는 읽기 전용이다. 색상뿐 아니라 크기, 강조, 아이콘, 긴 문구, 비활성, 키보드 초점을 대조한다. 배지에 조작 상태를 만들지 않는다.
   모든 화면과 대화상자·메뉴에서 확인한 글자·아이콘 버튼을 상태별로 모은다. 복사·공유·플로팅 버튼은 별도 부품이 아니다. 같은 형태가 행마다 반복되면 실제 용례 하나로 보여 주고, 각 형태의 크기는 제안 규격 xs·sm·md·lg·xl로 전환해 확인한다. 원본 크기와 제안 규격을 구분한다. 한 가지 모양만 있으면 모양 선택기를 만들지 않는다. ‘전체·자연·역사·문화·공원’처럼 한 분류만 활성화해 같은 목록을 바꾸면 칩이 아니라 단일 선택 버튼 그룹이다. 아이콘은 버튼 중심에 맞추고 배지는 내용 너비를 유지한다.
   단순한 목적지 나열과 아이콘 링크는 링크의 용례다. 하위 목록 열기·닫기, 초점 복귀 등 탐색 자체의 동작이 있는 경우에만 내비게이션으로 구분한다. 시안마다 포함·제외 이유를 남긴다. 로고·출처명, 색인 제목, 소셜 아이콘 나열은 원래 화면에만 둔다.
2. **텍스트 입력 · 텍스트 영역 · 체크박스 · 라디오 · 셀렉트 · 스위치 · 태그**를 찾는다. 단일·복수 선택, 해제, 입력 오류와 읽기 전용을 구분한다. 빈 값·값 있음·오류 등 해당 상태만 제시한다.
   체크 카드 후보는 본문을 누른 결과와 체크박스에서 Space를 누른 결과를 대조한다. 둘 다 같은 항목을 선택·해제하고 다른 선택은 유지되어야 한다. 미리 듣기 등 독립 동작을 누를 때에는 선택이 바뀌지 않아야 한다.
3. **페이지네이션 · 툴팁 · 피드백** 등 반복되는 상호작용을 찾는다. 관련 기본 부품으로 조합 가능한지 먼저 확인한다.
4. **로고·표식·이미지·아이콘**도 조사한다. 배경 이미지, 스프라이트, 반복되는 채움·빈 그림을 확인하고, 표시값·단위·척도와 실제 자산 출처를 적는다. 난이도 표시를 평가 입력으로 바꾸거나 제품 고유 그림을 기본 별 문자로 대체하지 않는다.
   포스터·표지·좌석 배치도 등 그림 한 장은 원래 사용처에 대체 텍스트와 함께 남긴다. 별도 대체 표도 유지한다. 범용 `Image` 항목으로 모으거나 도해·차트·좌석 선택기로 바꾸지 않는다. 인물 식별은 `Avatar`, 구역별 선택과 조회는 `RegionMap`, 연결된 역과 구간은 `RouteMap`으로 구별한다. 구역 이름과 실제 클릭 영역이 일치하는지, 목록에서 고른 값과 조회에 적용한 값이 언제 바뀌는지 확인한다.
   **가격**은 기본가·정가 판매·즉시 할인·기간 대여 등 확인한 변형을 비교한다. 동일 상품·판본·수량의 정가와 판매가로 절약액과 할인율을 함께 계산한다. 가격이 같거나 정가가 없으면 취소선과 할인 표기를 생략한다. 카드 혜택가, 적립금과 최대 할인쿠폰은 현재 가격과 구분한다.
5. **서비스 특화 표시**를 찾는다. 카드 속 점수 막대, 대화상자 속 투표 분포, 시간대별 상태 이력도 개별 의미가 있다. 무엇을 한 칸으로 세는지, 단위·범위·예외·빈 상태와 범례를 확인한다. 막대와 그 위에 뜨는 툴팁은 다른 역할이다. 반대로 같은 모양의 장식이나 독립 버튼 모음을 데이터 시각화로 추측하지 않는다.
구조의 크기나 단계 대신 쓰임새로 분류한다. 원본에서 확인한 변형만 보여 주고, 화면·수집 시점·원본 이미지 유무를 구분한다. 단순한 날짜 열과 달력, 장식용 아이콘과 실제 차트, 독립된 동작과 같은 선택값을 바꾸는 버튼을 구별한다.
6. 서비스별로 원본 위치 → 부품 → 실행 예시 → 사용하는 화면을 대조한다. 설치된 라이브러리의 모든 항목을 제품의 현행 목록으로 간주하지 않는다. 전체 화면에는 공통 부품을 조합하고 서비스 데이터와 자산만 주입한다. 반복이 적은 요소도 생략하지 말고 별도 범위로 표시한다.
   [경계가 모호한 항목](component-criteria.md#경계가-모호할-때)은 가장 가까운 다른 역할과 실제 차이를 한두 문장으로 명시한다. 포함뿐 아니라 통합·분리·제외도 해당한다. 적용된 모델의 예시와 근거를 직접 연결하고 검색과 탭 전환 뒤에도 같은 근거가 보이는지 확인한다.
7. 서로 다른 예시에서 반복되는 값을 모아 공통 토큰에만 계열별 12단계를 표시한다. 실측과 생성한 단계를 구분한다. 부품별 사용 토큰이나 원시 CSS 나열은 넣지 않는다. 공통 토큰·버튼 변형·결정 배경은 접지 않는다. 항상 펼쳐 두고 바로가기를 제공하거나 별도 페이지로 연결한다. 원본 서비스의 접이식 부품 예시는 유지한다. 이견이 있거나 되돌리기 어려운 선택은 ‘결정 배경’에 근거와 대안, 비용, 결과, 재검토 조건을 남긴다.
8. 여러 모델로 진행한 서비스라면 각 모델이 실제로 구현한 모든 화면을 따로 대조한다. 모델 탭으로 전환할 때 부품과 변형, 공통 토큰, 연결된 화면이 모두 해당 모델의 구현과 일치해야 한다. 링크로 바로 들어가거나 뒤로 이동해도 같은 탭이 선택되어야 한다.

각 항목은 관찰됨(원본 위치) / 제안(목적) / 미관찰 / 해당 없음으로 구분한다. 기본 부품은 호출자가 하나여도 조사 목록에 남긴다. 소비처가 없어도 임의로 만들어 넣으라는 뜻은 아니다. 직접 구현한 기본형·상태와 실제 공통 사용을 별도로 기록한다.

## 공식 세부 문서

### 탐색

- [건너뛰기 링크 Skip link](https://www.krds.go.kr/html/site/component/component_03_01.html)
- [메인 메뉴 Main menu](https://www.krds.go.kr/html/site/component/component_03_02.html)
- [브레드크럼 Breadcrumb](https://www.krds.go.kr/html/site/component/component_03_03.html)
- [사이드 메뉴 Side navigation](https://www.krds.go.kr/html/site/component/component_03_04.html)
- [콘텐츠 내 탐색 In-page navigation](https://www.krds.go.kr/html/site/component/component_03_05.html)
- [페이지네이션 Pagination](https://www.krds.go.kr/html/site/component/component_03_06.html)

### 상태 표시

- [배지 Badge](https://www.krds.go.kr/html/site/component/component_04_06.html)

### 액션

- [링크 Link](https://www.krds.go.kr/html/site/component/component_05_01.html)
- [버튼 Button](https://www.krds.go.kr/html/site/component/component_05_02.html)
- [플로팅 버튼 FAB](https://www.krds.go.kr/html/site/component/component_05_03.html)

### 선택

- [라디오 버튼 Radio button](https://www.krds.go.kr/html/site/component/component_06_01.html)
- [체크박스 Checkbox](https://www.krds.go.kr/html/site/component/component_06_02.html)
- [셀렉트 Select](https://www.krds.go.kr/html/site/component/component_06_03.html)
- [태그 Tag](https://www.krds.go.kr/html/site/component/component_06_04.html)
- [토글 스위치 Toggle switch](https://www.krds.go.kr/html/site/component/component_06_07.html)

### 피드백

- [단계 표시기 Step indicator](https://www.krds.go.kr/html/site/component/component_07_01.html)
- [스피너 Spinner](https://www.krds.go.kr/html/site/component/component_07_02.html)

### 도움

- [도움 패널 Help panel](https://www.krds.go.kr/html/site/component/component_08_01.html)
- [따라하기 패널 Tutorial panel](https://www.krds.go.kr/html/site/component/component_08_02.html)
- [맥락적 도움말 Contextual help](https://www.krds.go.kr/html/site/component/component_08_03.html)
- [코치마크 Coach mark](https://www.krds.go.kr/html/site/component/component_08_04.html)
- [툴팁 Tooltip](https://www.krds.go.kr/html/site/component/component_08_05.html)
- [음성지원 TTS](https://www.krds.go.kr/html/site/component/component_08_06.html)

### 입력

- [날짜 입력 필드 Date input](https://www.krds.go.kr/html/site/component/component_09_01.html)
- [텍스트 영역 (Textarea) Textarea](https://www.krds.go.kr/html/site/component/component_09_02.html)
- [텍스트 입력 필드 Text input](https://www.krds.go.kr/html/site/component/component_09_03.html)
- [파일 업로드 File upload](https://www.krds.go.kr/html/site/component/component_09_04.html)

### 설정

- [언어 변경 Language switcher](https://www.krds.go.kr/html/site/component/component_10_01.html)
- [화면 크기 조정 Resize](https://www.krds.go.kr/html/site/component/component_10_02.html)

### 콘텐츠

- [접근 가능한 미디어 Accessible multimedia](https://www.krds.go.kr/html/site/component/component_11_01.html)
- [숨긴 콘텐츠 Visually hidden](https://www.krds.go.kr/html/site/component/component_11_02.html)

### 모바일

- [범위슬라이드 Range slider](https://www.krds.go.kr/html/site/component/component_12_01.html)
- [뒤로가기 버튼 Back button](https://www.krds.go.kr/html/site/component/component_12_02.html)
- [바텀시트 Bottom sheet](https://www.krds.go.kr/html/site/component/component_12_03.html)
- [수량 토글 Quantity toggle](https://www.krds.go.kr/html/site/component/component_12_04.html)
- [토스트 Toast](https://www.krds.go.kr/html/site/component/component_12_05.html)
- [스낵바 Snackbar](https://www.krds.go.kr/html/site/component/component_12_06.html)
- [탭바 Tab bars](https://www.krds.go.kr/html/site/component/component_12_07.html)
- [스플래시 스크린 Splash screen](https://www.krds.go.kr/html/site/component/component_12_08.html)
