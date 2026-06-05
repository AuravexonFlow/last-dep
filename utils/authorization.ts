import { createServerClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { getTopLevelParent } from '@/components/MockData';
import { getDefaultSidebarItems, sidebarItemsToPerspectiveIds, SIDEBAR_PERSPECTIVES } from '@/utils/sidebarPermissions';
import { seededRoleMap } from '@/utils/submitter';

export const STATUS = {
  PENDING: 'PENDING',
  VP_APPROVED: 'VP_APPROVED',
  FINALIZED: 'FINALIZED',
  REJECTED: 'REJECTED',
} as const;

export type Status = (typeof STATUS)[keyof typeof STATUS];

const vpAcademicPerspectives = SIDEBAR_PERSPECTIVES.slice(0, 4);
const vpAdminPerspectives = SIDEBAR_PERSPECTIVES.slice(4, 8);

function leadRoleFor(perspective: number) {
  const n = String(perspective).padStart(2, '0');
  return `LEAD_PERSPECTIVE_${n}`;
}

export async function getServerSupabase() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const cookieStore = await cookies();
  return createServerClient(supabaseUrl!, supabaseKey!, {
    cookies: {
      getAll() { return cookieStore.getAll(); },
      setAll() { /* noop for server checks */ },
    }
  });
}

export async function getUserRole(supabase: SupabaseClient, userId?: string) {
  const userResponse = await supabase.auth.getUser();
  const user = userResponse.data.user;
  const email = (user?.email || '').toLowerCase();

  const appRoles = user?.app_metadata?.roles;
  if (Array.isArray(appRoles) && appRoles.length) {
    return appRoles[0];
  }

  if (user?.app_metadata && typeof user.app_metadata.role === 'string') {
    return user.app_metadata.role;
  }

  if (!userId && !user?.id) return null;

  const { data } = await supabase
    .from('user_profiles')
    .select('roles')
    .eq('id', userId || user!.id)
    .single();

  if (Array.isArray(data?.roles) && data.roles.length) {
    return data.roles[0];
  }

  if (email && seededRoleMap[email]) {
    return seededRoleMap[email].role;
  }

  return null;
}

export async function getUserRoles(supabase: SupabaseClient, userId?: string) {
  const userResponse = await supabase.auth.getUser();
  const user = userResponse.data.user;
  const email = (user?.email || '').toLowerCase();

  const appRoles = user?.app_metadata?.roles;
  if (Array.isArray(appRoles) && appRoles.length) {
    return appRoles;
  }

  if (user?.app_metadata && typeof user.app_metadata.role === 'string' && user.app_metadata.role) {
    return [user.app_metadata.role];
  }

  if (!userId && !user?.id) return [];

  const { data } = await supabase
    .from('user_profiles')
    .select('roles')
    .eq('id', userId || user!.id)
    .single();

  if (Array.isArray(data?.roles) && data.roles.length) {
    return data.roles;
  }

  if (email && seededRoleMap[email]) {
    return [seededRoleMap[email].role];
  }

  return [];
}

async function getUserPermissionContext(supabase: SupabaseClient, userId?: string) {
  const role = await getUserRole(supabase, userId);
  const resolvedUserId = userId || (await supabase.auth.getUser()).data.user?.id;

  if (!resolvedUserId) {
    return { role, assignedSidebarItems: [] as string[] };
  }

  const { data } = await supabase
    .from('user_profiles')
    .select('assigned_sidebar_items')
    .eq('id', resolvedUserId)
    .maybeSingle();

  return {
    role,
    assignedSidebarItems: Array.isArray(data?.assigned_sidebar_items) ? data.assigned_sidebar_items : [],
  };
}

export async function canCreateOrEdit(supabase: SupabaseClient, userId: string, perspective: number) {
  const roles = await getUserRoles(supabase, userId);
  if (!roles.length) return false;
  if (roles.includes('PRINCIPAL')) return true;

  const { role, assignedSidebarItems } = await getUserPermissionContext(supabase, userId);
  const permissionItems = assignedSidebarItems.length ? assignedSidebarItems : getDefaultSidebarItems(role || roles[0] || '');
  const allowedPerspectiveIds = sidebarItemsToPerspectiveIds(permissionItems);
  const topLevelPerspectiveId = getTopLevelParent(perspective)?.id ?? perspective;
  return allowedPerspectiveIds.includes(topLevelPerspectiveId);
}

export async function canApprove(supabase: SupabaseClient, userId: string, perspective: number) {
  const roles = await getUserRoles(supabase, userId);
  if (!roles.length) return false;
  if (roles.includes('PRINCIPAL')) return true;
  const topLevelPerspectiveId = getTopLevelParent(perspective)?.id ?? perspective;
  if (roles.includes('VP_ACADEMIC') && vpAcademicPerspectives.includes(topLevelPerspectiveId)) return true;
  if (roles.includes('VP_ADMIN') && vpAdminPerspectives.includes(topLevelPerspectiveId)) return true;
  return false;
}

export async function canReject(supabase: SupabaseClient, userId: string, perspective: number) {
  return canApprove(supabase, userId, perspective);
}

export async function canFinalize(supabase: SupabaseClient, userId: string, currentStatus: Status) {
  const roles = await getUserRoles(supabase, userId);
  if (!roles.includes('PRINCIPAL')) return false;
  return currentStatus === STATUS.VP_APPROVED;
}

export function validateStatusTransition(oldStatus: Status, newStatus: Status) {
  const order: Array<Exclude<Status, 'REJECTED'>> = [STATUS.PENDING, STATUS.VP_APPROVED, STATUS.FINALIZED];
  const oldIndex = order.indexOf(oldStatus as Exclude<Status, 'REJECTED'>);
  const newIndex = order.indexOf(newStatus as Exclude<Status, 'REJECTED'>);
  return oldIndex >= 0 && newIndex === oldIndex + 1;
}

export default {
  getUserRole,
  canCreateOrEdit,
  canApprove,
  canReject,
  canFinalize,
  validateStatusTransition,
  STATUS,
};
