#!/usr/bin/env node
// Developer-only helper that offloads low-risk drafting to a local llama.cpp server.
// Not used at build or runtime. Review everything it writes before committing.
//
//   node tools/llm/cli.mjs ask "prompt"                       prints the answer
//   node tools/llm/cli.mjs draft <out-file> "prompt" [--context file ...]
//                                                              writes the answer to a file
//
// Env: LLM_BASE_URL (default http://127.0.0.1:64667/v1), LLM_MODEL
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const BASE = (process.env.LLM_BASE_URL || 'http://127.0.0.1:64667/v1').replace(/\/$/, '');
const MODEL =
  process.env.LLM_MODEL || 'HauhauCS/Qwen3.6-35B-A3B-Uncensored-HauhauCS-Aggressive:Q4_K_M';

const SYSTEM =
  'You are a careful senior front-end engineer drafting code and copy for a React 19, TypeScript, MUI, ' +
  'GSAP and Storybook codebase. Reply with only the requested file content, no commentary. ' +
  'Do not wrap output in markdown fences unless asked.';

async function complete(prompt, context = '') {
  const res = await fetch(`${BASE}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: MODEL,
      temperature: 0.2,
      messages: [
        { role: 'system', content: SYSTEM },
        { role: 'user', content: context ? `${context}\n\n---\n${prompt}` : prompt },
      ],
    }),
  });
  if (!res.ok)
    throw new Error(`LLM server returned ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const json = await res.json();
  let text = json.choices?.[0]?.message?.content ?? '';
  // Drop any reasoning block some Qwen builds emit.
  text = text.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
  return text.replace(/^```[a-z]*\n([\s\S]*?)\n```$/i, '$1');
}

const [cmd, ...rest] = process.argv.slice(2);
try {
  if (cmd === 'ask') {
    console.log(await complete(rest.join(' ')));
  } else if (cmd === 'draft') {
    const [out, prompt, ...flags] = rest;
    if (!out || !prompt) throw new Error('Usage: draft <out-file> "prompt" [--context file ...]');
    const ctxFiles = flags[0] === '--context' ? flags.slice(1) : [];
    const context = (
      await Promise.all(ctxFiles.map(async (f) => `// ${f}\n${await readFile(f, 'utf8')}`))
    ).join('\n\n');
    const text = await complete(prompt, context);
    await mkdir(path.dirname(out), { recursive: true });
    await writeFile(out, text + '\n');
    console.log(`Wrote ${out} (${text.length} chars). Review before committing.`);
  } else {
    console.error('Usage: cli.mjs ask "prompt" | draft <out> "prompt" [--context files...]');
    process.exit(2);
  }
} catch (err) {
  console.error(`llm: ${err.message}`);
  process.exit(1);
}
