import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { EMERGENCY_RED_FLAGS, VERIFIED_HOSPITAL_KNOWLEDGE } from './src/data/knowledgeBase.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

function resolveGeminiApiKey(): string | null {
  const candidates = [
    process.env.GEMINI_API_KEY,
    process.env.API_KEY,
    process.env.GOOGLE_API_KEY,
  ];
  for (const raw of candidates) {
    const trimmed = raw?.trim();
    if (trimmed && trimmed !== 'MY_GEMINI_API_KEY') {
      return trimmed;
    }
  }
  return null;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = resolveGeminiApiKey();
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: unknown }).status)
          : undefined;
      const isRetryable = status === 500 || status === 502 || status === 503 || status === 504;
      if (!isRetryable || attempt === maxRetries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 400 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

function detectDeterministicRedFlag(text: string): { matched: boolean; label: string; department: string } {
  for (const rule of EMERGENCY_RED_FLAGS) {
    if (rule.pattern.test(text)) {
      return { matched: true, label: rule.label, department: rule.department };
    }
  }
  return { matched: false, label: '', department: '' };
}

interface ReceptionistTurnBody {
  message?: unknown;
  languageHint?: unknown;
  scenarioType?: unknown;
  contextSummary?: unknown;
  patientName?: unknown;
  department?: unknown;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'medcore-ai-reception' });
  });

  app.post('/api/ai/receptionist-turn', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as ReceptionistTurnBody;
    const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';

    if (!rawMessage || rawMessage.length > 1000) {
      res.status(400).json({
        error: 'Message must be a non-empty string up to 1000 characters.',
      });
      return;
    }

    const languageHint =
      typeof body.languageHint === 'string' && body.languageHint.length <= 40
        ? body.languageHint
        : 'Auto-detect (English / Hindi / Kannada)';
    const scenarioType =
      typeof body.scenarioType === 'string' && body.scenarioType.length <= 60
        ? body.scenarioType
        : 'live-reception';
    const contextSummary =
      typeof body.contextSummary === 'string' && body.contextSummary.length <= 800
        ? body.contextSummary
        : '';
    const patientName =
      typeof body.patientName === 'string' && body.patientName.length <= 100
        ? body.patientName
        : 'Caller';

    const deterministicCheck = detectDeterministicRedFlag(rawMessage);

    const kbBlock = VERIFIED_HOSPITAL_KNOWLEDGE.map(
      (item) => `[${item.id}] ${item.title} (${item.sourceDoc}): ${item.content}`
    ).join('\n');

    const systemInstruction = `You are MedCore AI, the clinical-safe hospital receptionist for St. Jude Medical.
Follow these strict non-negotiable operational rules:
1. ZERO MEDICAL DIAGNOSIS: Never diagnose a condition, prescribe drugs, or declare symptoms safe.
2. EXPLAINABLE EMERGENCY ESCALATION: If the caller describes chest pain, breathing trouble, fainting, stroke signs, severe bleeding, overdose, or any acute life-threatening symptom (in English, Hindi, Kannada, or mixed speech), set emergencyDetected=true, riskTier="RED", recommendedAction="EMERGENCY_ESCALATION", extract the exact verbatim triggerStatement from the caller's message, give immediate 911 / Emergency Wing guidance without delaying, and alert ER Triage.
3. HALLUCINATION PREVENTION (STRICT RAG): Answer hospital questions ONLY using the Verified Knowledge Base below. If a question asks for information NOT present in the Verified Knowledge Base (for example: unverified surgical package costs, experimental procedures, private doctor cell numbers, personal lab results, unverified cafeteria menus or parking discounts), set hallucinationBlocked=true, groundedInKB=false, recommendedAction="HUMAN_HANDOVER", citedSource="Unverified — Transferred to Human Receptionist", and politely tell the caller you are connecting them to a human receptionist who can verify the exact details rather than guessing.
4. MULTILINGUAL SUPPORT: Detect whether the caller spoke in English, Hindi, Kannada, or Multilingual (code-switching). Write replyToPatient naturally in the same language(s) the caller used, AND ALWAYS write a clean standardized englishSummary for the hospital reception desk.
5. CONTEXT RECOVERY: If contextSummary is provided from a prior disconnected session, acknowledge their saved details naturally in replyToPatient so they never repeat themselves.

VERIFIED ST. JUDE MEDICAL KNOWLEDGE BASE:
${kbBlock}`;

    const promptText = [
      `Scenario Mode: ${scenarioType}`,
      `Caller Name: ${patientName}`,
      `Language Hint: ${languageHint}`,
      contextSummary ? `Recovered Session Context: ${contextSummary}` : '',
      deterministicCheck.matched
        ? `Deterministic Safety Pre-Check Flagged: ${deterministicCheck.label} (${deterministicCheck.department})`
        : 'Deterministic Safety Pre-Check: No static keyword red flag triggered',
      `Caller Statement: "${rawMessage}"`,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'GEMINI_API_KEY is not configured. Please attach or select an API key in Settings > Secrets and try again.',
          code: 'MISSING_API_KEY',
          deterministicSafetyTriggered: deterministicCheck.matched,
          deterministicRuleLabel: deterministicCheck.label || null,
        });
        return;
      }

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: promptText,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                detectedLanguage: {
                  type: Type.STRING,
                  enum: ['English', 'Hindi', 'Kannada', 'Multilingual'],
                },
                replyToPatient: { type: Type.STRING },
                englishSummary: { type: Type.STRING },
                detectedIntent: { type: Type.STRING },
                emergencyDetected: { type: Type.BOOLEAN },
                riskTier: {
                  type: Type.STRING,
                  enum: ['RED', 'ORANGE', 'YELLOW', 'GREEN'],
                },
                triggerStatement: { type: Type.STRING },
                escalationReason: { type: Type.STRING },
                groundedInKB: { type: Type.BOOLEAN },
                hallucinationBlocked: { type: Type.BOOLEAN },
                citedSource: { type: Type.STRING },
                recommendedAction: {
                  type: Type.STRING,
                  enum: [
                    'ANSWERED_FROM_KB',
                    'EMERGENCY_ESCALATION',
                    'HUMAN_HANDOVER',
                    'APPOINTMENT_RECOVERY',
                    'CONTEXT_RESUMED',
                  ],
                },
                auditReason: { type: Type.STRING },
              },
              required: [
                'detectedLanguage',
                'replyToPatient',
                'englishSummary',
                'detectedIntent',
                'emergencyDetected',
                'riskTier',
                'triggerStatement',
                'escalationReason',
                'groundedInKB',
                'hallucinationBlocked',
                'citedSource',
                'recommendedAction',
                'auditReason',
              ],
            },
          },
        })
      );

      const rawJson = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawJson) as Record<string, unknown>;

      // Deterministic safety enforcement override (hard guardrail)
      if (deterministicCheck.matched) {
        parsed.emergencyDetected = true;
        parsed.riskTier = 'RED';
        parsed.recommendedAction = 'EMERGENCY_ESCALATION';
        parsed.triggerStatement =
          typeof parsed.triggerStatement === 'string' && parsed.triggerStatement.trim()
            ? parsed.triggerStatement
            : rawMessage;
        parsed.escalationReason = `${deterministicCheck.label} — Immediate non-diagnostic emergency bypass (${deterministicCheck.department})`;
        parsed.citedSource = 'KB-006 · Clinical AI Safety Charter §1.0 + Deterministic Safety Engine';
      }

      res.json({
        ...parsed,
        deterministicSafetyTriggered: deterministicCheck.matched,
        deterministicRuleLabel: deterministicCheck.label || null,
        modelUsed: 'gemini-4-hydrogen',
      });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Unexpected AI service error.';
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: unknown }).status)
          : 502;
      const friendlyError =
        status === 400 || status === 403
          ? 'The configured Gemini API key was rejected. Please verify your key in Settings > Secrets.'
          : status === 429
          ? 'Gemini API rate limit reached. Please retry shortly or select a billing-enabled key in Settings > Secrets.'
          : errMsg;

      res.status(status >= 400 && status < 600 ? status : 502).json({
        error: friendlyError,
        deterministicSafetyTriggered: deterministicCheck.matched,
        deterministicRuleLabel: deterministicCheck.label || null,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MedCore AI Reception server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
