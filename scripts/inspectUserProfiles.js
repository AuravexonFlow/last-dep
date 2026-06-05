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

    console.log('Listing columns for table user_profiles');
    const { data: cols, error: colsErr } = await admin
      .schema('information_schema')
      .from('columns')
      .select('column_name')
      .eq('table_name', 'user_profiles');

    if (colsErr) {
      console.error('Error listing columns:', colsErr);
    } else {
      console.log('Columns:', (cols || []).map(c => c.column_name));
    }

    const emails = [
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

    console.log('\nTrying to query user_profiles by email (if email column exists)');
    const emailColExists = Array.isArray(cols) && cols.some(c => String(c.column_name).toLowerCase() === 'email');
    if (emailColExists) {
      const { data: profilesByEmail, error: pErr } = await admin.from('user_profiles').select('id, full_name, email, roles').in('email', emails);
      if (pErr) console.error('Error fetching profiles by email:', pErr);
      else console.log('profiles (user_profiles.email):', JSON.stringify(profilesByEmail, null, 2));
    } else {
      console.log('No email column on user_profiles; will list some sample rows and try auth.users.');
      const { data: samples, error: sErr } = await admin.from('user_profiles').select('*').limit(20);
      if (sErr) console.error('Error fetching sample user_profiles:', sErr);
      else console.log('Sample user_profiles rows:', JSON.stringify(samples, null, 2));
    }

    console.log('\nAttempting to query auth.users for these emails (fallback)');
    try {
      const { data: authUsers, error: aErr } = await admin.from('auth.users').select('id, email, raw_user_meta_data, user_metadata').in('email', emails);
      if (aErr) {
        console.error('Error querying auth.users by email:', aErr);
      } else {
        console.log('auth.users results:', JSON.stringify(authUsers, null, 2));
      }
    } catch (e) {
      console.error('auth.users query failed:', String(e));
    }

    // last resort: use the Admin API to list users (supabase-js admin auth method)
    console.log('\nAttempting admin auth listUsers (if available)');
    try {
      if (admin.auth && admin.auth.admin && typeof admin.auth.admin.listUsers === 'function') {
        const { data: listRes, error: lErr } = await admin.auth.admin.listUsers({ filter: `email.in.(${emails.join(',')})` });
        if (lErr) console.error('listUsers error:', lErr);
        else console.log('listUsers result:', JSON.stringify(listRes, null, 2));
      } else if (admin.auth && admin.auth.listUsers) {
        const { data: listRes, error: lErr } = await admin.auth.listUsers();
        if (lErr) console.error('listUsers() error:', lErr);
        else console.log('listUsers() result sample count:', (listRes?.users||[]).length);
      } else {
        console.log('No admin.auth.listUsers API available on this client version');
      }
    } catch (e) {
      console.error('admin list users failed:', String(e));
    }

    process.exit(0);
  } catch (err) {
    console.error('Script error', err);
    process.exit(1);
  }
})();
