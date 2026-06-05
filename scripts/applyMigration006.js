/**
 * Apply migration 006 via Supabase's /pg/ SQL endpoint.
 * This endpoint is available on Supabase projects and accepts SQL with service role auth.
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env.local') });

const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '').replace(/\/$/, '');
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const SQL = `
ALTER TABLE public.evaluations ADD COLUMN IF NOT EXISTS form_data jsonb;
ALTER TABLE public.evaluations ADD COLUMN IF NOT EXISTS indicator_code text;
CREATE INDEX IF NOT EXISTS idx_evaluations_indicator_code ON public.evaluations (indicator_code);
CREATE INDEX IF NOT EXISTS idx_evaluations_form_data ON public.evaluations (form_data) WHERE form_data IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_evaluations_school_indicator ON public.evaluations (school_id, indicator_code) WHERE indicator_code IS NOT NULL;
`;

async function run() {
  // Method 1: Try the /pg/ SQL endpoint
  const pgEndpoint = `${SUPABASE_URL}/pg/`;
  console.log(`Trying Supabase /pg/ endpoint: ${pgEndpoint}`);

  try {
    const res = await fetch(pgEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/sql',
        'Authorization': `Bearer ${SERVICE_ROLE_KEY}`,
        'apikey': SERVICE_ROLE_KEY,
      },
      body: SQL,
    });

    const text = await res.text();
    console.log(`Status: ${res.status}`);
    console.log(`Response: ${text.slice(0, 500)}`);

    if (res.ok) {
      console.log('\nMigration applied successfully via /pg/ endpoint!');
      return true;
    }
  } catch (e) {
    console.log(`/pg/ endpoint error: ${e.message}`);
  }

  // Method 2: Try the management API v1
  const ref = SUPABASE_URL.match(/\/\/([^.]+)/)?.[1];
  if (ref) {
    const mgmtEndpoint = `https://api.supabase.com/v1/projects/${ref}/database/query`;
    console.log(`\nTrying Management API: ${mgmtEndpoint}`);

    try {
      const res = await fetch(mgmtEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${SERVICE_ROLE_KEY}`,
        },
        body: JSON.stringify({ query: SQL }),
      });

      const text = await res.text();
      console.log(`Status: ${res.status}`);
      console.log(`Response: ${text.slice(0, 500)}`);

      if (res.ok) {
        console.log('\nMigration applied successfully via Management API!');
        return true;
      }
    } catch (e) {
      console.log(`Management API error: ${e.message}`);
    }
  }

  // Method 3: Try Supabase RPC approach with a helper
  console.log('\n--- Trying Supabase client RPC approach ---');
  try {
    const { createClient } = require('@supabase/supabase-js');
    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

    // Try executing via rpc if a raw SQL function exists
    const { data, error } = await supabase.rpc('exec_sql', { sql: SQL });
    if (error) {
      console.log(`RPC exec_sql: ${error.message} (expected if function doesn't exist)`);
    } else {
      console.log('Migration applied via RPC!');
      return true;
    }
  } catch (e) {
    console.log(`Supabase client error: ${e.message}`);
  }

  console.log('\n=== Could not apply migration automatically ===');
  console.log('Please apply manually in Supabase Dashboard > SQL Editor');
  return false;
}

run().then(ok => process.exit(ok ? 0 : 1));
