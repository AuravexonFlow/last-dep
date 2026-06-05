#!/usr/bin/env node
// One-off script to reset multiple admin account passwords using service role key.
// Usage: node scripts/reset-admin-passwords.js

const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error('Missing SUPABASE env vars. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');
  process.exit(1);
}

const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false }
});

const updates = [
  { email: 'principal@ginthota.edu', password: 'Avx-Principal-2026!#1' },
  { email: 'vp.academic@ginthota.edu', password: 'Avx-VPAcad-2026!#2' },
  { email: 'vp.admin@ginthota.edu', password: 'Avx-VPAdmin-2026!#3' },
  { email: 'lead.p1@ginthota.edu', password: 'Avx-P1-2026!#4' },
  { email: 'lead.p2@ginthota.edu', password: 'Avx-P2-2026!#5' },
  { email: 'lead.p3@ginthota.edu', password: 'Avx-P3-2026!#6' },
  { email: 'lead.p4@ginthota.edu', password: 'Avx-P4-2026!#7' },
  { email: 'lead.p5@ginthota.edu', password: 'Avx-P5-2026!#8' },
  { email: 'lead.p6@ginthota.edu', password: 'Avx-P6-2026!#9' },
  { email: 'lead.p7@ginthota.edu', password: 'Avx-P7-2026!#10' },
  { email: 'lead.p8@ginthota.edu', password: 'Avx-P8-2026!#11' },
];

async function run() {
  try {
    console.log('Listing users...');
    const listRes = await admin.auth.admin.listUsers({ perPage: 200 });
    if (listRes.error) throw listRes.error;
    const users = listRes.data?.users || listRes.users || [];
    const byEmail = new Map(users.map(u => [String(u.email).toLowerCase(), u]));

    const results = [];
    for (const upd of updates) {
      const key = String(upd.email).toLowerCase();
      const user = byEmail.get(key);
      if (!user) {
        results.push({ email: upd.email, success: false, error: 'User not found' });
        console.warn('User not found:', upd.email);
        continue;
      }

      if (!upd.password || upd.password.length < 8) {
        results.push({ email: upd.email, success: false, error: 'Invalid password (min 8 chars)' });
        continue;
      }

      console.log('Updating', upd.email);
      const res = await admin.auth.admin.updateUserById(user.id, { password: upd.password });
      if (res.error) {
        console.error('Failed to update', upd.email, res.error);
        results.push({ email: upd.email, success: false, error: res.error.message || String(res.error) });
      } else {
        console.log('Updated', upd.email);
        results.push({ email: upd.email, success: true });
      }
    }

    console.log('Results:', results);
  } catch (err) {
    console.error('Error:', err);
    process.exit(2);
  }
}

run();
