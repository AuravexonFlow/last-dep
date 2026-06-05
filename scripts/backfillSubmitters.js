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
    const doApply = process.argv.includes('--apply');

    console.log('School slug:', slug);
    const { data: school, error: sErr } = await admin.from('schools').select('id').eq('slug', slug).maybeSingle();
    if (sErr) { console.error('Failed to find school:', sErr); process.exit(1); }
    if (!school || !school.id) { console.error('School not found for slug', slug); process.exit(1); }

    const { data: rows, error } = await admin
      .from('evaluations')
      .select('id, title, created_at, description, files')
      .eq('school_id', school.id)
      .is('submitter_id', null)
      .order('created_at', { ascending: false })
      .limit(500);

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
    });

    // Seeded admin emails (11 accounts)
    const adminEmails = [
      'principal@ginthota.edu',
      'vp.academic@ginthota.edu',
      'vp.admin@ginthota.edu',
      'lead.p1@ginthota.edu',
      'lead.p2@ginthota.edu',
      'lead.p3@ginthota.edu',
      'lead.p4@ginthota.edu',
      'lead.p5@ginthota.edu',
      'lead.p6@ginthota.edu',
      'lead.p7@ginthota.edu',
      'lead.p8@ginthota.edu'
    ];

    // Resolve admin emails -> user ids
    const emailToId = {};
    // Try auth.users table
    try {
      const { data: found } = await admin.from('auth.users').select('id,email').in('email', adminEmails);
      if (Array.isArray(found)) {
        found.forEach(u => { if (u && u.email) emailToId[String(u.email).toLowerCase()] = u.id; });
      }
    } catch (e) {}

    // Try admin.auth.listUsers fallback
    if (Object.keys(emailToId).length < adminEmails.length) {
      try {
        if (admin.auth && admin.auth.admin && typeof admin.auth.admin.listUsers === 'function') {
          const { data: listRes } = await admin.auth.admin.listUsers();
          const users = listRes?.users || [];
          users.forEach(u => { if (u && u.email) {
            const e = String(u.email).toLowerCase();
            if (adminEmails.includes(e) && !emailToId[e]) emailToId[e] = u.id;
          }});
        } else if (admin.auth && typeof admin.auth.listUsers === 'function') {
          const { data: listRes } = await admin.auth.listUsers();
          const users = listRes?.users || [];
          users.forEach(u => { if (u && u.email) {
            const e = String(u.email).toLowerCase();
            if (adminEmails.includes(e) && !emailToId[e]) emailToId[e] = u.id;
          }});
        }
      } catch (e) {}
    }

    console.log('\nResolved admin accounts:', JSON.stringify(emailToId, null, 2));

    // Heuristic mapping: look for any admin email or role label in description/files
    const assignments = [];
    const ambiguous = [];

    rows.forEach(r => {
      const text = ((r.description || '') + ' ' + JSON.stringify(r.files || [])).toLowerCase();
      let matched = null;
      for (const e of adminEmails) {
        if (!e) continue;
        if (text.includes(e) || text.includes(e.replace('@', ' at ')) || text.includes(e.split('@')[0])) {
          const id = emailToId[String(e).toLowerCase()];
          if (id) { matched = { id, email: e }; break; }
        }
      }
      if (matched) assignments.push({ evalId: r.id, title: r.title, submitter_id: matched.id, email: matched.email });
      else ambiguous.push({ evalId: r.id, title: r.title, created_at: r.created_at });
    });

    console.log('\nAutomatic assignment candidates:', assignments.length);
    assignments.forEach(a => console.log(`${a.evalId} -> ${a.email}`));
    console.log('\nAmbiguous evaluations (no heuristic match):', ambiguous.length);
    ambiguous.forEach(a => console.log(a.evalId, '-', a.title));

    if (!doApply) {
      console.log('\nDry-run complete. To apply the automatic assignments run:\n  node scripts/backfillSubmitters.js', slug, '--apply');
      process.exit(0);
    }

    // Apply assignments
    console.log('\nApplying automatic assignments...');
    for (const a of assignments) {
      const { data: upd, error: updErr } = await admin.from('evaluations').update({ submitter_id: a.submitter_id }).eq('id', a.evalId);
      if (updErr) console.error('Failed to update', a.evalId, updErr);
      else console.log('Updated', a.evalId, '->', a.email);
    }

    // Attempt time-nearest heuristic for ambiguous rows
    if (ambiguous.length) {
      console.log('\nAttempting time-nearest heuristic for ambiguous evaluations...');
      for (const amb of ambiguous) {
        const targetTime = amb.created_at ? new Date(amb.created_at) : null;
        let best = null;
        for (const [email, uid] of Object.entries(emailToId)) {
          try {
            const { data: urows } = await admin.from('evaluations').select('id,created_at').eq('submitter_id', uid).eq('school_id', school.id).order('created_at', { ascending: true }).limit(500);
            if (Array.isArray(urows) && urows.length) {
              // find nearest timestamp
              let nearestDelta = Number.POSITIVE_INFINITY;
              for (const ur of urows) {
                const t = new Date(ur.created_at);
                const delta = Math.abs(t - new Date(amb.created_at));
                if (delta < nearestDelta) nearestDelta = delta;
              }
              if (best == null || nearestDelta < best.delta) {
                best = { email, uid, delta: nearestDelta };
              }
            }
          } catch (e) {
            // ignore per-user fetch errors
          }
        }

        if (best) {
          const { data: upd, error: updErr } = await admin.from('evaluations').update({ submitter_id: best.uid }).eq('id', amb.evalId);
          if (updErr) console.error('Failed to update ambiguous', amb.evalId, updErr);
          else console.log('Assigned (time-nearest) ', amb.evalId, '->', best.email);
        } else {
          console.log('Could not resolve time-nearest for', amb.evalId, '- manual assign needed');
        }
      }
    }
    process.exit(0);
  } catch (err) {
    console.error('Script error', err);
    process.exit(1);
  }
})();
