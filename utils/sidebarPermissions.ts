export const PERSPECTIVE_TITLES = [
  '1 - Student Achievements (ශිෂ්‍ය සාධනය)',
  '2 - Learning, Teaching & Evaluation (ඉගෙනුම, ඉගැන්වීම හා ඇගයීම)',
  '3 - Formal Curricular Management (විධිමත් විෂයමාලා කළමනාකරණය)',
  '4 - Co-curricular Activities (විෂය සමගාමී කටයුතු)',
  '5 - Student Welfare (ශිෂ්‍ය සුභසාධනය)',
  '6 - Leadership & Management (නායකත්වය හා කළමනාකරණය)',
  '7 - Physical Resource Management (භෞතික සම්පත් කළමනාකරණය)',
  '8 - School & Community (පාසල හා ප්‍රජාව)',
];

export const TOP_LEVEL_PERSPECTIVE_IDS = [1, 13, 27, 36, 43, 53, 63, 72];

const LEGACY_PERSPECTIVE_TITLES = [
  'Student Achievements',
  'Learning, Teaching & Evaluation',
  'Formal Curricular Management',
  'Co-curricular Activities',
  'Student Welfare',
  'Leadership & Management',
  'Physical Resource Management',
  'School & Community',
];

const PERSPECTIVE_TITLE_ALIASES = new Map<string, string>(
  LEGACY_PERSPECTIVE_TITLES.map((legacy, index) => [legacy, PERSPECTIVE_TITLES[index]]),
);

export const SIDEBAR_PERSPECTIVES = [...TOP_LEVEL_PERSPECTIVE_IDS];

export const SIDEBAR_ITEMS = [...PERSPECTIVE_TITLES, 'Approvals'];

export function getDefaultSidebarItems(role: string) {
  if (role === 'PRINCIPAL') return [...SIDEBAR_ITEMS, 'Assigned'];
  if (role === 'VP_ACADEMIC') return PERSPECTIVE_TITLES.slice(0, 4);
  if (role === 'VP_ADMIN') return PERSPECTIVE_TITLES.slice(4, 8);
  const match = role.match(/LEAD_PERSPECTIVE_(\d{2})/);
  if (match) return [PERSPECTIVE_TITLES[Number(match[1]) - 1]];
  return [];
}

export function normalizeSidebarItems(items: string[] | null | undefined) {
  return Array.from(
    new Set(
      (items || [])
        .map((item) => String(item || '').trim())
        .map((item) => PERSPECTIVE_TITLE_ALIASES.get(item) || item)
        .filter(Boolean),
    ),
  );
}

export function sidebarItemsToPerspectiveIds(items: string[] | null | undefined) {
  const normalized = normalizeSidebarItems(items);
  const ids = normalized
    .map((item) => {
      const idx = PERSPECTIVE_TITLES.indexOf(item);
      return idx >= 0 ? TOP_LEVEL_PERSPECTIVE_IDS[idx] : -1;
    })
    .filter((id) => id >= 1);

  return Array.from(new Set(ids));
}

export function getPerspectiveTitleByTopLevelId(perspectiveId: number) {
  const idx = TOP_LEVEL_PERSPECTIVE_IDS.indexOf(Number(perspectiveId));
  return idx >= 0 ? PERSPECTIVE_TITLES[idx] : null;
}
