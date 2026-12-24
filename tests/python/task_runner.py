"""Runs the tasks of /tasks under CPython. As a program, it prints server/exam-pool.json."""

import json
import subprocess
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent.parent


def _read():
    out = subprocess.run(["node", "--disable-warning=ExperimentalWarning", "scripts/tasks-json.ts"], cwd=REPO, check=True, capture_output=True, text=True).stdout
    return json.loads(out)


def errors():
    """The examples of the guide to errors (src/learn/errors.ts)."""
    return _read()["errors"]


def load():
    data = _read()
    tools = {}
    exec(data["harness"], tools)
    return data["files"], tools


def name_of(task):
    return task["def"].split("(")[0]


def exam_pool(files, tools):
    pool = {}
    for file, tasks in files.items():
        if not file.startswith("exam-"):
            continue
        pool[file[5:]] = [
            {
                **{key: task[key] for key in ("id", "title", "level", "lesson", "text", "def", "gives", "cases")},
                "outputs": [result["value"] for result in tools["_task_outputs"](task["solution"], name_of(task), task["cases"])],
            }
            for task in tasks
        ]
    return json.dumps(pool, indent=1, ensure_ascii=False) + "\n"


if __name__ == "__main__":
    print(exam_pool(*load()), end="")
