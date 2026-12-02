import axios from "axios";

export default async function geminiResponse(command, assistantName, userName, language) {
  const key = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  const result = (response) => ({ type: "general", userInput: command, response });
  const say = (english, hindi) => result(language === "hi-IN" ? hindi : english);

  if (!key || key === "YOUR_GEMINI_API_KEY") {
    return say("Set GEMINI_API_KEY in backend/.env and restart the backend.",
      "backend/.env में GEMINI_API_KEY सेट करें और सर्वर फिर शुरू करें।");
  }

  try {
    const { data } = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        systemInstruction: { parts: [{ text:
          `You are ${assistantName || "Assistant"}, configured by ${userName}. Reply in ${language === "hi-IN" ? "Hindi in Devanagari" : "English"} in plain text suitable for speaking. Keep simple answers brief.`,
        }] },
        contents: [{ role: "user", parts: [{ text: command }] }],
        generationConfig: { maxOutputTokens: 2048 },
      },
      { headers: { "x-goog-api-key": key }, timeout: 22000 },
    );
    const candidate = data.candidates?.[0];
    const answer = candidate?.content?.parts
      ?.filter((part) => !part.thought && typeof part.text === "string")
      .map((part) => part.text).join("").trim();
    if (answer) return result(answer);
    return say("Gemini returned no answer. Try rephrasing your question.",
      "Gemini से जवाब नहीं मिला। सवाल दूसरे शब्दों में पूछें।");
  } catch (error) {
    const status = error.response?.status;
    const reason = error.response?.data?.error?.details?.find((detail) => detail.reason)?.reason;
    console.error("[Gemini]", status || error.code || "request failed", reason || "");
    if (status === 429) return say("Gemini quota was reached. Check usage in Google AI Studio or try again later.", "Gemini की उपयोग सीमा पूरी हो गई है। बाद में कोशिश करें।");
    if (status === 401 || status === 403 || reason === "API_KEY_INVALID") return say("Gemini rejected the API key or its permissions. Check GEMINI_API_KEY in backend/.env.", "Gemini API कुंजी या उसकी अनुमति जांचें।");
    if (status === 404) return say("The configured Gemini model is unavailable. Check GEMINI_MODEL in backend/.env.", "GEMINI_MODEL में चुना गया मॉडल उपलब्ध नहीं है।");
    if (error.code === "ECONNABORTED") return say("Gemini took too long to reply. Please try again.", "Gemini का जवाब आने में देर हुई। फिर कोशिश करें।");
    return say("Gemini could not complete the request. Check the backend console for the status.", "Gemini अनुरोध पूरा नहीं कर सका। सर्वर कंसोल देखें।");
  }
}
