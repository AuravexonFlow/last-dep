(async () => {
  try {
    require('dotenv').config({ path: '.env.local' });
    const { createClient } = require('@supabase/supabase-js');
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE;
    if (!supabaseUrl || !serviceRoleKey) {
      console.error('Missing SUPABASE env vars. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY or SUPABASE_SERVICE_ROLE');
      process.exit(1);
    }
    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });

    const { data, error } = await admin.from('evaluations').select('id, submitter_id').limit(1).maybeSingle();
    if (error) {
      console.error('Error selecting submitter_id from evaluations:', error);
      process.exit(1);
    }
    if (!data) {
      console.log('No evaluations found (table empty) but query succeeded — column likely exists');
    } else {
      console.log('Query result sample:', data);
    }
    process.exit(0);
  } catch (e) {
    console.error('Script error', e);
    process.exit(1);
  }
})();
