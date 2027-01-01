import dynamic from 'next/dynamic';
import { reviewedAt } from '../../../lib/centralTexasDataCenters';

const reviewedMonth = new Intl.DateTimeFormat('en-US', {
  month: 'long', year: 'numeric', timeZone: 'UTC',
}).format(new Date(`${reviewedAt}T12:00:00Z`));

// Use dynamic import with SSR disabled for the component that uses client-side libraries
const DashboardWithNoSSR = dynamic(
  () => import('../../../src/components/mini-apps/central-texas-data-centers-dashboard/DashboardWrapper'),
  { ssr: false }
);

export default function CentralTexasDataCentersPage() {
  return <DashboardWithNoSSR />;
}

// Add metadata for better SEO
export const metadata = {
  title: 'Central Texas Data Centers Dashboard | Market & Projects',
  description: `Explore sourced Austin–San Antonio data center market figures and project updates across Central Texas. Research reviewed ${reviewedMonth}; original reporting periods remain visible.`,
  alternates: { canonical: '/apps/central-texas-data-centers' },
  keywords: ['Central Texas data centers', 'Austin data centers', 'San Antonio data centers', 'Waco data centers', 'data center market analysis', 'Texas infrastructure', 'data center growth'],
  openGraph: {
    title: 'Central Texas Data Centers Dashboard | Texas AI Consulting',
    description: `Dated market fundamentals, an interactive project explorer, and operator sources for Central Texas data centers. Research reviewed ${reviewedMonth}.`,
    url: 'https://texasaiconsulting.com/apps/central-texas-data-centers',
    type: 'website',
    images: [
      {
        url: '/img/Texas-AI-Consulting-ST-Logo-ICON.png',
        width: 1200,
        height: 630,
        alt: 'Central Texas Data Centers Dashboard',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Central Texas Data Centers Dashboard | Texas AI Consulting',
    description: 'Sourced market data and project updates for Austin, San Antonio, Temple, Waco, and the wider Central Texas corridor.',
    images: ['/img/Texas-AI-Consulting-ST-Logo-ICON.png'],
  },
};
