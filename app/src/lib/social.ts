import { supabase } from './supabase';

/** Ouvre (ou retrouve) la conversation avec quelqu'un et y envoie un premier message. */
export async function waveAt(otherId: string, message: string): Promise<string> {
  const { data: conversationId, error } = await supabase.rpc('start_conversation', { p_other: otherId });
  if (error) throw error;
  const { error: msgError } = await supabase.from('messages').insert({ conversation_id: conversationId, body: message });
  if (msgError) throw msgError;
  return conversationId as string;
}
