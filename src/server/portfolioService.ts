import { z } from "zod";
import { assumptionOverridesSchema, resolveAssumptions, type AssumptionOverrides, type Assumptions } from "@/domain/assumptions";
import { buildingInputSchema, resolveBuildingInput } from "@/domain/buildingInput";
import { checkPlausibility, type PlausibilityWarning } from "@/domain/plausibility";
import { simulate, type Climate, type Profiles, type SimulationResult } from "@/domain/simulate";
import { ForbiddenError, NotFoundError, ValidationError } from "./errors";
import type { City, PortfolioRepository, StoredBuilding } from "./portfolioRepository";

export const PROFILE_NAMES = { g1: "g1_elec", dhw: "dhw_office" } as const;

/** Every page load simulates the whole portfolio, so user-added buildings are capped. */
export const MAX_CUSTOM_BUILDINGS = 60;

const idSchema = z.coerce.number().int().positive().max(2_147_483_647);

/** Malformed ids answer 404 like unknown ones: there is no such resource. */
export function parseBuildingId(raw: string): number {
  if (!/^\d+$/.test(raw)) throw new NotFoundError("Building");
  const parsed = idSchema.safeParse(raw);
  if (!parsed.success) throw new NotFoundError("Building");
  return parsed.data;
}

function parseOverrides(values: unknown): AssumptionOverrides {
  const parsed = assumptionOverridesSchema.safeParse(values);
  if (!parsed.success) throw ValidationError.fromZod(parsed.error);
  return parsed.data;
}

export interface PortfolioRow {
  building: StoredBuilding;
  city: City;
  annual: SimulationResult["annual"];
  warnings: PlausibilityWarning[];
}

export interface BuildingDetail {
  building: StoredBuilding;
  city: City;
  /** Building overrides only; the effective set is `assumptions`. */
  overrides: AssumptionOverrides;
  portfolioOverrides: AssumptionOverrides;
  assumptions: Assumptions;
  assumptionsUpdatedAt: string | null;
  climate: Climate;
  profiles: Profiles;
}

export function createPortfolioService(repository: PortfolioRepository) {
  async function loadProfiles(): Promise<Profiles> {
    const [g1, dhw] = await Promise.all([repository.getProfile(PROFILE_NAMES.g1), repository.getProfile(PROFILE_NAMES.dhw)]);
    return { g1, dhw };
  }

  async function detail(rawId: string): Promise<BuildingDetail> {
    const id = parseBuildingId(rawId);
    const building = await repository.getBuilding(id);
    if (!building) throw new NotFoundError("Building");
    const city = await repository.getCity(building.cityId);
    if (!city) throw new NotFoundError("City");
    const [climates, profiles, stored] = await Promise.all([repository.getClimates([city]), loadProfiles(), repository.getAssumptions(id)]);
    const climate = climates.get(city.id);
    if (!climate) throw new NotFoundError("Weather");
    const portfolioOverrides = parseOverrides(stored.portfolio);
    const overrides = parseOverrides(stored.building);
    return {
      building,
      city,
      overrides,
      portfolioOverrides,
      assumptions: resolveAssumptions({ ...portfolioOverrides, ...overrides }),
      assumptionsUpdatedAt: stored.updatedAt,
      climate,
      profiles,
    };
  }

  return {
    async list(): Promise<PortfolioRow[]> {
      const [cities, buildings, profiles, stored] = await Promise.all([repository.listCities(), repository.listBuildings(), loadProfiles(), repository.listBuildingAssumptions()]);
      const climates = await repository.getClimates(cities);
      const cityById = new Map(cities.map((c) => [c.id, c]));
      const portfolio = parseOverrides(stored.portfolio);
      return buildings.map((building) => {
        const city = cityById.get(building.cityId);
        const climate = climates.get(building.cityId);
        if (!city || !climate) throw new NotFoundError(`Weather for city ${building.cityId}`);
        const assumptions = resolveAssumptions({ ...portfolio, ...parseOverrides(stored.byBuilding.get(building.id) ?? {}) });
        const annual = simulate(building, climate, profiles, assumptions).annual;
        return { building, city, annual, warnings: checkPlausibility(building, annual, assumptions) };
      });
    },

    detail,

    async simulation(rawId: string, { hourly = false } = {}): Promise<{ detail: BuildingDetail; result: SimulationResult }> {
      const d = await detail(rawId);
      return { detail: d, result: simulate(d.building, d.climate, d.profiles, d.assumptions, { hourly }) };
    },

    /** Replaces the building's overrides; values are validated against the registry ranges. */
    async saveAssumptions(rawId: string, body: unknown): Promise<{ overrides: AssumptionOverrides; assumptions: Assumptions; updatedAt: string }> {
      const id = parseBuildingId(rawId);
      if (!(await repository.getBuilding(id))) throw new NotFoundError("Building");
      const envelope = z.object({ assumptions: z.unknown() }).safeParse(body);
      if (!envelope.success) throw ValidationError.fromZod(envelope.error);
      const parsed = assumptionOverridesSchema.safeParse(envelope.data.assumptions);
      if (!parsed.success) {
        throw ValidationError.fromZod(parsed.error).withPrefix("assumptions");
      }
      const stored = await repository.getAssumptions(id);
      const updatedAt = await repository.saveBuildingAssumptions(id, parsed.data as Record<string, number>);
      return { overrides: parsed.data, assumptions: resolveAssumptions({ ...parseOverrides(stored.portfolio), ...parsed.data }), updatedAt };
    },

    async cities(): Promise<City[]> {
      return repository.listCities();
    },

    /** Adds a building of the user's own; optional fields fall back to the typical values of its construction period. */
    async createBuilding(body: unknown): Promise<StoredBuilding> {
      const parsed = buildingInputSchema.safeParse(body);
      if (!parsed.success) throw ValidationError.fromZod(parsed.error);
      const [city, existing, customCount] = await Promise.all([repository.getCity(parsed.data.cityId), repository.listBuildings(), repository.countCustomBuildings()]);
      if (!city) throw new ValidationError([{ path: "cityId", message: "Choose one of the cities with stored weather data" }]);
      const name = parsed.data.name.toLocaleLowerCase("de");
      if (existing.some((b) => b.name.toLocaleLowerCase("de") === name)) {
        throw new ValidationError([{ path: "name", message: "A building with this name already exists" }]);
      }
      if (customCount >= MAX_CUSTOM_BUILDINGS) {
        throw new ValidationError([{ path: "", message: `At most ${MAX_CUSTOM_BUILDINGS} own buildings can be stored; delete one first` }]);
      }
      return repository.createBuilding(resolveBuildingInput(parsed.data));
    },

    /** Deletes a building the user added. The 40 sample buildings stay. */
    async deleteBuilding(rawId: string): Promise<void> {
      const id = parseBuildingId(rawId);
      const building = await repository.getBuilding(id);
      if (!building) throw new NotFoundError("Building");
      if (!building.custom) throw new ForbiddenError("Sample buildings cannot be deleted");
      await repository.deleteCustomBuilding(id);
    },

    /** Portfolio-wide overrides and the effective defaults every building starts from. */
    async portfolioAssumptions(): Promise<{ overrides: AssumptionOverrides; assumptions: Assumptions }> {
      const overrides = parseOverrides((await repository.listBuildingAssumptions()).portfolio);
      return { overrides, assumptions: resolveAssumptions(overrides) };
    },

    /** Replaces the portfolio-wide overrides; building overrides still win. */
    async savePortfolioAssumptions(body: unknown): Promise<{ overrides: AssumptionOverrides; assumptions: Assumptions; updatedAt: string }> {
      const envelope = z.object({ assumptions: z.unknown() }).safeParse(body);
      if (!envelope.success) throw ValidationError.fromZod(envelope.error);
      const parsed = assumptionOverridesSchema.safeParse(envelope.data.assumptions);
      if (!parsed.success) throw ValidationError.fromZod(parsed.error).withPrefix("assumptions");
      const updatedAt = await repository.savePortfolioAssumptions(parsed.data as Record<string, number>);
      return { overrides: parsed.data, assumptions: resolveAssumptions(parsed.data), updatedAt };
    },

    async counts() {
      return repository.countRows();
    },
  };
}

export type PortfolioService = ReturnType<typeof createPortfolioService>;
