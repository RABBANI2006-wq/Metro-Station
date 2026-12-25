import { reply } from '../../shared/chatbot.js';

/** Local model answers app questions. An LLM is used only for unknown questions, and only if a key is set. */
export async function ask(message, live, { apiKey = process.env.ANTHROPIC_API_KEY, fetchImpl = fetch } = {}) {
  const local = reply(message, live);
  if (local.intent !== 'unknown' || !apiKey) return local;
  try {
    const res = await fetchImpl('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: process.env.AI_MODEL || 'claude-haiku-5-5',
        max_tokens: 300,
        system: 'You are the help assistant of an unofficial student project about Bengaluru Namma Metro. Be brief. Never invent fares, timings or station facts; say you do not know.',
        messages: [{ role: 'user', content: message }],
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`AI ${res.status}`);
    const data = await res.json();
    const text = data.content?.find((c) => c.type === 'text')?.text;
    return text ? { intent: 'unknown', message: text, source: 'llm' } : local;
  } catch {
    return local; // the chatbot keeps working if the AI service is down
  }
}
