"""The tasks of the daily puzzle, the skills test and the exams (/tasks), run under CPython."""

import contextlib
import io
import re
import unittest

from task_runner import REPO, errors, exam_pool, load, name_of

FILES, TOOLS = load()
ERRORS = errors()
LESSONS = {path.stem for path in (REPO / "lessons").glob("*.md")}
# The daily puzzle and the test start at once: no NumPy to download.
PLAIN = ("daily", "test")


class Tasks(unittest.TestCase):
    def each(self):
        for file, tasks in FILES.items():
            for task in tasks:
                with self.subTest(f"{file} / {task['id']}"):
                    yield file, task

    def test_every_answer_is_right_and_gives_what_the_example_says(self):
        _, same, _, _, _, _ = TOOLS["_task_tools"]()
        plain = TOOLS["_task_tools"]()[0]
        for _, task in self.each():
            args = (task["solution"], name_of(task), task["cases"])
            self.assertEqual(TOOLS["_task_check"](*args, task["solution"]), {"ok": True, "message": ""})
            outputs = TOOLS["_task_outputs"](*args)
            self.assertFalse([o for o in outputs if "error" in o], "an answer raises")
            self.assertTrue(same(outputs[0]["value"], plain(eval(task["gives"]))), f"gives {outputs[0]}, not {task['gives']}")
            self.assertGreaterEqual(len(outputs), 2)

    def test_no_starter_passes_and_the_reply_says_what_to_change(self):
        for _, task in self.each():
            reply = TOOLS["_task_check"](f"def {task['def']}:\n    pass\n", name_of(task), task["cases"], task["solution"])
            self.assertFalse(reply["ok"])
            self.assertIn("return", reply["message"])
            compile(task["starter"], "<starter>", "exec")

    def test_one_fixed_answer_does_not_pass(self):
        """The cases differ enough that returning the example's result every time is not an answer."""
        for _, task in self.each():
            reply = TOOLS["_task_check"](f"def {name_of(task)}(*a):\n    return {task['gives']}\n", name_of(task), task["cases"], task["solution"])
            self.assertFalse(reply["ok"])

    def test_tasks_name_a_lesson_and_are_unique(self):
        for file, tasks in FILES.items():
            self.assertEqual(len({t["id"] for t in tasks}), len(tasks), file)
        for file, task in self.each():
            self.assertIn(task["lesson"], LESSONS)
            if file in PLAIN:
                self.assertIsNone(re.search(r"\bnumpy\b", task["solution"]))
            if file == "daily":
                self.assertTrue(task["hints"] and task["why"])

    def test_wrong_code_gets_a_reply_and_never_a_crash(self):
        task = next(t for t in FILES["daily"] if t["id"] == "tip")
        check = lambda code: TOOLS["_task_check"](code, "share", task["cases"], task["solution"])["message"]
        self.assertIn("called `share`", check("x = 1"))
        self.assertIn("gave `12`. It should give `12.5`", check("def share(a, b): return 12"))
        self.assertIn("ZeroDivisionError", check("def share(a, b): return a / 0"))
        self.assertIn("gave", check("def share(a, b): return object()"))

    def test_the_exam_pool_the_server_marks_with_is_up_to_date(self):
        self.assertEqual((REPO / "server/exam-pool.json").read_text(), exam_pool(FILES, TOOLS), "run: npm run exams")

    def test_the_guide_to_errors_shows_code_that_raises_the_error_and_code_that_does_not(self):
        for guide in ERRORS:
            with self.subTest(guide["name"]):
                names = {"total": 12, "words": ["a", "b"], "n": 3}
                with contextlib.redirect_stdout(io.StringIO()):
                    with self.assertRaises(Exception) as caught:
                        exec(compile(guide["bad"], "<bad>", "exec"), dict(names))
                    self.assertEqual(type(caught.exception).__name__, guide["name"])
                    exec(compile(guide["good"], "<good>", "exec"), dict(names))


if __name__ == "__main__":
    unittest.main()
