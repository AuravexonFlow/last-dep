import { NextResponse } from 'next/server';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import JSZip from 'jszip';
import { createAdminClient } from '@/utils/supabase/admin';
import { createClient } from '@/utils/supabase/server';
import { seededRoleMap } from '@/utils/submitter';
import { parsePerspectiveOnePayload } from '@/utils/qualityPayload';

export const runtime = 'nodejs';

type School = {
  id: string;
  slug: string;
  name: string | null;
};

type Activity = {
  id: string;
  title: string | null;
  description: string | null;
  perspective_number: number | null;
  status: string | null;
  created_at: string;
  files: Array<{ name?: string; url?: string; type?: string } | string> | null;
  hosted_from?: string | null;
  hosted_to?: string | null;
  score?: number | null;
  completion?: number | null;
  academic_year?: number | null;
  term?: number | null;
  submitter_id?: string | null;
  submitter_name?: string | null;
  submitter_email?: string | null;
  submitter_role?: string | null;
  edited_by?: string | null;
  edited_by_name?: string | null;
  edited_at?: string | null;
  rejection_reason?: string | null;
  rejected_by?: string | null;
  rejected_by_name?: string | null;
  rejected_at?: string | null;
  previous_snapshot?: {
    rejected_by?: string | null;
    rejected_by_name?: string | null;
  } | null;
};

type ColumnRow = {
  column_name: string;
};

type ProfileRow = {
  id: string;
  full_name: string | null;
  email: string | null;
  roles: string[] | null;
};

type AuthUserRow = {
  id: string;
  email: string | null;
  raw_user_meta_data?: Record<string, unknown> | null;
  user_metadata?: Record<string, unknown> | null;
};

const DOCUMENT_FONT = 'Noto Sans Sinhala';

function escapeXml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function inlineText(value: unknown) {
  return escapeXml(String(value ?? '—')).replace(/\r\n|\r|\n/g, '<w:br/>');
}

function formatDateTime(value?: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function formatPerson(name?: string | null, email?: string | null, role?: string | null) {
  if (name) return role ? `${name} (${role})` : name;
  if (email) return role ? `${email} (${role})` : email;
  return role || 'Unknown';
}

function statusLabel(status?: string | null) {
  switch ((status || '').toUpperCase()) {
    case 'PENDING': return 'Pending';
    case 'VP_APPROVED': return 'VP approved';
    case 'FINALIZED': return 'Finalized';
    case 'REJECTED': return 'Rejected';
    default: return status || 'Unknown';
  }
}

async function getSupportedColumns(admin: ReturnType<typeof createAdminClient>, columns: string[]) {
  // Probe each column by trying to select it directly.
  // Supabase client rejects information_schema queries, so we use try-select instead.
  const result = new Set<string>();
  for (const col of columns) {
    try {
      const { error } = await admin
        .from('evaluations')
        .select(col)
        .limit(1)
        .maybeSingle();
      // If no error (even if no rows), the column exists
      if (!error) {
        result.add(col);
      }
    } catch {
      // Column doesn't exist — skip
    }
  }
  return result;
}

async function getProfilesById(admin: ReturnType<typeof createAdminClient>, ids: string[]) {
  if (!ids.length) {
    return new Map<string, ProfileRow>();
  }

  const { data: profiles } = await admin.from('user_profiles').select('id, full_name, email, roles').in('id', ids);
  const profilesById = new Map<string, ProfileRow>();

  (profiles as ProfileRow[] | null | undefined)?.forEach((profile) => {
    profilesById.set(profile.id, {
      id: profile.id,
      full_name: profile.full_name,
      email: profile.email,
      roles: Array.isArray(profile.roles) ? profile.roles : null,
    });
  });

  const missingIds = ids.filter((id) => {
    const profile = profilesById.get(id);
    return !profile || !profile.full_name;
  });

  if (missingIds.length) {
    try {
      const { data: authUsers } = await admin.from('auth.users').select('id, email, raw_user_meta_data, user_metadata').in('id', missingIds);
      (authUsers as AuthUserRow[] | null | undefined)?.forEach((user) => {
        const raw = (user.raw_user_meta_data || {}) as Record<string, unknown>;
        const meta = (user.user_metadata || {}) as Record<string, unknown>;
        const fullName = (raw.full_name as string | undefined)
          || (raw.fullName as string | undefined)
          || (raw.name as string | undefined)
          || (meta.full_name as string | undefined)
          || (meta.fullName as string | undefined)
          || (meta.name as string | undefined)
          || null;
        const existing = profilesById.get(user.id);

        if (!existing || !existing.full_name) {
          profilesById.set(user.id, {
            id: user.id,
            full_name: fullName,
            email: user.email || null,
            roles: existing?.roles ?? null,
          });
        }
      });
    } catch {
      // Keep the partial map if auth.users is not queryable.
    }
  }

  return profilesById;
}

function roleLabelFromRoles(roles: string[] | null | undefined, email?: string | null) {
  if (roles?.includes('PRINCIPAL')) return 'PRINCIPAL';
  if (roles?.includes('VP_ACADEMIC')) return 'VP_ACADEMIC';
  if (roles?.includes('VP_ADMIN')) return 'VP_ADMIN';
  const lead = roles?.find((role) => role.startsWith('LEAD_PERSPECTIVE_'));
  if (lead) return lead;
  if (email?.includes('principal')) return 'PRINCIPAL';
  if (email?.includes('vp.academic')) return 'VP_ACADEMIC';
  if (email?.includes('vp.admin')) return 'VP_ADMIN';
  const leadMatch = email?.match(/lead\.p(\d)/i);
  if (leadMatch) return `LEAD_PERSPECTIVE_0${leadMatch[1]}`;
  return null;
}

function paragraph(text: string, options: { bold?: boolean; italic?: boolean; size?: number; align?: 'left' | 'center' | 'right'; spacingBefore?: number; spacingAfter?: number; } = {}) {
  const runProperties = [
    `<w:rFonts w:ascii="${DOCUMENT_FONT}" w:cs="${DOCUMENT_FONT}" w:eastAsia="${DOCUMENT_FONT}" w:hAnsi="${DOCUMENT_FONT}"/>`,
    options.bold ? '<w:b w:val="1"/><w:bCs w:val="1"/>' : '',
    options.italic ? '<w:i w:val="1"/><w:iCs w:val="1"/>' : '',
    options.size ? `<w:sz w:val="${options.size}"/><w:szCs w:val="${options.size}"/>` : '',
  ].join('');

  const paragraphProperties = [
    options.align ? `<w:jc w:val="${options.align}"/>` : '',
    options.spacingBefore != null ? `<w:spacing w:before="${options.spacingBefore}"/>` : '',
    options.spacingAfter != null ? `<w:spacing w:after="${options.spacingAfter}"/>` : '',
  ].join('');

  return `<w:p><w:pPr>${paragraphProperties}</w:pPr><w:r><w:rPr>${runProperties}</w:rPr><w:t xml:space="preserve">${inlineText(text)}</w:t></w:r></w:p>`;
}

function tableRow(label: string, value: string, labelWidth = 3000, valueWidth = 7400) {
  return `<w:tr><w:tc><w:tcPr><w:tcW w:w="${labelWidth}" w:type="dxa"/></w:tcPr><w:p><w:pPr><w:jc w:val="left"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="${DOCUMENT_FONT}" w:cs="${DOCUMENT_FONT}" w:eastAsia="${DOCUMENT_FONT}" w:hAnsi="${DOCUMENT_FONT}"/><w:b w:val="1"/><w:bCs w:val="1"/></w:rPr><w:t xml:space="preserve">${inlineText(label)}</w:t></w:r></w:p></w:tc><w:tc><w:tcPr><w:tcW w:w="${valueWidth}" w:type="dxa"/></w:tcPr><w:p><w:r><w:rPr><w:rFonts w:ascii="${DOCUMENT_FONT}" w:cs="${DOCUMENT_FONT}" w:eastAsia="${DOCUMENT_FONT}" w:hAnsi="${DOCUMENT_FONT}"/></w:rPr><w:t xml:space="preserve">${inlineText(value)}</w:t></w:r></w:p></w:tc></w:tr>`;
}

function activitySection(activity: Activity, index: number) {
  const parsedQuality = parsePerspectiveOnePayload(activity.description || '');
  const fileLines = (activity.files || [])
    .map((file) => (typeof file === 'string' ? file : file.name || file.url || 'Attachment'))
    .filter(Boolean);

  const rows = [
    tableRow('Title', activity.title || 'Untitled'),
    tableRow('Perspective', activity.perspective_number ? `P${activity.perspective_number}` : 'Unassigned'),
    tableRow('Status', statusLabel(activity.status)),
    tableRow('Submitter', formatPerson(activity.submitter_name, activity.submitter_email, activity.submitter_role)),
    tableRow('Score', activity.score == null ? '—' : String(activity.score)),
    tableRow('Completion', activity.completion == null ? '—' : `${activity.completion}%`),
    tableRow('Created', formatDateTime(activity.created_at)),
    tableRow('Academic year', activity.academic_year == null ? '—' : String(activity.academic_year)),
    tableRow('Term', activity.term == null ? '—' : String(activity.term)),
    tableRow('Hosted from', formatDateTime(activity.hosted_from)),
    tableRow('Hosted to', formatDateTime(activity.hosted_to)),
    tableRow('Edited by', activity.edited_by_name || '—'),
    tableRow('Edited at', formatDateTime(activity.edited_at)),
    tableRow('Rejected by', activity.rejected_by_name || '—'),
    tableRow('Rejected at', formatDateTime(activity.rejected_at)),
    tableRow('Rejection reason', activity.rejection_reason || '—'),
    tableRow('Description', parsedQuality.cleanDescription || '—'),
    tableRow('Files', fileLines.length ? fileLines.join('\n') : '—'),
  ].join('');

  const qualityRowsXml = parsedQuality.payload?.rows?.length
    ? [
        paragraph('Perspective 1 structured rows', { bold: true, size: 20, spacingBefore: 80, spacingAfter: 60 }),
        '<w:tbl><w:tblPr><w:tblW w:w="10400" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders><w:top w:val="single" w:sz="8" w:space="0" w:color="D1D5DB"/><w:left w:val="single" w:sz="8" w:space="0" w:color="D1D5DB"/><w:bottom w:val="single" w:sz="8" w:space="0" w:color="D1D5DB"/><w:right w:val="single" w:sz="8" w:space="0" w:color="D1D5DB"/><w:insideH w:val="single" w:sz="6" w:space="0" w:color="E5E7EB"/><w:insideV w:val="single" w:sz="6" w:space="0" w:color="E5E7EB"/></w:tblBorders></w:tblPr><w:tblGrid><w:gridCol w:w="1500"/><w:gridCol w:w="3500"/><w:gridCol w:w="1200"/><w:gridCol w:w="900"/><w:gridCol w:w="3300"/></w:tblGrid>',
        '<w:tr><w:tc><w:p><w:r><w:t>Section</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Metric</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Percentage</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Score</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Notes</w:t></w:r></w:p></w:tc></w:tr>',
        ...parsedQuality.payload.rows.map((row) => (
          `<w:tr><w:tc><w:p><w:r><w:t>${inlineText(row.sectionCode || '—')}</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>${inlineText(row.metric || '—')}</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>${inlineText(row.percentage == null ? '—' : `${row.percentage}%`)}</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>${inlineText(row.score == null ? '—' : String(row.score))}</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>${inlineText(row.notes || '—')}</w:t></w:r></w:p></w:tc></w:tr>`
        )),
        '</w:tbl>',
      ].join('')
    : '';

  return [
    paragraph(`Submission ${index + 1}`, { bold: true, size: 26, spacingBefore: 240, spacingAfter: 80 }),
    paragraph(`${activity.title || 'Untitled'} · ${activity.perspective_number ? `P${activity.perspective_number}` : 'Unassigned'} · ${statusLabel(activity.status)}`, {
      italic: true,
      size: 20,
      spacingAfter: 100,
    }),
    `<w:tbl><w:tblPr><w:tblW w:w="10400" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders><w:top w:val="single" w:sz="8" w:space="0" w:color="D1D5DB"/><w:left w:val="single" w:sz="8" w:space="0" w:color="D1D5DB"/><w:bottom w:val="single" w:sz="8" w:space="0" w:color="D1D5DB"/><w:right w:val="single" w:sz="8" w:space="0" w:color="D1D5DB"/><w:insideH w:val="single" w:sz="6" w:space="0" w:color="E5E7EB"/><w:insideV w:val="single" w:sz="6" w:space="0" w:color="E5E7EB"/></w:tblBorders></w:tblPr><w:tblGrid><w:gridCol w:w="3000"/><w:gridCol w:w="7400"/></w:tblGrid>${rows}</w:tbl>`,
    qualityRowsXml,
  ].join('');
}

function buildAnnexXml(schoolName: string, generatedAt: string, activities: Activity[]) {
  const statusCounts = activities.reduce<Record<string, number>>((accumulator, activity) => {
    const key = (activity.status || 'UNKNOWN').toUpperCase();
    accumulator[key] = (accumulator[key] || 0) + 1;
    return accumulator;
  }, {});

  const completionValues = activities
    .map((activity) => Number(activity.completion))
    .filter((value): value is number => Number.isFinite(value));

  const averageCompletion = completionValues.length
    ? Math.round(completionValues.reduce((sum, value) => sum + value, 0) / completionValues.length)
    : null;

  const summaryLines = [
    `School: ${schoolName}`,
    `Generated: ${formatDateTime(generatedAt)}`,
    `Entries: ${activities.length}`,
    `Approved: ${(statusCounts.VP_APPROVED || 0) + (statusCounts.FINALIZED || 0)}`,
    `Rejected: ${statusCounts.REJECTED || 0}`,
    `Avg completion: ${averageCompletion == null ? '—' : `${averageCompletion}%`}`,
  ];

  return [
    '<w:p><w:r><w:br w:type="page"/></w:r></w:p>',
    paragraph('Full Data Annex', { bold: true, size: 32, align: 'center', spacingAfter: 120 }),
    ...summaryLines.map((line) => paragraph(line, { size: 20, spacingAfter: 60 })),
    ...activities.map((activity, index) => activitySection(activity, index)),
  ].join('');
}

function updateTemplateText(xml: string, schoolName: string, generatedAt: string) {
  return xml
    .replace('පාසලේ නම: ....................................................................................', `පාසලේ නම: ${schoolName}`)
    .replace('දිනය ............................................................', `දිනය ${formatDateTime(generatedAt)}`);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const schoolSlug = searchParams.get('schoolSlug') || '';

  if (!schoolSlug) {
    return NextResponse.json({ error: 'schoolSlug is required' }, { status: 400 });
  }

  const authClient = await createClient();
  const { data: { user } } = await authClient.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  const admin = createAdminClient();
  const { data: school, error: schoolError } = await admin
    .from('schools')
    .select('id, slug, name')
    .eq('slug', schoolSlug)
    .single<School>();

  if (schoolError || !school) {
    return NextResponse.json({ error: 'School not found' }, { status: 404 });
  }

  const optionalColumns = ['hosted_from', 'hosted_to', 'score', 'completion', 'academic_year', 'term', 'rejection_reason', 'rejected_by', 'rejected_at', 'edited_by', 'edited_at', 'previous_snapshot', 'submitter_id'];
  const supported = await getSupportedColumns(admin, optionalColumns);
  const coreColumns = ['submitter_id', 'rejection_reason', 'rejected_by', 'rejected_at'];

  const selectColumns = [
    'id',
    'title',
    'description',
    'perspective_number',
    'status',
    'created_at',
    'files',
    ...optionalColumns.filter((column) => coreColumns.includes(column) || supported.has(column)),
  ].join(', ');

  const { data: activities, error } = await admin
    .from('evaluations')
    .select(selectColumns)
    .eq('school_id', school.id)
    .order('created_at', { ascending: false })
    .returns<Activity[]>();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const enriched = ((activities || []) as Activity[]).map((activity) => ({ ...activity }));

  if (supported.has('submitter_id')) {
    const submitterIds = Array.from(new Set(enriched.map((activity) => activity.submitter_id).filter((id): id is string => Boolean(id))));
    if (submitterIds.length) {
      const profilesById = await getProfilesById(admin, submitterIds);
      enriched.forEach((activity) => {
        if (!activity.submitter_id) return;
        const profile = profilesById.get(activity.submitter_id);
        const seededById = Object.entries(seededRoleMap).find(([, info]) => String(info.id) === String(activity.submitter_id));

        if (seededById) {
          const [email, info] = seededById;
          activity.submitter_name = email;
          activity.submitter_email = email;
          activity.submitter_role = info.role;
        } else if (profile) {
          activity.submitter_name = profile.full_name || profile.email || null;
          activity.submitter_email = profile.email || null;
          activity.submitter_role = roleLabelFromRoles(profile.roles, profile.email);
        }
      });
    }
  }

  const actorIds = new Set<string>();
  enriched.forEach((activity) => {
    if (activity.edited_by) actorIds.add(String(activity.edited_by));
    if (activity.rejected_by) actorIds.add(String(activity.rejected_by));
    if (activity.previous_snapshot && typeof activity.previous_snapshot === 'object' && activity.previous_snapshot.rejected_by) {
      actorIds.add(String(activity.previous_snapshot.rejected_by));
    }
  });

  if (actorIds.size > 0) {
    const profilesById = await getProfilesById(admin, Array.from(actorIds));
    enriched.forEach((activity) => {
      if (activity.edited_by) {
        const editor = profilesById.get(String(activity.edited_by));
        activity.edited_by_name = editor?.full_name || editor?.email || null;
      }
      if (activity.rejected_by) {
        const rejectedBy = profilesById.get(String(activity.rejected_by));
        activity.rejected_by_name = rejectedBy?.full_name || rejectedBy?.email || null;
      }
      if (activity.previous_snapshot && typeof activity.previous_snapshot === 'object' && activity.previous_snapshot.rejected_by) {
        const previousRejectedBy = profilesById.get(String(activity.previous_snapshot.rejected_by));
        activity.previous_snapshot.rejected_by_name = previousRejectedBy?.full_name || previousRejectedBy?.email || null;
      }
    });
  }

  enriched.forEach((activity) => {
    if (activity.completion == null) {
      const description = String(activity.description || '');
      const match = description.match(/Submitter percentage:\s*(\d{1,3})%/i);
      if (match) {
        const completion = Number(match[1]);
        if (Number.isFinite(completion)) {
          activity.completion = completion;
        }
      }
    }

    if ((activity.score == null || activity.score === 0) && activity.completion != null) {
      const completion = Number(activity.completion || 0);
      let mapped = 1;
      if (completion >= 90) mapped = 6;
      else if (completion >= 75) mapped = 5;
      else if (completion >= 60) mapped = 4;
      else if (completion >= 45) mapped = 3;
      else if (completion >= 25) mapped = 2;
      activity.score = mapped;
    }
  });

  const templatePath = path.join(process.cwd(), 'components', 'resources', 'report.docx');
  const templateBuffer = await readFile(templatePath);
  const zip = await JSZip.loadAsync(templateBuffer);
  const documentEntry = zip.file('word/document.xml');

  if (!documentEntry) {
    return NextResponse.json({ error: 'Template document is invalid' }, { status: 500 });
  }

  const documentXml = await documentEntry.async('string');
  const schoolName = school.name || school.slug;
  const generatedAt = new Date().toISOString();
  const updatedDocument = updateTemplateText(documentXml, schoolName, generatedAt);
  const annexXml = buildAnnexXml(schoolName, generatedAt, enriched);
  const insertionPoint = updatedDocument.lastIndexOf('<w:sectPr>');
  const finalDocument = insertionPoint >= 0
    ? `${updatedDocument.slice(0, insertionPoint)}${annexXml}${updatedDocument.slice(insertionPoint)}`
    : `${updatedDocument}${annexXml}`;

  zip.file('word/document.xml', finalDocument);

  const output = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  const fileName = `report-${school.slug}-${new Date().toISOString().slice(0, 10)}.docx`;

  return new Response(Buffer.from(output), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': `attachment; filename="${fileName}"`,
      'Cache-Control': 'no-store',
    },
  });
}
