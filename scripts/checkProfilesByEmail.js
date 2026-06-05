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

    const { data: profiles, error } = await admin.from('user_profiles').select('id, email, full_name, roles').in('email', emails);
    if (error) {
      console.error('Error fetching profiles:', error);
      process.exit(1);
    }

    if (!profiles || profiles.length === 0) {
      console.log('No profiles found for the provided emails');
      process.exit(0);
    }

    console.log('Found profiles:');
    profiles.forEach(p => {
      console.log(JSON.stringify(p));
    });

    process.exit(0);
  } catch (err) {
    console.error('Script error', err);
    process.exit(1);
  }
})();
