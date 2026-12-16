"""The lessons of the self-paced course, run step by step under CPython with real NumPy.

A lesson is a Markdown file in /lessons. The site's own parser reads them (scripts/lessons-json.ts
prints the result as JSON), so what is tested here is exactly what a learner gets.

For every step, in order, in one namespace per lesson (as on the lesson page):

- the code the learner starts with runs without a syntax error, and does not pass the check:
  it raises, or the check fails with a message for the learner;
- the answer runs, and the check passes after it.

A check may only fail with an AssertionError that has a message: that message is what the learner
reads.

While writing a lesson, LESSONS=softmax,temperature runs these tests for those lessons only (and
leaves out the test that every lesson is listed in a track):

    LESSONS=softmax python3 -m unittest tests/python/test_lessons.py
"""

import contextlib
import io
import json
import os
import re
import subprocess
import types
import unittest
import warnings
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent.parent


ONLY = [slug for slug in os.environ.get("LESSONS", "").split(",") if slug]

# A gap the learner has not filled in: a bare "...", exactly as the lesson page looks for it.
GAP = re.compile(r"(?<![\w.])\.\.\.(?![\w.])")


def load_course():
    out = subprocess.run(
        ["node", "--disable-warning=ExperimentalWarning", "scripts/lessons-json.ts", *ONLY],
        cwd=REPO,
        check=True,
        capture_output=True,
        text=True,
    ).stdout
    return json.loads(out)


COURSE = load_course()


def run(source, namespace, name):
    """Run code the way a lesson step runs: in the lesson's namespace, with nothing printed here."""
    with contextlib.redirect_stdout(io.StringIO()), warnings.catch_warnings():
        # One starter overflows on purpose (softmax of large scores); NumPy says so with a warning.
        warnings.simplefilter("ignore")
        exec(compile(source, name, "exec"), namespace)


def fresh(lesson):
    namespace = types.ModuleType("__main__").__dict__
    run(COURSE["prelude"], namespace, "<prelude>")
    run(lesson["setup"], namespace, f"<{lesson['slug']} setup>")
    return namespace


class Lessons(unittest.TestCase):
    @unittest.skipIf(ONLY, "only some lessons are being checked")
    def test_there_are_lessons_and_every_one_is_in_a_track_once(self):
        listed = [slug for track in COURSE["tracks"] for slug in track["lessons"]]
        self.assertEqual(sorted(listed), sorted(lesson["slug"] for lesson in COURSE["lessons"]))
        self.assertEqual(len(listed), len(set(listed)))
        self.assertGreaterEqual(len(listed), 10)

    def test_every_answer_passes_its_check_and_no_starter_does(self):
        for lesson in COURSE["lessons"]:
            namespace = fresh(lesson)
            done = []
            for step in lesson["steps"]:
                where = f"{lesson['slug']} / {step['id']}"
                with self.subTest(where):
                    # The page does not run code that still has a bare "..." in it (src/views/lesson.ts):
                    # that is how a starter marks where the learner's code goes, so an answer has none.
                    self.assertNotRegex(step["solution"], GAP, "the answer has no bare ..., or the page would refuse to run it")
                    # The starter, in a namespace of its own that holds what the steps before it defined:
                    # it must not already be the answer. (A copy of the lesson's namespace would not do:
                    # functions such as _need would still look names up in the original.)
                    attempt = fresh(lesson)
                    for earlier in done:
                        run(earlier, attempt, f"<{where} earlier answer>")
                    compile(step["starter"], f"<{where} starter>", "exec")
                    try:
                        run(step["starter"], attempt, f"<{where} starter>")
                        run(step["check"], attempt, f"<{where} check>")
                    except AssertionError as err:
                        self.assertTrue(str(err).strip(), "the check's assert has a message for the learner")
                    except Exception:  # noqa: BLE001 - a starter with a gap in it may raise anything
                        pass
                    else:
                        self.fail("the starter already passes the check")
                    # The answer, in the lesson's own namespace, which the next step builds on.
                    run(step["solution"], namespace, f"<{where} solution>")
                    try:
                        run(step["check"], namespace, f"<{where} check>")
                    except AssertionError as err:
                        self.fail(f"the answer does not pass its check: {err}")
                done.append(step["solution"])

    def test_a_check_before_any_code_asks_for_what_is_missing_instead_of_crashing(self):
        """Running a step with an empty editor gets a sentence, not a NameError."""
        for lesson in COURSE["lessons"]:
            namespace = fresh(lesson)
            for step in lesson["steps"]:
                where = f"{lesson['slug']} / {step['id']}"
                with self.subTest(where):
                    with self.assertRaises(AssertionError) as caught:
                        run(step["check"], dict(namespace), f"<{where} check>")
                    self.assertTrue(str(caught.exception).strip())
                    run(step["solution"], namespace, f"<{where} solution>")

    def test_setup_and_answers_use_nothing_but_python_and_numpy(self):
        """Lessons run in the browser without downloads beyond NumPy, and the first one without even that."""
        # NumPy, and modules of the standard library that Pyodide has without a download.
        allowed = {"numpy", "math", "collections", "random", "json", "re", "itertools", "functools", "statistics", "string", "dataclasses", "copy"}
        import ast

        for lesson in COURSE["lessons"]:
            for label, source in [("setup", lesson["setup"])] + [(step["id"], step["solution"]) for step in lesson["steps"]]:
                for node in ast.walk(ast.parse(source)):
                    names = [alias.name for alias in node.names] if isinstance(node, ast.Import) else [node.module] if isinstance(node, ast.ImportFrom) else []
                    for name in names:
                        self.assertIn(name.split(".")[0], allowed, f"{lesson['slug']} / {label} imports {name}")
        if ONLY:
            return
        first = COURSE["lessons"][[lesson["slug"] for lesson in COURSE["lessons"]].index(COURSE["tracks"][0]["lessons"][0])]
        self.assertNotIn("numpy", first["setup"] + "".join(step["solution"] for step in first["steps"]))


if __name__ == "__main__":
    unittest.main()
