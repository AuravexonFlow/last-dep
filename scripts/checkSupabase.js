
require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

async function checkSupabaseConnection() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    console.error('❌ Error: Supabase URL or Key is not set in .env.local file.');
    console.log('Please make sure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are defined.');
    return;
  }

  console.log('🟡 Attempting to connect to Supabase...');
  console.log(`   URL: ${supabaseUrl}`);

  try {
    const supabase = createClient(supabaseUrl, supabaseKey);
    
    // A simple query to test the connection and authentication
    const { data, error } = await supabase.from('schools').select('slug').limit(1);

    if (error) {
      console.error('❌ Connection Failed. Supabase returned an error:');
      switch (error.code) {
        case 'PGRST000':
        case 'PGRST100':
          console.error('   Error Code:', error.code);
          console.error('   Hint: This is often due to an incorrect Supabase URL. Please double-check it.');
          break;
        case '401':
        case 'PGRST101':
           console.error('   Error Code:', error.code, '(Invalid API Key)');
           console.error('   Hint: Your Supabase Anon/Public Key seems to be incorrect. Please double-check it.');
           break;
        default:
           console.error('   Error Details:', error.message);
      }
    } else {
      console.log('✅ Success! Connected to Supabase and fetched data.');
      if (data.length > 0) {
        console.log(`   Successfully retrieved a school with slug: "${data[0].slug}"`);
      } else {
        console.log('   Connection successful, but the "schools" table is empty or no rows were found.');
      }
    }
  } catch (e) {
    console.error('❌ An unexpected error occurred:');
    console.error(e.message);
  }
}

checkSupabaseConnection();
