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

    const { data, error } = await admin
      .schema('information_schema')
      .from('columns')
      .select('column_name')
      .eq('table_schema', 'public')
      .eq('table_name', 'evaluations')
      .in('column_name', ['submitter_id']);

    if (error) {
      console.error('Error querying information_schema:', error);
      process.exit(1);
    }

    if (Array.isArray(data) && data.length) {
      console.log('Column(s) found:', data.map(r => r.column_name).join(', '));
      process.exit(0);
    } else {
      console.log('No submitter_id column found on evaluations');
      process.exit(0);
    }
  } catch (e) {
    console.error('Script error', e);
    process.exit(1);
  }
})();
