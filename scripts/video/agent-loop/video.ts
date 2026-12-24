import type { VideoScript } from '../script.ts'

export default {
  lesson: 'agent-loop',
  title: 'The agent loop',
  description: 'The few lines that turn a language model into an agent: call the model, run the tool it asks for, send the result back, and repeat.',
  hook: {
    ask: ['What makes a chatbot', 'an agent?'],
    code: 'while True:\n    reply = model(messages)\n    ...',
    note: 'one loop',
  },
  before: ['start', 'one-turn', 'second-request'],
  phone: 640,
  beats: [
    { say: '[curious] What turns a language model into an agent? [pause] One loop. [pause]', scene: 'hook' },
    { say: '[confident] This is the agent loop, in {60 seconds|sixty seconds}. [pause]', scene: 'title' },
    { say: 'Every round starts with a call to the model.', scene: 'lesson', look: 'cell', do: [{ mark: 'reply = model(messages)', on: 'call' }] },
    { say: 'If the reply is an answer, return it. [pause]', fill: 'parsed[1]' },
    { say: 'If it asks for a tool, run the tool. [pause]', mark: 'result = run_tool(parsed[1], parsed[2])' },
    { say: 'Then add the request to the conversation,', fill: '{"role": "assistant", "content": reply}' },
    { say: 'and the result right after it. [pause]', fill: '{"role": "tool", "content": result}' },
    { say: 'Run it. How many pens are in stock? [pause]', run: true, do: [{ mark: 'How many pens are in stock?', on: 'many' }] },
    { say: 'One tool call, then the answer. [pause]', mark: "tool: get_stock {'item': 'pen'} -> 250", do: [{ mark: 'We have 250 pens in stock.', on: 'answer' }] },
    { say: 'Now a harder one. What do five backpacks cost? [pause]', fill: 'run_agent("How much do 5 backpacks cost?")' },
    { say: 'Two calls this time. It looks up the price, then it multiplies. [pause]', run: true, do: [{ mark: 'get_price', on: 'price' }, { mark: 'calculator', on: 'multiplies' }] },
    { say: 'You never told it the steps. The model chose them. [pause]', mark: '5 backpacks cost 160.00.' },
    { say: '[warmly] That was one lesson from Mind to Code, a free course in Python and AI.', scene: 'course' },
    { say: 'It runs in your browser, and checks every step. [pause]' },
    { say: 'Try the next one, at {mindtocode.com|mind to code dot com}.', scene: 'outro' },
  ],
} satisfies VideoScript
