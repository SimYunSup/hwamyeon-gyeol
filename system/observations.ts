// A library entry, product name, sample data or theme alone is not a use case.
// Keep the contributing screens so the rendered catalog can explain each inclusion.
export function componentSources(screens: Iterable<{source:string; components:readonly string[]}>) {
  const result: Record<string,string[]> = Object.create(null);
  for (const {source,components} of screens) {
    const name = source.trim();
    if (!name) continue;
    for (const code of components) {
      if (!code.trim()) continue;
      const origins = result[code] ??= [];
      if (!origins.includes(name)) origins.push(name);
    }
  }
  return result;
}
