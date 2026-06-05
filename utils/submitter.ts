export const seededRoleMap: Record<string, { id: string; role: string }> = {
  'principal@ginthota.edu': { id: '1fdf3eeb-0e8b-498f-8014-6a60aa570e31', role: 'PRINCIPAL' },
  'vp.academic@ginthota.edu': { id: 'e407b33e-b8b5-42d6-8397-d6350ad2fb2c', role: 'VP_ACADEMIC' },
  'vp.admin@ginthota.edu': { id: '650b7766-44ca-4ba0-8b80-334c019a63e0', role: 'VP_ADMIN' },
  'lead.p1@ginthota.edu': { id: '979b324f-d2ce-4104-a9d2-cb506cf91b08', role: 'LEAD_PERSPECTIVE_01' },
  'lead.p2@ginthota.edu': { id: 'c086de2c-870b-4607-8eeb-cb022eeb1acc', role: 'LEAD_PERSPECTIVE_02' },
  'lead.p3@ginthota.edu': { id: '2120893a-6097-40a0-b55e-1bdd2fdd4891', role: 'LEAD_PERSPECTIVE_03' },
  'lead.p4@ginthota.edu': { id: '0f74c544-6df1-40c6-8d73-4bc48b0fcf12', role: 'LEAD_PERSPECTIVE_04' },
  'lead.p5@ginthota.edu': { id: '2097bbd6-d5c6-4a93-a927-d2d70848d524', role: 'LEAD_PERSPECTIVE_05' },
  'lead.p6@ginthota.edu': { id: '69e25341-a2f8-489f-945c-637f6ffed757', role: 'LEAD_PERSPECTIVE_06' },
  'lead.p7@ginthota.edu': { id: 'aaa49d42-88da-43b7-9b7f-f3408b62e836', role: 'LEAD_PERSPECTIVE_07' },
  'lead.p8@ginthota.edu': { id: 'bc7b8a33-da49-4dbb-ad04-46f111151fbb', role: 'LEAD_PERSPECTIVE_08' },
};

export function canonicalSubmitterId(user: { id?: string; email?: string; app_metadata?: any } | null) {
  if (!user) return null;
  const email = (user.email || '').toLowerCase();
  if (email && seededRoleMap[email]) return seededRoleMap[email].id;
  return user.id || null;
}

export function canonicalSubmitterRole(user: { email?: string; app_metadata?: any } | null) {
  if (!user) return null;
  const email = (user.email || '').toLowerCase();
  if (email && seededRoleMap[email]) return seededRoleMap[email].role;
  // Try app_metadata roles
  const roles = (user.app_metadata && user.app_metadata.roles) || (user as any)['roles'] || [];
  if (Array.isArray(roles) && roles.length) return String(roles[0]);
  return null;
}

export default canonicalSubmitterId;
