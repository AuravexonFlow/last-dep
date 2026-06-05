"use client";

import Link from 'next/link';
import { BookCopy, Bell, Sun, Moon } from 'lucide-react';
import { usePathname } from 'next/navigation';
import React from 'react';
import ThemeToggle from './ThemeToggle';
import LanguageToggle from './LanguageToggle';
import { useI18n } from './LanguageProvider';
import { mockPerspectives } from './MockData';

// Mock data for now - this will be fetched dynamically later
const MOCK_SCHOOL_NAME = "Ginthota MV";

const hierarchyMap: Record<string, string> = {
    "1": "Student Achievement",
    "1.1": "Primary Section",
    "1.1.1": "Reaching Curriculum Goals - Primary",
    "1.1.1.1": "Percentage of students reaching the 40 relevant competencies for Key Stage 1",
    "1.1.1.2": "Percentage of students reaching the 52 relevant competencies for Key Stage 2",
    "1.1.1.3": "Percentage of students reaching the 55 relevant competencies for Key Stage 3",
    "1.1.2": "Achieving National Level Exam Results",
    "1.1.2.1": "Percentage of students scoring over 70 marks in the Grade 5 Scholarship Examination",
    "1.2": "Secondary Section",
    "1.2.1": "Achieving National Level Exam Results",
    "1.2.1.1": "Percentage qualifying for A/L from G.C.E. O/L Examination",
    "1.2.1.2": "Percentage qualifying for University Entrance in A/L - Arts Stream",
    "1.2.1.3": "Percentage qualifying for University Entrance in A/L - Commerce Stream",
    "1.2.1.4": "Percentage qualifying for University Entrance in A/L - Science Stream",
    "1.2.1.5": "Percentage qualifying for University Entrance in A/L - Maths Stream",
    "1.2.1.6": "Percentage qualifying for University Entrance in A/L - Technology Stream",
    "1.2.2": "Evaluating Progress of Term Test Marks",
    "1.2.2.1": "Mother Tongue",
    "1.2.2.2": "Mathematics",
    "1.2.2.3": "Science",
    "1.2.2.4": "English",
    "1.2.2.5": "History",
    "1.2.2.6": "Religion",
    "1.2.2.7": "Other Subjects Grades 6-9",
    "1.2.2.8": "Aesthetic Subjects",
    "1.2.2.9": "Group 1 Subjects",
    "1.2.2.10": "Group 3 Subjects",
    "1.2.2.11": "Arts Stream G12-13",
    "1.2.2.12": "Commerce Stream G12-13",
    "1.2.2.13": "Science Stream G12-13",
    "1.2.2.14": "Maths Stream G12-13",
    "1.2.2.15": "Technology Stream G12-13",
    "1.2.3": "Evaluating Progress of School Based Assessments (SBA)",
    "1.2.3.1": "Grades 6-9",
    "1.2.3.2": "Grades 10-11",
    "1.2.3.3": "Grades 12-13",
    "1.2.4": "Analyzing Achievement Levels",
    "1.2.4.1": "Analyzing and keeping records of SBA for Grades 6-9",
    "1.2.4.2": "Analyzing and keeping records of SBA for Grades 10-11",
    "1.2.4.3": "Analyzing and keeping records of SBA for Grades 12-13",
    "1.2.4.4": "Term test marks entered and certified by Principal for all classes",
    "1.2.4.5": "Analyzing term test marks and feedback programs for Grades 6-9",
    "1.2.4.6": "Analyzing term test marks and feedback programs for Grades 10-11",
    "1.2.4.7": "Analyzing term test marks and feedback programs for Grades 12-13",
};

const Breadcrumbs = () => {
    const pathname = usePathname();
    if (!pathname) return null;

    const originalParts = pathname.split('/').filter(part => part);

    const crumbs = originalParts.map((part, index) => {
      const href = '/' + originalParts.slice(0, index + 1).join('/');
      const isLastItem = index === originalParts.length - 1;
        
        if (part === 'perspective' || index === 0) {
            return null; // Skip rendering "perspective" crumb and the school slug crumb (since it's in the header)
        }

        // Simple title case for display
        let text = part.replace(/-/g, ' ');

        // Check map first for hierarchy titles
        if (hierarchyMap[part]) {
            text = hierarchyMap[part];
        } else if (index > 0 && (originalParts[index - 1] === 'perspective' || originalParts[index - 1] === 'evaluate')) {
            // Map perspective IDs/Codes to their titles
            const idNum = parseInt(part, 10);
            const p = mockPerspectives.find(p => p.id === idNum || p.code === part);
            if (p) {
                text = p.title;
            }
        }

        return { href, text, isLast: isLastItem };
    }).filter(Boolean); // Remove null elements

    return (
        <nav className="hidden md:flex items-center">
            {crumbs.map((crumb, idx) => {
                const isFinalCrumb = idx === crumbs.length - 1;
                return (
                    <React.Fragment key={crumb!.href}>
                        <Link href={crumb!.href} className={`text-sm font-medium`} style={{ color: isFinalCrumb ? 'var(--foreground)' : 'var(--muted)' }}>
                            <span style={{textTransform: 'capitalize'}}>{crumb!.text}</span>
                        </Link>
                        {!isFinalCrumb && <span className="mx-2" style={{ color: 'var(--muted)' }}>/</span>}
                    </React.Fragment>
                );
            })}
        </nav>
    );
}


export default function Navbar({ schoolSlug }: { schoolSlug: string }) {
  
  // In a real app, you'd fetch this name based on the slug
  const schoolName = MOCK_SCHOOL_NAME;

  const { t } = useI18n();

  return (
    <header className="sticky top-0 z-50 w-full border-b backdrop-blur-lg" style={{ borderColor: 'var(--nav-border)', backgroundColor: 'var(--nav-bg)' }}>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
        {/* Left Side: Logo and School Name */}
        <div className="flex items-center gap-4">
          <Link href="/" className="flex items-center gap-2" style={{ color: 'var(--accent)' }}>
            <BookCopy className="h-6 w-6" />
            <span className="text-lg font-bold tracking-tight" style={{ color: 'var(--foreground)' }}>{t('eduscore')}</span>
          </Link>
          <span className="hidden sm:block h-6 w-px" style={{ backgroundColor: 'var(--nav-border)' }}></span>
          <Link href={`/${schoolSlug}`} className="hidden sm:block text-sm font-semibold hover:opacity-80" style={{ color: 'var(--card-text)' }}>
            {schoolName}
          </Link>
        </div>

        {/* Center: Breadcrumbs */}
        <div className="flex-1 flex justify-center px-4">
            <Breadcrumbs />
        </div>

        {/* Right Side: Controls */}
        <div className="flex items-center gap-4">
          <ThemeToggle />
          <LanguageToggle />
          <button className="relative rounded-full p-2 hover:opacity-80" style={{ color: 'var(--muted)' }}>
            <Bell className="h-5 w-5" />
            {/* Notification dot */}
            <span
              className="absolute top-2 right-2 block h-2 w-2 rounded-full bg-sky-400 ring-2"
              style={{ ['--tw-ring-color' as unknown as string]: 'var(--background)' } as React.CSSProperties}
            ></span>
          </button>
          <span className="h-6 w-px" style={{ backgroundColor: 'var(--nav-border)' }}></span>
          {/* This would be a user avatar or a login button */}
          <Link href={`/${schoolSlug}/admin-login`} className="rounded-full px-3 py-1.5 text-sm font-semibold hover:opacity-80" style={{ backgroundColor: 'var(--nav-btn-bg)', color: 'var(--foreground)' }}>
            {t('adminLogin')}
          </Link>
        </div>
      </div>
    </header>
  );
}
