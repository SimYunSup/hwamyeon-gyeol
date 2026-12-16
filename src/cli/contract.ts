export function requireThat(condition: unknown, message: string): asserts condition {
  if (!condition) throw Error(message);
}
export function text(value: unknown): value is string {
  return typeof value === 'string' && !!value.trim() && !value.includes('\0');
}
export function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
function strings(value: unknown): value is string[] {
  return Array.isArray(value) && value.length > 0 && value.every(text);
}
function relative(file: string) {
  return !/[\\:]/.test(file) && file.split('/').every((part) => part && part !== '.' && part !== '..');
}
const fields = new Set(['id', 'state', 'level', 'files', 'rationale', 'approvedBy', 'enforcedBy']);
export function evaluateRules(rules: unknown, paths: string[]) {
  requireThat(Array.isArray(rules), 'rules must be a list');
  const seen = new Set<string>();
  const changed = new Set(paths);
  const errors: string[] = [],
    warnings: string[] = [];
  for (const [index, rule] of rules.entries()) {
    const where = `rules[${index}]`;
    requireThat(record(rule), `${where} must be an object`);
    const extra = Object.keys(rule).filter((name) => !fields.has(name));
    requireThat(!extra.length, `${where} has unknown fields: ${extra.join(', ')}`);
    const { id, state, level, files, rationale } = rule;
    requireThat(text(id), `${where}.id must be a nonempty string`);
    requireThat(text(rationale), `${where}.rationale must be a nonempty string`);
    requireThat(!seen.has(id), `duplicate rule id: ${id}`);
    seen.add(id);
    requireThat(
      state === 'draft' || state === 'approved' || state === 'enforced',
      `${where}.state must be draft, approved, or enforced`,
    );
    requireThat(level === 'MUST' || level === 'SHOULD', `${where}.level must be MUST or SHOULD`);
    if (state !== 'draft' || 'approvedBy' in rule)
      requireThat(text(rule.approvedBy), `${where}.approvedBy must be a nonempty string`);
    if (state === 'enforced' || 'enforcedBy' in rule)
      requireThat(text(rule.enforcedBy), `${where}.enforcedBy must be a nonempty string`);
    requireThat(
      strings(files) && files.every((file) => relative(file) && !/[?*\[\]]/.test(file)),
      `${where}.files must be a nonempty list of exact relative repo paths`,
    );
    requireThat(files.length === new Set(files).size, `${where}.files contains duplicate paths`);
    if (state === 'draft') continue;
    const findings = state === 'enforced' && level === 'MUST' ? errors : warnings;
    for (const path of files)
      if (changed.has(path)) findings.push(`rule ${id} (${state} ${level}): ${path}: ${rationale}`);
  }
  return { errors, warnings };
}

export function parseContract(input: unknown) {
  requireThat(record(input), 'contract must be an object');
  const { checks, regions, rules = [] } = input;
  requireThat(record(checks) && Object.keys(checks).length, 'checks require ID: [program, args...]');
  const commands = new Map<string, string[]>();
  for (const [id, argv] of Object.entries(checks)) {
    requireThat(text(id) && strings(argv), 'checks require ID: [program, args...]');
    commands.set(id, argv);
  }
  requireThat(Array.isArray(regions) && regions.length, 'regions required');
  const owners = new Map<string, { id: string; mode: string }>();
  const ids = new Set<string>(),
    assigned = new Set<string>();
  for (const region of regions) {
    requireThat(record(region) && text(region.id) && !ids.has(region.id), 'invalid or duplicate region ID');
    const { id, mode, files } = region;
    ids.add(id);
    requireThat(
      text(mode) && ['preserve', 'replace', 'create', 'figma'].includes(mode) && text(region.basis),
      'region requires mode and basis',
    );
    requireThat(
      strings(region.checks) && region.checks.every((name) => commands.has(name)),
      'unknown or missing region checks',
    );
    for (const name of region.checks) assigned.add(name);
    requireThat(strings(files), 'region requires files');
    for (const path of files) {
      requireThat(relative(path) && !owners.has(path), 'invalid or overlapping path: ' + path);
      owners.set(path, { id, mode });
    }
  }
  requireThat(assigned.size === commands.size, 'unassigned check');
  return { regions, checks, rules, commands, owners };
}
