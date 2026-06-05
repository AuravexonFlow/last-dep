(async () => {
  try {
    require('dotenv').config({ path: '.env.local' });
    const fs = require('fs');
    const { createClient } = require('@supabase/supabase-js');
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE;
    if (!supabaseUrl || !serviceRoleKey) {
      console.error('Missing SUPABASE env vars. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY');
      process.exit(1);
    }
    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });

    // Default to the single backfilled id we updated earlier; accepts comma-separated list as arg1
    const arg = process.argv[2] || '2d23814c-1954-43b4-b9e9-e3e1e5394ea0';
    const ids = arg.split(',').map(s => s.trim()).filter(Boolean);

    const { data: rows, error } = await admin.from('evaluations').select('id,title,created_at,description,files,submitter_id,school_id').in('id', ids);
    if (error) { console.error('Query error', error); process.exit(1); }
    if (!rows || rows.length === 0) {
      console.log('No rows found for ids', ids); process.exit(0);
    }

    // Map submitter ids to emails/roles via auth.users and seeded map
    const submitterIds = Array.from(new Set(rows.map(r => r.submitter_id).filter(Boolean)));
    const { data: users } = submitterIds.length ? await admin.from('auth.users').select('id,email,raw_user_meta_data,app_metadata').in('id', submitterIds) : { data: [] };
    const idToEmail = {};
    (users || []).forEach(u => { if (u && u.id) idToEmail[u.id] = u.email || null; });

    const csvLines = [];
    csvLines.push(['id','title','created_at','submitter_id','submitter_email','completion','score','school_id'].join(','));
    rows.forEach(r => {
      const email = idToEmail[r.submitter_id] || '';
      const safe = v => '"' + String(v||'').replace(/"/g,'""') + '"';
      csvLines.push([safe(r.id), safe(r.title), safe(r.created_at), safe(r.submitter_id), safe(email), safe(r.completion), safe(r.score), safe(r.school_id)].join(','));
    });

    const outPath = 'scripts/backfill_audit.csv';
    fs.writeFileSync(outPath, csvLines.join('\n'));
    console.log('Wrote', outPath);
    process.exit(0);
  } catch (err) {
    console.error('Script error', err);
    process.exit(1);
  }
})();
