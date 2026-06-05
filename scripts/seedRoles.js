// Seed roles and create default admin user for Ginthota SQS.
// Usage: run with SUPABASE_SERVICE_ROLE_KEY set in the environment.

require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY || process.env.SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error('Missing SUPABASE URL or service role key. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in env.');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

async function seed() {
  const roles = [
    'PRINCIPAL',
    'VP_ACADEMIC',
    'VP_ADMIN',
    'LEAD_PERSPECTIVE_01',
    'LEAD_PERSPECTIVE_02',
    'LEAD_PERSPECTIVE_03',
    'LEAD_PERSPECTIVE_04',
    'LEAD_PERSPECTIVE_05',
    'LEAD_PERSPECTIVE_06',
    'LEAD_PERSPECTIVE_07',
    'LEAD_PERSPECTIVE_08',
  ];

  console.log('Roles are defined in code and user_profiles.roles[]; no roles table exists in this schema.');

  // Create default admin PRINCIPAL user
  const adminEmail = 'admin@ginthota.edu';
  const adminPassword = 'Auravexon@2026!#';

  console.log(`Creating admin user ${adminEmail}...`);
  try {
    let userData;
    const { data, error: createErr } = await supabase.auth.admin.createUser({
      email: adminEmail,
      password: adminPassword,
      email_confirm: true,
      app_metadata: {
        role: 'PRINCIPAL',
        roles: ['PRINCIPAL'],
      },
    });

    if (createErr) {
      console.warn('createUser error:', createErr.message);
      // Try to find existing user by listing users (service key required)
      const { data: listData, error: listErr } = await supabase.auth.admin.listUsers();
      if (listErr) {
        console.error('Failed to list users:', listErr.message);
      } else {
        const found = listData?.users?.find(u => u.email === adminEmail);
        if (found) userData = { user: found };
      }
    } else {
      userData = data;
    }

    const userId = userData?.user?.id;
    if (!userId) {
      console.error('Admin user id not available, skipping profile creation.');
      return;
    }

    const profilePayload = [{
      id: userId,
      full_name: 'System Admin',
      roles: ['PRINCIPAL'],
    }];

    const { error: userProfileErr } = await supabase.from('user_profiles').upsert(profilePayload, {
      onConflict: 'id',
    });

    if (userProfileErr) {
      console.error('Failed to upsert user_profiles:', userProfileErr.message);
      return;
    }

    console.log('Admin profile ready in user_profiles.');

    console.log('Seeding complete.');
  } catch (err) {
    console.error('Unexpected error creating admin user:', err?.message || err);
  }
}

seed();
