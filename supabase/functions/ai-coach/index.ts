// AI coach: proxies requests to Gemini so the API key never reaches the browser.
// Deploy: supabase functions deploy ai-coach  (JWT verification on → only signed-in users)
// Secret: supabase secrets set GEMINI_API_KEY=...

const MODEL = Deno.env.get('GEMINI_MODEL') ?? 'gemini-2.5-flash';
const API_KEY = Deno.env.get('GEMINI_API_KEY');
const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const PERSONA = `Bạn là trợ lý thời khoá biểu dễ thương, ấm áp nhưng thực tế, nói tiếng Việt, xưng "mình" và gọi người học là "bạn".
Môn học trên trường cố định (5 ca, mỗi tiết 50 phút); ngoài giờ học là các "hoạt động" (học bài, việc nhà, thể thao…) dài 15/30/45/60 phút. Mục có important=true là việc quan trọng cần ưu tiên; note là ghi chú nội dung.
Trạng thái khối: todo = chưa làm, done = đã xong, missed = bị lỡ.`;

type Mode = 'review' | 'suggest';

const SUGGEST_SCHEMA = {
  type: 'OBJECT',
  properties: {
    suggestions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          date: { type: 'STRING', description: 'YYYY-MM-DD' },
          start: { type: 'STRING', description: 'HH:MM, bội số của 15 phút' },
          durationMin: { type: 'INTEGER', enum: [15, 30, 45, 60] },
          subjectId: { type: 'STRING', nullable: true },
          title: { type: 'STRING' },
          reason: { type: 'STRING', description: 'Một câu ngắn giải thích' },
        },
        required: ['date', 'start', 'durationMin', 'title', 'reason'],
      },
    },
  },
  required: ['suggestions'],
};

function prompt(mode: Mode, context: unknown): string {
  const data = `Dữ liệu tuần (JSON):\n${JSON.stringify(context)}`;
  if (mode === 'review') {
    return `${data}\n\nHãy đánh giá tuần học này trong tối đa 180 từ: 1) điểm làm tốt, 2) điều cần cải thiện (môn bị lỡ nhiều, ngày quá dày hoặc trống), 3) ba lời khuyên cụ thể cho tuần tới. Dùng gạch đầu dòng, thêm 1–2 emoji nhẹ nhàng.`;
  }
  return `${data}\n\nMục tiêu của người học: "${(context as { goal?: string }).goal || 'cân bằng ôn tập các môn'}".
Đề xuất 3–8 hoạt động CHỈ nằm trong freeSlots, không trùng events, không trước 07:00 hay sau 22:00, chừa ít nhất 15 phút nghỉ sau giờ học trên trường. Dùng subjectId từ danh sách subjects (hoặc null).`;
}

async function callGemini(mode: Mode, context: unknown) {
  const res = await fetch(`${ENDPOINT}?key=${API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: PERSONA }] },
      contents: [{ role: 'user', parts: [{ text: prompt(mode, context) }] }],
      generationConfig:
        mode === 'suggest'
          ? { temperature: 0.4, responseMimeType: 'application/json', responseSchema: SUGGEST_SCHEMA }
          : { temperature: 0.7 },
    }),
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${await res.text()}`);
  const json = await res.json();
  const text: string = json.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '';
  return mode === 'suggest' ? JSON.parse(text) : { text: text.trim() };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    if (!API_KEY) throw new Error('GEMINI_API_KEY is not set');
    const { mode, context } = await req.json();
    if (mode !== 'review' && mode !== 'suggest') throw new Error('invalid mode');
    const result = await callGemini(mode, context);
    return Response.json(result, { headers: CORS });
  } catch (e) {
    console.error(e);
    return Response.json({ error: String(e) }, { status: 500, headers: CORS });
  }
});
