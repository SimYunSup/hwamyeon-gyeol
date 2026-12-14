"""Design change contracts for local, trusted Git repositories."""
import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import subprocess
import sys
import tempfile
import time

from hwamyeon_rules import evaluate_rules

CONTRACT = '.design/contract.json'
MODES = {'preserve', 'replace', 'create', 'figma'}


def git(*args, cwd=None):
    p = subprocess.run(['git', *args], cwd=cwd, capture_output=True, check=False)
    if p.returncode:
        raise ValueError(p.stderr.decode(errors='replace').strip() or 'git operation failed')
    return p.stdout


def commit(ref):
    return git('rev-parse', '--verify', '--end-of-options', ref + '^{commit}').decode().strip()


def need(ok, msg):
    if not ok:
        raise ValueError(msg)


def text(s):
    return isinstance(s, str) and bool(s.strip()) and '\0' not in s


def strings(xs):
    return isinstance(xs, list) and bool(xs) and all(text(x) for x in xs)


def load(base):
    data = git('show', base + ':' + CONTRACT)
    cfg = json.loads(data)
    need(isinstance(cfg, dict), 'contract must be an object')
    checks = cfg.get('checks'); regions = cfg.get('regions')
    need(isinstance(checks, dict) and checks and all(text(k) and strings(v) for k, v in checks.items()), 'checks require ID: [program, args...]')
    need(isinstance(regions, list) and regions, 'regions required')
    owners = {}; ids = set(); required = set()
    for r in regions:
        need(isinstance(r, dict) and text(r.get('id')) and r['id'] not in ids, 'invalid or duplicate region ID')
        ids.add(r['id'])
        need(text(r.get('mode')) and r['mode'] in MODES and text(r.get('basis')), 'region requires mode and basis')
        need(strings(r.get('checks')) and set(r['checks']) <= checks.keys(), 'unknown or missing region checks')
        required.update(r['checks'])
        need(strings(r.get('files')), 'region requires files')
        for f in r['files']:
            p = PurePosixPath(f)
            need(not p.is_absolute() and str(p) == f and f != '.' and '..' not in p.parts and '\\' not in f and ':' not in f and f not in owners, 'invalid or overlapping path: ' + f)
            owners[f] = r
    need(required == checks.keys(), 'unassigned check')
    evaluate_rules(cfg.get('rules', []), [])
    return cfg, owners, hashlib.sha256(data).hexdigest()


def run(base_ref, head_ref, verify):
    base = commit(base_ref); cfg, owners, digest = load(base)
    report = {'schema': 1, 'base': base, 'contract': CONTRACT, 'contractSha256': digest}
    if not verify:
        return dict(report, **{k: cfg.get(k, []) for k in ('regions', 'checks', 'rules')})
    head = commit(head_ref)
    git('merge-base', '--is-ancestor', base, head)
    raw = git('diff', '--name-only', '-z', '--no-renames', base, head, '--')
    paths = [os.fsdecode(p) for p in raw.split(b'\0') if p]
    errors, warnings = evaluate_rules(cfg.get('rules', []), paths)
    for p in paths:
        r = owners.get(p)
        if not r or p == CONTRACT:
            errors.append('outside implementation contract: ' + p)
        elif r['mode'] == 'preserve':
            errors.append('protected region ' + r['id'] + ': ' + p)
        elif r['mode'] == 'create' and git('ls-tree', '-z', base, '--', ':(literal)' + p):
            errors.append('create requires a previously absent file: ' + p)
    results = []
    if not errors:
        with tempfile.TemporaryDirectory() as tmp:
            tree = str(Path(tmp) / 'product')
            git('worktree', 'add', '--detach', '--quiet', tree, head)
            try:
                for name, argv in cfg['checks'].items():
                    start = time.monotonic()
                    try:
                        result = subprocess.run(argv, cwd=tree, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=120)
                        code, log = result.returncode, result.stdout.decode(errors='replace')[-8000:]
                    except (OSError, subprocess.TimeoutExpired) as e:
                        code, log = None, str(e)
                    results.append({'id': name, 'argv': argv, 'exit': code, 'outputTail': log, 'seconds': round(time.monotonic() - start, 3)})
                    if code != 0:
                        errors.append('required check did not pass: ' + name)
            finally:
                git('worktree', 'remove', '--force', tree)
    return dict(report, head=head, changed=paths, requiredChecks=list(cfg['checks']), results=results, errors=errors, warnings=warnings, status='blocked' if errors else 'passed', nextAction='resolve findings and rerun on the new commit' if errors else 'review evidence and visual/UX requirements before merge')


def search(base_ref, query):
    base = commit(base_ref)
    registry = '.design/components.json'
    entries = json.loads(git('show', base + ':' + registry))
    need(isinstance(entries, list), 'component registry must be a list')
    matches = []; seen = set()
    words = query.casefold().split()
    for entry in entries:
        fields = ('id', 'source', 'useWhen', 'avoidWhen')
        need(isinstance(entry, dict) and all(text(entry.get(k)) for k in fields), 'invalid component entry')
        need(entry['id'] not in seen, 'duplicate component ID')
        seen.add(entry['id'])
        description = ' '.join(entry[k] for k in fields).casefold()
        if all(word in description for word in words):
            source = entry['source']
            need(git('cat-file', '-t', base + ':' + source).strip() == b'blob', 'component source must be a tracked file: ' + source)
            matches.append(entry)
    return {'schema': 1, 'base': base, 'registry': registry, 'matches': matches}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='cmd', required=True)
    commands.add_parser('inspect', help='print canonical region and check registry').add_argument('base')
    lookup = commands.add_parser('search', help='find reusable product components from a pinned registry')
    lookup.add_argument('base'); lookup.add_argument('query')
    verify = commands.add_parser('verify', help='verify two committed revisions and emit a JSON handoff')
    verify.add_argument('base'); verify.add_argument('head')
    args = parser.parse_args()
    try:
        report = search(args.base, args.query) if args.cmd == 'search' else run(args.base, getattr(args, 'head', None), args.cmd == 'verify')
    except (OSError, ValueError) as e:
        report = {'schema': 1, 'status': 'invalid', 'errors': [str(e)]}
    print(json.dumps(report, ensure_ascii=True, indent=2))
    return {'blocked': 1, 'invalid': 2}.get(report.get('status'), 0)


if __name__ == '__main__':
    sys.exit(main())
