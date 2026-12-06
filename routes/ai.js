const esc = s => String(s == null ? '' : s);
const express = require('express');
const router = express.Router();

const Student = require('../models/Student');
const Course = require('../models/Course');
const Batch = require('../models/Batch');
const { protect, restrictTo } = require('../middleware/auth');
const { rateLimit } = require('../middleware/rateLimit');
const { generateAIQuizQuestions, generateAIStudyNotes } = require('../utils/aiQuizGenerator');
const { formatMathText } = require('../utils/validate');

router.use(protect);

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-20250514';
const MAX_AI_ATTEMPTS = 3;
const clean = s => String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').replace(/[<>]/g, '').slice(0, 150);

async function callGemini(systemPrompt, userMessage, maxTokens = 1200) {
  const geminiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').replace(/['"]/g, '').trim();
  if (!geminiKey || geminiKey.includes('your-real')) {
    const e = new Error('no key');
    e.code = 'NO_KEY';
    throw e;
  }
  const candidateModels = [...new Set([
    process.env.GEMINI_MODEL,
    'gemini-flash-lite-latest',
    'gemini-3.1-flash-lite',
    'gemini-3-flash-preview',
    'gemini-3.6-flash',
    'gemini-3.5-flash-lite',
    'gemini-3.5-flash',
    'gemini-flash-latest'
  ].filter(Boolean))];

  const fullPrompt = systemPrompt ? `${systemPrompt}\n\nTask:\n${userMessage}` : userMessage;
  let lastDetail = '';

  for (const model of candidateModels) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: fullPrompt }] }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: maxTokens
          }
        }),
        signal: AbortSignal.timeout(20000)
      });
      if (response.ok) {
        const data = await response.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) return text;
        lastDetail = `${model}: empty response`;
      } else {
        lastDetail = `${model} HTTP ${response.status}`;
        console.warn(`Gemini model ${model} HTTP ${response.status}`);
      }
    } catch (err) {
      lastDetail = `${model}: ${err.message}`;
      console.warn(`Gemini call (${model}) error:`, err.message);
    }
  }
  throw new Error('All Gemini models failed' + (lastDetail ? ` (${lastDetail})` : ''));
}

async function callGrok(systemPrompt, userMessage, maxTokens = 1200) {
  const grokKey = process.env.GROK_API_KEY || process.env.XAI_API_KEY;
  if (!grokKey || grokKey.includes('your-real')) {
    const e = new Error('no key');
    e.code = 'NO_KEY';
    throw e;
  }
  const model = process.env.GROK_MODEL || 'grok-beta';
  const response = await fetch('https://api.x.ai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${grokKey}`
    },
    body: JSON.stringify({
      model,
      max_tokens: maxTokens,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage }
      ],
      temperature: 0.3
    }),
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) {
    console.error('Grok API error', response.status, (await response.text().catch(() => '')).slice(0, 300));
    throw new Error('upstream');
  }
  const data = await response.json();
  return data.choices?.[0]?.message?.content || '';
}

async function callClaude(systemPrompt, userMessage, maxTokens) {
  if (!process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY.includes('your-real')) {
    const e = new Error('no key');
    e.code = 'NO_KEY';
    throw e;
  }
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({ model: MODEL, max_tokens: maxTokens, system: systemPrompt, messages: [{ role: 'user', content: userMessage }] }),
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) {
    console.error('Anthropic API error', response.status, (await response.text().catch(() => '')).slice(0, 300));
    throw new Error('upstream');
  }
  const data = await response.json();
  return data.content?.[0]?.text || '';
}

async function callAI(systemPrompt, userMessage, maxTokens) {
  let lastProviderErr = null;
  const geminiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').replace(/['"]/g, '').trim();
  if (geminiKey && !geminiKey.includes('your-real')) {
    try {
      return await callGemini(systemPrompt, userMessage, maxTokens);
    } catch (err) {
      lastProviderErr = err;
      console.warn('Gemini API call failed, falling back:', err.message);
    }
  }
  const grokKey = (process.env.GROK_API_KEY || process.env.XAI_API_KEY || '').replace(/['"]/g, '').trim();
  if (grokKey && !grokKey.includes('your-real')) {
    try {
      return await callGrok(systemPrompt, userMessage, maxTokens);
    } catch (err) {
      lastProviderErr = err;
      console.warn('Grok API call failed, falling back:', err.message);
    }
  }
  if (process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_API_KEY.includes('your-real')) {
    try {
      return await callClaude(systemPrompt, userMessage, maxTokens);
    } catch (err) {
      lastProviderErr = err;
      console.warn('Anthropic API call failed, falling back:', err.message);
    }
  }
  if (lastProviderErr) throw lastProviderErr;
  const e = new Error('no key');
  e.code = 'NO_KEY';
  throw e;
}

// GET /api/ai/status - Live health check & diagnostic probe for whichever LLM is configured
router.get('/status', async (req, res) => {
  const geminiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').replace(/['"]/g, '').trim();
  const grokKey = (process.env.GROK_API_KEY || process.env.XAI_API_KEY || '').replace(/['"]/g, '').trim();
  const claudeKey = (process.env.ANTHROPIC_API_KEY || '').replace(/['"]/g, '').trim();
  const openaiKey = (process.env.AI_API_KEY || process.env.OPENAI_API_KEY || '').replace(/['"]/g, '').trim();

  const configured = [];
  if (geminiKey && !geminiKey.includes('your-real')) configured.push({ provider: 'Google AI Studio (Gemini)', model: process.env.GEMINI_MODEL || 'gemini-flash-lite-latest' });
  if (grokKey && !grokKey.includes('your-real')) configured.push({ provider: 'xAI (Grok)', model: process.env.GROK_MODEL || 'grok-beta' });
  if (claudeKey && !claudeKey.includes('your-real')) configured.push({ provider: 'Anthropic (Claude)', model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-20250514' });
  if (openaiKey && !openaiKey.includes('your-real')) configured.push({ provider: 'OpenAI', model: 'gpt-4o-mini' });

  const activeProvider = configured.length ? configured[0].provider : 'Dynamic Question Bank (Institutional Fallback)';
  const activeModel = configured.length ? configured[0].model : 'Pakistani Entry-Test MCQ Bank';

  let pingResult = { ok: true, latencyMs: 0, reply: 'Ready (Dynamic Fallback Bank)' };
  if (configured.length) {
    const start = Date.now();
    try {
      const reply = await callAI('You are an API diagnostic probe.', 'Respond with: "API OK: " followed by your model name in under 10 words.', 50);
      pingResult = {
        ok: true,
        latencyMs: Date.now() - start,
        reply: String(reply).trim()
      };
    } catch (err) {
      pingResult = {
        ok: false,
        latencyMs: Date.now() - start,
        error: err.message
      };
    }
  }

  res.json({
    status: pingResult.ok ? 'connected' : 'error',
    activeProvider,
    activeModel,
    livePing: pingResult,
    configuredProviders: configured,
    fallbackAvailable: true,
    timestamp: new Date().toISOString()
  });
});

// POST /api/ai/chat - Direct AI chat probe (useful in Postman to confirm the LLM responds properly)
router.post('/chat', rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 60,
  keyFn: req => [`chat:${req.user._id}`],
  message: 'Too many chat requests this hour.',
}), async (req, res) => {
  const message = typeof req.body.message === 'string' ? req.body.message.trim().slice(0, 1000) : '';
  if (!message) {
    return res.status(400).json({ message: 'Provide a non-empty "message" string in the JSON body.' });
  }
  const sys = typeof req.body.systemPrompt === 'string' && req.body.systemPrompt.trim()
    ? req.body.systemPrompt.trim().slice(0, 500)
    : 'You are a helpful academic assistant for MindRoute LMS. Use clean plain text and Unicode math symbols (π, ∫, √) instead of raw LaTeX.';
  try {
    const start = Date.now();
    const reply = await callAI(sys, message, 800);
    return res.json({
      ok: true,
      reply: formatMathText(String(reply).trim()),
      latencyMs: Date.now() - start,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    return res.status(503).json({
      ok: false,
      message: 'AI provider is not configured or failed to respond.',
      error: err.message
    });
  }
});

// Student rate-limiting & authorization for study notes and practice endpoints
router.use(restrictTo('student'));
router.use(rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 30,
  keyFn: req => [`user:${req.user._id}`],
  message: 'You have used the AI assistant a lot this hour. Please try again later.',
}));

/** Course, topics and scores all come from the database, never from the request. */
async function loadContext(req, res) {
  const courseId = Number(req.body.courseId);
  const emailRegex = new RegExp('^' + req.user.email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i');
  let student = await Student.findOne({ email: emailRegex });
  if (!student) {
    student = await Student.findOne({ name: req.user.name });
  }
  if (!student) { res.status(404).json({ message: 'Student record not found.' }); return null; }

  const course = await Course.findOne({ id: courseId }).lean();
  if (!course) { res.status(404).json({ message: 'Course not found.' }); return null; }

  const isEnrolled = (student.enrolledCourseIds || []).some(cid => Number(cid) === courseId) ||
    (student.batch && (student.batch === course.batchId || student.batch === (await Batch.findOne({ id: course.batchId }).lean())?.name));
  if (!isEnrolled) {
    res.status(403).json({ message: 'You are not enrolled in that course.' }); return null;
  }

  const requestedIds = Array.isArray(req.body.topicIds) ? req.body.topicIds.filter(Boolean).map(String) : [];
  const wanted = new Set(requestedIds.slice(0, 15));
  const topics = [];

  (course.weeks || []).forEach(w => (w.topics || []).forEach(t => {
    if (wanted.size > 0 && !wanted.has(String(t.id))) return;
    const sc = (student.quizScores || []).find(q => q.topicId === t.id);
    topics.push({ id: t.id, title: clean(t.title), pct: sc && sc.total ? Math.round(sc.score / sc.total * 100) : null });
  }));

  // Fallback to first few topics if none matched filter
  if (!topics.length) {
    (course.weeks || []).forEach(w => (w.topics || []).forEach(t => {
      if (topics.length < 5) {
        topics.push({ id: t.id, title: clean(t.title), pct: null });
      }
    }));
  }

  return { student, course, topics };
}

// POST /api/ai/study-notes  { courseId, topicIds: [] }
router.post('/study-notes', async (req, res) => {
  try {
    const ctx = await loadContext(req, res);
    if (!ctx) return;
    const subject = clean(ctx.course.subject), title = clean(ctx.course.title);
    const topicList = ctx.topics.map(t => `- ${esc(t.title)}${t.pct !== null ? ` (scored ${t.pct}%)` : ''}`).join('\n');
    const systemPrompt = `You are a concise, expert tutor for ${subject} exam preparation (${title}).
Your task: write focused revision notes for topics a student is struggling with.
Rules:
- For EACH topic, write 3-5 bullet points covering: key definition, the most testable fact, one common exam trap.
- Use plain language suitable for a student preparing for a standardized test.
- Keep each bullet under 20 words.
- Format: ## Topic Name\n- bullet\n- bullet\n...
- Bullets only. No long paragraphs.`;

    try {
      const notes = await callAI(systemPrompt, `Write revision bullets for these topics:\n${topicList}`, 1000);
      return res.json({ notes });
    } catch (apiErr) {
      // Dynamic fallback when API key is not configured or upstream fails
      const fallbackNotes = ctx.topics.map(t => {
        const info = generateAIStudyNotes({ topicTitle: t.title, subject: ctx.course.subject });
        return `## ${info.topic}\n` + (info.keyPoints || []).map(p => `- ${p}`).join('\n');
      }).join('\n\n');
      return res.json({ notes: fallbackNotes });
    }
  } catch (err) {
    console.error('AI study-notes failed:', err);
    res.status(500).json({ message: 'Failed to generate study notes.' });
  }
});

// POST /api/ai/generate-quiz  { courseId, topicIds: [] }
router.post('/generate-quiz', async (req, res) => {
  try {
    const ctx = await loadContext(req, res);
    if (!ctx) return;
    const used = (ctx.student.quizScores || []).filter(q => q.isAIRetry && q.courseId === ctx.course.id).length;
    if (used >= MAX_AI_ATTEMPTS) return res.status(409).json({ message: 'No practice attempts remaining for this course.' });

    const subject = clean(ctx.course.subject), title = clean(ctx.course.title);
    const topicList = ctx.topics.map(t => t.title).join(', ');
    const systemPrompt = `You are a quiz generator for ${subject} (${title}).
Generate exactly 5 multiple-choice questions on these topics: ${topicList}.
CRITICAL FORMATTING INSTRUCTIONS:
- Respond with ONLY a valid JSON array. No preamble, no markdown, no explanation.
- Do NOT output raw LaTeX markup or backslashes (do NOT write \\int, \\frac, \\sqrt, \\pi, \\sin, \\cos). Use plain text and Unicode math symbols: π, ∫, √, θ, x^2, sin(x), etc.
Format: [{"q":"Question?","options":["A","B","C","D"],"ans":0,"topicTitle":"Topic name"}]
Rules: ans is the 0-based index of the correct option; exactly 4 plausible options; vary the questions.`;

    try {
      const raw = await callAI(systemPrompt, `Generate 5 fresh MCQ questions on: ${topicList}`, 1200);
      let parsed;
      try { parsed = JSON.parse(raw.replace(/```json|```/g, '').trim()); } catch { parsed = null; }
      const questions = (Array.isArray(parsed) ? parsed : []).map(q => {
        if (!q || typeof q.q !== 'string' || !Array.isArray(q.options) || q.options.length !== 4) return null;
        const options = q.options.map(o => String(o).trim().slice(0, 200));
        const ans = Number(q.ans);
        if (options.some(o => !o) || !Number.isInteger(ans) || ans < 0 || ans > 3) return null;

        // Shuffle options and recalculate correct ans index
        const items = options.map((opt, i) => ({ text: opt, isCorrect: i === ans }));
        for (let i = items.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [items[i], items[j]] = [items[j], items[i]];
        }
        const newAns = items.findIndex(item => item.isCorrect);

        return {
          q: formatMathText(q.q.trim().slice(0, 500)),
          options: items.map(item => formatMathText(item.text)),
          ans: newAns >= 0 ? newAns : 0,
          topicTitle: clean(q.topicTitle) || ctx.topics[0]?.title || subject
        };
      }).filter(Boolean).slice(0, 10);

      if (questions.length >= 3) {
        if (process.env.AI_LOGS !== 'false') {
          console.log(`[AI Quiz Endpoint] Success: Generated ${questions.length} questions for ${subject} (${topicList})`);
        }
        return res.json({ questions });
      }
    } catch (_) {
      // Proceed to dynamic fallback
    }

    // Dynamic generation fallback
    const generated = await generateAIQuizQuestions({
      topicTitle: ctx.topics[0]?.title || subject,
      subject: ctx.course.subject,
      courseTitle: ctx.course.title,
      count: 5,
      existingQuestions: []
    });

    const fallbackQuestions = generated.map(q => ({
      q: q.q,
      options: q.options,
      ans: q.correct,
      topicTitle: ctx.topics[0]?.title || subject
    }));

    res.json({ questions: fallbackQuestions });
  } catch (err) {
    console.error('AI generate-quiz failed:', err);
    res.status(500).json({ message: 'Failed to generate quiz.' });
  }
});

module.exports = router;
