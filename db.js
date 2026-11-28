window.bp = null;
if(window.BP_CONFIG?.url && window.BP_CONFIG?.key && window.supabase) window.bp=window.supabase.createClient(BP_CONFIG.url,BP_CONFIG.key);
