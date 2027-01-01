import Guide from '@/app/components/guide/guide';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Guía de la casa | Casa Atlante', robots: { index: false, follow: false } };

export default function GuidePage() {
  return <Guide locale="es" />;
}
