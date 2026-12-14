import unittest

from hwamyeon_rules import evaluate_rules


def rule(**overrides):
    return dict({"id": "freeze", "state": "draft", "level": "MUST", "files": ["src/old.css"],
                 "rationale": "Changes belong in the replacement theme."}, **overrides)


class GovernanceTests(unittest.TestCase):
    def test_lifecycle_and_severity(self):
        for state in ("draft", "approved", "enforced"):
            for level in ("MUST", "SHOULD"):
                with self.subTest(state=state, level=level):
                    item = rule(state=state, level=level)
                    if state != "draft":
                        item["approvedBy"] = "design review"
                    if state == "enforced":
                        item["enforcedBy"] = "release engineering"
                    errors, warnings = evaluate_rules([item], ["src/old.css"])
                    self.assertEqual(bool(errors), state == "enforced" and level == "MUST")
                    self.assertEqual(bool(warnings), state == "approved" or (state == "enforced" and level == "SHOULD"))
                    for finding in errors + warnings:
                        for detail in (item["id"], item["rationale"], item["files"][0]):
                            self.assertIn(detail, finding)

    def test_only_exact_paths_match(self):
        item = rule(state="approved", approvedBy="reviewer")
        self.assertEqual(evaluate_rules([item], ["SRC/old.css", "src/old.css.map", "old.css"]), ([], []))

    def test_validate_even_with_no_changes(self):
        for rules in (None, {}, [False], [rule(), rule()], [rule(rationale=" ")], [rule(id=[])],
                      [rule(state=[])], [rule(level="must")], [rule(approver="typo")],
                      [rule(state="approved")], [rule(state="enforced", approvedBy="reviewer")],
                      [rule(state="enforced", enforcedBy="lead")], [rule(state="approved", approvedBy=True)],
                      [rule(state="enforced", approvedBy="ok", enforcedBy=" ")]):
            with self.subTest(rules=rules), self.assertRaises(ValueError):
                evaluate_rules(rules, [])

    def test_files_reject_nonliteral_and_noncanonical_paths(self):
        for files in ([], "x", [None], [""], ["src/*.css"], ["/root"], ["C:/root"], ["C:rel"],
                      ["../outside"], ["src/./x"], ["src//x"], ["src/"], [r"src\x"], ["x", "x"]):
            with self.subTest(files=files), self.assertRaises(ValueError):
                evaluate_rules([rule(files=files)], [])


if __name__ == "__main__":
    unittest.main()
