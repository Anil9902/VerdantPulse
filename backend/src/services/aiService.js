const fs = require('fs');
const path = require('path');
const { GoogleGenAI } = require('@google/genai');

const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

const DOMAIN_REFUSAL_MESSAGE =
  'I am PlantCare AI, a specialized assistant dedicated strictly to plants, gardening, soil management, plant diseases, irrigation, and agriculture. I cannot help with programming, entertainment, politics, or other unrelated topics. Please feel free to ask me anything about your plants or crops!';

const PLANT_AGRI_KEYWORDS = [
  'plant', 'plants', 'water', 'watering', 'irrigat', 'soil', 'compost', 'fertiliz',
  'manure', 'npk', 'nitrogen', 'phosphorus', 'potassium', 'leaf', 'leaves', 'stem',
  'root', 'roots', 'flower', 'bloom', 'bud', 'seed', 'seedling', 'germinat', 'prune',
  'pruning', 'repot', 'pot', 'planter', 'drainage', 'mulch', 'sunlight', 'shade',
  'humidity', 'pest', 'aphid', 'mealybug', 'spider mite', 'fungus', 'fungal', 'mold',
  'mildew', 'blight', 'rot', 'yellowing', 'wilting', 'droop', 'disease', 'crop',
  'farm', 'farming', 'agricultur', 'organic', 'garden', 'gardening', 'horticultur',
  'botany', 'botanical', 'indoor', 'houseplant', 'succulent', 'cactus', 'cacti',
  'fern', 'palm', 'pothos', 'monstera', 'fig', 'lily', 'herb', 'basil', 'tomato',
  'vegetable', 'fruit', 'tree', 'shrub', 'weed', 'harvest', 'ph', 'nutrient',
  'deficiency', 'chlorosis', 'neem', 'insecticide', 'greenhouse', 'hydroponic',
  'moisture', 'drip', 'yield', 'foliage', 'moss', 'bark', 'perlite', 'peat',
];

const CLEARLY_OFF_TOPIC_KEYWORDS = [
  'javascript', 'python', 'java ', 'c++', 'react code', 'html', 'css', 'sql query',
  'algorithm', 'leetcode', 'programming', 'software bug', 'compiler', 'kubernetes',
  'movie', 'netflix', 'celebrity', 'song lyrics', 'video game', 'playstation', 'xbox',
  'cricket match', 'football score', 'nba', 'election', 'president', 'parliament',
  'prime minister', 'political', 'stock market', 'bitcoin', 'crypto', 'forex',
  'horoscope', 'astrology', 'recipe for pizza', 'tax return',
];

function resolveProviderConfig() {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const model = (process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim() || DEFAULT_GEMINI_MODEL;

  if (!apiKey) {
    return {
      configured: false,
      provider: 'gemini',
      model,
      message:
        'Google Gemini API key is missing. Add GEMINI_API_KEY to backend/.env (or connect it in Settings) to enable AI Plant Disease Detection.',
    };
  }

  return {
    configured: true,
    provider: 'gemini',
    model,
  };
}

function getGeminiClient() {
  const config = resolveProviderConfig();
  if (!config.configured) {
    const err = new Error(config.message);
    err.code = 'AI_NOT_CONFIGURED';
    err.status = 503;
    throw err;
  }
  return {
    ai: new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY.trim() }),
    model: config.model,
  };
}

function normalizeGeminiError(err) {
  let rawMsg = String(err?.message || err || 'Unknown Gemini API error');
  try {
    const parsed = JSON.parse(rawMsg);
    if (parsed?.error?.message) {
      rawMsg = parsed.error.message;
    }
  } catch {
    // keep rawMsg
  }
  const lower = rawMsg.toLowerCase();

  if (lower.includes('free tier is not available') || lower.includes('billing')) {
    const out = new Error(
      `Google Gemini project permission required: ${rawMsg}`
    );
    out.code = 'AI_BILLING_REQUIRED';
    out.status = 424;
    return out;
  }

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('invalid api key') ||
    err?.status === 401
  ) {
    const out = new Error(
      'Invalid Google Gemini API key. Verify GEMINI_API_KEY in backend/.env using a valid key from Google AI Studio (https://aistudio.google.com/apikey).'
    );
    out.code = 'AI_INVALID_KEY';
    out.status = 424;
    return out;
  }

  if (lower.includes('permission_denied') || err?.status === 403) {
    const out = new Error(`Google Gemini access denied: ${rawMsg}`);
    out.code = 'AI_PERMISSION_DENIED';
    out.status = 424;
    return out;
  }

  if (
    lower.includes('quota') ||
    lower.includes('resource_exhausted') ||
    lower.includes('rate limit') ||
    err?.status === 429
  ) {
    const out = new Error(
      'Google Gemini API quota or rate limit exceeded. Please wait a moment or check your Google AI Studio billing/quota.'
    );
    out.code = 'AI_QUOTA_EXCEEDED';
    out.status = 429;
    return out;
  }

  const out = new Error(`Google Gemini request failed: ${rawMsg}`);
  out.code = 'AI_PROVIDER_ERROR';
  out.status = 502;
  return out;
}

function isClearlyOffTopic(text, history = []) {
  const lower = (text || '').toLowerCase();
  const hitsOffTopic = CLEARLY_OFF_TOPIC_KEYWORDS.some((kw) => lower.includes(kw));
  const hitsPlant = PLANT_AGRI_KEYWORDS.some((kw) => lower.includes(kw));

  if (hitsOffTopic && !hitsPlant) return true;

  const hasPlantContext = history.some((m) =>
    PLANT_AGRI_KEYWORDS.some((kw) => (m.message || '').toLowerCase().includes(kw))
  );
  if (hitsPlant || (hasPlantContext && lower.split(/\s+/).length <= 8 && !hitsOffTopic)) {
    return false;
  }

  return false;
}

async function generatePlantChatReply({ userMessage, history = [], userPlants = [] }) {
  if (isClearlyOffTopic(userMessage, history)) {
    return {
      isDomainRejected: true,
      reply: DOMAIN_REFUSAL_MESSAGE,
      provider: 'domain-guard',
      model: 'rule-filter',
    };
  }

  const { ai, model } = getGeminiClient();

  const plantSummary =
    userPlants.length > 0
      ? `User's registered plants: ${userPlants
          .map(
            (p) =>
              `${p.name} (${p.category}, waters every ${p.wateringFrequencyDays}d, health: ${p.healthStatus})`
          )
          .join('; ')}.`
      : 'User has not added plants yet.';

  const systemPrompt = `You are PlantCare AI Assistant, a friendly, practical botany, gardening, and agriculture specialist.
STRICT DOMAIN RULE:
- You MUST ONLY answer questions related to plant care, agriculture, plant diseases, fertilizers, organic farming, soil management, irrigation, watering schedules, pest control, plant nutrition, crop management, gardening, and plant growth.
- If the user asks about programming, coding, movies, entertainment, politics, finance, sports, general trivia, or anything unrelated to plants/agriculture, politely refuse and state that you only support agriculture and plant care. Start a domain refusal with "[DOMAIN_REJECTED]".
- Give simple, practical, step-by-step plant care instructions when helpful.
- Never fabricate sensor readings. ${plantSummary}`;

  const recentHistory = history.slice(-10);
  const contents = [...recentHistory, { role: 'user', message: userMessage }].map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.message }],
  }));

  try {
    const response = await ai.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction: systemPrompt,
        temperature: 0.4,
        maxOutputTokens: 1200,
      },
    });

    const rawReply = (response?.text || '').trim();
    if (!rawReply) {
      throw new Error('Gemini returned an empty response.');
    }

    const rejected = rawReply.startsWith('[DOMAIN_REJECTED]');
    const cleanReply = rawReply.replace(/^\[DOMAIN_REJECTED\]\s*/i, '').trim();

    return {
      isDomainRejected: rejected,
      reply: cleanReply,
      provider: 'gemini',
      model,
    };
  } catch (err) {
    throw normalizeGeminiError(err);
  }
}

function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.gif') return 'image/gif';
  return 'image/jpeg';
}

function extractJsonBlock(text) {
  const trimmed = (text || '').trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  return JSON.parse(candidate);
}

async function analyzePlantPhoto({
  imagePath,
  plantName,
  plantCategory,
  symptoms = '',
  observations = '',
  previousReport = null,
}) {
  const { ai, model } = getGeminiClient();

  const absPath = path.resolve(imagePath);
  const base64Data = fs.readFileSync(absPath).toString('base64');
  const mimeType = getMimeType(absPath);

  const prevContext = previousReport
    ? `Previous report on ${previousReport.analyzedAt.toISOString().slice(0, 10)}:
- Health Status: ${previousReport.healthStatus}
- Possible Disease: ${previousReport.possibleDisease}
- Visible Symptoms: ${previousReport.visibleSymptoms}
Compare ONLY clinically meaningful visible changes carefully. Do NOT claim the plant is newly diseased solely because lighting, angle, or background changed.`
    : 'No previous analysis report exists for this plant yet.';

  const prompt = `Analyze this plant photograph carefully as an agricultural plant health specialist.

User Context:
- Plant Name: ${plantName}
- Plant Category: ${plantCategory}
- User-reported Symptoms: ${symptoms || 'None reported'}
- Optional Observations: ${observations || 'None'}
- Historical Comparison Context: ${prevContext}

CRITICAL SAFETY & HONESTY RULES:
1. Never make a definitive diagnosis from an unclear, blurry, dark, distant, or non-plant image. If unclear or not a plant, set healthStatus to "Uncertain Image / Retake Required", severity to "uncertain", confidenceLevel to "Low", and ask the user to upload a clear, well-lit close-up photo.
2. Clearly distinguish visual observations from possible diagnoses (use phrasing like "Visual observation: ...; Possible condition: ...").
3. Provide safe, responsible organic/cultural treatment guidance first, and recommend consulting a local agricultural extension officer or plant pathologist for serious or spreading issues.
4. healthStatus MUST be exactly one of:
   - "Healthy Plant"
   - "Possible Disease"
   - "Possible Pest Attack"
   - "Nutrient Deficiency"
   - "Uncertain Image / Retake Required"
5. confidenceLevel MUST be exactly one of: "High", "Moderate", "Low".
6. severity MUST be exactly one of: "low", "moderate", "high", "uncertain".

Return ONLY valid JSON with these exact string fields:
{
  "plantIdentification": "...",
  "healthStatus": "...",
  "possibleDisease": "...",
  "visibleSymptoms": "...",
  "possibleCauses": "...",
  "possiblePestProblems": "...",
  "suggestedTreatment": "...",
  "preventionMethods": "...",
  "recommendedFollowUp": "...",
  "confidenceLevel": "...",
  "severity": "...",
  "comparisonSummary": "...",
  "newSymptomsDetected": "..."
}`;

  try {
    const response = await ai.models.generateContent({
      model,
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
            { inlineData: { mimeType, data: base64Data } },
          ],
        },
      ],
      config: {
        temperature: 0.2,
        maxOutputTokens: 1600,
        responseMimeType: 'application/json',
      },
    });

    const rawText = (response?.text || '').trim();
    if (!rawText) {
      throw new Error('Gemini Vision returned an empty response.');
    }

    const parsed = extractJsonBlock(rawText);
    return {
      ...parsed,
      aiProvider: 'gemini',
      aiModel: model,
    };
  } catch (err) {
    if (err instanceof SyntaxError) {
      const parseErr = new Error('Gemini returned an unreadable analysis payload. Please try again.');
      parseErr.code = 'AI_PARSE_ERROR';
      parseErr.status = 502;
      throw parseErr;
    }
    throw normalizeGeminiError(err);
  }
}

module.exports = {
  DOMAIN_REFUSAL_MESSAGE,
  resolveProviderConfig,
  getGeminiClient,
  isClearlyOffTopic,
  generatePlantChatReply,
  analyzePlantPhoto,
};
