(async () => {
  try {
    const { createAdminClient } = require('../utils/supabase/admin');
    const admin = createAdminClient();
    const { data, error } = await admin.from('schools').select('id,slug').limit(10);
    if (error) {
      console.error('Error fetching schools:', error);
      process.exit(1);
    }
    console.log(JSON.stringify(data || [], null, 2));
    process.exit(0);
  } catch (err) {
    console.error('Script error', err);
    process.exit(1);
  }
})();
