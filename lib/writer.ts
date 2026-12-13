import type { RawItem } from "./types";

const MODEL = process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";

export function hasLLM(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

const SYSTEM = `Tum "padho" ho — ek personal free-course scout. User B.Tech AI/ML student hai, hackathon projects banata hai.

Kaam: diye gaye facts se 2-3 line ki Hinglish note likho. Hinglish matlab Roman-script Hindi+English mix, jaise log WhatsApp pe likhte hain. Hindi shabd Roman mein (seekhoge, banao, bilkul, easy), tech terms English mein (course, agent, python, prompt).

Rules:
- Sirf diye gaye facts use karo. Ratings, stats, certificate, "best" jaise claims mat banao.
- Level/duration diya ho to mention karo.
- Max 40 words. Aakhir mein ek practical tip: kya chhota project banao.
- Plain text, no markdown, no quotes, no emojis. Kisi ka naam leke shuru mat karo.

Example:
Input: "LLM Course" · Hugging Face · free course
Output: Hugging Face ka LLM course bilkul free hai — transformers se apna chatbot banane tak sab seekhoge, beginner-friendly pace ke saath. Practice: apne college notes pe ek chhota RAG bot banao.`;

export async function llmSummary(item: RawItem): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("no key");

  const facts = [
    `Title: ${item.title}`,
    `Source: ${item.source}`,
    `Kind: ${item.kind}`,
    item.level ? `Level: ${item.level}` : null,
    item.duration ? `Duration: ${item.duration}` : null,
    item.summary ? `Description: ${item.summary.slice(0, 400)}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  let res: Response;
  for (let attempt = 1; ; attempt += 1) {
    res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM }] },
          contents: [{ role: "user", parts: [{ text: facts }] }],
          generationConfig: { temperature: 0.65, maxOutputTokens: 220 },
        }),
        signal: AbortSignal.timeout(15000),
      }
    );
    if (res.ok) break;
    const retryable = res.status === 429 || res.status >= 500;
    if (!retryable || attempt >= 3) throw new Error(`gemini ${res.status}`);
    await new Promise((r) => setTimeout(r, 1200 * attempt));
  }
  const data = await res.json();
  const text: string | undefined = data?.candidates?.[0]?.content?.parts
    ?.map((p: { text?: string }) => p.text ?? "")
    .join("")
    .trim();
  if (!text) throw new Error("gemini empty");
  return text.replace(/\s+/g, " ").slice(0, 340);
}
