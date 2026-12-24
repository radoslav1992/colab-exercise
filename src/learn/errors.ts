/**
 * Python's error messages in plain words: under a lesson step that stopped with an error, and all
 * of them on /errors. `means` says what happened, `fix` what to look at first.
 */
export interface ErrorGuide {
  /** The error's name as Python prints it. It is also the entry's address: /errors#nameerror. */
  name: string
  means: string
  fix: string
  /** Code that raises it, the last line Python prints, and the same code put right. */
  bad: string
  message: string
  good: string
  /** The slug of a lesson where this is practised. */
  lesson: string
}

export const ERROR_GUIDES: ErrorGuide[] = [
  {
    name: 'NameError',
    means: 'Your code uses a name that Python does not know yet.',
    fix: 'Look for a typo or a capital letter, and check that the line that creates the name ran before this one. Text needs quotes.',
    bad: 'prices = [3, 5]\nprint(price)',
    message: "NameError: name 'price' is not defined",
    good: 'prices = [3, 5]\nprint(prices)',
    lesson: 'first-program',
  },
  {
    name: 'SyntaxError',
    means: 'Python could not read the code, so none of it ran.',
    fix: 'Check the line it names and the one before it: a bracket or quote that is never closed, a missing colon after if, for or def, or = where you meant ==.',
    bad: 'if total > 10\n    print("big")',
    message: "SyntaxError: expected ':'",
    good: 'if total > 10:\n    print("big")',
    lesson: 'true-or-false',
  },
  {
    name: 'IndentationError',
    means: 'The spaces at the start of a line do not fit. Python uses them to see which lines belong together.',
    fix: 'Lines inside if, for or def start with four spaces, all the same. A line that belongs to nothing starts at the very left.',
    bad: 'for word in words:\nprint(word)',
    message: "IndentationError: expected an indented block after 'for' statement on line 1",
    good: 'for word in words:\n    print(word)',
    lesson: 'loops',
  },
  {
    name: 'TypeError',
    means: 'A value is of the wrong kind for what you do with it, such as adding text to a number, or a function got too many or too few arguments.',
    fix: 'Print type(value) for the values in that line. Convert with int(), float() or str(). If the message mentions NoneType, a function before it returned nothing.',
    bad: 'age = "30"\nprint(age + 1)',
    message: 'TypeError: can only concatenate str (not "int") to str',
    good: 'age = "30"\nprint(int(age) + 1)',
    lesson: 'text-and-strings',
  },
  {
    name: 'ValueError',
    means: 'The value is of the right kind, but its content does not work here.',
    fix: 'Print the value just before the line. Text with letters cannot become a number, and unpacking needs as many names as there are items.',
    bad: 'int("12 kg")',
    message: "ValueError: invalid literal for int() with base 10: '12 kg'",
    good: 'int("12 kg".split()[0])',
    lesson: 'errors-and-debugging',
  },
  {
    name: 'IndexError',
    means: 'You asked for a position that the list does not have.',
    fix: 'Positions start at 0, so a list of 3 items ends at position 2. The last item is always items[-1]. Check whether the list is empty.',
    bad: 'days = ["Mon", "Tue", "Wed"]\nprint(days[3])',
    message: 'IndexError: list index out of range',
    good: 'days = ["Mon", "Tue", "Wed"]\nprint(days[-1])',
    lesson: 'lists',
  },
  {
    name: 'KeyError',
    means: 'The dictionary has no such key.',
    fix: 'Print the dictionary’s keys: spelling and capitals must match. When a key may be missing, use d.get(key, default).',
    bad: 'ages = {"Ana": 30}\nprint(ages["ana"])',
    message: "KeyError: 'ana'",
    good: 'ages = {"Ana": 30}\nprint(ages.get("ana", "unknown"))',
    lesson: 'dictionaries',
  },
  {
    name: 'AttributeError',
    means: 'The value has no method or attribute with that name.',
    fix: 'Check the spelling, and that the value is what you think: a list has append, text has split. NoneType means the variable holds nothing, often because of x = x.sort().',
    bad: 'words = ["b", "a"].sort()\nwords.append("c")',
    message: "AttributeError: 'NoneType' object has no attribute 'append'",
    good: 'words = sorted(["b", "a"])\nwords.append("c")',
    lesson: 'lists',
  },
  {
    name: 'ZeroDivisionError',
    means: 'Something was divided by zero.',
    fix: 'Find out why the number under the line is 0. An empty list has the length 0, which breaks an average: check for it first.',
    bad: 'scores = []\nprint(sum(scores) / len(scores))',
    message: 'ZeroDivisionError: division by zero',
    good: 'scores = []\nprint(sum(scores) / len(scores) if scores else 0)',
    lesson: 'errors-and-debugging',
  },
  {
    name: 'UnboundLocalError',
    means: 'A function reads a variable before it gives it a value. Because the function assigns to that name, Python treats it as the function’s own.',
    fix: 'Pass the value in as an argument and return the new one, or use another name inside the function.',
    bad: 'count = 0\ndef add():\n    count = count + 1\nadd()',
    message: "UnboundLocalError: cannot access local variable 'count' where it is not associated with a value",
    good: 'def add(count):\n    return count + 1\ncount = add(0)',
    lesson: 'functions',
  },
  {
    name: 'ModuleNotFoundError',
    means: 'There is no library with that name here.',
    fix: 'Check the spelling. NumPy and many other packages load by themselves in this browser; some, such as PyTorch, cannot run in one.',
    bad: 'import nunpy',
    message: "ModuleNotFoundError: No module named 'nunpy'",
    good: 'import numpy',
    lesson: 'arrays',
  },
  {
    name: 'RecursionError',
    means: 'A function keeps calling itself without ever stopping.',
    fix: 'The function needs a case in which it returns without calling itself, and every call has to get closer to that case.',
    bad: 'def countdown(n):\n    return countdown(n - 1)\ncountdown(3)',
    message: 'RecursionError: maximum recursion depth exceeded',
    good: 'def countdown(n):\n    return "go" if n == 0 else countdown(n - 1)\ncountdown(3)',
    lesson: 'functions',
  },
  {
    name: 'AssertionError',
    means: 'An assert line checked something, and it was not true.',
    fix: 'Read the text after the name: the check says what it expected. Print the value it looks at.',
    bad: 'total = 9\nassert total == 10, "The total should be 10."',
    message: 'AssertionError: The total should be 10.',
    good: 'total = 10\nassert total == 10, "The total should be 10."',
    lesson: 'errors-and-debugging',
  },
]

const SAME: Record<string, string> = { TabError: 'IndentationError', ImportError: 'ModuleNotFoundError' }

export const guideFor = (name: string): ErrorGuide | null => ERROR_GUIDES.find((guide) => guide.name === (SAME[name] ?? name)) ?? null

/** What to say under code that stopped with an error, as Markdown. The message itself is in the output. */
export function explainError(name: string): string {
  const guide = guideFor(name)
  if (!guide) return 'Your code stopped with an error. The last line of the message below says what went wrong.'
  return `Your code stopped with an error. **${name}:** ${guide.means} ${guide.fix} [More about it](/errors#${guide.name.toLowerCase()})`
}
