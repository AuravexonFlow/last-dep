// Test if regular (non-admin) users can query user_profiles table
// This simulates what getUserRoles and getUserPermissionContext do
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://fubumrxnljppyqaajcva.supabase.co';
const serviceRoleKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ1YnVtcnhubGpwcHlxYWFqY3ZhIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NjM0MTE0MiwiZXhwIjoyMDkxOTE3MTQyfQ.3dAo0yx3JuwG_k-w_hxOijJJwbALmCTc8zv09uyWw3U';
const anonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ1YnVtcnhubGpwcHlxYWFqY3ZhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYzNDExNDIsImV4cCI6MjA5MTkxNzE0Mn0.5h3-nt_M1sOCLBCp2tDOZuvz9Pzd-VbVzWcj9eckuko';

const admin = createClient(supabaseUrl, serviceRoleKey);
// Simulate a regular user client (no auth — like unauthenticated)
const anon = createClient(supabaseUrl, anonKey);

async function main() {
    console.log('=== Test 1: Admin client can read user_profiles ===');
    const { data: adminData, error: adminErr } = await admin
        .from('user_profiles')
        .select('id, roles')
        .limit(1);
    console.log(adminErr ? `FAIL: ${adminErr.message}` : `OK: found row with id=${adminData?.[0]?.id}`);

    console.log('\n=== Test 2: Anon client can read user_profiles ===');
    const { data: anonData, error: anonErr } = await anon
        .from('user_profiles')
        .select('id, roles')
        .limit(1);
    console.log(anonErr ? `FAIL: ${anonErr.message} (code: ${anonErr.code})` : `OK: found row with id=${anonData?.[0]?.id}`);

    console.log('\n=== Test 3: Can anon read own user_profiles row? (Using VP UUID) ===');
    const vpId = 'e407b33e-b8b5-42d6-8397-d6350ad2fb2c';
    const { data: ownData, error: ownErr } = await anon
        .from('user_profiles')
        .select('roles, assigned_sidebar_items')
        .eq('id', vpId)
        .maybeSingle();
    if (ownErr) {
        console.log(`FAIL: ${ownErr.message} (code: ${ownErr.code})`);
    } else if (ownData) {
        console.log(`OK: roles=${JSON.stringify(ownData.roles)}, sidebar=${JSON.stringify(ownData.assigned_sidebar_items)}`);
    } else {
        console.log('No row returned (RLS likely blocking)');
    }

    console.log('\n=== Test 4: Check RLS status on user_profiles ===');
    // Try to see if rows exist via admin
    const { count } = await admin.from('user_profiles').select('*', { count: 'exact', head: true });
    console.log(`Total user_profiles rows via admin: ${count}`);

    // Now try via anon
    const { count: anonCount, error: countErr } = await anon.from('user_profiles').select('*', { count: 'exact', head: true });
    if (countErr) {
        console.log(`Anon count FAIL: ${countErr.message}`);
    } else {
        console.log(`Total user_profiles rows via anon: ${anonCount}`);
        if (anonCount === 0 && count > 0) {
            console.log('⚠️  RLS is ENABLED on user_profiles with no SELECT policy!');
            console.log('   Regular users CANNOT read user_profiles at all.');
            console.log('   This means getUserRoles/user_profiles queries fail for non-admin users.');
        }
    }

    console.log('\n=== Test 5: Check RLS status on evaluations ===');
    const { count: evalCount } = await admin.from('evaluations').select('*', { count: 'exact', head: true });
    const { count: anonEvalCount, error: anonEvalErr } = await anon.from('evaluations').select('*', { count: 'exact', head: true });
    if (anonEvalErr) {
        console.log(`Anon evaluations count FAIL: ${anonEvalErr.message}`);
    } else {
        console.log(`Evaluations rows: admin=${evalCount}, anon=${anonEvalCount}`);
    }
}

main().catch(console.error);
