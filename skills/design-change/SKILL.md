---
name: design-change
description: Discover reusable UI patterns from product evidence, prioritize by user task impact, and verify region-scoped changes.
---

### Preserve the source inventory

**Include a common component in a service's design system only when a concrete use case is observed in that service.** One example is sufficient for inclusion, not proof of shared implementation. Without an example, omit the component: don't build a demo or require a check for it. A requested experiment belongs in a separately labeled proposal, never in the observed inventory.

**One responsibility per catalog entry.** Independently triggered actions such as save, book, and share are button or link uses, not a new component just because they share a row or recur on every card. Compose them in the consuming screen. Only group controls with a single interaction contract (e.g. tabs, a selection group, or a carousel). Do not repeat a card as a separate carousel example when the source has a distinct gallery.

- Build each service catalog from its observed screens, not a fixed list of examples with different colors. Trace every visible source component to a live example and its source screen. Include one-off and non-interactive parts; distinguish them from verified shared implementations.
- Limit each example to observed shapes, sizes, icons and states. Never offer a style picker for unobserved variants. Rounded category buttons that change a single active view are a selection group, not evidence for tags, chips or removable filters. Check icon centering at the rendered size.
- Record the original logo, rating glyph, scale, empty state, units, labels, and artwork. A generic star is not interchangeable with another symbol. Keep the original accessible meaning and use a configurable shared primitive for differences in assets or scale. Never substitute an invented mark when an asset is missing; identify the gap.
- Exercise at least two distinct tasks per service when available. Render each task with the same components as its catalog. A different item or viewport in the same template does not count as a second task. Before delivery reconcile missing and extra examples, visual identity, navigation and data against the source. Keep unobserved proposals out of the existing-component list.

### Select and review 화면결 cases

- Prefer independent services with their own interface. Skip large corporations and stock platform skins such as a default Discourse forum unless explicitly requested. Never automatically reject or publish submissions.
- Identify the original design intent first. Preserve purposeful whitespace, type, artwork and pacing. An editorial bookshop may need a visual display and a separate index; a timetable benefits from compact comparisons. Improve the actual task, not just colors or padding.
- Inventory the whole public page before rearranging it, including account tools, sub-services, related content, downloads and footer links. Keep those destinations reachable in the preview; moving an action below the fold is not permission to drop it. When an ad obscures a task, capture the unobscured region in an approved browser, review it for private content and state the scroll offset. Do not paint over the source.
- Keep examples in `web/cases/<site-name>/`. Use the real source and the running Lit preview at matching dimensions, state and content. Never substitute injected CSS on the original site for a screenshot of the proposed implementation. Label component-only comparisons. Update HTML measurements, rationale and images together.
- From `web/`, run `bun run build` then `bun run check:cases <site-name> ...` for new pairs. Review actual home thumbnails, catalogs and interactive previews on narrow and wide screens. Check broken media, contrast, icon alignment, duplicated examples, account tools, lower content, modal bounds and horizontal overflow. Feedback informs the next review; it does not change a shared rule by itself.

## Discover before specifying

Start with a user task, not a component name or a prewritten spec. Discovery does not require a design contract.

- **Product with legacy and newer UI:** trace the same task through existing routes, call sites and tests. Record what differs for the user. Inconsistent interaction alone can justify recommending convergence; the newer implementation is not automatically the target.
- **Library without a product:** pick a task in the target language. Search by task (`주소 검색 결과 선택` / `select a delivery address`), not just widget (`bottom sheet`); compare entry, selection and return rather than appearance.
- **Default to sources that need no account, API key or membership.** Start with local routes, stories, tests and issue reproductions. For external evidence, look for a public service flow or a first-party help page showing that flow (search the service domain for the task and `이용 방법`). Inspect the actual steps, not the search snippet. A versioned open-source implementation can explain behavior; a generic demo cannot prove adoption in a shipped service. A foreign-language example suggests alternatives but does not establish adoption in the target language.
- If a source requires membership, skip it rather than requesting credentials or relying on its thumbnail. Accept a provenance-linked capture the user can share, or keep the candidate unverified. Save the observation and permalink beside the candidate so future reviews can reuse it; recheck before claiming the flow is current. Link rather than republish third-party captures.
- For each observation record **service · platform/language · task and step · screen/flow permalink (or internal route, commit and path) · date observed · visible behavior · inference/unknowns**. A documented pattern proves availability, a shipped example proves adoption in that service, and neither proves usage frequency. App MAU is not task usage. Static screenshots cannot establish keyboard, focus or screen-reader behavior.
- List reuse, extraction and keep-separate candidates with a counterexample or boundary. Rank by task impact: who cannot finish, what recovery costs, and how often the friction recurs **if known**. For a Korean library story, require at least one inspected real Korean service example; docs alone can seed a candidate, not promote it.
- Validate only the highest-priority candidate first: one representative story (library) or one before/after screen (product). Try existing components together before proposing a new one. Show the remaining gap if recommending extraction; a working usage example is a valid outcome. Exercise relevant WCAG behaviors on the running target (e.g. keyboard completion and focus return), plus Korean text wrapping where relevant. Record actual results separately from checks not run. Do not migrate all consumers as part of discovery.

## Decide whether a pattern belongs in the system

Treat legacy UI as evidence of existing tasks and migration constraints, not the desired design. Before recommending a shared component, name at least two independent consuming flows and verify the shared user intent, interaction and accessibility contract at both call sites. Variants of one feature are not independent consumers. Separate what the system would own from what remains feature policy. Compare reuse of an existing primitive, a documented composition and a new component. If only one consumer is evidenced, keep it local; do not turn a local UX improvement into a system proposal.

Before calling a design current, record who identified the reference, which platform/screen it depicts and what is outside the component boundary. Follow actual call sites to composition, resources, state and callbacks. A matching asset supports structural correspondence, not pixel parity or the freshness of every consumer. When multiple flows already use the same composition, recommend reuse, not extraction. Compare at least one similarly placed control with a different task before proposing migration.

For legacy/target comparisons, prefer pinned evidence over appearance or an AI verdict. Use a page-inventory diff for structural changes; map renamed tasks only with an explicit, snapshot-bound review. For implementation changes compare direct component consumers at a documented redesign commit and its parent. Keep proposed, shipped, visually observed and interaction-tested states separate. Never convert a reference system's recommendations into a local compliance percentage.

## 컴포넌트 시안 검토 기준

- 화면을 자른 조각은 설계 근거이지 구현이 아니다. 같은 구현에 서로 다른 데이터, 상태, 긴 문구나 빈 목록을 넣어 본다. 가격처럼 값과 서식만 반복되면 본문과 스타일 토큰으로 남긴다. 새로운 역할·상태·상호작용이 있는 경우에만 독립 컴포넌트를 검토한다.
- 같은 줄의 기본 크기 조작부에는 공통 높이 토큰 `--ds-md`(40px)를 쓴다. 검색창, 버튼, 메뉴, 페이지 이동, 체크박스 레이블을 함께 배치하고 브라우저에서 각 클릭 영역의 높이와 상단 좌표가 일치하는지 확인한다. 체크 표시 자체는 16px로 유지한다. 긴 문구, 좁은 폭과 별도 크기 변형은 따로 검증하고 내용을 잘라 높이를 맞추지 않는다.
- 통합검색과 결과 내 검색은 같은 `SearchBox`를 사용한다. 검색 범위만 선택 사항으로 두고 테두리, 모서리, 글자, 지우기와 검색 아이콘 위치를 공유한다. 검토한 기본형은 모서리 6px, 입력 글자 14px이다. 범위 유무·빈 값·입력 후·초점 상태를 비교하고 지우기 후 초점 복귀, Enter 제출을 확인한다. 검색어 제외와 필터는 바깥에서 조합한다.
- 버튼의 크기와 강조 방식을 분리한다. 작은 보조 조작은 `sm`(32px), 검색·필터는 `md`(40px), 상세 화면의 보조 행동은 `lg`(48px), 구매처럼 핵심인 행동은 `xl`(56px, 글자 18px·700)을 우선 검토한다. 같은 중요도의 버튼은 테두리와 채움이 달라도 높이를 맞추고, 크기가 다른 보조 버튼은 중심선을 맞춘다.
- 위 값은 이번 검토의 기본 제안이지 다른 제품의 강제 규격이 아니다. 대상 제품에 승인된 토큰이 있으면 그 값을 우선한다.
- 한국어 컴포넌트 검토에서는 첫 PNG에 동작하는 구현의 상태별 렌더와 조합 예시, 두 번째 PNG에 같은 번호의 원본과 설계 이유를 담는다. 각 사용처에 다른 이름을 붙이지 말고 한 기준안에 결정을 누적한다. 사용자에게는 이미지 파일 링크를 전달하고 HTML은 내부 렌더에만 쓴다.

페이지에 적용할 때는 같은 뷰포트·배율·콘텐츠·선택 상태에서 **기존 화면 / 수정안**을 나란히 제공한다. 왼쪽은 수정 전 실제 캡처로 고정하고 이전 시안을 원본으로 대체하지 않는다. 여러 상태에서는 각 상태의 원본을 따로 대조한다. 제품 고유의 정보 밀도와 강조 방식을 유지하고, 공통 조작 높이를 맞추기 위해 모든 조작에 같은 박스나 강조색을 씌우지 않는다.

### 피드백을 반영하는 순서

1. 추출 목록만 보고하지 않는다. 먼저 기존 구현을 조합하거나 검토용 동작을 구현하고, 원본과 다른 데이터·상태를 적용해 본다.
2. 사용처가 불분명하면 단독 표본 대신 서로 다른 실제 화면에 넣은 예시를 보여준다. 실제 캡처와 가상 적용 예시는 구분한다. 제안과 근거를 보여준 뒤 사용자의 판단을 받는다.
3. 결정한 부분만 공통 규칙과 카탈로그에 반영한다. 한 사용처의 버튼이나 문구를 모든 사용처에 강제하지 않는다.

- 카드는 기존 `card`를 조합한다. 저장 버튼과 배지는 호출부가 필요할 때 하단 슬롯에 넣는다. 슬롯이 없으면 빈 자리도 만들지 않는다.
- 앞·본문·뒤 정렬만 반복되는 목록 행은 별도 `ListItem`으로 만들지 않는다. 기본 `ul`·`li`와 화면별 배치로 충분하다. 상품 선택, 삭제, 도움말 펼침 등 실제 동작만 각각 검토한다.
- 설명 목록은 `dl.ds-description`과 `dt`·`dd`로 작성한다. 아이콘은 별도 버튼이 아니라 `button`의 `icon` 옵션이다. `iconOnly`일 때도 이름을 제공한다. `badge`는 읽기 전용이다.
- `stepper`는 수량 입력·증감·최솟값과 최댓값만 관리한다. 합계와 할인 계산은 화면에 둔다.
- `popover`는 전달받은 버튼에 안내 내용을 연결한다. 트리거의 문구와 아이콘은 호출부에서 정한다. 상태를 나타내는 화살표는 문자 대신 같은 SVG를 회전하고 ‘다른 내용’ 대신 실제 안내 제목을 쓴다.
- 평균 `rating`과 입력 `ratingInput`을 분리한다. 별 모양은 촘촘히 배치하고 입력 영역은 별당 24×40px로 유지한다. 표시용 평균은 소수점 한 자리, 입력은 다섯 단계로 구분한다.

## Deliver a decision board

For a requested Figma handoff, deliver one review frame comparing actual consumers, the proposed shared boundary, what stays local, and a counterexample that should not migrate. Label evidence as observed, proposed, or verified; link verification to a run and revision. Never present a reconstruction as an observed screenshot. Keep original screens and library components untouched; write only to a separate authorized review destination. Without write access, deliver an importable SVG. Without read access, mark the current-state panel unavailable; a board can be reviewed as a draft, but source fidelity cannot pass. Match both the Figma file key and node ID before using a capture, even if another file has the same title or node ID.

## Implement an accepted change
1. From the product repository, resolve the reviewed base commit. Run `hwamyeon-gyeol inspect BASE`. If no contract exists, propose `.design/contract.json` in a separate review; do not grant your implementation permission to approve itself.
2. For each region, identify the source of appearance, the behavior to retain and its named check. Search the existing code for a component or composition before adding one. Distinguish observations from rules. Treat a Figma link without a versioned, reviewed capture as missing evidence, not permission to invent the design.
   Derive the visual baseline from the target product and region. When mixing references, record the task each pattern solves, the behavior borrowed, the reference styling explicitly excluded, and the product component or token that renders it. Keep essential information visible. If the existing interaction and an outside reference conflict, preserve the product contract unless the owner approves a change.
3. Implement only the paths in the reviewed contract. Commit the candidate before verifying. Pass its full commit ID, not a branch nickname, when handing off. Never put credentials in logs.
4. Run `hwamyeon-gyeol verify BASE HEAD > run.json`; preserve the exit status in CI. Hand off the JSON outside the candidate commit along with the product repository, missing human/visual evidence, and next action. A fresh agent should resolve both commit IDs and rerun the same command, not trust the sender's summary. Never convert blocked, invalid, or unexecuted checks into a pass.
5. Review visual/interaction evidence separately. A code-level pass is not an approval to merge or release. Change policy in a separately reviewed base, not in the implementation PR.
