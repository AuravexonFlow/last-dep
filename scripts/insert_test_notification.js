require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE || process.env.SUPABASE_SECRET_KEY;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error('Missing SUPABASE env vars. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');
  process.exit(1);
}

const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

async function run() {
  // find principal user
  const email = 'principal@ginthota.edu';
  const usersRes = await admin.auth.admin.listUsers({ perPage: 200 });
  if (usersRes.error) {
    console.error('Failed to list users', usersRes.error);
    process.exit(2);
  }
  const users = usersRes.data?.users || usersRes.users || [];
  const user = users.find(u => String(u.email).toLowerCase() === email.toLowerCase());
  if (!user) {
    console.error('User not found:', email);
    process.exit(3);
  }

  const notification = {
    user_id: user.id,
    school_id: null,
    evaluation_id: null,
    type: 'REJECTED',
    title: 'E2E test: Event rejected',
    body: 'This is an automated test rejection reason',
    reason: 'Test reason inserted by script',
    metadata: { rejected_by: 'principal@ginthota.edu', perspective_number: 1, evaluation_title: 'E2E Reject Test' },
  };

  const insertRes = await admin.from('notifications').insert(notification).select('*');
  if (insertRes.error) {
    console.error('Insert error:', insertRes.error);
    process.exit(4);
  }

  console.log('Inserted notification:', insertRes.data && insertRes.data[0] ? insertRes.data[0] : insertRes.data);

  const fetchRes = await admin.from('notifications').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(5);
  if (fetchRes.error) {
    console.error('Fetch error:', fetchRes.error);
    process.exit(5);
  }

  console.log('Recent notifications for user:', fetchRes.data);
}

run().catch(err => { console.error(err); process.exit(99); });
