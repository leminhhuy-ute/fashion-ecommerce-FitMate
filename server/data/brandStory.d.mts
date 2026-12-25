export interface Bilingual {
  vi: string;
  en: string;
}

export interface Milestone {
  id: string;
  year: number;
  month: number;
  title: Bilingual;
  body: Bilingual;
  survey?: { asked: number; unworn: number };
}

export interface FittingPerson {
  id: string;
  name: string;
  heightCm: number;
  job: Bilingual;
  body: Bilingual;
  /** Ids of the products the person is drawn in. */
  wears: string[];
}

export interface TeamMember {
  id: string;
  name: string;
  role: Bilingual;
  size: string;
  madeOf: Bilingual;
  care: Bilingual;
}

interface TitledText {
  id: string;
  title: Bilingual;
  body: Bilingual;
}

export const brandStory: {
  founded: { year: number; month: number; city: Bilingual };
  intro: { title: Bilingual; body: Bilingual };
  firstShirt: { product: string; shirt: { shoulder: number; sleeve: number }; wearer: { shoulder: number; sleeve: number } };
  milestones: Milestone[];
  lines: Array<{ brand: string; name: string; body: Bilingual }>;
  fitClub: { spendPerPoint: number; vouchers: Array<{ points: number; value: number }> };
  growth: {
    title: Bilingual;
    body: Bilingual;
    years: Array<{ year: number; size: string; people: number; designs: number; orders: number; swaps: number }>;
  };
  making: { title: Bilingual; steps: TitledText[] };
  fittingTeam: { title: Bilingual; body: Bilingual; people: FittingPerson[] };
  rules: { title: Bilingual; body: Bilingual; items: TitledText[] };
  team: { title: Bilingual; body: Bilingual; people: TeamMember[] };
  next: { year: number; title: Bilingual; body: Bilingual };
};
