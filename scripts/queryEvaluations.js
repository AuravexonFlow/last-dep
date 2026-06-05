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

    const slug = 'ginthota-mv';
    console.log('Looking up school slug:', slug);
    const { data: schools, error: sErr } = await admin.from('schools').select('id,slug').eq('slug', slug).limit(1).maybeSingle();
    if (sErr) {
      console.error('Error fetching school:', sErr);
      process.exit(1);
    }
    const school = schools;
    if (!school || !school.id) {
      console.error('School not found for slug', slug);
      process.exit(1);
    }
    console.log('Found school id:', school.id);

    const { data: evaluations, error: eErr } = await admin.from('evaluations').select('id,title,submitter_id,description,created_at,files').eq('school_id', school.id).order('created_at', { ascending: false }).limit(20);
    if (eErr) {
      console.error('Error fetching evaluations:', eErr);
      process.exit(1);
    }
    console.log('Evaluations:', JSON.stringify(evaluations || [], null, 2));

    // collect submitter ids
    const submitterIds = Array.from(new Set((evaluations || []).map((ev) => ev.submitter_id).filter(Boolean)));
    if (submitterIds.length) {
      const { data: profiles, error: pErr } = await admin.from('user_profiles').select('*').in('id', submitterIds);
      if (pErr) {
        console.error('Error fetching profiles:', pErr);
        process.exit(1);
      }
      console.log('Profiles:', JSON.stringify(profiles || [], null, 2));
    } else {
      console.log('No submitter_ids found on recent evaluations');
    }

    process.exit(0);
  } catch (err) {
    console.error('Script error', err);
    process.exit(1);
  }
})();
