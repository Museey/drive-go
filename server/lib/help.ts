// The call to Claude for น้องโก (PLAN-line-chatbot-2026-12-10.md, step 4): one request, the answer in the shape of
// help-core.ts ANSWER_SCHEMA. Nothing about the person goes to Anthropic: no LINE user id, no display name; only the
// system prompt (the same on every request), the chat's last messages and the new one.
//
// Settings (DigitalOcean → drivego-test → Settings → web → Environment Variables, encrypted; never in the repository):
//   ANTHROPIC_API_KEY    the key the owner makes in the Anthropic Console; without it the bot hands every question to the team
//   ANTHROPIC_BASE_URL   the tests' mock Claude (tests/support/claude-mock.ts); unset = Anthropic
import Anthropic from '@anthropic-ai/sdk';
import { type Answer, ANSWER_SCHEMA, type Approved, MODELS, type Turn, costUsd, messages, readAnswer, system, tokens } from './help-core.ts';

export const claudeOn = (env: Record<string, string | undefined> = process.env) => !!env.ANTHROPIC_API_KEY;

let client: Anthropic | null = null;
let clientKey = '';
function anthropic(): Anthropic {
  const key = `${process.env.ANTHROPIC_API_KEY}|${process.env.ANTHROPIC_BASE_URL ?? ''}`;
  if (!client || clientKey !== key) {
    // 45 seconds and one retry: LINE's reply token lasts about a minute (line-bot.ts pushes when it has run out).
    client = new Anthropic({ timeout: 45_000, maxRetries: 1 });
    clientKey = key;
  }
  return client;
}

export interface Asked {
  answer: Answer | null;          // null: refused, cut off or not in the shape (the bot hands over)
  model: string;
  stop: string;
  tokens: ReturnType<typeof tokens>;
  costUsd: number;
}

export async function ask(round: 1 | 2, history: Turn[], question: { text: string; image?: { type: string; data: Buffer } }, approved: Approved[]): Promise<Asked> {
  const m = MODELS[round];
  const r = await anthropic().beta.messages.create({
    model: m.model,
    max_tokens: 4000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: system(approved),
    messages: messages(history, question) as Anthropic.Beta.Messages.BetaMessageParam[],
    output_config: { effort: m.effort, format: { type: 'json_schema', schema: ANSWER_SCHEMA } },
  });
  const textOut = r.content.map(b => (b.type === 'text' ? b.text : '')).join('');
  const usage = r.usage as unknown as Parameters<typeof costUsd>[1];
  const model = String(r.model || m.model);
  return {
    answer: r.stop_reason === 'end_turn' ? readAnswer(textOut) : null,
    model,
    stop: String(r.stop_reason ?? ''),
    tokens: tokens(usage),
    costUsd: costUsd(model, usage),
  };
}
