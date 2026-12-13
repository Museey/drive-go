// A stand-in for Anthropic's Messages API (PLAN-line-chatbot-2026-12-10.md "เทสต์"): no test calls Claude or pays for a
// token. A real HTTP server on a random port, because the server calls it (ANTHROPIC_BASE_URL points here). Each
// request is kept for the test to look at (e.g. that no LINE user id is in it); the answer comes from the test's script.
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

export interface ClaudeRequest { headers: Record<string, string>; body: Record<string, unknown> }
// What the mock answers: the bot's fields (sent as the JSON text Claude would write), a stop reason, or an HTTP error.
export type Script = (req: ClaudeRequest, n: number) =>
  | { answer: Record<string, unknown>; usage?: Record<string, number> }
  | { stop: 'refusal' | 'max_tokens' }
  | { status: number }
  | { raw: string };

export interface ClaudeMock { url: string; requests: ClaudeRequest[]; script: Script; close(): Promise<void> }

export const reply = (text: string, extra: Record<string, unknown> = {}) =>
  ({ answer: { action: 'answer', sameTopic: false, reply: text, handoffReason: 'none', teamNote: '', imageNote: '', ...extra } });

export async function claudeMock(script: Script = () => reply('ตอบจากคู่มือ')): Promise<ClaudeMock> {
  const requests: ClaudeRequest[] = [];
  // Answers a scenario asked for, each for the first question whose chat holds its marker (scenarios share the mock).
  const queue: { for: string; out: ReturnType<Script> }[] = [];
  const mock: ClaudeMock = { url: '', requests, script, close: async () => {} };
  const server: Server = createServer((req, res) => {
    let raw = '';
    req.on('data', d => { raw += d; });
    req.on('end', () => {
      const send = (status: number, b: unknown) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(b)); };
      // Control routes for a test in another process: answers to give next (in order, by marker), and the requests so far.
      if (req.url === '/__test/queue' && req.method === 'POST') { queue.push(...JSON.parse(raw)); return send(200, {}); }
      if (req.url === '/__test/requests') return send(200, requests);
      if (req.method !== 'POST' || !(req.url ?? '').startsWith('/v1/messages')) return send(404, { type: 'error', error: { type: 'not_found_error', message: 'mock' } });
      const r: ClaudeRequest = { headers: Object.fromEntries(Object.entries(req.headers).map(([k, v]) => [k, String(v)])), body: JSON.parse(raw) };
      requests.push(r);
      const chat = JSON.stringify(r.body.messages);
      const i = queue.findIndex(q => chat.includes(q.for));
      const out = i >= 0 ? queue.splice(i, 1)[0].out : mock.script(r, requests.length);
      if ('status' in out) return send(out.status, { type: 'error', error: { type: out.status === 529 ? 'overloaded_error' : 'api_error', message: 'mock failure' } });
      const usage = { input_tokens: 1500, output_tokens: 300, cache_read_input_tokens: 45000, cache_creation_input_tokens: 0, ...('answer' in out ? out.usage : {}) };
      const text = 'answer' in out ? JSON.stringify(out.answer) : 'raw' in out ? out.raw : '';
      send(200, {
        id: `msg_mock_${requests.length}`, type: 'message', role: 'assistant', model: r.body.model,
        content: text ? [{ type: 'text', text }] : [],
        stop_reason: 'stop' in out ? out.stop : 'end_turn', stop_sequence: null, usage,
      });
    });
  });
  await new Promise<void>(ok => server.listen(0, '127.0.0.1', ok));
  mock.url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  mock.close = () => new Promise<void>(ok => server.close(() => ok()));
  return mock;
}

// From another process (a scenario): the answers the mock gives next to a chat that holds `marker` (the scenario's own
// tag: scenarios running side by side do not take each other's answers), and what it was asked.
export async function queueAnswers(url: string, marker: string, outs: ReturnType<Script>[]): Promise<void> {
  if (!marker) throw new Error('queueAnswers needs a marker');
  await fetch(`${url}/__test/queue`, { method: 'POST', body: JSON.stringify(outs.map(out => ({ for: marker, out }))) });
}
export async function claudeRequests(url: string): Promise<ClaudeRequest[]> {
  return (await fetch(`${url}/__test/requests`)).json() as Promise<ClaudeRequest[]>;
}
