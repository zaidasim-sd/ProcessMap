// Rate-limited Netlify serverless function for generating a structured ProcessMap from plain words.
// Uses Vision71's company GEMINI_API_KEY from server environment variables (never exposed to browser).

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_REQUESTS_PER_WINDOW = Number(process.env.AI_RATE_LIMIT_WINDOW || 10);
const MAX_REQUESTS_PER_DAY = Number(process.env.AI_RATE_LIMIT_DAILY || 40);
const DAY_MS = 24 * 60 * 60 * 1000;

const ipBuckets = new Map();

const VALID_TYPES = new Set(['activity', 'decision', 'approval', 'waiting', 'document', 'system', 'external']);

function getClientIp(event) {
  const headers = event.headers || {};
  return (
    headers['x-nf-client-connection-ip'] ||
    (headers['x-forwarded-for'] || '').split(',')[0].trim() ||
    headers['client-ip'] ||
    'unknown'
  );
}

function checkRateLimit(ip) {
  const now = Date.now();
  let entry = ipBuckets.get(ip);
  if (!entry) {
    entry = { windowStart: now, windowCount: 0, dayStart: now, dayCount: 0 };
    ipBuckets.set(ip, entry);
  }
  if (now - entry.windowStart >= WINDOW_MS) {
    entry.windowStart = now;
    entry.windowCount = 0;
  }
  if (now - entry.dayStart >= DAY_MS) {
    entry.dayStart = now;
    entry.dayCount = 0;
  }
  if (entry.windowCount >= MAX_REQUESTS_PER_WINDOW) {
    const retryAfter = Math.ceil((WINDOW_MS - (now - entry.windowStart)) / 1000);
    return { allowed: false, retryAfter, reason: 'Too many AI requests. Please wait a few minutes and try again.' };
  }
  if (entry.dayCount >= MAX_REQUESTS_PER_DAY) {
    const retryAfter = Math.ceil((DAY_MS - (now - entry.dayStart)) / 1000);
    return { allowed: false, retryAfter, reason: 'Daily AI request limit reached. Please try again tomorrow.' };
  }
  entry.windowCount += 1;
  entry.dayCount += 1;
  return { allowed: true };
}

function validateAndSanitize(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.steps) || raw.steps.length === 0) {
    throw new Error('AI response did not include any valid process steps.');
  }

  const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 100) : 'AI Process Map';
  const ids = new Set();
  const steps = [];

  for (const s of raw.steps.slice(0, 30)) {
    if (!s || typeof s !== 'object') continue;
    const id = typeof s.id === 'string' && s.id.trim() ? s.id.trim().slice(0, 40) : `s${steps.length + 1}`;
    if (ids.has(id)) continue;
    const label = typeof s.label === 'string' ? s.label.trim().slice(0, 100) : '';
    if (!label) continue;
    ids.add(id);
    const type = VALID_TYPES.has(s.type) ? s.type : 'activity';
    const activeMin = typeof s.activeMinutes === 'number' && s.activeMinutes >= 0 ? s.activeMinutes : null;
    const waitHours = typeof s.waitingHours === 'number' && s.waitingHours >= 0 ? s.waitingHours : null;
    steps.push({
      id,
      type,
      label,
      description: typeof s.description === 'string' ? s.description.trim().slice(0, 300) : '',
      department: typeof s.department === 'string' && s.department.trim() ? s.department.trim().slice(0, 60) : null,
      role: typeof s.role === 'string' && s.role.trim() ? s.role.trim().slice(0, 60) : '',
      activeMinutes: activeMin,
      waitingHours: waitHours,
      systems: Array.isArray(s.systems) ? s.systems.filter((x) => typeof x === 'string' && x.trim()).slice(0, 6) : [],
    });
  }

  if (steps.length === 0) {
    throw new Error('AI response contained no valid steps.');
  }

  const seenEdges = new Set();
  const connections = [];
  if (Array.isArray(raw.connections)) {
    for (const c of raw.connections.slice(0, 80)) {
      if (!c || typeof c !== 'object') continue;
      if (!ids.has(c.sourceStepId) || !ids.has(c.targetStepId) || c.sourceStepId === c.targetStepId) continue;
      const key = `${c.sourceStepId}>${c.targetStepId}`;
      if (seenEdges.has(key)) continue;
      seenEdges.add(key);
      connections.push({
        sourceStepId: c.sourceStepId,
        targetStepId: c.targetStepId,
        label: typeof c.label === 'string' && c.label.trim() ? c.label.trim().slice(0, 60) : undefined,
      });
    }
  }

  return { name, steps, connections, summary: typeof raw.summary === 'string' ? raw.summary.trim().slice(0, 500) : undefined };
}

function json(statusCode, body, extraHeaders = {}) {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json', ...extraHeaders },
    body: JSON.stringify(body),
  };
}

exports.handler = async function (event) {
  if (event.httpMethod !== 'POST') {
    return json(405, { error: 'Method not allowed' });
  }

  if (event.body && event.body.length > 60000) return json(413, { error: 'This request is too large. Please shorten the process description.' });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return json(503, { error: 'The AI map generator is temporarily unavailable. Please try again later or start from a template.' });
  }

  const ip = getClientIp(event);
  const limit = checkRateLimit(ip);
  if (!limit.allowed) {
    return json(429, { error: limit.reason }, { 'Retry-After': String(limit.retryAfter) });
  }

  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return json(400, { error: 'Invalid JSON request body.' });
  }

  const description = typeof body.description === 'string' ? body.description.trim() : '';
  if (!description) {
    return json(400, { error: 'Please describe your process in plain words.' });
  }
  if (description.length > 8000) {
    return json(413, { error: 'Description is too long. Please keep it under 8,000 characters.' });
  }

  const isEdit = body.mode === 'edit';
  if (body.mode && !['generate', 'edit'].includes(body.mode)) return json(400, { error: 'Unsupported AI operation.' });
  if (isEdit && (!body.process || !Array.isArray(body.process.steps) || !Array.isArray(body.process.connections) || body.process.steps.length > 30 || body.process.connections.length > 80)) {
    return json(400, { error: 'The current process map is invalid or too large to edit.' });
  }
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const prompt = [
    isEdit
      ? 'Apply the user instruction to the supplied existing ProcessMap process. Return a complete updated map, not an explanation.'
      : 'Convert the following plain-language process description into a structured process map JSON.',
    'Rules:',
    '- Return JSON only with keys: name (string), steps (array), connections (array), summary (short string).',
    '- Each step: { id, type, label, description, department, role, activeMinutes, waitingHours, systems }.',
    '- type must be one of: activity, decision, approval, waiting, document, system, external.',
    '- Leave activeMinutes and waitingHours as null unless explicitly stated in the text.',
    '- Each connection: { sourceStepId, targetStepId, label } (label optional, e.g. "Yes" / "No" for decisions).',
    ...(isEdit ? [
      '- Preserve every existing step ID and all existing steps unless the user explicitly asks to remove or replace one.',
      '- Preserve existing step details and connections unless the requested edit requires changing them.',
      '- Give new steps new unique IDs. Keep decision outcomes clear and label branches Yes and No when appropriate.',
      '- Do not invent times, costs, savings, volumes, probabilities, or business facts. Keep unprovided numeric values null.',
      '- Keep existing numeric times unchanged unless the user explicitly provides a replacement value. Never claim a guaranteed reduction.',
      '- Keep the process name unchanged unless the instruction requests a rename.',
      '',
      `Current process map JSON:\n${JSON.stringify(body.process)}`,
      '',
      `User edit instruction:\n${description}`,
    ] : [
      '',
      `Process description:\n${description}`,
    ]),
  ].join('\n');

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.2,
          },
        }),
      }
    );

    if (!response.ok) {
      if (response.status === 429) {
        return json(429, { error: 'The AI service is currently busy due to high demand. Please wait a moment and try again, or start from a template.' });
      }
      return json(503, { error: 'The AI service is temporarily unavailable. Please try again in a few moments, or start from a blank canvas or template.' });
    }

    const data = await response.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const parsed = JSON.parse(text);
    const validated = validateAndSanitize(parsed);
    return json(200, validated);
  } catch {
    return json(500, { error: "We couldn't generate a process map from that description right now. Please try again or simplify your description." });
  }
};

