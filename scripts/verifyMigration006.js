/**
 * Verify migration 006: check if form_data and indicator_code columns exist
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env.local') });

const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '').replace(/\/$/, '');
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

async function check() {
  // Check if columns exist via information_schema through PostgREST RPC
  const { createClient } = require('@supabase/supabase-js');
  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

  // Try to select the new columns from evaluations table
  const { data, error } = await supabase
    .from('evaluations')
    .select('id, indicator_code, form_data')
    .limit(3);

  if (error) {
    console.log('ERROR: Columns not found or query failed.');
    console.log('Error details:', error.message);
    console.log('\nMigration may not have been applied correctly.');
    return false;
  }

  console.log('Columns exist! Sample rows:');
  console.log(JSON.stringify(data, null, 2));

  // Count how many rows have indicator_code set
  const { count, error: countError } = await supabase
    .from('evaluations')
    .select('id', { count: 'exact', head: true })
    .not('indicator_code', 'is', null);

  if (!countError) {
    console.log(`\nRows with indicator_code set: ${count}`);
  }

  // Total count
  const { count: total } = await supabase
    .from('evaluations')
    .select('id', { count: 'exact', head: true });

  console.log(`Total evaluation rows: ${total}`);
  console.log('\nMigration 006 verified successfully!');
  return true;
}

check().catch(e => { console.error(e); process.exit(1); });
