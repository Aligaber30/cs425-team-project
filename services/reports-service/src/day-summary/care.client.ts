import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getJson } from '../clients/service-request.js';

// The fields reports-service reads from Ali's services. Meals and naps live there, never here.
export interface MealRow {
  childId: string;
  mealType: string;
  food: string;
  amount: string;
  eatenAt: string;
  deletedAt?: string | null;
}
export interface NapRow {
  childId: string;
  startedAt: string;
  endedAt: string | null;
  quality: string | null;
  deletedAt?: string | null;
}

// A short wait: meals and naps are an extra in the report, so a slow service must not hold the page up.
const DEFAULT_TIMEOUT_MS = 3000;

// Integration with Ali's meals-service and naps-service. The caller's own token is passed on, so
// they apply their own rules: staff may read the whole nursery's day, a parent only their own child.
@Injectable()
export class CareClient {
  private readonly mealsUrl: string;
  private readonly napsUrl: string;
  private readonly mealsTimeoutMs: number;
  private readonly napsTimeoutMs: number;

  constructor(config: ConfigService) {
    this.mealsUrl = (config.get<string>('MEALS_SERVICE_URL') ?? 'http://localhost:4005').replace(/\/+$/, '');
    this.napsUrl = (config.get<string>('NAPS_SERVICE_URL') ?? 'http://localhost:4006').replace(/\/+$/, '');
    this.mealsTimeoutMs = Number(config.get('MEALS_SERVICE_TIMEOUT_MS')) || DEFAULT_TIMEOUT_MS;
    this.napsTimeoutMs = Number(config.get('NAPS_SERVICE_TIMEOUT_MS')) || DEFAULT_TIMEOUT_MS;
  }

  /** Every meal of the nursery on one day (staff only): one call for a whole class. */
  mealsOn(day: string, authorization?: string): Promise<MealRow[]> {
    return this.meals(`/meals?date=${encodeURIComponent(day)}`, authorization);
  }

  /** Every nap of the nursery on one day (staff only). */
  napsOn(day: string, authorization?: string): Promise<NapRow[]> {
    return this.naps(`/naps?date=${encodeURIComponent(day)}`, authorization);
  }

  /** All meals of one child (a parent only for their own child). */
  mealsOf(childId: string, authorization?: string): Promise<MealRow[]> {
    return this.meals(`/meals/child/${encodeURIComponent(childId)}`, authorization);
  }

  /** All naps of one child. */
  napsOf(childId: string, authorization?: string): Promise<NapRow[]> {
    return this.naps(`/naps/child/${encodeURIComponent(childId)}`, authorization);
  }

  private meals(path: string, authorization?: string): Promise<MealRow[]> {
    return getJson<MealRow[]>({
      service: 'meals-service',
      url: `${this.mealsUrl}${path}`,
      authorization,
      timeoutMs: this.mealsTimeoutMs,
      notFound: 'No meals found',
    });
  }

  private naps(path: string, authorization?: string): Promise<NapRow[]> {
    return getJson<NapRow[]>({
      service: 'naps-service',
      url: `${this.napsUrl}${path}`,
      authorization,
      timeoutMs: this.napsTimeoutMs,
      notFound: 'No naps found',
    });
  }
}
