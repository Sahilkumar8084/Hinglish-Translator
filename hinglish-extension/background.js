const MODEL = "gemini-3.5-flash-lite";
const URL_API = "https://generativelanguage.googleapis.com/v1beta/models/" + MODEL + ":generateContent";

const PROMPT = `Translate each item's "text" from English to simple Hinglish (Hindi written in Roman script, the way Indian students talk).
Rules:
- Keep programming terms, keywords, function names, code and product names in English (variable, function, loop, printf, compiler).
- "context" is only for understanding. Translate only "text", even if it is a fragment of a sentence.
- Keep the meaning exact. Do not explain or add anything.
Return only a JSON array of strings, same length and order as the input.
Input:
`;

async function hashKey(text)
{
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function callGemini(items, apiKey)
{
    for (let attempt = 0; attempt < 4; attempt++)
    {
        const response = await fetch(URL_API,
        {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
            body: JSON.stringify(
            {
                contents: [{ parts: [{ text: PROMPT + JSON.stringify(items) }] }],
                generationConfig: { responseMimeType: "application/json" }
            })
        });

        if (response.status === 429 || response.status === 503)
        {
            await new Promise((resolve) => setTimeout(resolve, 8000 * (attempt + 1)));
            continue;
        }
        const data = await response.json();
        if (!response.ok)
        {
            throw new Error(data.error?.message || "API error " + response.status);
        }
        const results = JSON.parse(data.candidates[0].content.parts.map((p) => p.text || "").join(""));
        if (!Array.isArray(results) || results.length !== items.length)
        {
            throw new Error("Model ne galat format diya, dobara button dabao.");
        }
        return results;
    }
    throw new Error("Free limit khatam ya server busy. Thodi der baad try karo.");
}

async function translate(items)
{
    const { apiKey } = await chrome.storage.local.get("apiKey");
    if (!apiKey)
    {
        throw new Error("Pehle popup me API key daalo.");
    }
    const cacheKey = await hashKey(JSON.stringify(items));
    const cached = await chrome.storage.local.get(cacheKey);
    if (cached[cacheKey])
    {
        return cached[cacheKey];
    }
    const results = await callGemini(items, apiKey);
    await chrome.storage.local.set({ [cacheKey]: results });
    return results;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) =>
{
    translate(message.items)
        .then((results) => sendResponse({ results }))
        .catch((error) => sendResponse({ error: error.message }));
    return true;
});
