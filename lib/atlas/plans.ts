import { z } from 'zod';
import { byCode } from './model';

// ZZ is reserved for the shared planner. It is not a country in the atlas.
// Draft and public revisions are written together by save_atlas_chapter.
export const PLAN_KEY = 'ZZ';
export const localPlanKey = 'atlas-local-planner-v1';
// İki liste: "trip" sıradaki yolculuklar (Coming up), "wish" yakında görmek istediklerim (Wish to see soon).
// Eski kayıtlarda alan yoktur; hepsi sıradaki yolculuk sayılır.
export const planLists = ['trip', 'wish'] as const;
export type PlanList = (typeof planLists)[number];
const entry = z.object({
  cc: z
    .string()
    .regex(/^[A-Z]{2}$/)
    .refine((cc) => cc !== PLAN_KEY && !!byCode[cc]),
  city: z.string().trim().max(96),
  month: z.string().regex(/^(?:[1-9]\d{3}-(?:0[1-9]|1[0-2]))?$/),
  note: z.string().trim().max(400),
  share: z.boolean(),
  list: z.enum(planLists).default('trip'),
});
export const planChange = z.object({
  kind: z.literal('plans'),
  rev: z.number().int().nonnegative().safe(),
  entries: z.array(entry).max(100),
});
export type Plan = z.infer<typeof entry>;
export type PublicPlan = Omit<Plan, 'share'>;
// ISO months sort lexically. Stable ties preserve the editor's order for trips in the same month.
export function calendarOrder<T extends PublicPlan>(entries: readonly T[]): T[] {
  return [...entries].sort((a, b) => (a.month || '9999-13').localeCompare(b.month || '9999-13'));
}
export function sharedPlans(entries: Plan[]): PublicPlan[] {
  return calendarOrder(entries.filter((p) => p.share)).map(({ cc, city, month, note, list }) => ({
    cc,
    city,
    month,
    note,
    list,
  }));
}
export const publishedPlans = z.array(entry.omit({ share: true })).max(100);
