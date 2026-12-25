'use strict';

window.NoveaAuth = (() => {
  let client = null;
  let configured = false;
  let currentUser = null;

  async function init() {
    try {
      const cfg = await window.NoveaAPI.getConfig();
      if (!cfg.supabaseUrl || !cfg.supabaseAnonKey || !window.supabase) {
        return { configured: false, user: null };
      }
      client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
      configured = true;
      const { data } = await client.auth.getUser();
      currentUser = data?.user || null;
      return { configured: true, user: currentUser };
    } catch {
      return { configured: false, user: null };
    }
  }

  async function signInWithGoogle() {
    if (!client) throw new Error('Supabase belum dikonfigurasi di environment variables.');
    const { error } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    if (error) throw error;
  }

  async function signOut() {
    if (!client) return;
    await client.auth.signOut();
    currentUser = null;
  }

  return {
    init,
    isConfigured: () => configured,
    getUser: () => currentUser,
    signInWithGoogle,
    signOut,
  };
})();