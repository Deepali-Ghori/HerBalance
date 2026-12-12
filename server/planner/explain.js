"use strict";
// Optional AI layer. Off unless USE_AI=1 and ANTHROPIC_API_KEY are set.
// It only rewords the short "reason" lines. It never changes times, titles or which tasks are placed,
// and it sees only activity titles and reasons: no health status, names or contact details.
async function polishReasons(data) {
  if (process.env.USE_AI !== "1" || !process.env.ANTHROPIC_API_KEY || !data.days || !data.days.length) return data;
  try {
    const refs = [];
    data.days.forEach(d => d.activities.forEach(a => { if (a.reason && refs.length < 80) refs.push(a); }));
    if (!refs.length) return data;
    const prompt = "Rewrite each reason as one short, warm sentence of at most 18 words. Keep the meaning. " +
      "Do not give medical advice and do not mention times. Return ONLY a JSON array of strings, same length and order.\n" +
      JSON.stringify(refs.map(a => ({ title: a.title, reason: a.reason })));
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5", max_tokens: 2000, messages: [{ role: "user", content: prompt }] }),
      signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) return data;
    const body = await res.json();
    const out = JSON.parse(body.content[0].text.trim());
    if (!Array.isArray(out) || out.length !== refs.length || !out.every(s => typeof s === "string" && s.length > 0 && s.length < 200)) return data;
    refs.forEach((a, i) => { a.reason = out[i]; });
    return data;
  } catch (e) {
    return data; // any failure: keep the rule-based reasons
  }
}
module.exports = { polishReasons };
