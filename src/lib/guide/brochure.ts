import 'server-only';
import type { AppLocale } from '@/i18n/routing';
import { getSupabaseAdmin } from '@/lib/supabase';

type Topic = {
  id: string;
  title: string;
  paragraphs: string[];
  steps?: string[];
  warning?: string;
  caption?: string;
};

export type Brochure = {
  title: string;
  intro: string;
  phone: string;
  email: string;
  network: string;
  password: string;
  licence: string;
  chapters: { id: string; title: string; topics: Topic[] }[];
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;
const isId = (value: unknown) => isText(value) && /^[a-z][a-z0-9-]{0,40}$/.test(value);

function isTopic(value: unknown): value is Topic {
  return isRecord(value) && isId(value.id) && isText(value.title) &&
    Array.isArray(value.paragraphs) && value.paragraphs.length > 0 && value.paragraphs.every(isText) &&
    (value.steps === undefined || (Array.isArray(value.steps) && value.steps.every(isText))) &&
    (value.warning === undefined || isText(value.warning)) &&
    (value.caption === undefined || isText(value.caption));
}

function isBrochure(value: unknown): value is Brochure {
  return isRecord(value) && isText(value.title) && isText(value.intro) &&
    isText(value.phone) && /^\+[1-9]\d{6,14}$/.test(value.phone) &&
    isText(value.email) && /^[\w.+-]+@[\w.-]+\.[a-z]+$/i.test(value.email) &&
    isText(value.network) && isText(value.password) && isText(value.licence) &&
    Array.isArray(value.chapters) && value.chapters.length > 0 &&
    value.chapters.every(chapter =>
      isRecord(chapter) && isId(chapter.id) && isText(chapter.title) &&
      Array.isArray(chapter.topics) && chapter.topics.length > 0 && chapter.topics.every(isTopic)
    );
}

// Call only after readAccess(). Keep the brochure out of the public repository and locale bundles.
export async function readBrochure(locale: AppLocale): Promise<Brochure | null> {
  try {
    const { data, error } = await getSupabaseAdmin().storage.from('house-guide').download(`v1/${locale}.json`);
    if (error || data.size > 128_000) throw new Error();
    const content: unknown = JSON.parse(await data.text());
    if (isBrochure(content)) return content;
    console.error('Invalid house guide content', locale);
  } catch {
    console.error('Could not load house guide', locale);
  }
  return null;
}

export const guideImages = {
  cover: { width: 270, height: 450 },
  parking: { width: 1350, height: 1134 },
  julio: { width: 1790, height: 1190 },
  atlante: { width: 1934, height: 1448 }
};

export function isGuideImage(name: string): name is keyof typeof guideImages {
  return Object.hasOwn(guideImages, name);
}
