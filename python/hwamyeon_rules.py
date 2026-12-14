"""Evaluate path prohibitions from the reviewed base contract."""

from pathlib import PureWindowsPath


_FIELDS = {"id", "state", "level", "files", "rationale", "approvedBy", "enforcedBy"}


def _text(value):
    return isinstance(value, str) and bool(value.strip())


def _exact_path(value):
    return (
        _text(value)
        and not PureWindowsPath(value).drive
        and not any(c in value for c in "\\\x00*?[]")
        and all(part not in {"", ".", ".."} for part in value.split("/"))
    )


def evaluate_rules(rules, changed_paths) -> tuple[list[str], list[str]]:
    """Return blocking and advisory findings. Attestations are not credentials."""
    if not isinstance(rules, list):
        raise ValueError("rules must be a list")
    changed = set(changed_paths)
    seen = set()
    errors, warnings = [], []
    for index, rule in enumerate(rules):
        where = f"rules[{index}]"
        if not isinstance(rule, dict):
            raise ValueError(f"{where} must be an object")
        if rule.keys() - _FIELDS:
            raise ValueError(f"{where} has unknown fields: {rule.keys() - _FIELDS}")
        for field in ("id", "rationale"):
            if not _text(rule.get(field)):
                raise ValueError(f"{where}.{field} must be a nonempty string")
        rule_id = rule["id"]
        if rule_id in seen:
            raise ValueError(f"duplicate rule id: {rule_id}")
        seen.add(rule_id)
        state, level = rule.get("state"), rule.get("level")
        if state not in ("draft", "approved", "enforced"):
            raise ValueError(f"{where}.state must be draft, approved, or enforced")
        if level not in ("MUST", "SHOULD"):
            raise ValueError(f"{where}.level must be MUST or SHOULD")
        for field, required in (("approvedBy", state != "draft"), ("enforcedBy", state == "enforced")):
            if (required or field in rule) and not _text(rule.get(field)):
                raise ValueError(f"{where}.{field} must be a nonempty string")
        files = rule.get("files")
        if not isinstance(files, list) or not files or not all(_exact_path(p) for p in files):
            raise ValueError(f"{where}.files must be a nonempty list of exact relative repo paths")
        if len(files) != len(set(files)):
            raise ValueError(f"{where}.files contains duplicate paths")
        if state == "draft":
            continue
        findings = errors if state == "enforced" and level == "MUST" else warnings
        for path in files:
            if path in changed:
                findings.append(f"rule {rule_id} ({state} {level}): {path}: {rule['rationale']}")
    return errors, warnings
