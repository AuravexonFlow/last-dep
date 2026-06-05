// Diagnose why non-principal users fail to submit evaluations
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://fubumrxnljppyqaajcva.supabase.co';
const serviceRoleKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ1YnVtcnhubGpwcHlxYWFqY3ZhIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NjM0MTE0MiwiZXhwIjoyMDkxOTE3MTQyfQ.3dAo0yx3JuwG_k-w_hxOijJJwbALmCTc8zv09uyWw3U';

const admin = createClient(supabaseUrl, serviceRoleKey);

async function main() {
    console.log('=== 1. User Profiles ===');
    const { data: profiles, error: profileErr } = await admin
        .from('user_profiles')
        .select('id, roles, assigned_sidebar_items, full_name');
    
    if (profileErr) {
        console.log('ERROR fetching profiles:', profileErr.message);
    } else {
        console.log(`Found ${profiles?.length || 0} profiles:`);
        (profiles || []).forEach(p => {
            console.log(`  id=${p.id}, roles=${JSON.stringify(p.roles)}, sidebar=${JSON.stringify(p.assigned_sidebar_items)}, name=${p.full_name}`);
        });
    }

    console.log('\n=== 2. Evaluations table constraints ===');
    try {
        const { data: fks, error: rpcErr } = await admin.rpc('exec_sql', {
            sql: `
                SELECT
                    tc.constraint_name,
                    tc.constraint_type,
                    kcu.column_name,
                    ccu.table_name AS foreign_table_name,
                    ccu.column_name AS foreign_column_name
                FROM information_schema.table_constraints tc
                JOIN information_schema.key_column_usage kcu
                    ON tc.constraint_name = kcu.constraint_name
                LEFT JOIN information_schema.constraint_column_usage ccu
                    ON tc.constraint_name = ccu.constraint_name
                WHERE tc.table_name = 'evaluations' AND tc.table_schema = 'public'
                ORDER BY tc.constraint_type, tc.constraint_name;
            `
        });

        if (rpcErr) {
            console.log('RPC error:', rpcErr.message);
        } else if (fks) {
            console.log('Constraints:', JSON.stringify(fks, null, 2));
        } else {
            console.log('No constraints found or data is null');
        }
    } catch (e) {
        console.log('RPC exec_sql not available:', e.message);
        // Fallback: check if table exists
        const { error: testErr } = await admin.from('evaluations').select('id').limit(1);
        console.log('Table exists, can select:', !testErr, testErr ? testErr.message : '');
    }

    console.log('\n=== 3. Check auth users ===');
    try {
        const { data: authUsers, error: authErr } = await admin.auth.admin.listUsers();
        if (authErr) {
            console.log('ERROR listing auth users:', authErr.message);
        } else {
            console.log(`Found ${authUsers?.users?.length || 0} auth users:`);
            (authUsers?.users || []).forEach(u => {
                const appRoles = u.app_metadata?.roles || [];
                const appRole = u.app_metadata?.role;
                console.log(`  email=${u.email}, id=${u.id}, app_metadata.roles=${JSON.stringify(appRoles)}, app_metadata.role=${appRole}`);
            });
        }
    } catch (e) {
        console.log('Error listing auth users:', e.message);
    }

    console.log('\n=== 4. Simulate submission insert for different users ===');
    const { data: schools } = await admin.from('schools').select('id, slug').limit(1);
    if (schools?.length) {
        const school = schools[0];
        console.log(`School: ${school.slug} (${school.id})`);

        // Test with actual VP Academic UUID
        const vpAcademicId = 'e407b33e-b8b5-42d6-8397-d6350ad2fb2c';
        const { error: insertErr1 } = await admin.from('evaluations').insert([{
            title: 'TEST-VP - PLEASE DELETE',
            description: 'Diagnostic test record - VP Academic',
            perspective_number: 1,
            status: 'PENDING',
            academic_year: 2025,
            term: 1,
            school_id: school.id,
            submitter_id: vpAcademicId,
        }]);
        if (insertErr1) {
            console.log('VP Academic INSERT FAILED:', insertErr1.message);
        } else {
            console.log('VP Academic INSERT SUCCEEDED');
            await admin.from('evaluations').delete().eq('title', 'TEST-VP - PLEASE DELETE');
        }

        // Test with actual Lead P1 UUID
        const leadP1Id = '979b324f-d2ce-4104-a9d2-cb506cf91b08';
        const { error: insertErr2 } = await admin.from('evaluations').insert([{
            title: 'TEST-LEAD - PLEASE DELETE',
            description: 'Diagnostic test record - Lead P1',
            perspective_number: 1,
            status: 'PENDING',
            academic_year: 2025,
            term: 1,
            school_id: school.id,
            submitter_id: leadP1Id,
        }]);
        if (insertErr2) {
            console.log('Lead P1 INSERT FAILED:', insertErr2.message);
        } else {
            console.log('Lead P1 INSERT SUCCEEDED');
            await admin.from('evaluations').delete().eq('title', 'TEST-LEAD - PLEASE DELETE');
        }

        // Test with NULL submitter_id
        const { error: insertErr3 } = await admin.from('evaluations').insert([{
            title: 'TEST-NULL - PLEASE DELETE',
            description: 'Diagnostic test record - null submitter',
            perspective_number: 1,
            status: 'PENDING',
            academic_year: 2025,
            term: 1,
            school_id: school.id,
            submitter_id: null,
        }]).catch(e => ({ error: e }));
        if (insertErr3) {
            console.log('NULL submitter_id INSERT FAILED:', insertErr3.message);
        } else {
            console.log('NULL submitter_id INSERT SUCCEEDED (nullable FK)');
            await admin.from('evaluations').delete().eq('title', 'TEST-NULL - PLEASE DELETE');
        }
    }

    console.log('\n=== 5. Check evaluations.submitter_id foreign key reference ===');
    try {
        // Check what table submitter_id FK references
        const { data: cols, error: colErr } = await admin
            .from('evaluations')
            .select('submitter_id')
            .limit(1);
        
        const sampleEval = cols?.[0]?.submitter_id;
        console.log(`Sample submitter_id from evaluation: ${sampleEval || 'null'}`);

        // Check if this submitter_id exists in user_profiles
        if (sampleEval) {
            const { data: profile } = await admin
                .from('user_profiles')
                .select('id')
                .eq('id', sampleEval)
                .maybeSingle();
            console.log(`Corresponding user_profiles row: ${profile ? 'FOUND' : 'NOT FOUND'}`);
        }
    } catch (e) {
        console.log('Error in section 5:', e.message);
    }

    // Clean up any leftover test records
    await admin.from('evaluations').delete().ilike('title', 'TEST-%');
}

main().catch(console.error);
