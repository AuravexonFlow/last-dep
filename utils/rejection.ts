import type { SupabaseClient } from '@supabase/supabase-js';

type RejectionTarget = {
  id: string;
  school_id: string | null;
  title: string | null;
  submitter_id: string | null;
  perspective_number: number | null;
};

export async function recordRejection(
  admin: SupabaseClient,
  target: RejectionTarget,
  rejectedBy: string,
  reason: string,
) {
  if (!target.submitter_id) {
    return;
  }

  const title = `Event rejected: ${target.title || 'Untitled Event'}`;
  const body = reason.trim();

  await admin.from('notifications').insert({
    user_id: target.submitter_id,
    school_id: target.school_id,
    evaluation_id: target.id,
    type: 'REJECTED',
    title,
    body,
    reason: body,
    metadata: {
      rejected_by: rejectedBy,
      perspective_number: target.perspective_number,
      evaluation_title: target.title,
    },
  });
}