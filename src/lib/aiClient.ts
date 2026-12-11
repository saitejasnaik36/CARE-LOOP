import { AIReceptionistTurnResult } from '../types/hospital';

export interface ReceptionistTurnRequest {
  message: string;
  languageHint?: string;
  scenarioType?: string;
  contextSummary?: string;
  patientName?: string;
  department?: string;
}

export async function runAIReceptionistTurn(
  payload: ReceptionistTurnRequest
): Promise<AIReceptionistTurnResult> {
  const response = await fetch('/api/ai/receptionist-turn', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = (await response.json().catch(() => ({}))) as Partial<AIReceptionistTurnResult> & {
    error?: string;
  };

  if (!response.ok) {
    throw new Error(data.error || `AI server responded with status ${response.status}.`);
  }

  return data as AIReceptionistTurnResult;
}
