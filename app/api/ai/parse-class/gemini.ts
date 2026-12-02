// app/api/ai/parse-class/gemini.ts
let globalKeyIndex = 0;
const keyCooldownMap = new Map<string, number>();

export function getRotatedGeminiKeys(rawKeys: string[]): string[] {
  const now = Date.now();
  const availableKeys = rawKeys.filter((k) => (keyCooldownMap.get(k) || 0) <= now);
  const pool = availableKeys.length > 0 ? availableKeys : rawKeys;

  const rotated: string[] = [];
  const start = globalKeyIndex % pool.length;
  for (let i = 0; i < pool.length; i++) {
    rotated.push(pool[(start + i) % pool.length]);
  }

  globalKeyIndex = (globalKeyIndex + 1) % pool.length;
  return rotated;
}

export function markKeyCooldown(apiKey: string, durationMs = 60000): void {
  console.warn(
    `[Gemini Rotator] Key ...${apiKey.slice(-6)} dính Rate Limit (429). Tạm khóa trong ${durationMs / 1000}s.`
  );
  keyCooldownMap.set(apiKey, Date.now() + durationMs);
}

export async function callGemini(prompt: string): Promise<{
  text: string;
  attempted: boolean;
  failed: boolean;
}> {
  const rawGeminiKeys = [
    process.env.GEMINI_API_KEY,
    process.env.GEMINI_API_KEY_2,
    process.env.GEMINI_API_KEY_3,
  ].filter((k): k is string => !!k && k.length > 10);

  if (rawGeminiKeys.length === 0) {
    return { text: "", attempted: false, failed: false };
  }

  const modelsToTry = ["gemini-2.0-flash", "gemini-1.5-flash", "gemini-1.5-flash-8b"];
  const candidateKeys = getRotatedGeminiKeys(rawGeminiKeys);

  for (const modelName of modelsToTry) {
    for (const apiKey of candidateKeys) {
      try {
        const { GoogleGenerativeAI } = await import("@google/generative-ai");
        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({
          model: modelName,
          generationConfig: { responseMimeType: "application/json" },
        });
        const result = await model.generateContent(prompt);
        const text = result.response.text();
        if (text) {
          return { text, attempted: true, failed: false };
        }
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        console.warn(`✗ model=${modelName} key=...${apiKey.slice(-6)}:`, msg.slice(0, 80));

        if (
          msg.includes("429") ||
          msg.includes("RESOURCE_EXHAUSTED") ||
          msg.includes("Quota exceeded")
        ) {
          markKeyCooldown(apiKey, 60000);
          continue;
        }
        break;
      }
    }
  }

  console.warn("Tất cả Gemini keys/models thất bại, fallback sang 9Router");
  return { text: "", attempted: true, failed: true };
}

export async function callNineRouter(
  ninerouterUrl: string,
  ninerouterKey: string | null,
  systemContent: string,
  userMessage: string
): Promise<string> {
  const endpoint = `${ninerouterUrl.replace(/\/$/, "")}/v1/chat/completions`;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (ninerouterKey) {
    headers["Authorization"] = `Bearer ${ninerouterKey}`;
  }

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: "google/gemini-2.0-flash",
        messages: [
          { role: "system", content: systemContent },
          { role: "user", content: userMessage },
        ],
        temperature: 0.1,
        stream: false,
      }),
    });

    if (!res.ok) {
      await res.text();
      if (res.status === 429) {
        throw Object.assign(new Error("AI đang quá tải. Vui lòng thử lại sau vài giây."), {
          _friendly: true,
        });
      }
      if (res.status === 401 || res.status === 403) {
        throw Object.assign(
          new Error("9Router API Key không hợp lệ. Vui lòng kiểm tra cài đặt."),
          { _friendly: true }
        );
      }
      throw Object.assign(
        new Error(`9Router không phản hồi (${res.status}). Thử lại sau nhé.`),
        { _friendly: true }
      );
    }

    const responseData = await res.json();
    return responseData.choices?.[0]?.message?.content || "";
  } catch (routerErr: unknown) {
    if (routerErr instanceof Error && (routerErr as Error & { _friendly?: boolean })._friendly) {
      throw routerErr;
    }
    const rErrMsg = routerErr instanceof Error ? routerErr.message : String(routerErr);
    if (
      rErrMsg.includes("fetch failed") ||
      rErrMsg.includes("ENOTFOUND") ||
      rErrMsg.includes("ECONNREFUSED")
    ) {
      throw Object.assign(
        new Error(
          "Không thể kết nối đến 9Router. Kiểm tra URL trong Cài đặt ⚙️ và kết nối mạng nhé."
        ),
        { _friendly: true }
      );
    }
    throw Object.assign(new Error("AI gặp sự cố kết nối. Thử lại sau nhé."), {
      _friendly: true,
    });
  }
}
