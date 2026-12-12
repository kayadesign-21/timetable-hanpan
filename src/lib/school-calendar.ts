import "server-only";

// 학사일정 사진에서 학기·방학 이름과 날짜만 뽑는다 (S21).
// Google Gemini로 보내며(D21), 사진과 응답 원문은 DB·로그에 남기지 않는다 (D16). 오류는 상태 코드만 남긴다.

export type ExtractedTerm = {
  kind: "vacation" | "semester";
  name: string;
  start_date: string | null; // YYYY-MM-DD, 읽지 못하면 null
  end_date: string | null;
  uncertain: boolean; // 날짜가 흐리거나 연도를 추정했으면 true
};

// Gemini 응답 형식 (OpenAPI 부분집합)
const SCHEMA = {
  type: "OBJECT",
  required: ["terms"],
  properties: {
    terms: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        required: ["kind", "name", "start_date", "end_date", "uncertain"],
        propertyOrdering: [
          "kind",
          "name",
          "start_date",
          "end_date",
          "uncertain",
        ],
        properties: {
          kind: { type: "STRING", enum: ["vacation", "semester"] },
          name: { type: "STRING" },
          start_date: { type: "STRING", nullable: true },
          end_date: { type: "STRING", nullable: true },
          uncertain: { type: "BOOLEAN" },
        },
      },
    },
  },
};

const INSTRUCTIONS = `너는 한국 학교의 학사일정표 사진에서 학기와 방학 기간만 뽑는다.
- 학기(semester): 1학기, 2학기처럼 수업하는 기간. 개학일부터 방학식 전날(또는 학기 마지막 수업일)까지.
- 방학(vacation): 여름방학, 겨울방학, 봄방학처럼 방학식 다음 날부터 개학 전날까지.
- 시험, 행사, 공휴일, 재량휴업일은 넣지 않는다.
- 날짜는 YYYY-MM-DD. 사진에 연도가 없으면 학년도를 기준으로 추정하고 uncertain을 true로 한다.
- 날짜를 읽을 수 없으면 null로 두고 uncertain을 true로 한다. 지어내지 않는다.
- 이름은 사진에 쓰인 대로(예: "1학기", "여름방학"). 시간 순서대로 돌려준다.
- 학사일정표가 아니면 terms를 빈 배열로 돌려준다.`;

export class ExtractError extends Error {}

export async function extractTermsFromImage(
  imageDataUrl: string,
): Promise<ExtractedTerm[]> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new ExtractError("GEMINI_API_KEY가 설정되지 않았습니다.");
  const model = process.env.GEMINI_MODEL || "gemini-flash-latest";

  const m = /^data:(image\/[a-z]+);base64,(.+)$/.exec(imageDataUrl);
  if (!m) throw new ExtractError("사진 형식이 아닙니다.");

  // 무료 등급은 바쁠 때 503/429를 자주 돌려준다. 잠깐 쉬고 2번 더 시도한다.
  let res!: Response;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) await new Promise((r) => setTimeout(r, 2000 * attempt));
    res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: INSTRUCTIONS }] },
          contents: [
            {
              role: "user",
              parts: [
                { inlineData: { mimeType: m[1], data: m[2] } },
                { text: "이 학사일정표에서 학기와 방학을 뽑아 줘." },
              ],
            },
          ],
          generationConfig: {
            temperature: 0,
            responseMimeType: "application/json",
            responseSchema: SCHEMA,
            // 생각 단계를 줄여 응답을 40초 안팎으로 (기본값은 70초 넘게 걸렸다)
            thinkingConfig: { thinkingLevel: "low" },
          },
        }),
        signal: AbortSignal.timeout(90_000),
      },
    );
    if (![429, 500, 503].includes(res.status)) break;
  }
  if (!res.ok) {
    console.error(`gemini request failed: HTTP ${res.status}`);
    throw new ExtractError(`HTTP ${res.status}`);
  }
  const json = await res.json();
  const text = json?.candidates?.[0]?.content?.parts
    ?.map((p: { text?: string }) => p.text ?? "")
    .join("");
  try {
    const parsed = JSON.parse(text) as { terms: ExtractedTerm[] };
    return Array.isArray(parsed.terms) ? parsed.terms : [];
  } catch {
    console.error("gemini response unreadable");
    throw new ExtractError("응답을 읽지 못했습니다.");
  }
}
