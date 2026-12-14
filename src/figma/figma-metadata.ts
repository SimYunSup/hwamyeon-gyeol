// Parser for Desktop MCP get_metadata exports, not a general XML parser.
type Parent = { type: string; hiddenBy: string | null };
export type Screen = {
  id: string;
  name: string;
  width: number;
  height: number;
  instances: Map<string, number>;
};
const entities: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>' };
const decode = (s: string) =>
  s.includes('&')
    ? s.replace(
        /&(amp|quot|apos|lt|gt|#\d+|#x[\da-fA-F]+);/g,
        (_, key: string) =>
          entities[key] ??
          String.fromCodePoint(key[1] === 'x' ? parseInt(key.slice(2), 16) : Number(key.slice(1))),
      )
    : s;
export function* layers(text: string) {
  const tag = /\s*<(\/?)([\w-]+)((?:\s+[\w-]+="[^"]*")*)\s*(\/?)>/gy,
    parents: Parent[] = [];
  for (let m; (m = tag.exec(text));) {
    const [, end, type, attrs, self] = m,
      parent = parents.at(-1);
    if (end) {
      if (!parent || parent.type !== type || attrs || self) throw Error(`mismatched closing tag: ${type}`);
      parents.pop();
      if (!parents.length) {
        const tail = text.slice(tag.lastIndex).trim();
        if (tail && !tail.startsWith('IMPORTANT:')) throw Error('unexpected data after canvas');
        return;
      }
      continue;
    }
    const a = Object.fromEntries([...attrs.matchAll(/\s([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
    if (!a.id || a.name === undefined || (!parent && (type !== 'canvas' || self)))
      throw Error('expected a complete get_metadata canvas with node ids and names');
    const hiddenBy = parent?.hiddenBy ?? (a.hidden === 'true' || a.visible === 'false' ? a.id : null);
    yield {
      type,
      id: a.id,
      name: decode(a.name),
      depth: parents.length,
      hiddenBy,
      width: Number(a.width),
      height: Number(a.height),
    };
    if (!self) parents.push({ type, hiddenBy });
  }
  throw Error('완전한 get_metadata canvas가 필요합니다');
}
export function outerScreens(text: string, minWidth: number, minHeight: number) {
  let pageId = '',
    pageName = '',
    scope: Screen | undefined,
    scopeDepth = 0;
  const screens: Screen[] = [];
  for (const node of layers(text)) {
    if (!node.depth) {
      pageId = node.id;
      pageName = node.name;
      continue;
    }
    if (scope && node.depth <= scopeDepth) scope = undefined;
    if (node.hiddenBy) continue;
    if (
      !scope &&
      (node.type === 'frame' || node.type === 'instance') &&
      node.width >= minWidth &&
      node.height >= minHeight
    ) {
      scope = { id: node.id, name: node.name, width: node.width, height: node.height, instances: new Map() };
      scopeDepth = node.depth;
      screens.push(scope);
    } else if (scope && node.type === 'instance')
      scope.instances.set(node.name, (scope.instances.get(node.name) || 0) + 1);
  }
  return { pageId, pageName, screens };
}
