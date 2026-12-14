import { answerLocally, contextForCloud, type AssistantContext, type AssistantReply } from '@/core/assistantLocal';
import { isCloudConfigured, supabase } from './supabase';

export interface AssistantAnswer extends AssistantReply { source: 'cloud' | 'local'; note?: string }

export interface ChatTurn { role: 'user' | 'assistant'; text: string }

/**
 * Cloud path: Supabase Edge Function `assistant` (the AI key lives only there).
 * Falls back to the on-device rule-based engine, and tells the user which one answered.
 */
export async function askAssistant(history: ChatTurn[], question: string, ctx: AssistantContext): Promise<AssistantAnswer> {
  const local = answerLocally(question, ctx);
  const signedIn = isCloudConfigured && supabase && (await supabase.auth.getSession()).data.session;
  if (!signedIn || !supabase) return { ...local, source: 'local' };

  try {
    const { data, error } = await supabase.functions.invoke('assistant', {
      body: {
        messages: [...history.slice(-10), { role: 'user', text: question }].map((m) => ({ role: m.role, content: m.text })),
        context: contextForCloud(ctx),
      },
    });
    if (error) throw error;
    const text = (data as { text?: string })?.text;
    if (!text) throw new Error('Empty response');
    return { text, recipeIds: local.recipeIds, source: 'cloud' };
  } catch {
    return { ...local, source: 'local', note: 'The AI service could not be reached, so this answer comes from the built-in rules.' };
  }
}
