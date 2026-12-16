import type { CurrentSystem } from "../screen/screen-baseline.ts";

function el(tag: string, text = "", cls = "") {
  const node = document.createElement(tag);
  node.className = cls;
  node.textContent = text;
  return node;
}
type Row = CurrentSystem["repeated"][number];

function samplesFor(row: Row, index: number, grid: HTMLElement) {
  const distinct = new Map<string | undefined, number[]>();
  for (const [i, sample] of row.samples.entries()) {
    const key = sample.image || sample.label;
    const hits = distinct.get(key);
    if (hits) hits.push(i);
    else distinct.set(key, [i]);
  }
  const count = row.sourceCount ?? row.screens.length;
  const comparison = count > 1 ? `${count}개 출처 스타일 일치` : "단일 출처";
  const generation = row.generation === "unknown" ? "세대 미확인" : row.generation;
  const style = row.style;
  for (const indices of distinct.values()) {
    const sample = row.samples[indices[0]];
    const card = el("article", "", "measure-row");
    const preview = el("div", "", "examples-raw");
    if (sample.image) {
      const image = new Image();
      image.alt = sample.label || row.title;
      image.src = sample.image;
      preview.append(image);
    } else if (sample.label) preview.append(el("span", sample.label));
    else preview.append(el("small", "스타일만 수집됨"));
    const size = sample.width && sample.height
      ? `${Math.round(sample.width)} × ${Math.round(sample.height)}px`
      : "";
    const metrics = [
      size,
      style["font-size"] && `${style["font-size"]} / ${style["font-weight"] ?? "—"}`,
      style["border-radius"] && `반경 ${style["border-radius"]}`,
      style.color,
    ].filter(Boolean);
    card.append(
      el("b", `${row.pattern ?? row.title} ${index + 1}　·　${comparison}`),
      preview,
      el("small", metrics.join(" · ")),
      el("small", `${indices.map((i) => row.screens[i]).join(" · ")}　/　${generation}`),
    );
    grid.append(card);
  }
}

export function currentBoard(data: CurrentSystem) {
  const root = el("section", "", "current-system");
  const style = el(
    "style",
    `.current-system{padding:30px 40px;background:#fff;color:#182536;font:16px/1.5 var(--ds-font,sans-serif);border-top:4px solid #283647;overflow-wrap:anywhere}
    .current-system h2{font-size:27px;letter-spacing:-.7px;margin:8px 0}
    .current-system p{color:#465564;margin:6px 0 24px}
    .current-system h3{border-top:2px solid #334455;font-size:20px;margin:20px 0 12px;padding-top:14px}
    .current-system .measure-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,280px),1fr));gap:0 24px}
    .current-system .measure-row{min-width:0;border-top:1px solid #dbe1e7;padding:14px 0}
    .current-system .examples-raw{display:flex;align-items:center;min-height:42px;margin:10px 0}
    .current-system .examples-raw img{display:block;max-width:100%;max-height:160px;object-fit:contain}
    .current-system .visual-strip{position:relative;overflow:hidden;max-width:100%;margin:10px 0}
    .current-system .visual-strip img{position:absolute;max-width:none;max-height:none}
    .current-system small{font-size:14px;color:#465564;display:block}
    .current-system .origin-note{font-size:14px;color:#3b4b60;background:#f3f6f9;padding:14px}
    @media(max-width:760px){.current-system{padding:15px}}`,
  );
  root.append(
    style,
    el("b", data.project ?? "관찰 자료"),
    el("h2", "현행 디자인 시스템 · 원본 부품 목록"),
    el(
      "p",
      `${data.screens.length}개 화면 대조　/　일치는 역할과 실측 스타일 기준입니다. 공통 코드나 동작을 뜻하지 않습니다. 단일 출처에서만 본 부품은 별도로 표시했습니다.`,
    ),
  );
  if (data.visualGroups?.length) {
    const grid = el("div", "", "measure-grid");
    root.append(
      el("h3", "연속 이미지 · 아이콘"),
      el("p", "원본에 나란히 표시된 그림과 설명입니다. 개수는 화면에 보이는 단위 수이며 점수나 입력 범위를 뜻하지 않습니다."),
      grid,
    );
    for (const group of data.visualGroups) {
      const [, , width, height] = group.box;
      for (const { count, crop: [x, y, w, h] } of group.strips) {
        const source = data.screens[group.screen];
        const card = el("article", "", "measure-row");
        const frame = el("div", "", "visual-strip");
        frame.style.width = `${w}px`;
        frame.style.aspectRatio = `${w} / ${h}`;
        const image = new Image();
        image.src = group.image;
        image.alt = `${source} · 연속 이미지 ${count}개`;
        // Group geometry is in CSS pixels; large WebP captures may be downscaled.
        Object.assign(image.style, {
          width: `${100 * width / w}%`, height: `${100 * height / h}%`,
          left: `${-100 * x / w}%`, top: `${-100 * y / h}%`,
        });
        frame.append(image);
        card.append(el("b", `${source}　·　${count}개`), frame, el("small", `원본 그룹 ${group.id} · ${w} × ${h}px`));
        grid.append(card);
      }
    }
  }
  const roles = new Map<string, Row[]>();
  for (const rows of [data.repeated, data.singleSource ?? []]) {
    for (const row of rows) {
      const role = roles.get(row.role);
      if (role) role.push(row);
      else roles.set(row.role, [row]);
    }
  }
  if (!data.repeated.length)
    root.append(el("p", "서로 다른 출처에서 일치하는 표본이 없습니다."));
  for (const rows of roles.values()) {
    const grid = el("div", "", "measure-grid");
    root.append(el("h3", `${rows[0].title}　·　${rows.length}종`), grid);
    rows.forEach((row, index) => samplesFor(row, index, grid));
  }
  root.append(
    el(
      "div",
      `수집 범위　${data.screens.join(" · ")}　/　원본에 없는 추가 상태와 구현 예시는 01-제안에서 구분합니다.`,
      "origin-note",
    ),
  );
  return root;
}
