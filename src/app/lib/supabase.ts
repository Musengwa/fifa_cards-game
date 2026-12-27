import { createClient } from '@supabase/supabase-js';
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
export const publicAnonKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl) {
  throw new Error('Missing VITE_SUPABASE_URL in the environment');
}
if (!publicAnonKey) {
  throw new Error('Missing VITE_SUPABASE_PUBLISHABLE_KEY or VITE_SUPABASE_ANON_KEY in the environment');
}

export const projectId = new URL(supabaseUrl).hostname.split('.')[0];

console.log('Initializing Supabase client:', {
  url: supabaseUrl,
  hasAnonKey: !!publicAnonKey,
  anonKeyLength: publicAnonKey?.length
});

export const supabase = createClient(supabaseUrl, publicAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false
  }
});

export const API_BASE_URL = `${supabaseUrl}/functions/v1/server/make-server-44e0fa0c`;

export const getAuthHeaders = () => {
  const token = localStorage.getItem('access_token');
  return {
    'Content-Type': 'application/json',
    'Authorization': token ? `Bearer ${token}` : `Bearer ${publicAnonKey}`,
  };
};
