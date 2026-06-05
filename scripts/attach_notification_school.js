require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE || process.env.SUPABASE_SECRET_KEY;
if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error('Missing SUPABASE env vars.');
  process.exit(1);
}
const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

async function run() {
  const slug = 'ginthota';
  const schoolsRes = await admin.from('schools').select('*').eq('slug', slug).limit(1).maybeSingle();
  if (schoolsRes.error) {
    console.error('Failed to query schools:', schoolsRes.error);
    process.exit(2);
  }
  let school = schoolsRes.data;
  if (!school) {
    console.log('School not found, inserting new school record for', slug);
    const insertRes = await admin.from('schools').insert({ slug, name: 'Ginthota' }).select('*').limit(1).maybeSingle();
    if (insertRes.error) {
      console.error('Failed to insert school:', insertRes.error);
      process.exit(3);
    }
    school = insertRes.data;
  }

  console.log('Using school id:', school.id);

  // find recent test notification
  const notifRes = await admin.from('notifications').select('*').eq('title', 'E2E test: Event rejected').order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (notifRes.error) {
    console.error('Failed to query notifications:', notifRes.error);
    process.exit(4);
  }
  const notif = notifRes.data;
  if (!notif) {
    console.error('No matching notification found to attach school to.');
    process.exit(5);
  }

  const updateRes = await admin.from('notifications').update({ school_id: school.id }).eq('id', notif.id).select('*').maybeSingle();
  if (updateRes.error) {
    console.error('Failed to update notification:', updateRes.error);
    process.exit(6);
  }

  console.log('Updated notification:', updateRes.data);
}

run().catch(err => { console.error(err); process.exit(99); });
