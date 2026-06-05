"use client";

import Link from 'next/link';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@/utils/supabase/client';
import { Bold, Italic, Underline, List, ListOrdered, Link2, Trash2, Eye, EyeOff } from 'lucide-react';
import Modal from './Modal';
import { bandForValue } from './utils/qualityBands';
import { mockPerspectives, getDescendantIds, getPerspective, getTopLevelParent } from './MockData';
import { addLiveMockEvent } from './utils/mockEventStore';
import { getDefaultSidebarItems, PERSPECTIVE_TITLES, SIDEBAR_ITEMS, SIDEBAR_PERSPECTIVES, sidebarItemsToPerspectiveIds, normalizeSidebarItems, getPerspectiveTitleByTopLevelId } from '@/utils/sidebarPermissions';
import { seededRoleMap } from '@/utils/submitter';
import { parsePerspectiveOnePayload } from '@/utils/qualityPayload';
import { getSchemaForIndicator } from '@/lib/evaluationSchemas';
import { calculateIndicatorScore, getRawPercentage } from '@/lib/gradingEngine';
import EvaluationForm from './EvaluationForm';

type Roles = string[];
type Panel = 'submissions' | 'submissions_list' | 'approvals' | 'assigned' | 'rejections' | 'profile';

type AssignmentMap = Record<string, string[]>;
type AttachmentPreview = {
  name: string;
  type: string;
  url: string;
  file: File;
};

type EditAttachmentItem = {
  name: string;
  type: string;
  url: string;
  file?: File;
  source: 'existing' | 'new';
};

type UploadPhase = 'pending' | 'compressing' | 'uploading' | 'done' | 'error';

type UploadStatus = {
  key: string;
  name: string;
  phase: UploadPhase;
  progress: number;
  originalSize: number;
  optimizedSize?: number;
  message?: string;
};

type AttachmentViewer = {
  name: string;
  type: string;
  url: string;
} | null;

type SubmitterMeta = {
  submitter_name?: string | null;
  submitter_email?: string | null;
  submitter_role?: string | null;
};

type EvaluationSnapshot = {
  title?: string | null;
  description?: string | null;
  files?: Array<{ name?: string; url?: string; type?: string } | string> | null;
  hosted_from?: string | null;
  hosted_to?: string | null;
  score?: number | null;
  completion?: number | null;
  rejection_reason?: string | null;
  rejected_by?: string | null;
  rejected_by_name?: string | null;
  rejected_at?: string | null;
  status?: string | null;
};

const ADMIN_ACCOUNTS = [
  { email: 'principal@ginthota.edu', label: 'Principal', role: 'PRINCIPAL' },
  { email: 'vp.academic@ginthota.edu', label: 'Vice Principal 01', role: 'VP_ACADEMIC' },
  { email: 'vp.admin@ginthota.edu', label: 'Vice Principal 02', role: 'VP_ADMIN' },
  { email: 'lead.p1@ginthota.edu', label: 'Lead — Student Achievements', role: 'LEAD_PERSPECTIVE_01' },
  { email: 'lead.p2@ginthota.edu', label: 'Lead — Learning, Teaching & Evaluation', role: 'LEAD_PERSPECTIVE_02' },
  { email: 'lead.p3@ginthota.edu', label: 'Lead — Formal Curricular Management', role: 'LEAD_PERSPECTIVE_03' },
  { email: 'lead.p4@ginthota.edu', label: 'Lead — Co-curricular Activities', role: 'LEAD_PERSPECTIVE_04' },
  { email: 'lead.p5@ginthota.edu', label: 'Lead — Student Welfare', role: 'LEAD_PERSPECTIVE_05' },
  { email: 'lead.p6@ginthota.edu', label: 'Lead — Leadership & Management', role: 'LEAD_PERSPECTIVE_06' },
  { email: 'lead.p7@ginthota.edu', label: 'Lead — Physical Resource Management', role: 'LEAD_PERSPECTIVE_07' },
  { email: 'lead.p8@ginthota.edu', label: 'Lead — School & Community', role: 'LEAD_PERSPECTIVE_08' },
];

const MAIN_PERSPECTIVES = mockPerspectives.filter((item) => !item.parentId);

function getRoleSummary(roles: Roles) {
  if (roles.includes('PRINCIPAL')) return 'Principal: full access';
  if (roles.includes('VP_ACADEMIC')) return `Vice Principal 01: ${PERSPECTIVE_TITLES.slice(0, 4).join(', ')}`;
  if (roles.includes('VP_ADMIN')) return `Vice Principal 02: ${PERSPECTIVE_TITLES.slice(4, 8).join(', ')}`;
  const lead = roles.find((role) => role.startsWith('LEAD_PERSPECTIVE_'));
  if (lead) {
    const n = Number(lead.split('_').pop());
    return `Perspective lead: ${PERSPECTIVE_TITLES[n - 1]}`;
  }
  return 'No perspective access';
}

function getAttachmentKind(fileName: string, mimeType = '') {
  const lower = fileName.toLowerCase();
  if (mimeType.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg)$/i.test(lower)) return 'image';
  if (mimeType === 'application/pdf' || /\.pdf$/i.test(lower)) return 'pdf';
  return 'document';
}

function getFileNameFromUrl(url: string) {
  try {
    return decodeURIComponent(new URL(url).pathname.split('/').pop() || url);
  } catch {
    return url;
  }
}
function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function escapeHtml(text: string) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeRichText(html: string) {
  const fallback = escapeHtml(html).replace(/\n/g, '<br />');
  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') return fallback;

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const allowed = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'BR', 'P', 'DIV', 'SPAN', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'A']);
    const cleanNode = (node: Node): string => {
      if (node.nodeType === Node.TEXT_NODE) {
        return escapeHtml(node.textContent || '');
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return '';

      const el = node as HTMLElement;
      const tag = el.tagName.toUpperCase();
      const children = Array.from(el.childNodes).map(cleanNode).join('');

      if (!allowed.has(tag)) {
        return children;
      }

      if (tag === 'BR') return '<br />';
      if (tag === 'B' || tag === 'STRONG' || tag === 'I' || tag === 'EM' || tag === 'U' || tag === 'S') {
        return `<${tag.toLowerCase()}>${children || '&nbsp;'}</${tag.toLowerCase()}>`;
      }
      if (tag === 'SPAN') return children;
      if (tag === 'A') {
        const href = (el.getAttribute('href') || '').trim();
        const safeHref = /^https?:\/\//i.test(href) || /^mailto:/i.test(href) ? href : '';
        if (!safeHref) return children;
        return `<a href="${escapeHtml(safeHref)}" target="_blank" rel="noreferrer noopener">${children || escapeHtml(safeHref)}</a>`;
      }
      if (tag === 'LI') return `<li>${children || '&nbsp;'}</li>`;
      if (tag === 'UL' || tag === 'OL' || tag === 'BLOCKQUOTE') return `<${tag.toLowerCase()}>${children}</${tag.toLowerCase()}>`;
      if (tag === 'P' || tag === 'DIV') return `<p>${children || '<br />'}</p>`;
      return children;
    };

    const result = Array.from(doc.body.childNodes).map(cleanNode).join('').trim();
    return result || '<p><br /></p>';
  } catch {
    return fallback;
  }
}

function htmlToPlainText(html: string) {
  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return html.replace(/<[^>]+>/g, ' ');
  }

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
  } catch {
    return html.replace(/<[^>]+>/g, ' ');
  }
}

function truncatePreview(text: string, maxChars = 20) {
  if (!text) return '';
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxChars) return normalized;
  return `${normalized.slice(0, maxChars).trimEnd()}...`;
}

function parseEditMetadata(description: string) {
  const text = String(description || '');
  const percentageMatch = text.match(/Submitter percentage:\s*(\d{1,3})%/i);
  const hostedFromMatch = text.match(/Hosted on:\s*(\d{4}-\d{2}-\d{2})/i);
  const hostedToMatch = text.match(/Hosted to:\s*(\d{4}-\d{2}-\d{2})/i);

  return {
    completion: percentageMatch ? Number(percentageMatch[1]) : null,
    hostedFrom: hostedFromMatch ? hostedFromMatch[1] : null,
    hostedTo: hostedToMatch ? hostedToMatch[1] : null,
  };
}

function formatPersonLabel(name?: string | null, role?: string | null) {
  if (name && role) return `${name} (${role})`;
  return name || role || 'Unknown';
}

function formatRoleLabel(role?: string | null) {
  if (!role) return null;
  if (role === 'PRINCIPAL') return 'Principal';
  if (role === 'VP_ACADEMIC') return 'Vice Principal 01';
  if (role === 'VP_ADMIN') return 'Vice Principal 02';
  if (role.startsWith('LEAD_PERSPECTIVE_')) {
    const suffix = Number(role.split('_').pop() || '');
    if (Number.isFinite(suffix) && suffix > 0 && suffix <= PERSPECTIVE_TITLES.length) {
      return `Perspective Lead ${suffix}`;
    }
  }
  return role;
}

function formatSubmitterLabel(name?: string | null, email?: string | null, role?: string | null, id?: string | null) {
  const displayName = name && !name.includes('@') ? name : null;
  const prettyRole = formatRoleLabel(role);

  if (displayName) return displayName;
  if (email) return email;
  if (prettyRole) return prettyRole;
  return id || 'Unknown submitter';
}

function friendlySubmitterLabel(name?: string | null, email?: string | null, role?: string | null, id?: string | null) {
  return formatSubmitterLabel(name, email, role, id);
}

function normalizeFiles(files: Array<{ name?: string; url?: string; type?: string } | string> | null | undefined) {
  return Array.isArray(files)
    ? files.map((file: any) => {
        if (typeof file === 'string') {
          return { name: getFileNameFromUrl(file), url: file, type: getAttachmentKind(file) };
        }
        return {
          name: file.name || getFileNameFromUrl(file.url || ''),
          url: file.url || '',
          type: file.type || getAttachmentKind(file.name || file.url || ''),
        };
      }).filter((file) => Boolean(file.url))
    : [];
}

function hexToRgb(hex: string) {
  const clean = hex.replace('#', '');
  const bigint = parseInt(clean.length === 3 ? clean.split('').map(c=>c+c).join('') : clean, 16);
  const r = (bigint >> 16) & 255;
  const g = (bigint >> 8) & 255;
  const b = bigint & 255;
  return { r, g, b };
}

function hexToRgba(hex: string, alpha = 0.08) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Failed to load image for compression.'));
    image.src = src;
  });
}

async function compressImageFile(file: File, maxBytes = 1.8 * 1024 * 1024, maxDimension = 1920) {
  if (!file.type.startsWith('image/')) {
    return file;
  }

  if (file.size <= maxBytes) {
    return file;
  }

  const objectUrl = URL.createObjectURL(file);

  try {
    const image = await loadImage(objectUrl);
    const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
    const width = Math.max(1, Math.round(image.width * scale));
    const height = Math.max(1, Math.round(image.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext('2d');
    if (!context) {
      return file;
    }

    context.drawImage(image, 0, 0, width, height);

    const qualities = [0.92, 0.84, 0.76, 0.68, 0.6, 0.52, 0.44];
    for (const quality of qualities) {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
      if (!blob) {
        continue;
      }

      if (blob.size <= maxBytes || quality === qualities[qualities.length - 1]) {
        const baseName = file.name.replace(/\.[^.]+$/, '');
        return new File([blob], `${baseName}-compressed.jpg`, { type: 'image/jpeg', lastModified: Date.now() });
      }
    }
  } finally {
    URL.revokeObjectURL(objectUrl);
  }

  return file;
}

type PerspectiveOption = {
  id: number;
  code: string;
  title: string;
  depth: number;
};

function getPerspectiveById(id: number) {
  return mockPerspectives.find((item) => item.id === id) || null;
}

type PerspectiveCascadeLevel = {
  parentId: number;
  options: PerspectiveOption[];
  selectedId: number;
  depth: number;
};

function getPerspectiveCascadeLevels(mainPerspectiveId: number, selectionPath: number[]): PerspectiveCascadeLevel[] {
  if (!mainPerspectiveId) return [];

  const levels: PerspectiveCascadeLevel[] = [];
  let parentId = mainPerspectiveId;
  let depth = 0;

  while (true) {
    const children = mockPerspectives
      .filter((item) => item.parentId === parentId)
      .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));

    if (!children.length) break;

    const expectedSelection = selectionPath[depth + 1];
    const selectedId = children.some((item) => item.id === expectedSelection) ? expectedSelection : children[0].id;

    levels.push({
      parentId,
      options: children.map((item) => ({ id: item.id, code: item.code, title: item.title, depth })),
      selectedId,
      depth,
    });

    parentId = selectedId;
    depth += 1;
  }

  return levels;
}

function percentageToScore(percentage: number) {
  if (percentage >= 90) return { score: 6, band: 'Excellent' };
  if (percentage >= 75) return { score: 5, band: 'Very good' };
  if (percentage >= 60) return { score: 4, band: 'Good' };
  if (percentage >= 45) return { score: 3, band: 'Average' };
  if (percentage >= 25) return { score: 2, band: 'Below average' };
  return { score: 1, band: 'Poor' };
}

export default function SchoolAdminClient({ slug }: { slug: string }) {
  const [roles, setRoles] = useState<Roles>([]);
  const [userEmail, setUserEmail] = useState('');
  const [profileName, setProfileName] = useState('');
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileNewPassword, setProfileNewPassword] = useState('');
  const [profileNewPasswordConfirm, setProfileNewPasswordConfirm] = useState('');
  const [profilePasswordNotice, setProfilePasswordNotice] = useState<string | null>(null);
  const [profilePasswordSaving, setProfilePasswordSaving] = useState(false);
  const [showProfileNewPassword, setShowProfileNewPassword] = useState(false);
  const [showProfileNewPasswordConfirm, setShowProfileNewPasswordConfirm] = useState(false);
  const [activePanel, setActivePanel] = useState<Panel>('submissions');
  const [selectedSidebarPerspective, setSelectedSidebarPerspective] = useState<number>(SIDEBAR_PERSPECTIVES[0]);
  const [selectedMainPerspective, setSelectedMainPerspective] = useState<number>(MAIN_PERSPECTIVES[0]?.id ?? 0);
  const [selectedPerspectivePath, setSelectedPerspectivePath] = useState<number[]>([MAIN_PERSPECTIVES[0]?.id ?? 0]);
  const [projectName, setProjectName] = useState('');
  const [projectDescription, setProjectDescription] = useState('');
  const descriptionEditorRef = useRef<HTMLDivElement | null>(null);
  const todayIso = new Date().toISOString().slice(0, 10);
  const [isPeriod, setIsPeriod] = useState(false);
  const [indicatorFormData, setIndicatorFormData] = useState<Record<string, unknown>>({});
  const [hostedFrom, setHostedFrom] = useState<string | null>(todayIso);
  const [hostedTo, setHostedTo] = useState<string | null>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [percentage, setPercentage] = useState(67);
  const [submissionMessage, setSubmissionMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState(ADMIN_ACCOUNTS[0].email);
  const [assignments, setAssignments] = useState<AssignmentMap>({});
  const [currentSidebarItems, setCurrentSidebarItems] = useState<string[]>([]);
  const [accountPassword, setAccountPassword] = useState('');
  const [accountPasswordConfirm, setAccountPasswordConfirm] = useState('');
  const [accountPasswordNotice, setAccountPasswordNotice] = useState<string | null>(null);
  const [accountPasswordResult, setAccountPasswordResult] = useState<{ email: string; status: string } | null>(null);
  const [accountPasswordSaving, setAccountPasswordSaving] = useState(false);
  const [recentActivities, setRecentActivities] = useState<Array<{
    id: string | number;
    title: string;
    description: string;
    perspective_number: number;
    status: string;
    created_at: string;
    edited_by?: string | null;
    edited_at?: string | null;
    edited_by_name?: string | null;
    edited_by_role?: string | null;
    submitter_name?: string | null;
    submitter_id?: string | null;
    submitter_email?: string | null;
    submitter_role?: string | null;
    files?: Array<{ name?: string; url?: string; type?: string } | string>;
    hosted_from?: string | null;
    hosted_to?: string | null;
    rejection_reason?: string | null;
    rejected_by?: string | null;
    rejected_at?: string | null;
    previous_snapshot?: EvaluationSnapshot | null;
  }>>([]);
  const [recentActivitiesRefreshTick, setRecentActivitiesRefreshTick] = useState(0);
  const [approvalMainFilter, setApprovalMainFilter] = useState<'ALL' | number>('ALL');
  const [approvalPerspectiveFilter, setApprovalPerspectiveFilter] = useState<'ALL' | number>('ALL');
  const [approvalStatusFilter, setApprovalStatusFilter] = useState<'ALL' | 'PENDING' | 'VP_APPROVED' | 'FINALIZED' | 'REJECTED'>('ALL');
  const [approvalOverrides, setApprovalOverrides] = useState<Record<string | number, 'PENDING' | 'VP_APPROVED' | 'FINALIZED' | 'REJECTED'>>({});
  const [attachmentItems, setAttachmentItems] = useState<AttachmentPreview[]>([]);
  const [uploadStatuses, setUploadStatuses] = useState<UploadStatus[]>([]);
  const [attachmentViewer, setAttachmentViewer] = useState<AttachmentViewer>(null);
  const [selectedApprovalItem, setSelectedApprovalItem] = useState<any | null>(null);
  const [rejectionPreviewItem, setRejectionPreviewItem] = useState<any | null>(null);
  const [rejectionPopupItem, setRejectionPopupItem] = useState<any | null>(null);
  const [modalActionLoading, setModalActionLoading] = useState(false);
  const [modalRejectReason, setModalRejectReason] = useState('');
  const [modalRejectNotice, setModalRejectNotice] = useState<string | null>(null);
  const [modalEditMode, setModalEditMode] = useState(false);
  const [modalEditTitle, setModalEditTitle] = useState('');
  const [modalEditDescription, setModalEditDescription] = useState('');
  const [modalEditCompletion, setModalEditCompletion] = useState<number | null>(null);
  const [modalEditHostedFrom, setModalEditHostedFrom] = useState<string | null>(null);
  const [modalEditHostedTo, setModalEditHostedTo] = useState<string | null>(null);
  const [modalEditNotice, setModalEditNotice] = useState<string | null>(null);
  const [modalEditAttachments, setModalEditAttachments] = useState<EditAttachmentItem[]>([]);
  const [modalEditAttachmentNotice, setModalEditAttachmentNotice] = useState<string | null>(null);
  const computedEditScore = useMemo(() => {
    if (modalEditCompletion == null || Number.isNaN(Number(modalEditCompletion))) return null;
    const meta = percentageToScore(Number(modalEditCompletion));
    return meta.score;
  }, [modalEditCompletion]);

  useEffect(() => {
    const supabase = createClient();
    let mounted = true;

    (async () => {
      try {
        const { data } = await supabase.auth.getUser();
        const user = data.user;
        const appRoles = user?.app_metadata?.roles;
        if (mounted && Array.isArray(appRoles)) setRoles(appRoles as Roles);
        if (mounted && user?.email) setUserEmail(user.email);
        if (mounted) setProfileName((user?.user_metadata?.full_name as string) || user?.email || '');
      } catch {
        // ignore
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    (async () => {
      try {
        const response = await fetch('/api/admin/sidebar-assignments', { signal: controller.signal });
        const body = await response.json().catch(() => null);
        if (!response.ok) return;

        if (body?.currentUser?.items) {
          setCurrentSidebarItems(normalizeSidebarItems(body.currentUser.items));
        }

        if (body?.assignments && typeof body.assignments === 'object') {
          setAssignments(body.assignments as AssignmentMap);
        } else if (Array.isArray(body?.accounts)) {
          const nextAssignments: AssignmentMap = {};
          body.accounts.forEach((account: any) => {
            if (account?.email) {
              nextAssignments[String(account.email)] = Array.isArray(account.items) ? normalizeSidebarItems(account.items) : [];
            }
          });
          setAssignments(nextAssignments);
        }
      } catch {
        // keep defaults if the API is unavailable
      }
    })();

    return () => controller.abort();
  }, []);

  const isPrincipal = roles.includes('PRINCIPAL');
  const isVP = roles.includes('VP_ACADEMIC') || roles.includes('VP_ADMIN');
  const isLead = roles.some((r) => r.startsWith('LEAD_PERSPECTIVE_'));
  const visiblePanels = isPrincipal
    ? (['submissions', 'submissions_list', 'approvals', 'assigned', 'rejections', 'profile'] as const)
    : isVP
      ? (['submissions', 'submissions_list', 'approvals', 'rejections', 'profile'] as const)
      : isLead
        ? (['submissions', 'submissions_list', 'rejections', 'profile'] as const)
        : (['submissions', 'submissions_list', 'profile'] as const);

  const allowedPerspectives = useMemo(() => {
    if (roles.includes('PRINCIPAL')) return SIDEBAR_PERSPECTIVES;
    const currentItems = currentSidebarItems.length ? currentSidebarItems : getDefaultSidebarItems(roles[0] || '');
    const assignedIds = sidebarItemsToPerspectiveIds(currentItems);
    if (assignedIds.length) return assignedIds;
    if (roles.includes('VP_ACADEMIC')) return SIDEBAR_PERSPECTIVES.slice(0, 4);
    if (roles.includes('VP_ADMIN')) return SIDEBAR_PERSPECTIVES.slice(4, 8);
    const lead = roles.find((role) => role.startsWith('LEAD_PERSPECTIVE_'));
    if (lead) {
      const n = Number(lead.split('_').pop());
      return Number.isNaN(n) ? [] : [SIDEBAR_PERSPECTIVES[n - 1]].filter(Boolean);
    }
    return [] as number[];
  }, [roles, currentSidebarItems]);

  useEffect(() => {
    if (!allowedPerspectives.length) return;
    if (!allowedPerspectives.includes(selectedMainPerspective)) {
      const nextMainPerspective = allowedPerspectives[0];
      setSelectedMainPerspective(nextMainPerspective);
      setSelectedPerspectivePath([nextMainPerspective]);
    }
  }, [allowedPerspectives, selectedMainPerspective]);

  useEffect(() => {
    return () => {
      attachmentItems.forEach((item) => URL.revokeObjectURL(item.url));
    };
  }, [attachmentItems]);

  useEffect(() => {
    const editor = descriptionEditorRef.current;
    if (!editor) return;
    const nextHtml = projectDescription || '';
    if (editor.innerHTML !== nextHtml) {
      editor.innerHTML = nextHtml;
    }
  }, [projectDescription]);

  const activePanelView: Panel = (visiblePanels as readonly Panel[]).includes(activePanel) ? activePanel : 'submissions';

  useEffect(() => {
    const controller = new AbortController();

    (async () => {
      try {
        const response = await fetch(`/api/admin/recent-activities?schoolSlug=${encodeURIComponent(slug)}`, {
          signal: controller.signal,
        });
        const body = await response.json().catch(() => null);
        if (!response.ok) throw new Error(body?.error || 'Failed to load recent activities');
        setRecentActivities(Array.isArray(body?.activities) ? body.activities : []);
      } catch {
        setRecentActivities([]);
      }
    })();

    return () => controller.abort();
  }, [recentActivitiesRefreshTick, slug]);

  const selectedMain = getPerspectiveById(selectedMainPerspective);
  const selectedPerspectiveLevels = useMemo(
    () => getPerspectiveCascadeLevels(selectedMainPerspective, selectedPerspectivePath),
    [selectedMainPerspective, selectedPerspectivePath],
  );
  const selectedPerspectiveId = selectedPerspectiveLevels.length
    ? selectedPerspectiveLevels[selectedPerspectiveLevels.length - 1].selectedId
    : selectedMainPerspective;
  const selectedSub = getPerspectiveById(selectedPerspectiveId) || selectedMain;
  const selectedIndicatorSchema = selectedSub?.code ? getSchemaForIndicator(selectedSub.code) : undefined;
  const selectedTopLevelPerspectiveId = getTopLevelParent(selectedPerspectiveId)?.id ?? selectedPerspectiveId;

  // Reset indicator form data whenever the selected indicator changes
  useEffect(() => {
    setIndicatorFormData({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPerspectiveId]);

  const scoreMeta = percentageToScore(percentage);
  const selectedAccountData = ADMIN_ACCOUNTS.find((item) => item.email === selectedAccount) || ADMIN_ACCOUNTS[0];
  const selectedAccountItems = assignments[selectedAccount] || getDefaultSidebarItems(selectedAccountData.role);
  const activeSidebarPerspective = allowedPerspectives.includes(selectedSidebarPerspective)
    ? selectedSidebarPerspective
    : (allowedPerspectives[0] || 0);

  const applyDescriptionCommand = (command: 'bold' | 'italic' | 'underline' | 'insertUnorderedList' | 'insertOrderedList' | 'removeFormat' | 'createLink') => {
    const editor = descriptionEditorRef.current;
    if (!editor) return;

    editor.focus();

    if (command === 'createLink') {
      const url = window.prompt('Enter a link URL');
      if (!url) return;
      document.execCommand(command, false, url.trim());
    } else {
      document.execCommand(command, false);
    }

    const sanitized = sanitizeRichText(editor.innerHTML);
    editor.innerHTML = sanitized;
    setProjectDescription(sanitized);
  };

  const handleDescriptionInput = (event: React.FormEvent<HTMLDivElement>) => {
    const html = sanitizeRichText((event.currentTarget as HTMLDivElement).innerHTML);
    setProjectDescription(html);
  };

  const handleDescriptionPaste = (event: React.ClipboardEvent<HTMLDivElement>) => {
    event.preventDefault();
    const plain = event.clipboardData.getData('text/plain');
    document.execCommand('insertText', false, plain);
    const editor = descriptionEditorRef.current;
    if (editor) {
      const sanitized = sanitizeRichText(editor.innerHTML);
      editor.innerHTML = sanitized;
      setProjectDescription(sanitized);
    }
  };

  const recentActivitiesWithMeta = useMemo(
    () => recentActivities.map((item) => {
      const perspectiveNumber = item.perspective_number ? Number(item.perspective_number) : null;
      const sub = getPerspectiveById(perspectiveNumber ?? 0) || null;
      const main = getTopLevelParent(perspectiveNumber ?? 0) || sub;
      const seededSubmitter = item.submitter_id ? Object.entries(seededRoleMap).find(([_email, info]) => String(info.id) === String(item.submitter_id)) : null;
      return {
        ...item,
        submitter_name: item.submitter_name || (seededSubmitter ? formatRoleLabel(seededSubmitter[1].role) : null),
        submitter_email: item.submitter_email || (seededSubmitter ? seededSubmitter[0] : null),
        submitter_role: item.submitter_role || (seededSubmitter ? seededSubmitter[1].role : null),
        perspective_number: perspectiveNumber,
        perspectiveTitle: main?.title || (sub?.title ?? `Perspective ${item.perspective_number}`),
        perspectiveCode: main?.code || (sub?.code ?? `${item.perspective_number}`),
        subPerspectiveTitle: sub?.title || null,
        subPerspectiveCode: sub?.code || null,
      };
    }),
    [recentActivities],
  );
  const approvalPerspectiveOptions = useMemo(() => {
    const values = new Set<number>();
    recentActivitiesWithMeta.forEach((item) => {
      if (item.perspective_number != null && Number.isFinite(item.perspective_number)) values.add(item.perspective_number as number);
    });
    return Array.from(values).sort((a, b) => a - b);
  }, [recentActivitiesWithMeta]);
  
  const approvalSubOptions = useMemo(() => {
    if (approvalMainFilter === 'ALL') return approvalPerspectiveOptions;
    const mainId = Number(approvalMainFilter);
    const desc = getDescendantIds(mainId);
    // include main itself
    const ids = Array.from(new Set([mainId, ...desc]));
    return ids.sort((a, b) => a - b);
  }, [approvalMainFilter, approvalPerspectiveOptions]);
  const approvalQueueItems = useMemo(() => {
    return recentActivitiesWithMeta
      .map((item) => ({
        ...item,
          status: (approvalOverrides[item.id] || (item.status as 'PENDING' | 'VP_APPROVED' | 'FINALIZED' | 'REJECTED' | undefined) || 'PENDING'),
      }))
      .filter((item) => {
        // VP scope filter: restrict to the VP's allowed perspectives
        if (isVP && item.perspective_number != null) {
          const topLevelId = getTopLevelParent(item.perspective_number as number)?.id ?? (item.perspective_number as number);
          if (!allowedPerspectives.includes(topLevelId)) return false;
        }
        // main filter
        if (approvalMainFilter !== 'ALL') {
          const ids = getDescendantIds(Number(approvalMainFilter));
          ids.push(Number(approvalMainFilter));
          if (item.perspective_number == null) return false;
          if (!ids.includes(item.perspective_number as number)) return false;
        }
        // sub filter
        if (approvalPerspectiveFilter !== 'ALL') {
          if (item.perspective_number == null) return false;
          return item.perspective_number === approvalPerspectiveFilter;
        }
        return true;
      })
      .filter((item) => (approvalStatusFilter === 'ALL' ? true : item.status === approvalStatusFilter))
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [approvalOverrides, approvalPerspectiveFilter, approvalStatusFilter, recentActivitiesWithMeta, isVP, allowedPerspectives]);

  useEffect(() => {
    if (!selectedApprovalItem) {
      setModalRejectReason('');
      setModalRejectNotice(null);
    }
  }, [selectedApprovalItem]);

  useEffect(() => {
    if (!selectedApprovalItem) {
      modalEditAttachments.forEach((item) => {
        if (item.source === 'new' && item.url.startsWith('blob:')) {
          URL.revokeObjectURL(item.url);
        }
      });
      setModalEditMode(false);
      setModalEditTitle('');
      setModalEditDescription('');
      setModalEditCompletion(null);
      setModalEditHostedFrom(null);
      setModalEditHostedTo(null);
      setModalEditNotice(null);
      setModalEditAttachments([]);
      setModalEditAttachmentNotice(null);
      return;
    }

    setModalEditTitle(String(selectedApprovalItem.title || ''));
    setModalEditDescription(parsePerspectiveOnePayload(String(selectedApprovalItem.description || '')).cleanDescription);
    const editMetadata = parseEditMetadata(String(selectedApprovalItem.description || ''));
    setModalEditCompletion(selectedApprovalItem.completion != null
      ? Number(selectedApprovalItem.completion)
      : editMetadata.completion);
    setModalEditHostedFrom(selectedApprovalItem.hosted_from || editMetadata.hostedFrom || null);
    setModalEditHostedTo(selectedApprovalItem.hosted_to || editMetadata.hostedTo || null);
    // keep existing modalEditMode value (caller may have opened in edit mode)
    setModalEditNotice(null);
    setModalEditAttachmentNotice(null);
    setModalEditAttachments(
      Array.isArray(selectedApprovalItem.files)
        ? selectedApprovalItem.files.map((file: any) => {
            const normalized = typeof file === 'string'
              ? { name: getFileNameFromUrl(file), url: file, type: getAttachmentKind(file), source: 'existing' as const }
              : {
                  name: file.name || getFileNameFromUrl(file.url || ''),
                  url: file.url || '',
                  type: file.type || getAttachmentKind(file.name || file.url || ''),
                  source: 'existing' as const,
                };
            return normalized;
          }).filter((file: EditAttachmentItem) => Boolean(file.url))
        : []
    );
  }, [selectedApprovalItem]);

  useEffect(() => {
    if (!selectedApprovalItem) return;

    const requestedId = String(selectedApprovalItem.id);
    const controller = new AbortController();

    try { console.log('[UI] selectedApprovalItem opened:', selectedApprovalItem.id, selectedApprovalItem.status, selectedApprovalItem.rejection_reason); } catch {}
    if (!selectedApprovalItem.rejection_reason) {
      (async () => {
        try {
          const res = await fetch(`/api/admin/evaluations/${requestedId}`, { signal: controller.signal });
          const body = await res.json().catch(() => null);
          const data = body?.evaluation || body || null;
          if (data) {
            setSelectedApprovalItem((prev: any) => {
              if (!prev || String(prev.id) !== requestedId) return prev;
              return { ...prev, ...data };
            });
            console.log('[UI] fetched full evaluation for modal, merged data');
          }
        } catch (err) {
          // ignore
        }
      })();
    }

    return () => controller.abort();
  }, [selectedApprovalItem]);

  const selectedApprovalPreviousSnapshot: EvaluationSnapshot | null = selectedApprovalItem?.previous_snapshot ?? null;
  const selectedApprovalQualityPayload = parsePerspectiveOnePayload(selectedApprovalItem?.description || '').payload;
  const selectedApprovalEditorLabel = selectedApprovalItem
    ? formatPersonLabel(selectedApprovalItem.edited_by_name || null, selectedApprovalItem.edited_by_role || null)
    : null;
  const selectedApprovalEditedAt = selectedApprovalItem?.edited_at ? new Date(selectedApprovalItem.edited_at).toLocaleString() : null;
  const formatSafeDateTime = (value?: string | null) => {
    if (!value) return '—';
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleString();
  };
  const formatSafeDate = (value?: string | null) => {
    if (!value) return '—';
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleDateString();
  };

  const saveProfile = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setProfileNotice(null);

    const supabase = createClient();
    setProfileSaving(true);

    try {
      const updates: { data?: { full_name?: string } } = {};
      const fullName = profileName.trim();

      if (fullName) {
        updates.data = { full_name: fullName };
      }

      if (!updates.data) {
        setProfileNotice('Enter a name to save.');
        return;
      }

      const { error } = await supabase.auth.updateUser(updates);
      if (error) {
        setProfileNotice(error.message);
        return;
      }
      setProfileNotice('Profile updated successfully.');
    } finally {
      setProfileSaving(false);
    }
  };

  const changeMyPassword = async () => {
    setProfilePasswordNotice(null);
    setProfilePasswordSaving(true);

    if (profileNewPassword !== profileNewPasswordConfirm) {
      setProfilePasswordNotice('Passwords do not match.');
      setProfilePasswordSaving(false);
      return;
    }

    if (profileNewPassword.length < 8) {
      setProfilePasswordNotice('Password must be at least 8 characters.');
      setProfilePasswordSaving(false);
      return;
    }

    try {
      const supabase = createClient();
      const { data: authUser } = await supabase.auth.getUser();
      const principal = authUser.user;
      if (!principal) {
        setProfilePasswordNotice('Not authenticated. Please sign in again.');
        return;
      }

      const { data, error } = await supabase.auth.updateUser({ password: profileNewPassword });
      if (error) {
        setProfilePasswordNotice(error.message || JSON.stringify(error));
        return;
      }

      setProfileNewPassword('');
      setProfileNewPasswordConfirm('');
      setProfilePasswordNotice('Password updated successfully.');
    } catch (err: any) {
      setProfilePasswordNotice(err?.message || String(err) || 'Failed to update password.');
    } finally {
      setProfilePasswordSaving(false);
    }
  };

  const toggleAssignedItem = (item: string) => {
    const currentItems = assignments[selectedAccount] || getDefaultSidebarItems(selectedAccountData.role);
    const next = new Set(currentItems);
    if (next.has(item)) next.delete(item);
    else next.add(item);
    const nextItems = Array.from(next);

    setAssignments((current) => ({ ...current, [selectedAccount]: nextItems }));

    void fetch('/api/admin/sidebar-assignments', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: selectedAccount, items: nextItems }),
    });
  };

  const submitPerspective = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedMain || !selectedSub) {
      setSubmissionMessage('Select a main perspective and sub perspective first.');
      return;
    }

    setSubmissionMessage(null);
    setSubmissionMessage(attachmentItems.length > 0 ? 'Compressing and uploading attachments...' : 'Submitting...');
    setIsSubmitting(true);

    try {
      const supabase = createClient();
      const uploadedFiles: Array<{ name: string; url: string; type: string }> = [];
      const safeFolder = (userEmail || userEmail === '' ? userEmail : 'admin').trim().replace(/[^a-zA-Z0-9._-]/g, '_') || 'admin';

      setUploadStatuses(attachmentItems.map((attachment) => ({
        key: attachment.url,
        name: attachment.name,
        phase: 'pending',
        progress: 0,
        originalSize: attachment.file.size,
        message: 'Waiting to upload',
      })));

      const updateUploadStatus = (key: string, patch: Partial<UploadStatus>) => {
        setUploadStatuses((current) => current.map((item) => (item.key === key ? { ...item, ...patch } : item)));
      };

      for (const attachment of attachmentItems) {
        const timestamp = Date.now();
        const safeName = attachment.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const filePath = `${safeFolder}/${timestamp}_${safeName}`;

        updateUploadStatus(attachment.url, {
          phase: 'compressing',
          progress: 15,
          message: attachment.type === 'image' ? 'Compressing image before upload' : 'Preparing file upload',
        });

        const uploadFile = attachment.type === 'image'
          ? await compressImageFile(attachment.file)
          : attachment.file;

        updateUploadStatus(attachment.url, {
          phase: 'uploading',
          progress: 55,
          optimizedSize: uploadFile.size,
          message: uploadFile.size < attachment.file.size
            ? `Uploading optimized file (${formatBytes(uploadFile.size)} from ${formatBytes(attachment.file.size)})`
            : `Uploading ${formatBytes(uploadFile.size)}`,
        });

        const { error: uploadError } = await supabase.storage.from('evidence').upload(filePath, uploadFile, { cacheControl: '3600', upsert: false });
        if (uploadError) {
          updateUploadStatus(attachment.url, {
            phase: 'error',
            progress: 100,
            message: uploadError.message || 'Upload failed',
          });
          throw new Error(uploadError.message || 'Failed to upload attachment files.');
        }

        const { data: publicData } = supabase.storage.from('evidence').getPublicUrl(filePath);
        uploadedFiles.push({
          name: attachment.name,
          url: publicData.publicUrl,
          type: attachment.type,
        });

        updateUploadStatus(attachment.url, {
          phase: 'done',
          progress: 100,
          message: uploadFile.size < attachment.file.size
            ? `Uploaded after compression to ${formatBytes(uploadFile.size)}`
            : `Uploaded ${formatBytes(uploadFile.size)}`,
        });
      }

      if (attachmentItems.length > 0) {
        setSubmissionMessage('Files uploaded. Saving submission...');
      }

      const payload: Record<string, unknown> = {
        title: projectName || 'Untitled Event',
        description: projectDescription,
        perspective_number: selectedPerspectiveId,
        schoolSlug: slug,
        academicYear: new Date().getFullYear(),
        term: 1,
        files: uploadedFiles,
        hostedFrom: hostedFrom || null,
        hostedTo: hostedTo || null,
      };

      // Track actual values used for the submission (may differ from slider when indicator schema is present)
      let actualTitle = projectName || 'Untitled Event';
      let actualPercentage = percentage;
      let actualScore = scoreMeta.score;
      let actualBand = scoreMeta.band;

      if (selectedIndicatorSchema) {
        payload.indicator_code = selectedSub?.code;
        payload.form_data = indicatorFormData;
        // Keep the user's event name as title; include indicator code in description for reference
        const indicatorRef = `${selectedSub?.code} - ${selectedIndicatorSchema.title}`;
        const descriptionWithIndicator = projectDescription
          ? `${projectDescription}\n\nIndicator: ${indicatorRef}`
          : `Indicator: ${indicatorRef}`;
        payload.description = descriptionWithIndicator;
        // Get the raw percentage from form data (e.g., 90), NOT derived from band
        const rawPct = getRawPercentage(selectedSub?.code || '', indicatorFormData);
        const computedScore = calculateIndicatorScore(selectedSub?.code || '', indicatorFormData);
        if (rawPct != null) {
          payload.percentage = Math.round(rawPct);
          actualPercentage = Math.round(rawPct);
        }
        if (computedScore != null) {
          actualScore = computedScore;
          actualBand = percentageToScore(actualPercentage).band;
        }
      } else {
        payload.percentage = percentage;
      }

      const response = await fetch('/api/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setSubmissionMessage(data?.error || 'Failed to save event to the database.');
        return;
      }

      setSubmissionMessage(
        `Saved ${actualTitle} for ${selectedMain.code} > ${selectedSub.code} with ${actualPercentage}% (${actualScore}/6, ${actualBand}).`,
      );
      addLiveMockEvent({
        perspective: selectedPerspectiveId,
        title: actualTitle,
        description: projectDescription,
        date: new Date().toISOString(),
        files: uploadedFiles,
        status: 'PENDING',
        score: actualPercentage,
        completion: actualPercentage,
        hosted_from: hostedFrom || undefined,
        hosted_to: hostedTo || undefined,
      });
      setProjectName('');
      setProjectDescription('');
      setHostedFrom(null);
      setHostedTo(null);
      setPercentage(67);
      attachmentItems.forEach((item) => URL.revokeObjectURL(item.url));
      setAttachmentItems([]);
      setUploadStatuses([]);
      setRecentActivitiesRefreshTick((value) => value + 1);
    } catch {
      setSubmissionMessage('Failed to save event to the database.');
      setUploadStatuses((current) => current.map((item) => (item.phase === 'done' ? item : { ...item, phase: 'error', progress: 100, message: item.message || 'Upload interrupted' })));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAttachmentChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(event.target.files || []);
    setAttachmentItems((current) => {
      current.forEach((item) => URL.revokeObjectURL(item.url));
      return selectedFiles.map((file) => ({
        file,
        name: file.name,
        type: getAttachmentKind(file.name, file.type),
        url: URL.createObjectURL(file),
      }));
    });
    setUploadStatuses([]);
    event.target.value = '';
  };

  const handleModalAttachmentChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(event.target.files || []);
    if (!selectedFiles.length) {
      event.target.value = '';
      return;
    }

    setModalEditAttachments((current) => ([
      ...current,
      ...selectedFiles.map((file) => ({
        file,
        name: file.name,
        type: getAttachmentKind(file.name, file.type),
        url: URL.createObjectURL(file),
        source: 'new' as const,
      })),
    ]));
    setModalEditAttachmentNotice(null);
    event.target.value = '';
  };

  const removeModalAttachment = (targetUrl: string) => {
    setModalEditAttachments((current) => {
      const next = current.filter((item) => item.url !== targetUrl);
      const removed = current.find((item) => item.url === targetUrl);
      if (removed?.source === 'new' && removed.url.startsWith('blob:')) {
        URL.revokeObjectURL(removed.url);
      }
      return next;
    });
  };

  const openAttachmentViewer = (name: string, url: string, type: string) => {
    setAttachmentViewer({ name, url, type });
  };

  const resetSelectedPassword = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAccountPasswordNotice(null);
    setAccountPasswordResult(null);

    if (accountPassword !== accountPasswordConfirm) {
      setAccountPasswordNotice('Passwords do not match.');
      return;
    }

    if (accountPassword.length < 8) {
      setAccountPasswordNotice('Password must be at least 8 characters.');
      return;
    }

    const supabase = createClient();
    setAccountPasswordSaving(true);

    try {
      const { data: authUser } = await supabase.auth.getUser();
      const principal = authUser.user;
      if (!principal) {
        setAccountPasswordNotice('Not authenticated.');
        return;
      }

      const response = await fetch('/api/admin/users/password', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userEmail: selectedAccountData.email, password: accountPassword }),
      });

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setAccountPasswordNotice(data?.error || 'Failed to update password');
        return;
      }

      setAccountPassword('');
      setAccountPasswordConfirm('');
      setAccountPasswordNotice(`Password updated for ${selectedAccountData.email}`);
      setAccountPasswordResult({
        email: selectedAccountData.email,
        status: 'Updated',
      });
    } finally {
      setAccountPasswordSaving(false);
    }
  };

  const advanceApproval = async (itemId: string | number) => {
    const key = String(itemId);
    const currentStatus = (approvalOverrides[key] as string) || (recentActivities.find((r) => String(r.id) === key)?.status as string) || 'PENDING';
    const nextStatus = currentStatus === 'PENDING' ? 'VP_APPROVED' : currentStatus === 'VP_APPROVED' ? 'FINALIZED' : currentStatus;
    try {
      console.debug('advanceApproval called for id=', itemId);
      const res = await fetch(`/api/admin/evaluations/${key}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newStatus: nextStatus }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        console.error('Failed to advance approval', { status: res.status, statusText: res.statusText, body, nextStatus, currentStatus, id: key });
        return;
      }

      setApprovalOverrides((current) => ({ ...current, [key]: nextStatus as 'PENDING' | 'VP_APPROVED' | 'FINALIZED' | 'REJECTED' }));
      setRecentActivitiesRefreshTick((v) => v + 1);
    } catch (err) {
      console.error('Network error advancing approval', err);
    }
  };

  const rejectApproval = async (itemId: string | number) => {
    const key = String(itemId);
    const reason = modalRejectReason.trim();
    if (!reason) {
      setModalRejectNotice('A rejection reason is required.');
      return;
    }

    try {
      setModalActionLoading(true);
      setModalRejectNotice(null);

      const res = await fetch(`/api/admin/evaluations/${key}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newStatus: 'REJECTED', rejectionReason: reason }),
      });

      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setModalRejectNotice(body?.error || 'Failed to reject approval');
        return;
      }

      setApprovalOverrides((current) => ({ ...current, [key]: 'REJECTED' }));
      setRecentActivitiesRefreshTick((v) => v + 1);
      setSelectedApprovalItem(null);
      setModalRejectReason('');
      setModalRejectNotice(null);
    } catch (err) {
      setModalRejectNotice(err instanceof Error ? err.message : 'Network error rejecting approval');
    } finally {
      setModalActionLoading(false);
    }
  };

  return (
    <div className="grid min-h-[calc(100vh-2rem)] gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
      <aside className="rounded-3xl border border-white/10 bg-slate-950/70 p-4 shadow-2xl backdrop-blur-md">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-sky-300">Admin panel</p>
          <h1 className="mt-2 text-xl font-black text-white">{slug}</h1>
          <p className="mt-2 text-sm text-slate-300">{getRoleSummary(roles)}</p>
          {userEmail ? <p className="mt-2 text-xs text-slate-400">Logged in as {userEmail}</p> : null}
        </div>

        <div className="mt-4 space-y-2">
          <p className="px-2 text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Windows</p>
          {visiblePanels.includes('submissions') ? (
            <button
              type="button"
              onClick={() => setActivePanel('submissions')}
              className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition ${activePanelView === 'submissions' ? 'border-sky-400/60 bg-sky-400/15 text-white' : 'border-white/10 bg-white/5 text-slate-200 hover:border-white/20 hover:bg-white/10'}`}
            >
              <span className="font-semibold">Perspectives</span>
              <span className="text-[11px] uppercase tracking-[0.2em]">{activePanelView === 'submissions' ? 'Open' : 'View'}</span>
            </button>
          ) : null}
          {visiblePanels.includes('submissions_list') ? (
            <button
              type="button"
              onClick={() => setActivePanel('submissions_list')}
              className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition ${activePanelView === 'submissions_list' ? 'border-sky-400/60 bg-sky-400/15 text-white' : 'border-white/10 bg-white/5 text-slate-200 hover:border-white/20 hover:bg-white/10'}`}
            >
              <span className="font-semibold">Submissions</span>
              <span className="text-[11px] uppercase tracking-[0.2em]">{activePanelView === 'submissions_list' ? 'Open' : 'View'}</span>
            </button>
          ) : null}
          { (isPrincipal || isVP) ? (
            <button
              type="button"
              onClick={() => setActivePanel('approvals')}
              className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition ${activePanelView === 'approvals' ? 'border-sky-400/60 bg-sky-400/15 text-white' : 'border-white/10 bg-white/5 text-slate-200 hover:border-white/20 hover:bg-white/10'}`}
            >
              <span className="font-semibold">Approvals</span>
              <span className="text-[11px] uppercase tracking-[0.2em]">{activePanelView === 'approvals' ? 'Open' : 'View'}</span>
            </button>
          ) : null}
          <Link
            href={`/${slug}/admin/report`}
            className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-left transition hover:border-white/20 hover:bg-white/10"
          >
            <span className="font-semibold text-slate-200">Report</span>
            <span className="text-[11px] uppercase tracking-[0.2em] text-slate-300">Open</span>
          </Link>
          <Link
            href={`/${slug}/report`}
            className="flex w-full items-center justify-between rounded-2xl border border-emerald-400/20 bg-emerald-400/5 px-4 py-3 text-left transition hover:border-emerald-400/30 hover:bg-emerald-400/10"
          >
            <span className="font-semibold text-emerald-200">Evaluation Report</span>
            <span className="text-[11px] uppercase tracking-[0.2em] text-emerald-300">Print</span>
          </Link>
          {(visiblePanels as readonly string[]).includes('rejections') ? (
            <button
              type="button"
              onClick={() => setActivePanel('rejections')}
              className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition ${activePanelView === 'rejections' ? 'border-rose-400/60 bg-rose-400/10 text-white' : 'border-white/10 bg-white/5 text-slate-200 hover:border-white/20 hover:bg-white/10'}`}
            >
              <span className="font-semibold">Rejections</span>
              <span className="text-[11px] uppercase tracking-[0.2em]">{activePanelView === 'rejections' ? 'Open' : 'View'}</span>
            </button>
          ) : null}
          {isPrincipal ? (
            <button
              type="button"
              onClick={() => setActivePanel('assigned')}
              className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition ${activePanelView === 'assigned' ? 'border-sky-400/60 bg-sky-400/15 text-white' : 'border-white/10 bg-white/5 text-slate-200 hover:border-white/20 hover:bg-white/10'}`}
            >
              <span className="font-semibold">Assigned</span>
              <span className="text-[11px] uppercase tracking-[0.2em]">{activePanelView === 'assigned' ? 'Open' : 'View'}</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setActivePanel('profile')}
            className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition ${activePanelView === 'profile' ? 'border-sky-400/60 bg-sky-400/15 text-white' : 'border-white/10 bg-white/5 text-slate-200 hover:border-white/20 hover:bg-white/10'}`}
          >
            <span className="font-semibold">Profile</span>
            <span className="text-[11px] uppercase tracking-[0.2em]">{activePanelView === 'profile' ? 'Open' : 'View'}</span>
          </button>
        </div>

        {activePanelView === 'submissions' ? (
          <div className="mt-4 space-y-2">
            <p className="px-2 text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Perspectives</p>
            {allowedPerspectives.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 bg-white/5 px-3 py-4 text-sm text-slate-400">
                No perspectives are available for this role.
              </div>
            ) : (
              allowedPerspectives.map((pid) => {
                const active = pid === activeSidebarPerspective;
                return (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => {
                      setSelectedSidebarPerspective(pid);
                      setSelectedMainPerspective(pid);
                      setSelectedPerspectivePath([pid]);
                      setActivePanel('submissions');
                    }}
                    className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition ${active ? 'border-sky-400/60 bg-sky-400/15 text-white' : 'border-white/10 bg-white/5 text-slate-200 hover:border-white/20 hover:bg-white/10'}`}
                  >
                    <span className="font-semibold">{getPerspectiveTitleByTopLevelId(pid) || `P${pid}`}</span>
                    <span className="rounded-full bg-black/20 px-2 py-1 text-[11px] uppercase tracking-[0.2em] text-slate-300">{active ? 'Open' : 'View'}</span>
                  </button>
                );
              })
            )}
          </div>
        ) : null}

        {/* Rejection preview popup modal (first click) */}
        {rejectionPopupItem ? (
          <Modal
            isOpen={!!rejectionPopupItem}
            onClose={() => setRejectionPopupItem(null)}
            title={rejectionPopupItem.title || 'Rejection note'}
          >
            <div className="space-y-4">
              {modalEditMode && selectedApprovalItem?.rejection_reason ? (
                <div className="rounded-2xl border border-rose-400/30 bg-rose-400/12 p-3 text-rose-100">
                  <div className="font-semibold">Rejection note</div>
                  <div className="mt-1 whitespace-pre-wrap text-sm">{selectedApprovalItem.rejection_reason}</div>
                </div>
              ) : null}
              <div className="whitespace-pre-wrap text-sm text-rose-100">{rejectionPopupItem.rejection_reason}</div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedApprovalItem(rejectionPopupItem);
                    setModalEditMode(true);
                    setRejectionPopupItem(null);
                  }}
                  className="rounded-2xl bg-sky-500 px-4 py-2 text-sm font-semibold text-white"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setRejectionPopupItem(null)}
                  className="rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-200"
                >
                  Close
                </button>
              </div>
            </div>
          </Modal>
        ) : null}

        {/* submissions_list moved to main area (no sidebar preview) */}

          {activePanelView === 'rejections' && (isPrincipal || isVP || isLead) ? (
          <section className="rounded-3xl border border-white/10 bg-white/5 p-5 shadow-lg">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-white">Rejected submissions</h3>
                <p className="text-sm text-slate-300">List of items rejected by principals/VPs with reasons and timestamps.</p>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {recentActivitiesWithMeta.filter((it) => ((approvalOverrides[it.id] || it.status) === 'REJECTED')).length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/10 bg-slate-950/40 p-4 text-sm text-slate-400">No rejected items.</div>
              ) : (
                recentActivitiesWithMeta
                  .filter((it) => ((approvalOverrides[it.id] || it.status) === 'REJECTED'))
                  .map((item) => (
                    <div key={item.id} className="rounded-2xl border border-rose-400/20 bg-rose-400/10 p-4 text-white">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold">{item.title}</p>
                          <p className="mt-1 text-xs text-white/80">{item.perspectiveCode} · {item.perspectiveTitle}</p>
                          {item.edited_at ? <p className="mt-1 text-xs text-sky-200">Edited at: {formatSafeDateTime(item.edited_at)}{item.edited_by_name ? ` · ${formatPersonLabel(item.edited_by_name, item.edited_by_role || null)}` : ''}</p> : null}
                          {(item.submitter_name || item.submitter_email || item.submitter_role || item.submitter_id) ? <p className="mt-1 text-xs text-white/80">Submitted by: {friendlySubmitterLabel(item.submitter_name, item.submitter_email || null, item.submitter_role || null, item.submitter_id || null)}</p> : null}
                          <p className="mt-1 text-xs text-white/80">Submitted at: {formatSafeDateTime(item.created_at)}</p>
                          {(item as any).rejected_at ? <p className="mt-1 text-xs text-rose-100">Rejected at: {formatSafeDateTime((item as any).rejected_at)}</p> : null}
                          {(item as any).rejection_reason ? <p className="mt-2 text-sm text-rose-100">Reason: {truncatePreview(String((item as any).rejection_reason || ''), 80)}</p> : null}
                        </div>
                        <div className="flex flex-col items-center justify-center">
                          <button type="button" onClick={() => setSelectedApprovalItem(item)} className="rounded-2xl bg-white/5 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10">Open</button>
                        </div>
                      </div>
                    </div>
                  ))
              )}
            </div>
          </section>
        ) : null}

        {activePanel === 'assigned' && isPrincipal ? (
          <div className="mt-4 space-y-2">
            <p className="px-2 text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Login accounts</p>
            {ADMIN_ACCOUNTS.map((account) => {
              const active = account.email === selectedAccount;
              return (
                <button
                  key={account.email}
                  type="button"
                  onClick={() => setSelectedAccount(account.email)}
                  className={`flex w-full flex-col items-start rounded-2xl border px-4 py-3 text-left transition ${active ? 'border-sky-400/60 bg-sky-400/15 text-white' : 'border-white/10 bg-white/5 text-slate-200 hover:border-white/20 hover:bg-white/10'}`}
                >
                  <span className="font-semibold">{account.email}</span>
                  <span className="text-xs text-slate-300">{account.label}</span>
                </button>
              );
            })}
          </div>
        ) : null}
      </aside>

      <main className="space-y-6">
        <section className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-xl backdrop-blur-md">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-sky-300">Role-based admin area</p>
          <h2 className="mt-2 text-2xl font-black text-white">
            {activePanelView === 'submissions'
              ? 'Submission workflow'
              : activePanelView === 'approvals'
                ? 'Approvals queue'
                : activePanelView === 'assigned'
                  ? 'Assigned permissions'
                  : 'Profile'}
          </h2>
          <p className="mt-2 max-w-3xl text-sm text-slate-300">
            {activePanelView === 'submissions'
              ? 'Pick a main perspective, then a sub perspective. Enter the project name, description, and percentage; the score is generated automatically.'
              : activePanelView === 'approvals'
                ? 'Approve or reject submissions from the queue below. Only perspectives assigned to your role are shown.'
                : activePanelView === 'assigned'
                  ? 'Tick the sidebar items that should be visible for each login account.'
                  : 'Update your display name and password from here. Password changes replace the current password for this login.'}
          </p>
          {activePanelView === 'submissions' ? <p className="mt-3 text-sm text-slate-400">Sidebar perspective selected: {getPerspectiveTitleByTopLevelId(activeSidebarPerspective) || `P${activeSidebarPerspective || '—'}`}</p> : null}
        </section>

        {activePanelView === 'submissions_list' ? (
          <section className="rounded-3xl border border-white/10 bg-white/5 p-5 shadow-lg">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-white">Your recent events</h3>
                <p className="text-sm text-slate-300">All recent submissions for this school (admin view).</p>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {recentActivitiesWithMeta.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/10 bg-slate-950/40 p-4 text-sm text-slate-400">No submissions found.</div>
              ) : (
                recentActivitiesWithMeta.map((item) => (
                  <div key={item.id} className="rounded-2xl border border-white/10 bg-slate-950/50 p-4 text-white flex items-start justify-between">
                    <div>
                      <p className="text-sm font-semibold">{item.title}</p>
                      <p className="mt-1 text-xs text-white/80">{item.perspectiveCode} · {item.perspectiveTitle}</p>
                      {item.edited_at ? <p className="mt-1 text-xs text-sky-200">Edited at: {formatSafeDateTime(item.edited_at)}{item.edited_by_name ? ` · ${formatPersonLabel(item.edited_by_name, item.edited_by_role || null)}` : ''}</p> : null}
                      {item.rejection_reason ? <p className="mt-2 text-xs text-rose-200">Rejection: {item.rejection_reason}</p> : null}
                    </div>
                    <div className="flex items-center gap-2">
                      {item.status === 'REJECTED' ? (
                        <>
                          <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); console.debug('[UI] submissions_list Edit clicked', item.id); setSelectedApprovalItem(item); setModalEditMode(true); }} className="rounded-2xl bg-sky-500 px-3 py-1 text-sm font-semibold">Edit</button>
                          <button onClick={async (e) => {
                            e.preventDefault(); e.stopPropagation(); console.debug('[UI] submissions_list Delete clicked', item.id);
                            if (!window.confirm('Delete this submission?')) return;
                            try {
                              setModalActionLoading(true);
                              const res = await fetch(`/api/admin/evaluations/${item.id}`, { method: 'DELETE' });
                              if (!res.ok) throw new Error('Failed to delete');
                              setRecentActivitiesRefreshTick((v) => v + 1);
                            } catch {
                              // ignore
                            } finally { setModalActionLoading(false); }
                          }} className="rounded-2xl bg-rose-500 px-3 py-1 text-sm font-semibold">Delete</button>
                        </>
                      ) : null}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        ) : activePanelView === 'submissions' ? (
          <section>
            <form onSubmit={submitPerspective} className="rounded-3xl border border-white/10 bg-white/5 p-5 shadow-lg">
              <div className="grid gap-4 md:grid-cols-2">
                <label className="block">
                  <span className="text-sm font-semibold text-white">Main perspective</span>
                  <select
                    value={selectedMainPerspective}
                    onChange={(event) => {
                      const nextMainPerspective = Number(event.target.value);
                      setSelectedMainPerspective(nextMainPerspective);
                      setSelectedPerspectivePath([nextMainPerspective]);
                    }}
                    className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-sm text-white outline-none transition focus:border-sky-400"
                  >
                    {allowedPerspectives.length === 0 ? (
                      <option value={selectedMainPerspective || ''}>No perspectives available</option>
                    ) : (
                      allowedPerspectives.map((pid) => {
                        const item = getPerspectiveById(pid) || MAIN_PERSPECTIVES.find((perspective) => perspective.id === pid);
                        return (
                          <option key={pid} value={pid}>
                            {item ? item.title : `P${pid}`}
                          </option>
                        );
                      })
                    )}
                  </select>
                </label>
                {/* Right-side rejection preview shown when editing a rejected item */}
                {selectedApprovalItem && modalEditMode && selectedApprovalItem.rejection_reason ? (
                  <div className="fixed right-8 top-28 z-[10000] w-80 max-h-[70vh] overflow-y-auto rounded-2xl border border-rose-400/20 bg-rose-900/5 p-4 shadow-xl">
                    <div className="text-sm font-semibold text-rose-200">Rejection note</div>
                    <div className="mt-2 whitespace-pre-wrap text-sm text-rose-50">{selectedApprovalItem.rejection_reason}</div>
                  </div>
                ) : null}

                <div className="md:col-span-2 space-y-4">
                  <div className="rounded-2xl border border-white/10 bg-slate-950/40 p-4">
                    <p className="text-sm font-semibold text-white">Sub perspective levels</p>
                    <p className="mt-1 text-xs text-slate-400">Choose one level at a time. Each deeper section appears only after the current one is selected.</p>
                  </div>

                  {selectedPerspectiveLevels.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-white/10 bg-slate-950/40 px-4 py-4 text-sm text-slate-400">
                      Select a main perspective to reveal its sub sections.
                    </div>
                  ) : (
                    selectedPerspectiveLevels.map((level, index) => {
                      const parentPerspective = getPerspectiveById(level.parentId);
                      return (
                        <label key={`${level.parentId}-${level.depth}`} className="block rounded-2xl border border-white/10 bg-slate-950/40 p-4">
                          <span className="text-sm font-semibold text-white">
                            {index === 0
                              ? `${parentPerspective?.code || '—'} · ${parentPerspective?.title || 'Main'}`
                              : `${parentPerspective?.code || '—'} · ${parentPerspective?.title || 'Nested section'}`}
                          </span>
                          <select
                            value={level.selectedId}
                            onChange={(event) => {
                              const nextId = Number(event.target.value);
                              setSelectedPerspectivePath((current) => [...current.slice(0, index + 1), nextId]);
                            }}
                            className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-sm text-white outline-none transition focus:border-sky-400"
                          >
                            {level.options.map((item) => (
                              <option key={item.id} value={item.id}>
                                {`${'\u00A0'.repeat(level.depth * 4)}${item.code} - ${item.title}`}
                              </option>
                            ))}
                          </select>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>

              {selectedIndicatorSchema && selectedSub?.code ? (
                <div className="mt-4 md:col-span-2">
                  <EvaluationForm
                    inline
                    indicatorCode={selectedSub.code}
                    perspectiveId={selectedPerspectiveId}
                    schoolSlug={slug}
                    externalFormData={indicatorFormData}
                    onFormDataChange={setIndicatorFormData}
                  />
                </div>
              ) : null}

              {/* Event name, description, and attachments are always visible */}
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <label className="block md:col-span-2">
                  <span className="text-sm font-semibold text-white">Event name</span>
                  <input
                    value={projectName}
                    onChange={(event) => setProjectName(event.target.value)}
                    type="text"
                    className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-sm text-white outline-none transition focus:border-sky-400"
                    placeholder="Enter event name"
                    required
                  />
                </label>

                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={isPeriod}
                      onChange={(e) => {
                        const next = e.target.checked;
                        setIsPeriod(next);
                        if (!next && hostedFrom) {
                          setHostedTo(hostedFrom);
                        }
                      }}
                      className="h-4 w-4"
                    />
                    <span className="text-sm text-slate-300">Period</span>
                  </label>

                  <label className="block flex-1">
                    <span className="text-sm font-semibold text-white">
                      {isPeriod ? 'Hosted from' : 'Hosted on'}
                    </span>
                    <input
                      value={hostedFrom ?? ''}
                      onChange={(e) => {
                        const val = e.target.value || null;
                        setHostedFrom(val);
                        if (!isPeriod && val) {
                          setHostedTo(val);
                        }
                      }}
                      type="date"
                      className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-sm text-white outline-none transition focus:border-sky-400"
                    />
                  </label>

                  {isPeriod ? (
                    <label className="block w-1/2">
                      <span className="text-sm font-semibold text-white">Hosted to</span>
                      <input
                        value={hostedTo ?? ''}
                        onChange={(e) => setHostedTo(e.target.value || null)}
                        type="date"
                        className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-sm text-white outline-none transition focus:border-sky-400"
                      />
                    </label>
                  ) : null}
                </div>

                <div className="block md:col-span-2">
                  <span className="text-sm font-semibold text-white">Description</span>
                  <div className="mt-2 overflow-hidden rounded-3xl border border-white/10 bg-slate-950/60 shadow-inner shadow-black/20">
                    <div className="flex flex-wrap items-center gap-2 border-b border-white/10 bg-slate-950/70 px-3 py-2 text-slate-200">
                      <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => applyDescriptionCommand('bold')} className="rounded-xl border border-white/10 bg-white/5 p-2 transition hover:bg-white/10" aria-label="Bold">
                        <Bold className="h-4 w-4" />
                      </button>
                      <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => applyDescriptionCommand('italic')} className="rounded-xl border border-white/10 bg-white/5 p-2 transition hover:bg-white/10" aria-label="Italic">
                        <Italic className="h-4 w-4" />
                      </button>
                      <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => applyDescriptionCommand('underline')} className="rounded-xl border border-white/10 bg-white/5 p-2 transition hover:bg-white/10" aria-label="Underline">
                        <Underline className="h-4 w-4" />
                      </button>
                      <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => applyDescriptionCommand('insertUnorderedList')} className="rounded-xl border border-white/10 bg-white/5 p-2 transition hover:bg-white/10" aria-label="Bullet list">
                        <List className="h-4 w-4" />
                      </button>
                      <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => applyDescriptionCommand('insertOrderedList')} className="rounded-xl border border-white/10 bg-white/5 p-2 transition hover:bg-white/10" aria-label="Numbered list">
                        <ListOrdered className="h-4 w-4" />
                      </button>
                      <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => applyDescriptionCommand('createLink')} className="rounded-xl border border-white/10 bg-white/5 p-2 transition hover:bg-white/10" aria-label="Insert link">
                        <Link2 className="h-4 w-4" />
                      </button>
                      <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => applyDescriptionCommand('removeFormat')} className="rounded-xl border border-white/10 bg-white/5 p-2 transition hover:bg-white/10" aria-label="Clear formatting">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="relative">
                      <div
                        ref={descriptionEditorRef}
                        contentEditable
                        role="textbox"
                        aria-multiline="true"
                        suppressContentEditableWarning
                        onInput={handleDescriptionInput}
                        onPaste={handleDescriptionPaste}
                        className="min-h-44 px-4 py-4 text-sm text-white outline-none break-words whitespace-pre-wrap"
                      />
                      {!projectDescription ? (
                        <div className="pointer-events-none absolute inset-0 px-4 py-4 text-sm text-slate-400">Describe the project or evidence</div>
                      ) : null}
                    </div>
                  </div>
                  <div className="mt-3 rounded-2xl border border-white/10 bg-slate-950/40 p-3">
                    <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">Live preview</p>
                    <div
                      className="mt-2 min-h-20 rounded-xl border border-white/10 bg-slate-950/50 p-3 text-sm text-slate-200 break-words whitespace-pre-wrap"
                      dangerouslySetInnerHTML={{
                        __html: projectDescription || '<span class="text-slate-400">Formatted preview appears here as you type.</span>',
                      }}
                    />
                  </div>
                </div>

                <label className="block md:col-span-2">
                  <span className="text-sm font-semibold text-white">Images & documents</span>
                  <div className="mt-2 rounded-2xl border border-dashed border-white/15 bg-slate-950/50 p-4">
                    <input
                      type="file"
                      multiple
                      accept="image/*,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt"
                      onChange={handleAttachmentChange}
                      className="block w-full text-sm text-slate-200 file:mr-4 file:rounded-xl file:border-0 file:bg-sky-500 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-sky-400"
                    />

                    {attachmentItems.length > 0 ? (
                      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                        {attachmentItems.map((attachment) => (
                          <button
                            key={attachment.url}
                            type="button"
                            onClick={() => openAttachmentViewer(attachment.name, attachment.url, attachment.type)}
                            className="group rounded-2xl border border-white/10 bg-white/5 p-3 text-left transition hover:border-sky-400/60 hover:bg-sky-400/10"
                          >
                            <div className="flex items-center gap-3">
                              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 text-[11px] uppercase tracking-[0.2em] text-slate-300">
                                {attachment.type === 'image' ? 'IMG' : attachment.type === 'pdf' ? 'PDF' : 'DOC'}
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-white">{attachment.name}</p>
                                <p className="text-xs text-slate-400">Click to preview</p>
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-3 text-sm text-slate-400">Attach images, PDFs, or documents here.</p>
                    )}

                    {uploadStatuses.length > 0 ? (
                      <div className="mt-4 space-y-3">
                        {uploadStatuses.map((status) => (
                          <div key={status.key} className="rounded-2xl border border-white/10 bg-slate-950/40 p-3">
                            <div className="flex items-center justify-between gap-3 text-sm">
                              <div>
                                <p className="font-semibold text-white">{status.name}</p>
                                <p className="text-xs text-slate-400">
                                  {status.message || 'Uploading'}
                                  {status.optimizedSize ? ` · ${formatBytes(status.optimizedSize)}` : ''}
                                </p>
                              </div>
                              <span className="text-xs uppercase tracking-[0.18em] text-slate-400">
                                {status.phase === 'compressing'
                                  ? 'Compressing'
                                  : status.phase === 'uploading'
                                    ? 'Uploading'
                                    : status.phase === 'done'
                                      ? 'Done'
                                      : status.phase === 'error'
                                        ? 'Error'
                                        : 'Queued'}
                              </span>
                            </div>
                            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${status.phase === 'error' ? 'bg-rose-500' : status.phase === 'done' ? 'bg-emerald-500' : 'bg-sky-500'}`}
                                style={{ width: `${Math.max(0, Math.min(100, status.progress))}%` }}
                              />
                            </div>
                            <div className="mt-2 flex items-center justify-between text-[11px] uppercase tracking-[0.18em] text-slate-500">
                              <span>{formatBytes(status.originalSize)}</span>
                              <span>{status.progress}%</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </label>

                {/* Score percentage slider only shown when no indicator form is active */}
                {!selectedIndicatorSchema ? (
                  <>
                    <label className="block">
                      <span className="text-sm font-semibold text-white">Score percentage</span>
                      <input
                        value={percentage}
                        onChange={(event) => {
                          const raw = Number(event.target.value);
                          setPercentage(Number.isFinite(raw) ? Math.max(0, Math.min(100, raw)) : 0);
                        }}
                        type="number"
                        min={0}
                        max={100}
                        className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-sm text-white outline-none transition focus:border-sky-400"
                        required
                      />
                    </label>

                    <div className="rounded-2xl border border-white/10 bg-slate-950/50 p-4">
                      <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Auto score</p>
                      <p className="mt-2 text-3xl font-black text-white">{scoreMeta.score}/6</p>
                      <p className="mt-1 text-sm text-slate-300">{scoreMeta.band} at {Math.max(0, Math.min(100, percentage))}%</p>
                    </div>
                  </>
                ) : null}
              </div>

              {submissionMessage ? <p className="mt-4 rounded-2xl border border-sky-400/30 bg-sky-400/10 p-3 text-sm text-sky-100">{submissionMessage}</p> : null}

              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-2xl bg-sky-500 px-4 py-2 text-sm font-semibold text-white transition-transform duration-150 hover:bg-sky-400 active:scale-[0.97] active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {isSubmitting ? 'Submitting...' : 'Save and submit'}
                </button>
                <button type="button" className="rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10">
                  Save draft
                </button>
              </div>
            </form>

            {/* removed small preview column to allow Submissions to be a full-size panel */}
          </section>
        ) : null}

        {/* Approval detail modal */}
        {selectedApprovalItem ? (
          <Modal
            isOpen={!!selectedApprovalItem}
            onClose={() => setSelectedApprovalItem(null)}
            title={selectedApprovalItem.title || 'Event details'}
          >
            <div className="space-y-4">
              {(selectedApprovalItem.status === 'REJECTED' && selectedApprovalItem.rejection_reason) ? (
                <div className="rounded-2xl border border-rose-400/30 bg-rose-400/12 p-3 text-rose-100">
                  <div className="font-semibold">Rejection note</div>
                  <div className="mt-1 whitespace-pre-wrap text-sm">{selectedApprovalItem.rejection_reason}</div>
                </div>
              ) : null}
              <div className="rounded-2xl border border-sky-400/20 bg-sky-400/10 p-4 text-sm text-sky-50">
                <div className="text-xs uppercase tracking-[0.22em] text-sky-200">Submitted by</div>
                <div className="mt-1 text-lg font-semibold text-white">{friendlySubmitterLabel(selectedApprovalItem?.submitter_name, selectedApprovalItem?.submitter_email || null, selectedApprovalItem?.submitter_role || null, selectedApprovalItem?.submitter_id || null)}</div>
              </div>

              <div className="grid gap-2 rounded-2xl border border-white/10 bg-slate-950/40 p-4 text-sm text-slate-200">
                <div className="flex items-center justify-between gap-3">
                  <div className="text-slate-400">Submitted at</div>
                  <div className="font-semibold">{formatSafeDateTime(selectedApprovalItem.created_at)}</div>
                </div>
                {selectedApprovalItem.status === 'REJECTED' && selectedApprovalItem.rejected_at ? (
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-slate-400">Rejected at</div>
                    <div className="font-semibold text-rose-200">{formatSafeDateTime(selectedApprovalItem.rejected_at)}</div>
                  </div>
                ) : null}
              
                {selectedApprovalItem.status === 'REJECTED' && selectedApprovalItem.rejection_reason ? (
                  <div className="mt-4 rounded-2xl border border-rose-400/30 bg-rose-400/8 p-3 text-rose-100">
                    <div className="font-semibold">Rejection note</div>
                    <div className="mt-1 whitespace-pre-wrap text-sm">{selectedApprovalItem.rejection_reason}</div>
                  </div>
                ) : null}
              </div>

              {selectedApprovalItem.files && selectedApprovalItem.files.length > 0 ? (
                // show first image if available
                (() => {
                  const first = selectedApprovalItem.files[0];
                  const normalized = typeof first === 'string' ? { name: getFileNameFromUrl(first), url: first, type: getAttachmentKind(first) } : {
                    name: first.name || getFileNameFromUrl(first.url || ''),
                    url: first.url || '',
                    type: first.type || getAttachmentKind(first.name || first.url || ''),
                  };
                  if (normalized.type === 'image' && normalized.url) {
                    return (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={normalized.url} alt={selectedApprovalItem.title} className="mx-auto max-h-[50vh] w-full object-cover rounded-xl" />
                    );
                  }
                  return null;
                })()
              ) : null}

              <div className="grid gap-2">
                <div className="flex items-center justify-between">
                  <div className="text-sm text-slate-400">Perspective</div>
                  <div className="font-semibold">{selectedApprovalItem.perspectiveCode} · {selectedApprovalItem.perspectiveTitle}</div>
                </div>

                <div className="flex items-center justify-between">
                  <div className="text-sm text-slate-400">Date</div>
                  <div className="font-semibold">{formatSafeDate(selectedApprovalItem.created_at)}</div>
                </div>

                {selectedApprovalItem.hosted_from || selectedApprovalItem.hosted_to ? (
                  <div className="flex items-center justify-between">
                    <div className="text-sm text-slate-400">Hosted</div>
                    <div className="font-semibold">{selectedApprovalItem.hosted_from ? new Date(selectedApprovalItem.hosted_from).toLocaleDateString() : '—'}{selectedApprovalItem.hosted_to ? ` — ${new Date(selectedApprovalItem.hosted_to).toLocaleDateString()}` : ''}</div>
                  </div>
                ) : null}

                {selectedApprovalItem.score ? (
                  <div className="flex items-center justify-between">
                    <div className="text-sm text-slate-400">Score</div>
                    <div className="font-semibold">{selectedApprovalItem.score}/6</div>
                  </div>
                ) : null}
                {selectedApprovalItem.completion != null ? (
                  <div className="flex items-center justify-between">
                    <div className="text-sm text-slate-400">Submitted</div>
                    <div className="flex items-center gap-3">
                      <div className="font-semibold">{selectedApprovalItem.completion}%</div>
                      {selectedApprovalItem.submitter_role ? (
                        <div className="inline-flex items-center rounded-full border border-white/6 bg-slate-800/50 px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-sky-200">
                          {String(selectedApprovalItem.submitter_role)}
                        </div>
                      ) : null}
                    </div>
                  </div>
                ) : null}
                <div className="flex items-center justify-between">
                  <div className="text-sm text-slate-400">Submitted by</div>
                  <div className="font-semibold">{friendlySubmitterLabel(selectedApprovalItem?.submitter_name, selectedApprovalItem?.submitter_email || null, selectedApprovalItem?.submitter_role || null, selectedApprovalItem?.submitter_id || null)}</div>
                </div>

                {/* Form data detail view */}
                {(() => {
                  const fd = selectedApprovalItem?.form_data;
                  if (!fd || typeof fd !== 'object' || Object.keys(fd).length === 0) return null;

                  // Detect form_data type and render accordingly
                  const hasGrades = fd.grades && typeof fd.grades === 'object' && !Array.isArray(fd.grades);
                  const hasSubjects = fd.subjects && typeof fd.subjects === 'object' && !Array.isArray(fd.subjects);
                  const hasStream = fd.stream && typeof fd.stream === 'object' && !Array.isArray(fd.stream);
                  const hasTeacherMarks = fd.teacherMarks && typeof fd.teacherMarks === 'object' && !Array.isArray(fd.teacherMarks);
                  const hasPercentage = fd.percentage != null && !Number.isNaN(Number(fd.percentage));
                  const hasRating = fd.rating != null && !Number.isNaN(Number(fd.rating));

                  // Grade columns renderer
                  const renderGradeTable = (dataObj: Record<string, unknown>, title: string) => {
                    const metadataKeys = new Set(['_names', 'average', 'mid', 'marks', '_subjects']);
                    const dataKeys = Object.keys(dataObj).filter((k) => !metadataKeys.has(k));
                    if (!dataKeys.length) return null;

                    // Check if nested (subjects → { grade -> value }) or flat (grade -> value)
                    const firstVal = dataObj[dataKeys[0]];
                    const isNested = firstVal && typeof firstVal === 'object' && !Array.isArray(firstVal);

                    if (isNested) {
                      // Nested: collect all grade columns across all sub-subjects
                      const allCols = new Set<string>();
                      dataKeys.forEach((sub) => {
                        const subObj = dataObj[sub] as Record<string, unknown>;
                        Object.keys(subObj).forEach((g) => allCols.add(g));
                      });
                      const cols = Array.from(allCols).sort();

                      return (
                        <div className="mt-2">
                          <div className="text-xs uppercase tracking-[0.18em] text-slate-400 mb-1">{title}</div>
                          <div className="overflow-x-auto">
                            <table className="min-w-full border-collapse text-xs text-slate-200">
                              <thead>
                                <tr className="text-left text-slate-400">
                                  <th className="border-b border-white/10 px-2 py-1">Subject</th>
                                  {cols.map((col) => (
                                    <th key={col} className="border-b border-white/10 px-2 py-1 text-center">{col}</th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {dataKeys.map((sub) => {
                                  const subObj = dataObj[sub] as Record<string, unknown>;
                                  const subNums = Object.values(subObj).map((v) => Number(v)).filter((v) => Number.isFinite(v));
                                  const avg = subNums.length > 0 ? Math.round(subNums.reduce((s, v) => s + v, 0) / subNums.length) : null;
                                  return (
                                    <tr key={sub} className="border-b border-white/5">
                                      <td className="px-2 py-1">{sub}</td>
                                      {cols.map((col) => (
                                        <td key={col} className="px-2 py-1 text-center">
                                          {subObj[col] != null && subObj[col] !== '' ? String(subObj[col]) : '—'}
                                        </td>
                                      ))}
                                    </tr>
                                  );
                                })}
                                {/* Averages row */}
                                <tr className="border-t border-white/20">
                                  <td className="px-2 py-1 font-semibold text-sky-200">Average</td>
                                  {cols.map((col) => {
                                    const vals = dataKeys
                                      .map((sub) => {
                                        const subObj = dataObj[sub] as Record<string, unknown>;
                                        const v = Number(subObj[col]);
                                        return Number.isFinite(v) ? v : null;
                                      })
                                      .filter((v): v is number => v !== null);
                                    const colAvg = vals.length > 0 ? Math.round(vals.reduce((s, v) => s + v, 0) / vals.length) : null;
                                    return (
                                      <td key={col} className="px-2 py-1 text-center font-semibold text-sky-200">
                                        {colAvg != null ? colAvg : '—'}
                                      </td>
                                    );
                                  })}
                                </tr>
                              </tbody>
                            </table>
                          </div>
                          {dataObj.mid != null && (
                            <div className="mt-1 text-right text-xs text-slate-400">
                              Mid Percentage: <span className="font-semibold text-white">{Math.round(Number(dataObj.mid))}%</span>
                              {dataObj.marks != null ? <span className="ml-3">Marks: <span className="font-semibold text-white">{String(dataObj.marks)}/6</span></span> : null}
                            </div>
                          )}
                          {dataObj.average != null && dataObj.mid == null && (
                            <div className="mt-1 text-right text-xs text-slate-400">
                              Average: <span className="font-semibold text-white">{Math.round(Number(dataObj.average))}%</span>
                              {dataObj.marks != null ? <span className="ml-3">Marks: <span className="font-semibold text-white">{String(dataObj.marks)}/6</span></span> : null}
                            </div>
                          )}
                        </div>
                      );
                    }

                    // Flat grade columns
                    const values = dataKeys.map((k) => Number(dataObj[k])).filter((v) => Number.isFinite(v));
                    return (
                      <div className="mt-2">
                        <div className="text-xs uppercase tracking-[0.18em] text-slate-400 mb-1">{title}</div>
                        <div className="overflow-x-auto">
                          <table className="min-w-full border-collapse text-xs text-slate-200">
                            <thead>
                              <tr className="text-left text-slate-400">
                                {dataKeys.map((col) => (
                                  <th key={col} className="border-b border-white/10 px-2 py-1 text-center">{col}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              <tr className="border-b border-white/5">
                                {dataKeys.map((col) => (
                                  <td key={col} className="px-2 py-1 text-center">
                                    {dataObj[col] != null && dataObj[col] !== '' ? String(dataObj[col]) : '—'}
                                  </td>
                                ))}
                              </tr>
                            </tbody>
                          </table>
                        </div>
                        {dataObj.average != null && dataObj.marks != null && (
                          <div className="mt-1 text-right text-xs text-slate-400">
                            Average: <span className="font-semibold text-white">{Math.round(Number(dataObj.average))}%</span>
                            <span className="ml-3">Marks: <span className="font-semibold text-white">{String(dataObj.marks)}/6</span></span>
                          </div>
                        )}
                      </div>
                    );
                  };

                  // Teacher marks renderer
                  const renderTeacherMarks = (tm: Record<string, unknown>) => {
                    const teachers = ['T.1', 'T.2', 'T.3', 'T.4'];
                    const marks = teachers.map((t) => {
                      const v = Number(tm[t]);
                      return Number.isFinite(v) ? v : null;
                    });
                    const validMarks = marks.filter((m): m is number => m !== null);
                    const avg = validMarks.length > 0 ? Math.round(validMarks.reduce((s, m) => s + m, 0) / validMarks.length * 10) / 10 : null;
                    return (
                      <div className="mt-2">
                        <div className="text-xs uppercase tracking-[0.18em] text-slate-400 mb-1">Teacher Evaluation Marks</div>
                        <div className="overflow-x-auto">
                          <table className="min-w-full border-collapse text-xs text-slate-200">
                            <thead>
                              <tr className="text-left text-slate-400">
                                {teachers.map((t) => (
                                  <th key={t} className="border-b border-white/10 px-2 py-1 text-center">Teacher {t.replace('T.', '')}</th>
                                ))}
                                <th className="border-b border-white/10 px-2 py-1 text-center">Avg</th>
                              </tr>
                            </thead>
                            <tbody>
                              <tr className="border-b border-white/5">
                                {marks.map((m, i) => (
                                  <td key={teachers[i]} className="px-2 py-1 text-center">{m != null ? `${m}/6` : '—'}</td>
                                ))}
                                <td className="px-2 py-1 text-center font-semibold text-sky-200">{avg != null ? `${avg}/6` : '—'}</td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  };

                  if (hasGrades || hasSubjects || hasStream) {
                    const gradesObj = hasGrades ? fd.grades as Record<string, unknown> : hasSubjects ? fd.subjects as Record<string, unknown> : fd.stream as Record<string, unknown>;
                    const title = hasGrades ? 'Grade Columns (Core Subjects)' : hasSubjects ? 'Subject Grade Columns' : 'Stream Grade Columns';
                    return (
                      <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/8 p-4">
                        {renderGradeTable(gradesObj, title)}
                      </div>
                    );
                  }

                  if (hasTeacherMarks) {
                    return (
                      <div className="rounded-2xl border border-amber-400/20 bg-amber-400/8 p-4">
                        {renderTeacherMarks(fd.teacherMarks as Record<string, unknown>)}
                      </div>
                    );
                  }

                  // Simple key-value pairs for percentage / rating / count fields
                  const METADATA_KEYS = new Set(['_names', 'average', 'mid', 'marks', '_subjects', 'grades', 'subjects', 'stream', 'teacherMarks']);
                  const simpleKeys = Object.keys(fd).filter((k) => !METADATA_KEYS.has(k));
                  if (simpleKeys.length > 0) {
                    return (
                      <div className="rounded-2xl border border-violet-400/20 bg-violet-400/8 p-4">
                        <div className="text-xs uppercase tracking-[0.18em] text-slate-400 mb-1">Indicator Data</div>
                        <div className="grid gap-2">
                          {simpleKeys.map((key) => {
                            const val = fd[key];
                            let display = String(val ?? '—');
                            if (typeof val === 'number' || (typeof val === 'string' && !Number.isNaN(Number(val)) && key.toLowerCase().includes('percentage'))) {
                              display = key.toLowerCase().includes('percentage') ? `${Number(val)}%` : String(val);
                            }
                            return (
                              <div key={key} className="flex items-center justify-between">
                                <div className="text-sm text-slate-400">{key.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase())}</div>
                                <div className="font-semibold text-white">{display}</div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  }

                  return null;
                })()}

                <div className="text-sm text-slate-400">Description</div>
                {modalEditMode ? (
                  <label className="block">
                    <textarea
                      value={modalEditDescription}
                      onChange={(e) => setModalEditDescription(e.target.value)}
                      rows={6}
                      className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-sm text-white outline-none transition focus:border-sky-400"
                    />
                  </label>
                ) : (
                    <div
                      className="rounded-2xl border border-white/10 bg-slate-950/40 p-3 text-sm text-slate-200 break-words whitespace-pre-wrap"
                      dangerouslySetInnerHTML={{ __html: sanitizeRichText(parsePerspectiveOnePayload(String(selectedApprovalItem.description || '')).cleanDescription) }}
                    />
                )}
                {selectedApprovalQualityPayload?.rows?.length ? (
                  <div className="rounded-2xl border border-white/10 bg-slate-950/30 p-3">
                    <div className="text-xs uppercase tracking-[0.18em] text-slate-400">Perspective 1 structured data</div>
                    <div className="mt-2 overflow-x-auto">
                      <table className="min-w-full border-collapse text-xs text-slate-200">
                        <thead>
                          <tr className="text-left text-slate-400">
                            <th className="border-b border-white/10 px-2 py-1">Section</th>
                            <th className="border-b border-white/10 px-2 py-1">Metric</th>
                            <th className="border-b border-white/10 px-2 py-1">%</th>
                            <th className="border-b border-white/10 px-2 py-1">Score</th>
                            <th className="border-b border-white/10 px-2 py-1">Notes</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedApprovalQualityPayload.rows.map((row, index) => (
                            <tr key={`approval-quality-${index}`} className="border-b border-white/5">
                              <td className="px-2 py-1">{row.sectionCode || '—'}</td>
                              <td className="px-2 py-1">{row.metric || '—'}</td>
                              <td className="px-2 py-1">{row.percentage == null ? '—' : `${row.percentage}%`}</td>
                              <td className="px-2 py-1">{row.score ?? '—'}</td>
                              <td className="px-2 py-1">{row.notes || '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : null}

                {modalEditMode && selectedApprovalItem.rejection_reason ? (
                  <label className="block mt-4">
                    <span className="text-sm font-semibold text-rose-200">Rejection note</span>
                    <textarea
                      value={String(selectedApprovalItem.rejection_reason || '')}
                      readOnly
                      rows={4}
                      className="mt-2 w-full rounded-2xl border border-rose-400/20 bg-rose-900/6 px-4 py-3 text-sm text-rose-50 outline-none"
                    />
                  </label>
                ) : null}

                {selectedApprovalPreviousSnapshot || selectedApprovalItem.edited_at ? (
                  <div className="grid gap-4 lg:grid-cols-2">
                    <div className="rounded-3xl border border-rose-400/20 bg-rose-400/10 p-4 text-sm text-rose-50">
                      <div className="flex items-center justify-between gap-3">
                        <div className="text-xs uppercase tracking-[0.22em] text-rose-200">Previous version</div>
                        {selectedApprovalPreviousSnapshot?.status ? <span className="rounded-full border border-rose-200/20 bg-black/20 px-3 py-1 text-[11px] uppercase tracking-[0.18em] text-rose-100">{selectedApprovalPreviousSnapshot.status}</span> : null}
                      </div>
                      <div className="mt-3 space-y-2">
                        <div>
                          <div className="text-xs uppercase tracking-[0.18em] text-rose-200">Title</div>
                          <div className="mt-1 text-white">{selectedApprovalPreviousSnapshot?.title || 'Untitled'}</div>
                        </div>
                        <div>
                          <div className="text-xs uppercase tracking-[0.18em] text-rose-200">Description</div>
                          <div className="mt-1 whitespace-pre-wrap text-rose-50/90">{selectedApprovalPreviousSnapshot?.description ? htmlToPlainText(String(selectedApprovalPreviousSnapshot.description)) : '—'}</div>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                          <div>
                            <div className="text-xs uppercase tracking-[0.18em] text-rose-200">Submitted %</div>
                            <div className="mt-1 text-white">{selectedApprovalPreviousSnapshot?.completion != null ? `${selectedApprovalPreviousSnapshot.completion}%` : '—'}</div>
                          </div>
                          <div>
                            <div className="text-xs uppercase tracking-[0.18em] text-rose-200">Score</div>
                            <div className="mt-1 text-white">{selectedApprovalPreviousSnapshot?.score != null ? `${selectedApprovalPreviousSnapshot.score}/6` : '—'}</div>
                          </div>
                        </div>
                        <div>
                          <div className="text-xs uppercase tracking-[0.18em] text-rose-200">Hosted</div>
                          <div className="mt-1 text-white">
                            {selectedApprovalPreviousSnapshot?.hosted_from ? new Date(selectedApprovalPreviousSnapshot.hosted_from).toLocaleDateString() : '—'}
                            {selectedApprovalPreviousSnapshot?.hosted_to ? ` — ${new Date(selectedApprovalPreviousSnapshot.hosted_to).toLocaleDateString()}` : ''}
                          </div>
                        </div>
                        {selectedApprovalPreviousSnapshot?.rejection_reason ? (
                          <div className="rounded-2xl border border-rose-200/20 bg-black/20 p-3">
                            <div className="text-xs uppercase tracking-[0.18em] text-rose-200">Rejection message</div>
                            <div className="mt-1 whitespace-pre-wrap text-rose-50">{selectedApprovalPreviousSnapshot.rejection_reason}</div>
                            <div className="mt-2 text-xs text-rose-100/80">
                              {selectedApprovalPreviousSnapshot.rejected_by_name ? `By ${selectedApprovalPreviousSnapshot.rejected_by_name}` : null}
                              {selectedApprovalPreviousSnapshot.rejected_at ? `${selectedApprovalPreviousSnapshot.rejected_by_name ? ' · ' : ''}${formatSafeDateTime(selectedApprovalPreviousSnapshot.rejected_at)}` : null}
                            </div>
                          </div>
                        ) : null}
                        {Array.isArray(selectedApprovalPreviousSnapshot?.files) && selectedApprovalPreviousSnapshot.files.length > 0 ? (
                          <div>
                            <div className="text-xs uppercase tracking-[0.18em] text-rose-200">Files</div>
                            <div className="mt-2 flex flex-wrap gap-2">
                              {normalizeFiles(selectedApprovalPreviousSnapshot.files).map((attachment, index) => (
                                <button key={`${attachment.url}-${index}`} type="button" onClick={() => setAttachmentViewer({ name: attachment.name, url: attachment.url, type: attachment.type })} className="rounded-full border border-rose-200/20 bg-black/20 px-3 py-1 text-xs font-semibold text-rose-50 hover:bg-black/30">
                                  {attachment.name}
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : null}
                      </div>
                    </div>

                    <div className="rounded-3xl border border-sky-400/20 bg-sky-400/10 p-4 text-sm text-sky-50">
                      <div className="flex items-center justify-between gap-3">
                        <div className="text-xs uppercase tracking-[0.22em] text-sky-200">Edited version</div>
                        {selectedApprovalItem.status ? <span className="rounded-full border border-sky-200/20 bg-black/20 px-3 py-1 text-[11px] uppercase tracking-[0.18em] text-sky-100">{selectedApprovalItem.status}</span> : null}
                      </div>
                      <div className="mt-3 space-y-2">
                        <div className="grid gap-2 sm:grid-cols-2">
                          <div>
                            <div className="text-xs uppercase tracking-[0.18em] text-sky-200">Edited by</div>
                            <div className="mt-1 text-white">{selectedApprovalEditorLabel || 'Unknown'}</div>
                          </div>
                          <div>
                            <div className="text-xs uppercase tracking-[0.18em] text-sky-200">Edited at</div>
                            <div className="mt-1 text-white">{selectedApprovalEditedAt || '—'}</div>
                          </div>
                        </div>
                        <div>
                          <div className="text-xs uppercase tracking-[0.18em] text-sky-200">Title</div>
                          <div className="mt-1 text-white">{selectedApprovalItem.title || 'Untitled'}</div>
                        </div>
                        <div>
                          <div className="text-xs uppercase tracking-[0.18em] text-sky-200">Description</div>
                          <div className="mt-1 whitespace-pre-wrap text-sky-50/90">{htmlToPlainText(String(selectedApprovalItem.description || '')) || '—'}</div>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                          <div>
                            <div className="text-xs uppercase tracking-[0.18em] text-sky-200">Submitted %</div>
                            <div className="mt-1 text-white">{selectedApprovalItem.completion != null ? `${selectedApprovalItem.completion}%` : '—'}</div>
                          </div>
                          <div>
                            <div className="text-xs uppercase tracking-[0.18em] text-sky-200">Score</div>
                            <div className="mt-1 text-white">{selectedApprovalItem.score != null ? `${selectedApprovalItem.score}/6` : '—'}</div>
                          </div>
                        </div>
                        <div>
                          <div className="text-xs uppercase tracking-[0.18em] text-sky-200">Hosted</div>
                          <div className="mt-1 text-white">
                            {selectedApprovalItem.hosted_from ? new Date(selectedApprovalItem.hosted_from).toLocaleDateString() : '—'}
                            {selectedApprovalItem.hosted_to ? ` — ${new Date(selectedApprovalItem.hosted_to).toLocaleDateString()}` : ''}
                          </div>
                        </div>
                        {Array.isArray(selectedApprovalItem.files) && selectedApprovalItem.files.length > 0 ? (
                          <div>
                            <div className="text-xs uppercase tracking-[0.18em] text-sky-200">Files</div>
                            <div className="mt-2 flex flex-wrap gap-2">
                              {normalizeFiles(selectedApprovalItem.files).map((attachment, index) => (
                                <button key={`${attachment.url}-${index}`} type="button" onClick={() => setAttachmentViewer({ name: attachment.name, url: attachment.url, type: attachment.type })} className="rounded-full border border-sky-200/20 bg-black/20 px-3 py-1 text-xs font-semibold text-sky-50 hover:bg-black/30">
                                  {attachment.name}
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ) : null}

                {selectedApprovalItem.edited_at ? (
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-slate-400">Edited at</div>
                    <div className="font-semibold text-sky-200">{formatSafeDateTime(selectedApprovalItem.edited_at)}</div>
                  </div>
                ) : null}
                {selectedApprovalItem.edited_by_name ? (
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-slate-400">Edited by</div>
                    <div className="font-semibold text-sky-200">{formatPersonLabel(selectedApprovalItem.edited_by_name, selectedApprovalItem.edited_by_role || null)}</div>
                  </div>
                ) : null}

                {selectedApprovalItem.status === 'REJECTED' && selectedApprovalItem.rejection_reason ? (
                  <div className="rounded-2xl border border-rose-400/20 bg-rose-400/10 p-3 text-sm text-rose-100">
                    <div className="text-xs uppercase tracking-[0.22em] text-rose-200">Rejection reason</div>
                    <div className="mt-1 whitespace-pre-wrap">{selectedApprovalItem.rejection_reason}</div>
                  </div>
                ) : null}

                {modalEditMode ? (
                  <div className="grid gap-2">
                    <label className="block">
                      <span className="text-sm font-semibold text-white">Title</span>
                      <input value={modalEditTitle} onChange={(e) => setModalEditTitle(e.target.value)} className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-sm text-white outline-none" />
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="block">
                        <span className="text-sm font-semibold text-white">Submitted %</span>
                        <input type="number" min={0} max={100} value={modalEditCompletion ?? ''} onChange={(e) => setModalEditCompletion(e.target.value === '' ? null : Number(e.target.value))} className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-sm text-white outline-none" />
                      </label>
                      <label className="block">
                        <span className="text-sm font-semibold text-white">Score (optional)</span>
                        <input type="number" min={1} max={6} value={computedEditScore ?? selectedApprovalItem.score ?? ''} disabled className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/30 px-4 py-3 text-sm text-slate-400 outline-none" />
                      </label>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="block">
                        <span className="text-sm font-semibold text-white">Hosted from</span>
                        <input type="date" value={modalEditHostedFrom || ''} onChange={(e) => setModalEditHostedFrom(e.target.value || null)} className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-sm text-white outline-none" />
                      </label>
                      <label className="block">
                        <span className="text-sm font-semibold text-white">Hosted to</span>
                        <input type="date" value={modalEditHostedTo || ''} onChange={(e) => setModalEditHostedTo(e.target.value || null)} className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-sm text-white outline-none" />
                      </label>
                    </div>
                    <div className="space-y-3 rounded-2xl border border-dashed border-white/15 bg-slate-950/40 p-4">
                      <div>
                        <span className="text-sm font-semibold text-white">Images & documents</span>
                        <p className="mt-1 text-xs text-slate-400">Add new files or remove files before resubmitting.</p>
                      </div>
                      <input
                        type="file"
                        multiple
                        accept="image/*,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt"
                        onChange={handleModalAttachmentChange}
                        className="block w-full text-sm text-slate-200 file:mr-4 file:rounded-xl file:border-0 file:bg-sky-500 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-sky-400"
                      />
                      {modalEditAttachments.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {modalEditAttachments.map((attachment) => (
                            <div key={attachment.url} className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-200">
                              <button type="button" onClick={() => openAttachmentViewer(attachment.name, attachment.url, attachment.type)} className="font-semibold hover:text-white">
                                {attachment.name}
                              </button>
                              <button type="button" onClick={() => removeModalAttachment(attachment.url)} className="rounded-full border border-white/10 bg-slate-950/60 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-300 hover:border-rose-400/60 hover:text-rose-100">
                                Remove
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-slate-400">No attachments selected.</p>
                      )}
                    </div>
                    {modalEditNotice ? <p className="rounded-2xl border border-rose-400/30 bg-rose-400/10 p-3 text-sm text-rose-100">{modalEditNotice}</p> : null}
                    {modalEditAttachmentNotice ? <p className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-100">{modalEditAttachmentNotice}</p> : null}
                  </div>
                ) : null}

                {selectedApprovalItem.files && selectedApprovalItem.files.length > 0 ? (
                  <div>
                    <div className="text-sm text-slate-400 mb-2">Files</div>
                    <div className="flex flex-wrap gap-2">
                      {selectedApprovalItem.files.map((f: any, idx: number) => {
                        const normalized = typeof f === 'string' ? { name: getFileNameFromUrl(f), url: f, type: getAttachmentKind(f) } : { name: f.name || getFileNameFromUrl(f.url || ''), url: f.url || '', type: f.type || getAttachmentKind(f.name || f.url || '') };
                        if (!normalized.url) return null;
                        return (
                          <button key={`${normalized.url}-${idx}`} type="button" onClick={() => setAttachmentViewer({ name: normalized.name, url: normalized.url, type: normalized.type })} className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-200 hover:bg-white/10">
                            {normalized.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                {selectedApprovalItem.status !== 'FINALIZED' && selectedApprovalItem.status !== 'REJECTED' ? (
                  <div className="space-y-3 rounded-2xl border border-white/10 bg-slate-950/40 p-3">
                    <label className="block">
                      <span className="text-sm font-semibold text-white">Rejection reason</span>
                      <textarea
                        value={modalRejectReason}
                        onChange={(event) => setModalRejectReason(event.target.value)}
                        rows={3}
                        className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-sm text-white outline-none transition focus:border-rose-400"
                        placeholder="Explain why this submission is being rejected"
                      />
                    </label>
                    {modalRejectNotice ? <p className="rounded-2xl border border-rose-400/30 bg-rose-400/10 p-3 text-sm text-rose-100">{modalRejectNotice}</p> : null}
                  </div>
                ) : null}

                <div className="flex items-center justify-end gap-3">
                  {modalEditMode ? (
                    <>
                      <button
                        type="button"
                        disabled={modalActionLoading}
                        onClick={async () => {
                          // save edits
                          setModalActionLoading(true);
                          setModalEditNotice(null);
                          try {
                            const key = String(selectedApprovalItem.id);
                            const supabase = createClient();
                            const safeFolder = (userEmail || userEmail === '' ? userEmail : 'admin').trim().replace(/[^a-zA-Z0-9._-]/g, '_') || 'admin';
                            const existingFiles = modalEditAttachments
                              .filter((item) => item.source === 'existing' && item.url)
                              .map((item) => ({ name: item.name, url: item.url, type: item.type }));
                            const newFiles = modalEditAttachments.filter((item) => item.source === 'new' && item.file);
                            const uploadedFiles: Array<{ name: string; url: string; type: string }> = [...existingFiles];

                            for (const attachment of newFiles) {
                              const file = attachment.file as File;
                              const timestamp = Date.now();
                              const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
                              const filePath = `${safeFolder}/${timestamp}_${safeName}`;
                              const uploadFile = attachment.type === 'image' ? await compressImageFile(file) : file;

                              const { error: uploadError } = await supabase.storage.from('evidence').upload(filePath, uploadFile, { cacheControl: '3600', upsert: false });
                              if (uploadError) {
                                throw new Error(uploadError.message || 'Failed to upload attachment.');
                              }

                              const { data: publicData } = supabase.storage.from('evidence').getPublicUrl(filePath);
                              uploadedFiles.push({ name: attachment.name, url: publicData.publicUrl, type: attachment.type });
                            }

                            const payload: any = {
                              title: modalEditTitle.trim(),
                              description: modalEditDescription.trim(),
                              newStatus: 'PENDING',
                              files: uploadedFiles,
                            };
                            if (modalEditCompletion != null) payload.percentage = Number(modalEditCompletion);
                            if (computedEditScore != null) payload.score = Number(computedEditScore);
                            if (modalEditHostedFrom) payload.hosted_from = modalEditHostedFrom;
                            if (modalEditHostedTo) payload.hosted_to = modalEditHostedTo;

                            const res = await fetch(`/api/admin/evaluations/${key}`, {
                              method: 'PATCH',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify(payload),
                            });
                            const body = await res.json().catch(() => null);
                            if (!res.ok) {
                              setModalEditNotice(body?.error || 'Failed to save changes');
                              return;
                            }

                            setRecentActivitiesRefreshTick((v) => v + 1);
                            setModalEditMode(false);
                            modalEditAttachments.forEach((item) => {
                              if (item.source === 'new' && item.url.startsWith('blob:')) {
                                URL.revokeObjectURL(item.url);
                              }
                            });
                            setSelectedApprovalItem(null);
                          } catch (err) {
                            setModalEditNotice(err instanceof Error ? err.message : 'Network error');
                          } finally {
                            setModalActionLoading(false);
                          }
                        }}
                        className="rounded-2xl bg-sky-500 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-400 disabled:opacity-60"
                      >
                        {modalActionLoading ? 'Saving...' : 'Save and resubmit'}
                      </button>
                      <button type="button" onClick={() => setModalEditMode(false)} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-200">Cancel</button>
                    </>
                  ) : selectedApprovalItem.status !== 'FINALIZED' && selectedApprovalItem.status !== 'REJECTED' ? (
                    <>
                      <button
                        type="button"
                        disabled={modalActionLoading}
                        onClick={async () => {
                          setModalActionLoading(true);
                          try {
                            await advanceApproval(selectedApprovalItem.id);
                            setSelectedApprovalItem(null);
                          } finally {
                            setModalActionLoading(false);
                          }
                        }}
                        className="rounded-2xl bg-sky-500 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-400 disabled:opacity-60"
                      >
                        {selectedApprovalItem.status === 'PENDING' ? (modalActionLoading ? 'Approving...' : 'Approve') : (modalActionLoading ? 'Finalizing...' : 'Finalize')}
                      </button>
                      <button
                        type="button"
                        disabled={modalActionLoading}
                        onClick={async () => {
                          await rejectApproval(selectedApprovalItem.id);
                        }}
                        className="rounded-2xl bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-400 disabled:opacity-60"
                      >
                        {modalActionLoading ? 'Rejecting...' : 'Reject'}
                      </button>
                    </>
                  ) : (
                      <div className="flex items-center gap-2">
                        <span className={selectedApprovalItem.status === 'REJECTED' ? 'rounded-2xl border border-rose-400/30 bg-rose-400/10 px-4 py-2 text-sm font-semibold text-rose-100' : 'rounded-2xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-2 text-sm font-semibold text-emerald-100'}>{selectedApprovalItem.status === 'REJECTED' ? 'Rejected' : 'Finalized'}</span>
                        {selectedApprovalItem.status === 'REJECTED' ? (
                          <button type="button" onClick={() => setModalEditMode(true)} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-200">Edit</button>
                        ) : null}
                      </div>
                  )}

                  <button type="button" onClick={() => setSelectedApprovalItem(null)} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-200">Close</button>
                </div>
              </div>
            </div>
          </Modal>
        ) : null}

        {activePanelView === 'approvals' && (isPrincipal || isVP) ? (
          <section className="rounded-3xl border border-white/10 bg-white/5 p-5 shadow-lg">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold text-white">{isVP ? 'Approvals queue' : 'Pending approvals'}</h3>
                <p className="text-sm text-slate-300">Approve, finalize, or reject submissions from the queue below.</p>
              </div>

              <div className="grid gap-3 sm:grid-cols-1">
                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">Main perspective</span>
                  <select
                    value={approvalMainFilter}
                    onChange={(event) => setApprovalMainFilter(event.target.value === 'ALL' ? 'ALL' : Number(event.target.value))}
                    className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-2 text-sm text-white outline-none transition focus:border-sky-400"
                  >
                    <option value="ALL">All main perspectives</option>
                    {MAIN_PERSPECTIVES.filter((perspective) => !isVP || allowedPerspectives.includes(perspective.id)).map((perspective) => (
                      <option key={perspective.id} value={perspective.id}>{`${perspective.code} - ${perspective.title}`}</option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">Sub perspective</span>
                  <select
                    value={approvalPerspectiveFilter}
                    onChange={(event) => setApprovalPerspectiveFilter(event.target.value === 'ALL' ? 'ALL' : Number(event.target.value))}
                    className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-2 text-sm text-white outline-none transition focus:border-sky-400"
                  >
                    <option value="ALL">All sub perspectives</option>
                    {approvalSubOptions.map((perspectiveNumber) => {
                      const perspective = getPerspective(perspectiveNumber);
                      return (
                        <option key={perspectiveNumber} value={perspectiveNumber}>
                          {perspective ? `${perspective.code} - ${perspective.title}` : `Perspective ${perspectiveNumber}`}
                        </option>
                      );
                    })}
                  </select>
                </label>
                <div className="text-xs text-slate-400">Status sections shown below: Pending, VP approved, Rejected, Finalized.</div>
              </div>
            </div>

            <div className="grid gap-4">
              {(() => {
                // group items by status
                const grouped: Record<string, typeof approvalQueueItems> = { PENDING: [], VP_APPROVED: [], REJECTED: [], FINALIZED: [] };
                approvalQueueItems.forEach((it) => grouped[it.status] ? grouped[it.status].push(it) : null);

                const renderItem = (item: any) => {
                  // score handling
                  const rawScore = (item as any).score;
                  let scoreDisplay: string | null = null;
                  if (typeof rawScore === 'number') {
                    if (rawScore <= 6) {
                      scoreDisplay = `${rawScore}/6`;
                    } else {
                      const meta = percentageToScore(rawScore);
                      scoreDisplay = `${meta.score}/6 — ${meta.band}`;
                    }
                  } else if ((item as any).completion || (item as any).percentage) {
                    const percent = (item as any).completion || (item as any).percentage || 0;
                    const meta = percentageToScore(percent);
                    scoreDisplay = `${meta.score}/6 — ${meta.band}`;
                  }

                  const approver = (item as any).approved_by || (item as any).evaluator_id || (item as any).evaluator || '—';

                  // derive numeric rating and band for a big visual badge
                  let ratingNumber: number | null = null;
                  let ratingBand: string | null = null;
                  let percentValue: number | null = null;
                  if (typeof rawScore === 'number') {
                    if (rawScore <= 6) {
                      ratingNumber = rawScore;
                      ratingBand = percentageToScore((rawScore / 6) * 100).band;
                      // when rawScore is 1-6, we may not have the original percentage; leave percentValue null
                    } else {
                      const meta = percentageToScore(rawScore);
                      ratingNumber = meta.score;
                      ratingBand = meta.band;
                      percentValue = Math.round(rawScore);
                    }
                  } else if ((item as any).completion || (item as any).percentage) {
                    const percent = (item as any).completion || (item as any).percentage || 0;
                    const meta = percentageToScore(percent);
                    ratingNumber = meta.score;
                    ratingBand = meta.band;
                    percentValue = Math.round(percent);
                  }

                  // determine band color for this item (use percent when available, otherwise derive from ratingNumber)
                  const percentForBand = percentValue != null ? percentValue : (ratingNumber != null ? Math.round((ratingNumber / 6) * 100) : 0);
                  const band = bandForValue(percentForBand);
                  const cardBg = hexToRgba(band.color, 0.06);
                  const cardBorder = hexToRgba(band.color, 0.14);

                  // box colors
                  const boxBg = hexToRgba(band.color, 0.12);
                  const boxBorder = hexToRgba(band.color, 0.3);
                  const rgb = hexToRgb(band.color);
                  const luminance = (0.2126 * (rgb.r / 255) + 0.7152 * (rgb.g / 255) + 0.0722 * (rgb.b / 255));
                  const boxTextColor = luminance < 0.5 ? '#ffffff' : '#0f172a';

                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        if (item.status === 'REJECTED') {
                          setRejectionPopupItem(item);
                          return;
                        }
                        setSelectedApprovalItem(item);
                      }}
                      className="rounded-2xl border border-black/20 dark:border-white/20 bg-black/5 dark:bg-white/5 p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1">
                          <p className="text-xs uppercase tracking-[0.24em] text-black dark:text-white">{item.perspectiveCode || `Perspective ${item.perspective_number}`}</p>
                          <h4 className="mt-1 text-base font-semibold text-black dark:text-white">{item.title || item.perspectiveTitle || 'Untitled'}</h4>
                          {item.perspectiveTitle && item.perspectiveTitle !== item.title ? <p className="text-sm text-black dark:text-white">{item.perspectiveTitle}</p> : null}
                          {item.subPerspectiveTitle ? <p className="text-sm text-black dark:text-white">{item.subPerspectiveTitle}</p> : null}
                          {(item.submitter_name || item.submitter_email || item.submitter_role || item.submitter_id) ? (
                            <div className="mt-2 inline-flex items-center rounded-full border border-sky-400/30 bg-sky-400/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-sky-900 dark:text-sky-100">
                              Submitted by {friendlySubmitterLabel(item.submitter_name, item.submitter_email || null, item.submitter_role || null, item.submitter_id || null)}
                            </div>
                          ) : null}
                          <p className="mt-1 text-[11px] uppercase tracking-[0.18em] text-black/70 dark:text-white/70">
                            Submitted at {formatSafeDateTime(item.created_at)}
                          </p>
                          {item.status === 'REJECTED' && item.rejected_at ? (
                            <p className="mt-1 text-[11px] uppercase tracking-[0.18em] text-rose-700 dark:text-rose-200">
                              Rejected at {formatSafeDateTime(item.rejected_at)}
                            </p>
                          ) : null}
                          {item.status === 'REJECTED' && item.rejection_reason ? (
                            <div className="mt-2">
                              <button
                                type="button"
                                onClick={(e) => { e.preventDefault(); e.stopPropagation(); console.debug('[UI] View rejection clicked', item.id); setRejectionPopupItem(item); }}
                                className="view-rejection-btn rounded-full px-3 py-1 text-xs font-semibold text-rose-100 bg-rose-500/10 border border-rose-400/20 hover:bg-rose-500/12"
                              >
                                View rejection
                              </button>
                            </div>
                          ) : null}
                          <p className="text-sm text-black dark:text-white">{truncatePreview(String(item.description || ''), 20)}</p>
                          {scoreDisplay ? <p className="mt-2 text-sm font-medium text-black dark:text-white">Score: {scoreDisplay}</p> : null}
                          {percentValue != null ? <p className="mt-1 text-sm text-black dark:text-white">Submitted: {percentValue}%</p> : null}
                          <p className="mt-1 text-xs text-black dark:text-white">Approved by: {approver}</p>
                          {/* Inline rejection preview popup when user first clicks a rejected item */}
                          {rejectionPreviewItem?.id === item.id && item.status === 'REJECTED' && item.rejection_reason ? (
                            <div className="mt-3 rounded-2xl border border-rose-400/30 bg-rose-400/8 p-3 text-rose-100">
                              <div className="cursor-pointer text-sm whitespace-pre-wrap">{item.rejection_reason}</div>
                            </div>
                          ) : null}
                        </div>

                        <div className="ml-4 flex flex-col items-center justify-center">
                          <div
                            className="rounded-lg px-4 py-3 text-center w-28 h-20 flex flex-col items-center justify-center"
                            style={{ backgroundColor: boxBg, borderColor: boxBorder, borderStyle: 'solid', borderWidth: 1 }}
                          >
                            <div style={{ color: boxTextColor }} className="text-3xl font-black">{ratingNumber != null ? `${ratingNumber}/6` : '—'}</div>
                              <div className="mt-1 text-sm uppercase tracking-wide" style={{ color: boxTextColor, opacity: 0.92 }}>
                                {ratingBand ? `${ratingBand} ${percentValue != null ? `at ${percentValue}%` : ''}` : (percentValue != null ? `at ${percentValue}%` : <span style={{ backgroundColor: band.color }} className="inline-block w-6 h-1 rounded" />)}
                              </div>
                          </div>

                          <span className={`mt-2 rounded-full px-3 py-1 text-xs uppercase tracking-[0.2em] ${item.status === 'PENDING' ? 'bg-black/10 text-black dark:bg-white/10 dark:text-white' : item.status === 'VP_APPROVED' ? 'bg-amber-200/10 text-amber-100' : item.status === 'REJECTED' ? 'bg-rose-200/10 text-rose-100' : 'bg-emerald-200/10 text-emerald-100'}`}>
                            {item.status}
                          </span>
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-3">
                        {item.status === 'PENDING' ? (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); advanceApproval(item.id); }}
                            className="rounded-2xl bg-amber-500 px-4 py-2 text-sm font-semibold text-black hover:bg-amber-400 dark:bg-amber-400 dark:text-black dark:hover:bg-amber-300"
                          >
                            Approve
                          </button>
                        ) : item.status === 'VP_APPROVED' && isPrincipal ? (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); advanceApproval(item.id); }}
                            className="rounded-2xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 dark:bg-blue-500 dark:text-white dark:hover:bg-blue-400"
                          >
                            Finalize
                          </button>
                        ) : item.status === 'FINALIZED' || item.status === 'REJECTED' ? (
                          <span className={item.status === 'REJECTED' ? 'rounded-2xl border border-rose-400/30 bg-rose-400/10 px-4 py-2 text-sm font-semibold text-rose-100' : 'rounded-2xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-2 text-sm font-semibold text-emerald-100'}>{item.status === 'REJECTED' ? 'Rejected' : 'Finalized'}</span>
                        ) : null}
                      </div>
                    </div>
                  );
                };

                return (
                  <>
                    {['PENDING', 'VP_APPROVED', 'REJECTED', 'FINALIZED'].map((section) => (
                      <div key={section}>
                        <h4 className="text-sm font-semibold text-slate-300 mt-2">{section === 'PENDING' ? 'Pending' : section === 'VP_APPROVED' ? 'VP Approved' : section === 'REJECTED' ? 'Rejected' : 'Finalized'}</h4>
                        <div className="mt-2 space-y-3">
                          {grouped[section].length === 0 ? (
                            <div className="rounded-2xl border border-dashed border-white/10 bg-slate-950/40 p-4 text-sm text-slate-400">No {section.toLowerCase().replace('_', ' ')} items.</div>
                          ) : grouped[section].map((it) => renderItem(it))}
                        </div>
                        <div className="my-4 h-px bg-white/6" />
                      </div>
                    ))}
                  </>
                );
              })()}
            </div>
          </section>
        ) : null}

        {activePanelView === 'assigned' && isPrincipal ? (
          <section className="grid gap-6 xl:grid-cols-[minmax(260px,0.9fr)_minmax(0,1.1fr)]">
            <div className="rounded-3xl border border-white/10 bg-white/5 p-5 shadow-lg">
              <h3 className="text-lg font-semibold text-white">Accounts</h3>
              <p className="mt-1 text-sm text-slate-300">Select a login to assign sidebar items.</p>
              <div className="mt-4 space-y-2">
                {ADMIN_ACCOUNTS.map((account) => {
                  const active = account.email === selectedAccount;
                  return (
                    <button
                      key={account.email}
                      type="button"
                      onClick={() => setSelectedAccount(account.email)}
                      className={`flex w-full flex-col items-start rounded-2xl border px-4 py-3 text-left transition ${active ? 'border-sky-400/60 bg-sky-400/15 text-white' : 'border-white/10 bg-slate-950/50 text-slate-200 hover:border-white/20 hover:bg-white/10'}`}
                    >
                      <span className="font-semibold">{account.email}</span>
                      <span className="text-xs text-slate-300">{account.label} · {account.role}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-white/5 p-5 shadow-lg">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold text-white">Assign sidebar items</h3>
                  <p className="mt-1 text-sm text-slate-300">Tick what this login can see in the sidebar. This is the assignment window for the main principal.</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-slate-950/50 px-4 py-3 text-sm text-slate-200">
                  <div className="text-[11px] uppercase tracking-[0.24em] text-slate-400">Selected</div>
                  <div className="font-semibold">{selectedAccount}</div>
                </div>
              </div>

              {/* Removed password sketch block */}

              <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {SIDEBAR_ITEMS.map((item) => {
                  const checked = selectedAccountItems.includes(item);
                  return (
                    <label key={item} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-slate-950/50 px-4 py-3 text-sm text-slate-100">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleAssignedItem(item)}
                        className="h-4 w-4 rounded border-white/20 bg-transparent text-sky-500"
                      />
                      <span className="font-semibold">{item}</span>
                    </label>
                  );
                })}
              </div>

              <div className="mt-5 rounded-2xl border border-white/10 bg-slate-950/50 p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Assigned preview</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {selectedAccountItems.map((item) => (
                    <span key={item} className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-200">{item}</span>
                  ))}
                </div>
              </div>

              {/* Removed rotate-password form */}
            </div>
          </section>
        ) : null}

        {activePanelView === 'profile' ? (
          <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.8fr)]">
            <form onSubmit={saveProfile} className="rounded-3xl border border-white/10 bg-white/5 p-5 shadow-lg">
              <h3 className="text-lg font-semibold text-white">My profile</h3>
              <p className="mt-1 text-sm text-slate-300">Change your display name and account password here.</p>

              <div className="mt-4 grid gap-4">
                <label className="block">
                  <span className="text-sm font-semibold text-white">Display name</span>
                  <input
                    value={profileName}
                    onChange={(event) => setProfileName(event.target.value)}
                    type="text"
                    className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-sm text-white outline-none transition focus:border-sky-400"
                    placeholder="Your name"
                  />
                </label>

                {/* Change password for current user */}
                <div className="mt-4 space-y-3">
                  <p className="text-sm text-slate-300">Change your account password.</p>
                  <label className="block relative">
                    <span className="text-sm font-semibold text-white">New password</span>
                    <input
                      value={profileNewPassword}
                      onChange={(e) => setProfileNewPassword(e.target.value)}
                      type={showProfileNewPassword ? 'text' : 'password'}
                      className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 pr-12 text-sm text-white outline-none transition focus:border-sky-400"
                      placeholder="Enter a new password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowProfileNewPassword((s) => !s)}
                      className="absolute right-3 top-[46px] p-1 text-slate-300"
                      aria-label={showProfileNewPassword ? 'Hide password' : 'Show password'}
                    >
                      {showProfileNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </label>
                  <label className="block relative">
                    <span className="text-sm font-semibold text-white">Confirm password</span>
                    <input
                      value={profileNewPasswordConfirm}
                      onChange={(e) => setProfileNewPasswordConfirm(e.target.value)}
                      type={showProfileNewPasswordConfirm ? 'text' : 'password'}
                      className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 pr-12 text-sm text-white outline-none transition focus:border-sky-400"
                      placeholder="Repeat the new password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowProfileNewPasswordConfirm((s) => !s)}
                      className="absolute right-3 top-[46px] p-1 text-slate-300"
                      aria-label={showProfileNewPasswordConfirm ? 'Hide password' : 'Show password'}
                    >
                      {showProfileNewPasswordConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </label>

                  {profilePasswordNotice ? <p className="rounded-2xl border border-sky-400/30 bg-sky-400/10 p-3 text-sm text-sky-100">{profilePasswordNotice}</p> : null}

                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={changeMyPassword}
                      disabled={profilePasswordSaving}
                      className="rounded-2xl bg-sky-500 px-4 py-3 text-sm font-semibold text-white hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {profilePasswordSaving ? 'Saving...' : 'Change password'}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setProfileNewPassword(''); setProfileNewPasswordConfirm(''); setProfilePasswordNotice(null); }}
                      className="rounded-2xl border border-white/10 px-4 py-3 text-sm font-semibold text-white hover:border-white/20"
                    >
                      Cancel
                    </button>
                  </div>
                </div>

                {profileNotice ? <p className="rounded-2xl border border-sky-400/30 bg-sky-400/10 p-3 text-sm text-sky-100">{profileNotice}</p> : null}

                <button
                  type="submit"
                  disabled={profileSaving}
                  className="mt-3 rounded-2xl bg-sky-500 px-4 py-3 text-sm font-semibold text-white hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {profileSaving ? 'Saving...' : 'Save profile'}
                </button>
              </div>
            </form>

            <div className="rounded-3xl border border-white/10 bg-white/5 p-5 shadow-lg">
              <h3 className="text-lg font-semibold text-white">Current account</h3>
              <div className="mt-4 space-y-3 text-sm text-slate-200">
                <div><span className="text-slate-400">Email:</span> {userEmail || 'Loading...'}</div>
                <div><span className="text-slate-400">Name:</span> {profileName || 'Not set'}</div>
                <div><span className="text-slate-400">Role:</span> {getRoleSummary(roles)}</div>
              </div>
            </div>
          </section>
        ) : null}
      </main>
    </div>
  );
}
