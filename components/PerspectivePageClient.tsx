"use client";
import React, { useEffect, useState } from 'react';
import Hero from './Hero';
import PerspectiveDetailClient from './PerspectiveDetailClient';
import { getPerspective, getChildren, getTopLevelParent } from './MockData';
import coCurricularImage from '../scr/perspective image/main 8/co curricular activities.jpeg';
import formalCurricularImage from '../scr/perspective image/main 8/fomal curicular management.jpg';
import leadershipImage from '../scr/perspective image/main 8/leadership and management.png';
import physicalResourceImage from '../scr/perspective image/main 8/physical resource management.jpg';
import schoolAndCommunityImage from '../scr/perspective image/main 8/school and community.jpg';
import stdAchievementsImage from '../scr/perspective image/main 8/std achievements.jpeg';
import studentWelfareImage from '../scr/perspective image/main 8/student welfare.jpg';
import teachingLearningImage from '../scr/perspective image/main 8/Teaching Learning and its Evaluation.jpg';
import PerspectiveCard from './PerspectiveCard';
import SectionMetricsPanel from './SectionMetricsPanel';

import type { StaticImageData } from 'next/image';

const main8Map: Record<number, string | StaticImageData> = {
  1: stdAchievementsImage,
  13: teachingLearningImage,
  27: formalCurricularImage,
  36: coCurricularImage,
  43: studentWelfareImage,
  53: leadershipImage,
  63: physicalResourceImage,
  72: schoolAndCommunityImage,
};

export default function PerspectivePageClient({ id, schoolSlug }: { id: number; schoolSlug: string }) {
  const p = getPerspective(id) || { id, title: `Perspective ${id}`, image: `/persp-${id}.jpg`, code: '' };

  const topLevelParent = getTopLevelParent(id);
  const heroImage = (topLevelParent && main8Map[topLevelParent.id]) || p.image;
  const showSectionMetrics = Boolean(topLevelParent && main8Map[topLevelParent.id]);

  const [transitionImage, setTransitionImage] = useState<string | null>(null);
  const [animate, setAnimate] = useState(false);

  useEffect(() => {
    try {
      const img = sessionStorage.getItem('transitionImage');
      if (img) {
        requestAnimationFrame(() => {
          setTransitionImage(img);
          setAnimate(true);
          setTimeout(() => {
            setAnimate(false);
            setTransitionImage(null);
            sessionStorage.removeItem('transitionImage');
            sessionStorage.removeItem('transitionTitle');
          }, 700);
        });
      }
    } catch {}
  }, []);

  return (
    <main className="min-h-screen p-8 space-y-6">
      <div className="relative max-w-6xl mx-auto space-y-6">
        <div className="flex items-start justify-between">
          <div className="flex-1 w-full min-w-0">
            <Hero title={p.title} subtitle={`Perspective ${id}`} image={heroImage} />
          </div>
        </div>

        {transitionImage && (
          <img
            src={transitionImage}
            alt={p.title}
            aria-hidden
            className={`pointer-events-none absolute left-0 right-0 mx-auto top-0 h-64 w-full object-cover rounded-2xl transition-transform duration-700 ${animate ? 'scale-100 opacity-0' : 'scale-110 opacity-100'}`}
            style={{ transformOrigin: 'center' }}
          />
        )}

      <section className="max-w-6xl mx-auto">
        <div className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-lg">
          {/* If this perspective has children, show them as cards similar to the main landing */}
          {getChildren(id).length > 0 ? (
            <div>
              {showSectionMetrics && (
                <div className="mb-6">
                  <SectionMetricsPanel perspectiveId={id} schoolSlug={schoolSlug} />
                </div>
              )}

              <p className="text-sm mb-4" style={{ color: 'var(--muted)' }}>Sub-perspectives</p>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                {getChildren(id).map((c) => {
                  // Use the top-level parent to determine the image
                  const cTopLevelParent = getTopLevelParent(c.id);
                  let image: string | StaticImageData = (c.image as string | StaticImageData) || `/persp-${c.id}.jpg`;
                  if (cTopLevelParent && main8Map[cTopLevelParent.id]) {
                    image = main8Map[cTopLevelParent.id];
                  }

                  const href = `/${schoolSlug}/perspective/${c.id}`;
                  return <PerspectiveCard key={c.id} id={c.id} title={c.title} image={image} progress={c.progress} href={href} code={String(c.code)} />
                })}
              </div>
            </div>
          ) : (
            <PerspectiveDetailClient perspectiveId={id} schoolSlug={schoolSlug} />
          )}
        </div>
      </section>
      </div>
    </main>
  );
}
