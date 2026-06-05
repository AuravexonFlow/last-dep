(async () => {
  try {
    require('dotenv').config({ path: '.env.local' });
    const { createClient } = require('@supabase/supabase-js');
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE;
    if (!supabaseUrl || !serviceRoleKey) {
      console.error('Missing SUPABASE env vars. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY');
      process.exit(1);
    }
    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });

    const slug = process.argv[2] || 'ginthota-mv';
    console.log('School slug:', slug);
    const { data: school, error: sErr } = await admin.from('schools').select('id').eq('slug', slug).maybeSingle();
    if (sErr) { console.error('Failed to find school:', sErr); process.exit(1); }
    if (!school || !school.id) { console.error('School not found for slug', slug); process.exit(1); }

    const { data: rows, error } = await admin
      .from('evaluations')
      .select('id, title, created_at, description, files, submitter_id')
      .eq('school_id', school.id)
      .is('submitter_id', null)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      console.error('Error querying evaluations:', error);
      process.exit(1);
    }

    if (!rows || rows.length === 0) {
      console.log('No evaluations found with null submitter_id (for this school).');
      process.exit(0);
    }

    console.log('Found evaluations missing submitter_id:', rows.length);
    rows.forEach(r => {
      console.log('---');
      console.log('id:', r.id);
      console.log('title:', r.title);
      console.log('created_at:', r.created_at);
      console.log('submitter_id:', r.submitter_id);
      console.log('files:', JSON.stringify(r.files || []));
      console.log('description:', (r.description || '').slice(0,200));
    });

    process.exit(0);
  } catch (err) {
    console.error('Script error', err);
    process.exit(1);
  }
})();
