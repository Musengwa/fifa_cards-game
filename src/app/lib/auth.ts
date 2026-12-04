import { supabase, API_BASE_URL, getAuthHeaders } from './supabase';

export interface User {
  id: string;
  email: string;
  name: string;
  profilePicUrl: string | null;
}

export const updateUserProfile = async (
  updates: Partial<{
    name: string;
    club: string;
    clubLogoUrl: string;
    nationality: string;
    nationalityFlagUrl: string;
    position: string;
  }>
) => {
  const response = await fetch(`${API_BASE_URL}/user/profile`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify(updates),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Failed to update profile');
  return data.profile;
};

export const signUp = async (email: string, password: string, name: string) => {
  try {
    console.log('Starting signup process...', { email, name });

    const { publicAnonKey } = await import('/utils/supabase/info');

    const response = await fetch(`${API_BASE_URL}/auth/signup`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${publicAnonKey}`
      },
      body: JSON.stringify({ email, password, name }),
    });

    let data;
    try {
      data = await response.json();
    } catch (parseError) {
      console.error('Failed to parse signup response:', parseError);
      throw new Error(`Server error: ${response.status} ${response.statusText}`);
    }

    console.log('Signup response:', { ok: response.ok, status: response.status, data });

    if (!response.ok) {
      const errorMsg = data.error || data.message || JSON.stringify(data) || 'Signup failed';
      console.error('Signup failed with error:', errorMsg);
      throw new Error(errorMsg);
    }

    // Check if server returned a session (new flow)
    if (data.access_token && data.user) {
      console.log('Server returned session, storing tokens...');
      localStorage.setItem('access_token', data.access_token);
      localStorage.setItem('user_id', data.user.id);

      // The signup response comes from the server's own Supabase client, so the
      // browser SDK doesn't know a session exists yet. Without this, getSession()
      // returns null right after signup and bounces the user back to '/' in a loop.
      if (data.session?.refresh_token) {
        const { error: setSessionError } = await supabase.auth.setSession({
          access_token: data.access_token,
          refresh_token: data.session.refresh_token,
        });
        if (setSessionError) {
          console.error('Failed to hydrate SDK session after signup:', setSessionError);
        }
      }

      console.log('Stored auth tokens for user:', data.user.id);
      return data;
    }

    // Fallback: if server didn't return session, try signing in (old flow)
    if (data.warning) {
      console.warn('Server warning:', data.warning);
    }

    console.log('No session from server, attempting to sign in...');

    const { data: sessionData, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    console.log('Sign in response after signup:', {
      hasSession: !!sessionData?.session,
      hasUser: !!sessionData?.user,
      error: error ? {
        message: error.message,
        status: error.status,
        name: error.name
      } : null
    });

    if (error) {
      console.error('Sign in error after signup:', error);
      throw new Error(`Sign in failed after signup: ${error.message}. Please try signing in manually.`);
    }

    // Store access token
    if (sessionData.session?.access_token) {
      localStorage.setItem('access_token', sessionData.session.access_token);
      localStorage.setItem('user_id', sessionData.user.id);
      console.log('Stored auth tokens for user:', sessionData.user.id);
    } else {
      console.error('No session returned from sign in');
      throw new Error('No session created after signup. Please try signing in manually.');
    }

    return sessionData;
  } catch (error: any) {
    console.error('Signup error:', error);
    throw new Error(error.message || 'Signup failed');
  }
};

export const signIn = async (email: string, password: string) => {
  try {
    console.log('Starting sign in...', { email });
    
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    console.log('Sign in response:', { data, error });

    if (error) throw error;

    // Store access token
    if (data.session?.access_token) {
      localStorage.setItem('access_token', data.session.access_token);
      localStorage.setItem('user_id', data.user.id);
      console.log('Stored auth tokens, user ID:', data.user.id);
    }

    return data;
  } catch (error) {
    console.error('Sign in error:', error);
    throw error;
  }
};

export const deleteAccount = async () => {
  const response = await fetch(`${API_BASE_URL}/user/account`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Failed to delete account');

  await supabase.auth.signOut();
  localStorage.removeItem('access_token');
  localStorage.removeItem('user_id');
};

export const signOut = async () => {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
  
  localStorage.removeItem('access_token');
  localStorage.removeItem('user_id');
};

export const getSession = async () => {
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) {
      console.error('Session error:', error);
      return null;
    }

    // Update stored token if available
    if (data.session?.access_token) {
      localStorage.setItem('access_token', data.session.access_token);
      localStorage.setItem('user_id', data.session.user.id);
    }

    return data.session;
  } catch (error) {
    console.error('Failed to get session:', error);
    return null;
  }
};

export const isAuthenticated = () => {
  return !!localStorage.getItem('access_token');
};

export const getCurrentUserId = () => {
  return localStorage.getItem('user_id');
};

// Keeps localStorage['access_token'] in sync with the Supabase SDK's own session.
//
// The SDK is configured with autoRefreshToken: true, so it silently refreshes the
// JWT in the background on its own timer — but that refreshed token only lands in
// the SDK's internal storage, never in the plain 'access_token' key that every
// manual fetch() in this app reads via getAuthHeaders(). Without this listener,
// every raw API call keeps using whatever token was captured at the last sign-in
// or explicit getSession() call, so once ~1h passes (the JWT's default lifetime)
// every fetch on every page — not just Dashboard, which happens to call
// getSession() on mount — starts 401'ing until the user fully logs out and back
// in. Subscribing here once at app startup keeps the plain key current everywhere,
// automatically, for the life of the tab.
export const initAuthSync = () => {
  supabase.auth.onAuthStateChange((_event, session) => {
    if (session?.access_token) {
      localStorage.setItem('access_token', session.access_token);
      localStorage.setItem('user_id', session.user.id);
    } else {
      localStorage.removeItem('access_token');
      localStorage.removeItem('user_id');
    }
  });
};