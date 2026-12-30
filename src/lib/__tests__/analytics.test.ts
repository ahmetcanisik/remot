import { describe, expect, it } from "vitest";
import { convertCurrency } from "../fx";
import { computeOverviewMetrics } from "../analytics";
import { buildPayoutCalendar, computeMonthForecast } from "../forecast";
import type { Project, WorkEntry } from "../../types";

const RATES = { USD: 1, EUR: 0.9, GBP: 0.8, TRY: 36 };

const usdProject: Project = {
  id: "p-usd",
  name: "Outlier",
  platform: "Outlier",
  sector: "AI Training",
  billingType: "hourly",
  defaultRate: 40,
  feePercent: 0,
  payoutCycle: "weekly",
  color: "lavender",
  currency: "USD",
  status: "active",
  createdAt: "2026-12-01T00:00:00Z",
};

const eurProject: Project = {
  id: "p-eur",
  name: "EU Client",
  platform: "Direct Client",
  sector: "Development",
  billingType: "project",
  defaultRate: 90,
  feePercent: 0,
  payoutCycle: "monthly",
  color: "lime",
  currency: "EUR",
  status: "active",
  createdAt: "2026-12-01T00:00:00Z",
};

describe("FX & Analytics", () => {
  it("converts EUR to USD accurately using base rates", () => {
    expect(convertCurrency(90, "EUR", "USD", RATES)).toBe(100);
    expect(convertCurrency(100, "USD", "TRY", RATES)).toBe(3600);
    expect(convertCurrency(50, "USD", "USD", RATES)).toBe(50);
  });

  it("aggregates mixed-currency projects into workspace currency", () => {
    const today = new Date().toISOString().slice(0, 10);
    const entries: WorkEntry[] = [
      {
        id: "e1",
        projectId: "p-usd",
        title: "USD Task",
        date: today,
        hours: 2,
        quantity: 1,
        rate: 50,
        grossAmount: 100,
        feeAmount: 0,
        netAmount: 100,
        status: "pending_payout",
        createdAt: `${today}T10:00:00Z`,
      },
      {
        id: "e2",
        projectId: "p-eur",
        title: "EUR Milestone",
        date: today,
        hours: 2,
        quantity: 1,
        rate: 90,
        grossAmount: 90,
        feeAmount: 0,
        netAmount: 90,
        status: "pending_payout",
        createdAt: `${today}T11:00:00Z`,
      },
    ];

    const metrics = computeOverviewMetrics(entries, [usdProject, eurProject], "month", 1000, "USD", RATES);
    expect(metrics.totalEarnings).toBe(200);
    expect(metrics.totalHours).toBe(4);
    expect(metrics.effectiveRate).toBe(50);
  });

  it("computes end-of-month forecast and payout calendar", () => {
    const fixedNow = new Date(2026, 11, 15, 12, 0, 0); // Dec 15 (15/31)
    const entries: WorkEntry[] = [
      {
        id: "e1",
        projectId: "p-usd",
        title: "Sprint 1",
        date: "2026-12-10",
        hours: 10,
        quantity: 1,
        rate: 150,
        grossAmount: 1500,
        feeAmount: 0,
        netAmount: 1500,
        status: "pending_payout",
        createdAt: "2026-12-10T10:00:00Z",
      },
    ];

    const forecast = computeMonthForecast(entries, [usdProject], 3000, "USD", RATES, fixedNow);
    expect(forecast.daysElapsed).toBe(15);
    expect(forecast.dailyAverage).toBe(100);
    expect(forecast.projectedMonthEnd).toBe(3100);
    expect(forecast.status).toBe("on_track");

    const schedule = buildPayoutCalendar(entries, [usdProject], "USD", RATES, fixedNow);
    expect(schedule).toHaveLength(1);
    expect(schedule[0].expectedDate).toBe("2026-12-18"); // Next Friday from Dec 15
    expect(schedule[0].totalAmount).toBe(1500);
  });
});
