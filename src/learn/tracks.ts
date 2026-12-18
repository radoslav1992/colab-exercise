/**
 * The tracks of the course and the order of their lessons. Each name is a file in /lessons
 * (the lesson's address is /lesson/<name>). A test checks that every file is listed once.
 *
 * The course starts from nothing (the first track assumes no Python at all), works up through
 * NumPy and machine learning to how language models, transformers, large pre-trained models,
 * diffusion and speech processing work, and ends with five tracks on building agents.
 */
import type { Track } from './types.ts'

export const TRACKS: Track[] = [
  {
    id: 'python-start',
    title: 'Python from zero',
    description: 'Never written a line of code? Start here: values, text, decisions, lists, loops and functions, one small step at a time.',
    doodle: 'first-code',
    lessons: ['first-program', 'text-and-strings', 'true-or-false', 'lists', 'loops', 'functions'],
  },
  {
    id: 'python-tools',
    title: 'Python building blocks',
    description: 'The rest of the Python you need for data and AI: dictionaries, sets, comprehensions, text handling, errors and classes.',
    doodle: 'blocks',
    lessons: ['dictionaries', 'tuples-and-sets', 'comprehensions', 'strings-in-depth', 'errors-and-debugging', 'classes'],
  },
  {
    id: 'numpy-start',
    title: 'NumPy: maths on whole arrays',
    description: 'The library under every AI model in Python. Work on thousands of numbers at once instead of one at a time.',
    doodle: 'grid',
    lessons: ['arrays', 'indexing-and-slicing', 'array-maths', 'broadcasting', 'matrix-multiplication', 'random-numbers'],
  },
  {
    id: 'ml-start',
    title: 'Machine learning from the ground up',
    description: 'What a model is, how it learns from examples, and how to tell whether it learned anything. No library does it for you.',
    doodle: 'fit-line',
    lessons: ['what-is-a-model', 'learning-from-examples', 'fitting-a-line', 'nearest-neighbours', 'train-and-test'],
  },
  {
    id: 'next-word',
    title: 'How a language model picks the next word',
    description: 'Text becomes numbers, numbers become probabilities, and one word is drawn. You build each part yourself.',
    doodle: 'language-model',
    lessons: ['tokens', 'counting-next-words', 'softmax', 'temperature', 'sampling'],
  },
  {
    id: 'tokenizers',
    title: 'Tokenizers: how text is cut into pieces',
    description: 'Why models read "token" and "ization" instead of words or letters. Build byte-pair encoding, the tokenizer of GPT models.',
    doodle: 'pieces',
    lessons: ['characters-and-bytes', 'counting-pairs', 'merging-pairs', 'training-bpe', 'bpe-encode-decode'],
  },
  {
    id: 'meaning',
    title: 'Meaning as vectors',
    description: 'Words become lists of numbers, and words with similar meanings end up close together.',
    doodle: 'sparkle',
    lessons: ['word-vectors', 'nearest-words', 'embedding-table'],
  },
  {
    id: 'gradient-descent',
    title: 'Training: learning by small steps',
    description: 'How every neural network learns: measure the error, find which way is downhill, take a small step, repeat.',
    doodle: 'downhill',
    lessons: ['slopes', 'downhill', 'two-parameters', 'mini-batches', 'momentum'],
  },
  {
    id: 'neural-networks',
    title: 'A neural network from scratch',
    description: 'Neurons, layers, a loss, and backpropagation written by hand. Then train the network and watch it learn.',
    doodle: 'network',
    lessons: ['one-neuron', 'layers', 'loss-functions', 'backpropagation', 'training-loop', 'classifying-points'],
  },
  {
    id: 'attention',
    title: 'Attention',
    description: 'The step at the heart of the transformer: every word decides how much to look at every other word.',
    doodle: 'attention',
    lessons: ['attention-weights', 'self-attention'],
  },
  {
    id: 'transformer',
    title: 'A tiny transformer, end to end',
    description: 'Positions, masks, many heads and residual connections, stacked into a small GPT that writes text.',
    doodle: 'stack',
    lessons: ['positions', 'causal-mask', 'multi-head-attention', 'residuals-and-layer-norm', 'transformer-block', 'generate-text'],
  },
  {
    id: 'pretrained',
    title: 'Large pre-trained models',
    description: 'How GPT and BERT learn from plain text, how big they are, and how to adapt one to your own task: frozen features, fine-tuning and LoRA.',
    doodle: 'pretrained',
    lessons: ['labels-for-free', 'encoders-and-decoders', 'counting-parameters', 'frozen-features', 'fine-tuning', 'lora'],
  },
  {
    id: 'diffusion',
    title: 'Diffusion: pictures out of noise',
    description: 'How image generators work: add noise step by step, learn to take it away, then start from pure noise.',
    doodle: 'diffusion',
    lessons: ['adding-noise', 'noise-schedule', 'predicting-noise', 'denoising-step', 'sampling-loop'],
  },
  {
    id: 'sound',
    title: 'Sound as numbers',
    description: 'What a microphone records and how a speech model sees it: samples, frames, the spectrum, the spectrogram and mel features.',
    doodle: 'wave',
    lessons: ['sound-waves', 'frames-and-energy', 'spectrum', 'spectrogram', 'mel-features'],
  },
  {
    id: 'speech-apps',
    title: 'Speech applications',
    description: 'Small versions of what speech technology does: find speech, measure pitch, spot a word, decode a recognizer, score a transcript, make a vowel.',
    doodle: 'speech-to-text',
    lessons: ['voice-activity', 'pitch', 'keyword-spotting', 'ctc-decoding', 'word-error-rate', 'speech-synthesis'],
  },
  {
    id: 'evaluation',
    title: 'Is the model any good?',
    description: 'Accuracy, baselines, precision and recall, perplexity, and how to test a language model with an eval of your own.',
    doodle: 'score',
    lessons: ['accuracy-and-baselines', 'precision-and-recall', 'perplexity', 'comparing-texts', 'evals-for-llms'],
  },
  {
    id: 'prompting',
    title: 'Talking to a language model in code',
    description: 'Messages and roles, prompt templates, examples in the prompt, JSON you can trust, and the limits of the context window.',
    doodle: 'messages',
    lessons: ['messages-and-roles', 'prompt-templates', 'few-shot-examples', 'structured-output', 'context-window'],
  },
  {
    id: 'rag',
    title: 'Retrieval: give the model the right text',
    description: 'Cut documents into chunks, find the ones that answer a question, and put them in the prompt. Then measure how well it works.',
    doodle: 'search',
    lessons: ['chunking', 'bag-of-words', 'tf-idf', 'similarity-search', 'augmented-prompt', 'retrieval-quality'],
  },
  {
    id: 'agents-start',
    title: 'Build your first agent',
    description: 'A language model in a loop with tools. Write the tools, read the model’s requests, run them, and stop when the job is done.',
    doodle: 'agent-loop',
    lessons: ['what-is-an-agent', 'tools', 'tool-calls', 'agent-loop', 'stopping-and-limits', 'when-tools-fail'],
  },
  {
    id: 'agents-memory-planning',
    title: 'Agents that remember and plan',
    description: 'Memory across turns, notes that last, thinking before acting, plans, checking its own work, and agents that work together.',
    doodle: 'notes',
    lessons: ['conversation-memory', 'notes-and-state', 'react', 'plan-then-act', 'reflection', 'multi-agent'],
  },
  {
    id: 'agents-practice',
    title: 'Agents you can trust',
    description: 'Tool schemas, guardrails, prompt injection, budgets, traces and tests: what it takes to let an agent loose.',
    doodle: 'shield',
    lessons: ['tool-schemas', 'guardrails', 'prompt-injection', 'budgets', 'tracing', 'testing-agents'],
  },
  {
    id: 'data-agent',
    title: 'An agent for business data',
    description: 'A ReAct agent that answers questions about orders: tools described from their functions, a scratchpad, a query tool, checks, and tools in a chain.',
    doodle: 'table',
    lessons: ['tools-from-functions', 'scratchpad', 'query-tool', 'safe-queries', 'tool-chaining', 'ambiguous-questions'],
  },
  {
    id: 'a2a',
    title: 'Agents that talk to each other',
    description: 'The ideas of the A2A protocol in small: agent cards, tasks and messages, an orchestrator that plans from the cards, chained results, retries.',
    doodle: 'plane',
    lessons: ['agent-cards', 'tasks-and-messages', 'dynamic-routing', 'output-chaining', 'retry-and-degrade'],
  },
]

/** Every lesson's name, in course order. */
export const LESSON_ORDER: string[] = TRACKS.flatMap((track) => track.lessons)
