import type { Metadata } from 'next';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { Hero } from '@/components/Hero';
import { HowItWorks } from '@/components/HowItWorks';
import { JsonLd } from '@/components/JsonLd';
import { Manifesto } from '@/components/Manifesto';
import { ObjectsGrid } from '@/components/ObjectsGrid';
import { Statements } from '@/components/Statements';
import { getManifesto, getSiteData, getStatements } from '@/lib/data';
import { openedObjects } from '@/lib/public-objects';
import { siteLd } from '@/lib/structured-data';

export const metadata: Metadata = { alternates: { canonical: '/' } };

export default async function Home() {
  const [site, statements, manifesto] = await Promise.all([
    getSiteData(),
    getStatements(),
    getManifesto(),
  ]);

  return (
    <>
      <JsonLd data={siteLd(site.settings, openedObjects(site.artifacts, site.renderedAt, site.settings))} />
      <Header />
      <main>
        <Hero settings={site.settings} renderedAt={site.renderedAt} />
        <Statements statements={statements} />
        <HowItWorks />
        <ObjectsGrid
          artifacts={site.artifacts}
          settings={site.settings}
          renderedAt={site.renderedAt}
        />
        <Manifesto manifesto={manifesto} />
      </main>
      <Footer settings={site.settings} />
    </>
  );
}
