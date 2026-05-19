// 555 Pizza Panic — Supabase client (scores only)
const SUPABASE_URL = 'https://macqpwidgqxjwasqpych.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1hY3Fwd2lkZ3F4andhc3FweWNoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzUzNDAxNTEsImV4cCI6MjA5MDkxNjE1MX0.TLgfALntcWk79T7b3XJM_1b41fBTS_ND1U0Yye4dMHE';

const headers = {
  'apikey': SUPABASE_KEY,
  'Authorization': `Bearer ${SUPABASE_KEY}`,
  'Content-Type': 'application/json',
  'Prefer': 'return=minimal',
};

export async function submitScore(username, score, level) {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/pizza_scores`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ username, score, level }),
    });
    return res.ok;
  } catch { return false; }
}

export async function getTopScores(limit = 10) {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/pizza_scores?select=username,score,level,created_at&order=score.desc&limit=${limit}`,
      { headers: { 'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${SUPABASE_KEY}` } }
    );
    if (!res.ok) return [];
    return await res.json();
  } catch { return []; }
}
