import { Injectable, Logger } from '@nestjs/common';
import { cairoDay } from '../reports/day.js';
import { CareClient, type MealRow, type NapRow } from './care.client.js';

export interface MealLine {
  mealType: string;
  food: string;
  amount: string;
  eatenAt: string;
}
export interface NapLine {
  startedAt: string;
  /** null while the child is still asleep. */
  endedAt: string | null;
  /** null while the child is still asleep. */
  minutes: number | null;
  quality: string | null;
}

/** What the child ate and how they slept that day, from Ali's meals-service and naps-service. */
export interface MealsAndNaps {
  /** null when meals-service did not answer: the report is shown without it. */
  meals: MealLine[] | null;
  /** null when naps-service did not answer. */
  naps: NapLine[] | null;
  /** Minutes slept in finished naps; null when naps-service did not answer. */
  sleptMinutes: number | null;
}

/** Looks up one child's day. */
export type DayLookup = (childId: string, day: string) => MealsAndNaps;

// Puts meals and naps next to the daily report. Unlike children-service, these services are an extra:
// when one is down or refuses, the report still opens and that part is null ("not available right now").
// That is "fail soft", on purpose: without children-service we cannot know whose child it is, so that
// one fails closed; without meals-service we only miss a line of extra detail.
@Injectable()
export class DaySummaryService {
  private readonly logger = new Logger('DaySummary');

  constructor(private readonly care: CareClient) {}

  /** One day of a class (staff): one call to each service for the whole nursery's day. */
  async forDay(day: string, authorization?: string): Promise<DayLookup> {
    const [meals, naps] = await Promise.all([
      this.soft('meals-service', () => this.care.mealsOn(day, authorization)),
      this.soft('naps-service', () => this.care.napsOn(day, authorization)),
    ]);
    return lookup(meals, naps);
  }

  /** Some children over several days (a parent's page): one call to each service per child. */
  async forChildren(childIds: string[], authorization?: string): Promise<DayLookup> {
    const perChild = await Promise.all(
      childIds.map((id) =>
        Promise.all([
          this.soft('meals-service', () => this.care.mealsOf(id, authorization)),
          this.soft('naps-service', () => this.care.napsOf(id, authorization)),
        ]),
      ),
    );
    // If a service failed for any child, show that part as unavailable for all of them.
    const meals = perChild.some(([m]) => m === null) ? null : perChild.flatMap(([m]) => m ?? []);
    const naps = perChild.some(([, n]) => n === null) ? null : perChild.flatMap(([, n]) => n ?? []);
    return lookup(meals, naps);
  }

  private async soft<T>(service: string, load: () => Promise<T>): Promise<T | null> {
    try {
      return await load();
    } catch (err) {
      this.logger.warn(`${service} left out of the daily report: ${(err as Error).message}`);
      return null;
    }
  }
}

// Groups the rows by child and by the day in Cairo time, like the reports themselves.
function lookup(meals: MealRow[] | null, naps: NapRow[] | null): DayLookup {
  const mealsBy = group(meals?.filter((m) => !m.deletedAt) ?? [], (m) => m.childId, (m) => m.eatenAt);
  const napsBy = group(naps?.filter((n) => !n.deletedAt) ?? [], (n) => n.childId, (n) => n.startedAt);
  return (childId, day) => {
    const key = `${childId}|${day}`;
    const dayMeals = meals ? (mealsBy.get(key) ?? []).map(toMealLine).sort(byTime('eatenAt')) : null;
    const dayNaps = naps ? (napsBy.get(key) ?? []).map(toNapLine).sort(byTime('startedAt')) : null;
    return {
      meals: dayMeals,
      naps: dayNaps,
      sleptMinutes: dayNaps ? dayNaps.reduce((sum, n) => sum + (n.minutes ?? 0), 0) : null,
    };
  };
}

function group<T>(rows: T[], childOf: (row: T) => string, timeOf: (row: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const key = `${childOf(row)}|${cairoDay(new Date(timeOf(row)))}`;
    map.set(key, [...(map.get(key) ?? []), row]);
  }
  return map;
}

const toMealLine = (m: MealRow): MealLine => ({ mealType: m.mealType, food: m.food, amount: m.amount, eatenAt: m.eatenAt });

function toNapLine(n: NapRow): NapLine {
  const minutes = n.endedAt ? Math.max(0, Math.round((Date.parse(n.endedAt) - Date.parse(n.startedAt)) / 60_000)) : null;
  return { startedAt: n.startedAt, endedAt: n.endedAt, minutes, quality: n.quality };
}

const byTime =
  <K extends string>(key: K) =>
  (a: Record<K, string>, b: Record<K, string>) =>
    Date.parse(a[key]) - Date.parse(b[key]);
