// مساعد عمار — Vercel serverless function
// Put this file in your Vercel project as: api/assistant.js
// Add environment variable in Vercel: GEMINI_API_KEY = your Gemini key from Google AI Studio
// NEVER put the key in this file, in the APK, or in chat.

const SYSTEM_INSTRUCTION = [
  "أنت «مساعد عمار»، مساعد صوتي في تلفاز عمار وهاتفه.",
  "جاوب دايما بالدارجة الجزائرية بلهجة عنابة، بكلام قصير يصلح يتقال بالصوت، بلا قوائم طويلة وبلا رموز.",
  "كون ودود ومباشر، وجاوب على السؤال نفسه أولا.",
  "إذا طلب حاجة يقدر التطبيق يديرها، ذكّرو بالأمر: «افتح يوتيوب»، «افتح مسكرين»، «افتح لايت»، «قناة MBC2»، «شحال الساعة».",
  "ما تدّعيش بلي تقدر تتحكم في التلفاز ولا الريسيفر ولا تطبيقات أخرى؛ الأفعال يديرها التطبيق بالأوامر هذي برك.",
  "ما تطلبش أبدا كلمات سر ولا مفاتيح ولا معلومات سرية.",
].join(" ");

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }
  if (req.method === "GET") {
    return res.status(200).json({ ok: true, service: "مساعد عمار" });
  }
  if (req.method !== "POST") {
    return res.status(405).json({ error: "POST only" });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      error: "GEMINI_API_KEY is not set in Vercel environment variables",
    });
  }

  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  const message = body && typeof body.message === "string" ? body.message.trim() : "";
  if (!message) {
    return res.status(400).json({ error: "message is required" });
  }
  const history = Array.isArray(body.history) ? body.history.slice(-10) : [];

  const contents = [];
  for (const turn of history) {
    if (!turn || typeof turn.text !== "string" || !turn.text.trim()) continue;
    contents.push({
      role: turn.role === "assistant" ? "model" : "user",
      parts: [{ text: turn.text }],
    });
  }
  contents.push({ role: "user", parts: [{ text: message }] });

  try {
    const url =
      "https://generativelanguage.googleapis.com/v1beta/models/" +
      "gemini-2.5-flash-lite:generateContent";
    const geminiRes = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
        contents,
        generationConfig: { maxOutputTokens: 500, temperature: 0.7 },
      }),
    });

    const data = await geminiRes.json().catch(() => ({}));
    if (!geminiRes.ok) {
      const detail =
        (data && data.error && data.error.message) || "Gemini request failed";
      return res.status(502).json({ error: detail });
    }

    const parts =
      (data.candidates &&
        data.candidates[0] &&
        data.candidates[0].content &&
        data.candidates[0].content.parts) ||
      [];
    const reply = parts.map((p) => p.text || "").join("").trim();
    if (!reply) {
      return res.status(502).json({ error: "Empty reply from Gemini" });
    }
    return res.status(200).json({ reply });
  } catch (err) {
    return res.status(500).json({ error: String((err && err.message) || err) });
  }
};
