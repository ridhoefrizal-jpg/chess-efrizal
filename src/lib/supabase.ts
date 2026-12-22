import { createClient } from '@supabase/supabase-js';

// Dua nilai ini memang dibuat untuk publik (ada di browser setiap pemain).
// Keamanan data dijaga oleh RLS dan fungsi server di Supabase.
// JANGAN PERNAH menaruh secret key atau service_role key di file ini.
const SUPABASE_URL = 'https://sbgdiqingldkckcrdgoi.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_91tYD6LUPlIdqx1CQXQa2g_CWcdy8IM';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true },
});

export interface OnlineMove {
  san: string;
  from: string;
  to: string;
  promotion: string | null;
}

export interface GameRow {
    base_ms: number;
  inc_ms: number;
  white_ms: number;
  black_ms: number;
  turn_started_at: string | null;
  id: string;
  code: string;
  white_id: string;
  black_id: string | null;
  fen: string;
  moves: OnlineMove[];
  status: 'waiting' | 'active' | 'finished';
  result: string | null;
  created_at: string;
  updated_at: string;
}
