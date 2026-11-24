import type { Assumptions } from "./assumptions";
import { dispatchBatteryHour, initialState, pvToHeatPumpKwh, autarky, selfConsumptionRatio, type BatteryParams } from "./battery";
import type { BuildingSpec } from "./building";
import { co2AfterT, co2BeforeT, co2Reduction } from "./co2";
import { designHeatLoadKw, dhwKw, heatingLimitC, heatLossCoefficients, setbackMultiplier, spaceHeatKw, type HeatLossCoefficients } from "./heatLoad";
import { availableCapacityKw, boilerGasKwh, cop, coverageShare, dispatchHour, heatingCurveC, ratedCapacityKw, seasonalPerformanceFactor } from "./heatPump";
import { arrayOutputKw, installedCapacityKwp, planeIrradiance, specificYield, type PvParams } from "./pv";
import { cosIncidence, sunPosition } from "./solar";
import { assignWave, type Wave } from "./waves";

export const HOURS_PER_YEAR = 8760;
/** The portfolio's weather year (PVGIS SARAH3 / ERA5), non-leap so every series has 8,760 hours. */
export const WEATHER_YEAR = 2019;
const DAYS_PER_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Month index 0..11 of a UTC hour of a non-leap year. */
export function monthOfHour(hourOfYear: number): number {
  let day = Math.floor(hourOfYear / 24);
  for (let month = 0; month < 12; month++) {
    if (day < DAYS_PER_MONTH[month]) return month;
    day -= DAYS_PER_MONTH[month];
  }
  throw new RangeError(`Hour ${hourOfYear} is outside a non-leap year`);
}

/** East-west ballasted flat roof: 10° tilt, aspect −90° (east) and +90° (west). */
export const PV_TILT_DEG = 10;
export const PV_ASPECT_EAST_DEG = -90;
export const PV_ASPECT_WEST_DEG = 90;

export interface Climate {
  latDeg: number;
  lonDeg: number;
  /** Calendar year of the hourly series (2019, non-leap). */
  year: number;
  designTempC: number;
  tempC: readonly number[];
  windMs: readonly number[];
  poaEastWm2: readonly number[];
  poaWestWm2: readonly number[];
  eastBeamWm2: readonly number[];
  eastDiffuseWm2: readonly number[];
  westBeamWm2: readonly number[];
  westDiffuseWm2: readonly number[];
}

/** AC output [kW] of the east-west array in hour h: half the capacity on each side. */
export function eastWestOutputKw(kwp: number, climate: Climate, h: number, p: PvParams): number {
  if (kwp <= 0 || climate.poaEastWm2[h] + climate.poaWestWm2[h] <= 0) return 0;
  const sun = sunPosition(climate.latDeg, climate.lonDeg, climate.year, h);
  const common = { tiltDeg: PV_TILT_DEG, ambientC: climate.tempC[h], windMs: climate.windMs[h] };
  const east = arrayOutputKw(kwp / 2, { ...common, irradiance: planeIrradiance(climate.poaEastWm2[h], climate.eastBeamWm2[h], climate.eastDiffuseWm2[h]), cosTheta: cosIncidence(sun, PV_TILT_DEG, PV_ASPECT_EAST_DEG) }, p);
  const west = arrayOutputKw(kwp / 2, { ...common, irradiance: planeIrradiance(climate.poaWestWm2[h], climate.westBeamWm2[h], climate.westDiffuseWm2[h]), cosTheta: cosIncidence(sun, PV_TILT_DEG, PV_ASPECT_WEST_DEG) }, p);
  return east + west;
}

export interface Profiles {
  /** BDEW G1 electricity shape, sums to 1. */
  g1: readonly number[];
  /** Office DHW shape, sums to 1. */
  dhw: readonly number[];
}

export interface PvBalance {
  selfConsumptionRatio: number;
  autarky: number;
  directUseKwh: number;
  dischargeKwh: number;
  exportKwh: number;
  gridImportKwh: number;
  pvToHeatPumpKwh: number;
  /** PV to heat pump ÷ heat pump electricity. */
  hpPvShare: number;
}

export interface AnnualResult {
  heatLoss: HeatLossCoefficients;
  designHeatLoadKw: number;
  specificDesignHeatLoadWm2: number;
  heatingLimitC: number;
  bivalencePointC: number;
  spaceHeatKwh: number;
  dhwKwh: number;
  heatDemandKwh: number;
  specificHeatDemandKwhM2: number;
  hpRatedKw: number;
  hpHeatKwh: number;
  boilerHeatKwh: number;
  hpElectricityKwh: number;
  coverage: number;
  jaz: number | null;
  boilerGasKwh: number;
  hoursAboveMaxSupplyTemp: number;
  pvKwp: number;
  pvKwh: number;
  pvSpecificYield: number;
  batteryKwh: number;
  buildingElectricityKwh: number;
  loadKwh: number;
  withBattery: PvBalance;
  withoutBattery: PvBalance;
  co2BeforeT: number;
  co2AfterT: number;
  co2Reduction: number;
  wave: Wave;
}

export interface MonthlyResult {
  month: number;
  spaceHeatKwh: number;
  dhwKwh: number;
  hpHeatKwh: number;
  boilerHeatKwh: number;
  hpElectricityKwh: number;
  pvKwh: number;
  loadKwh: number;
  selfUsedKwh: number;
  gridImportKwh: number;
  exportKwh: number;
}

export interface HourlySeries {
  tempC: number[];
  heatKwh: number[];
  hpHeatKwh: number[];
  boilerHeatKwh: number[];
  hpElectricityKwh: number[];
  flowTempC: number[];
  cop: number[];
  pvKwh: number[];
  loadKwh: number[];
  socKwh: number[];
  gridImportKwh: number[];
}

export interface SimulationResult {
  annual: AnnualResult;
  monthly: MonthlyResult[];
  hourly?: HourlySeries;
}

function checkSeries(name: string, series: readonly number[]): void {
  if (series.length !== HOURS_PER_YEAR) throw new RangeError(`${name} must have ${HOURS_PER_YEAR} hours, got ${series.length}`);
}

function emptyMonth(month: number): MonthlyResult {
  return { month, spaceHeatKwh: 0, dhwKwh: 0, hpHeatKwh: 0, boilerHeatKwh: 0, hpElectricityKwh: 0, pvKwh: 0, loadKwh: 0, selfUsedKwh: 0, gridImportKwh: 0, exportKwh: 0 };
}

interface Accumulator {
  directUseKwh: number;
  dischargeKwh: number;
  exportKwh: number;
  gridImportKwh: number;
  pvToHeatPumpKwh: number;
}

const emptyAccumulator = (): Accumulator => ({ directUseKwh: 0, dischargeKwh: 0, exportKwh: 0, gridImportKwh: 0, pvToHeatPumpKwh: 0 });

function toBalance(acc: Accumulator, pvKwh: number, loadKwh: number, hpElectricityKwh: number): PvBalance {
  return {
    selfConsumptionRatio: selfConsumptionRatio(acc.directUseKwh, acc.dischargeKwh, pvKwh),
    autarky: autarky(acc.directUseKwh, acc.dischargeKwh, loadKwh),
    directUseKwh: acc.directUseKwh,
    dischargeKwh: acc.dischargeKwh,
    exportKwh: acc.exportKwh,
    gridImportKwh: acc.gridImportKwh,
    pvToHeatPumpKwh: acc.pvToHeatPumpKwh,
    hpPvShare: hpElectricityKwh > 0 ? acc.pvToHeatPumpKwh / hpElectricityKwh : 0,
  };
}

/** Simulates one building over 8,760 hours. Pure: same input, same output. */
export function simulate(building: BuildingSpec, climate: Climate, profiles: Profiles, a: Assumptions, options: { hourly?: boolean } = {}): SimulationResult {
  checkSeries("tempC", climate.tempC);
  checkSeries("poaEastWm2", climate.poaEastWm2);
  checkSeries("poaWestWm2", climate.poaWestWm2);
  checkSeries("windMs", climate.windMs);
  checkSeries("eastBeamWm2", climate.eastBeamWm2);
  checkSeries("eastDiffuseWm2", climate.eastDiffuseWm2);
  checkSeries("westBeamWm2", climate.westBeamWm2);
  checkSeries("westDiffuseWm2", climate.westDiffuseWm2);
  checkSeries("g1", profiles.g1);
  checkSeries("dhw", profiles.dhw);

  const heatLoss = heatLossCoefficients(building, a);
  const H = heatLoss.totalWK;
  const limitC = heatingLimitC(building.constructionBand, a.heatingLimitOldC, a.heatingLimitNewC);
  const designLoadKw = designHeatLoadKw(H, a.indoorTempC, climate.designTempC);
  const hpRatedKw = ratedCapacityKw(spaceHeatKw(H, limitC, a.bivalencePointC), a.bivalencePointC, a.capacitySlope);

  const pvKwp = installedCapacityKwp(building.roofAreaM2, a.pvUsableRoofShare, a.pvPowerDensity);
  const batteryKwh = pvKwp * a.batteryKwhPerKwp;
  const batteryParams: BatteryParams = { capacityKwh: batteryKwh, cRate: a.batteryCRate, roundTripEfficiency: a.batteryRoundTripEfficiency, minSoc: a.batteryMinSoc };
  const noBattery: BatteryParams = { ...batteryParams, capacityKwh: 0 };
  let batteryState = initialState(batteryParams);
  let noBatteryState = initialState(noBattery);
  const pvParams: PvParams = { systemLosses: a.systemLosses, faimanU0: a.faimanU0, faimanU1: a.faimanU1, iamAr: a.iamAr };
  const curve = { designOutdoorTempC: climate.designTempC, designSupplyTempC: building.designSupplyTempC, heatingLimitC: limitC, flowTempMinC: a.flowTempMinC };

  const monthly = Array.from({ length: 12 }, (_, m) => emptyMonth(m));
  const withBattery = emptyAccumulator();
  const withoutBattery = emptyAccumulator();
  const totals = { space: 0, dhw: 0, hpHeat: 0, boiler: 0, hpEl: 0, pv: 0, load: 0, blocked: 0 };
  const hourly: HourlySeries | undefined = options.hourly
    ? { tempC: [], heatKwh: [], hpHeatKwh: [], boilerHeatKwh: [], hpElectricityKwh: [], flowTempC: [], cop: [], pvKwh: [], loadKwh: [], socKwh: [], gridImportKwh: [] }
    : undefined;

  for (let h = 0; h < HOURS_PER_YEAR; h++) {
    const theta = climate.tempC[h];
    const space = spaceHeatKw(H, limitC, theta) * setbackMultiplier(h, a.setbackReduction);
    const dhw = dhwKw(building.dhwKwhA, profiles.dhw[h]);
    const flowTempC = heatingCurveC(theta, curve);
    const copSpace = cop(flowTempC, theta, a.carnotEfficiency);
    const hour = dispatchHour({
      spaceHeatKwh: space,
      dhwKwh: dhw,
      capacityKw: availableCapacityKw(hpRatedKw, theta, a.capacitySlope),
      flowTempC,
      dhwTempC: a.dhwTempC,
      maxSupplyTempC: a.maxSupplyTempC,
      copSpace,
      copDhw: cop(a.dhwTempC, theta, a.carnotEfficiency),
    });
    if (space > 0 && flowTempC > a.maxSupplyTempC) totals.blocked++;

    const buildingKwh = building.electricityKwhA * profiles.g1[h];
    const loadKwh = buildingKwh + hour.hpElectricityKwh;
    const pvKwh = eastWestOutputKw(pvKwp, climate, h, pvParams);

    const bal = dispatchBatteryHour(pvKwh, loadKwh, batteryState, batteryParams);
    batteryState = { socKwh: bal.socKwh };
    const selfUsed = bal.directUseKwh + bal.dischargeKwh;
    withBattery.directUseKwh += bal.directUseKwh;
    withBattery.dischargeKwh += bal.dischargeKwh;
    withBattery.exportKwh += bal.exportKwh;
    withBattery.gridImportKwh += bal.importKwh;
    withBattery.pvToHeatPumpKwh += pvToHeatPumpKwh(selfUsed, hour.hpElectricityKwh, loadKwh);

    const plain = dispatchBatteryHour(pvKwh, loadKwh, noBatteryState, noBattery);
    noBatteryState = { socKwh: plain.socKwh };
    withoutBattery.directUseKwh += plain.directUseKwh;
    withoutBattery.exportKwh += plain.exportKwh;
    withoutBattery.gridImportKwh += plain.importKwh;
    withoutBattery.pvToHeatPumpKwh += pvToHeatPumpKwh(plain.directUseKwh, hour.hpElectricityKwh, loadKwh);

    totals.space += space;
    totals.dhw += dhw;
    totals.hpHeat += hour.hpHeatKwh;
    totals.boiler += hour.boilerHeatKwh;
    totals.hpEl += hour.hpElectricityKwh;
    totals.pv += pvKwh;
    totals.load += loadKwh;

    const m = monthly[monthOfHour(h)];
    m.spaceHeatKwh += space;
    m.dhwKwh += dhw;
    m.hpHeatKwh += hour.hpHeatKwh;
    m.boilerHeatKwh += hour.boilerHeatKwh;
    m.hpElectricityKwh += hour.hpElectricityKwh;
    m.pvKwh += pvKwh;
    m.loadKwh += loadKwh;
    m.selfUsedKwh += selfUsed;
    m.gridImportKwh += bal.importKwh;
    m.exportKwh += bal.exportKwh;

    if (hourly) {
      hourly.tempC.push(theta);
      hourly.heatKwh.push(space + dhw);
      hourly.hpHeatKwh.push(hour.hpHeatKwh);
      hourly.boilerHeatKwh.push(hour.boilerHeatKwh);
      hourly.hpElectricityKwh.push(hour.hpElectricityKwh);
      hourly.flowTempC.push(flowTempC);
      hourly.cop.push(copSpace);
      hourly.pvKwh.push(pvKwh);
      hourly.loadKwh.push(loadKwh);
      hourly.socKwh.push(bal.socKwh);
      hourly.gridImportKwh.push(bal.importKwh);
    }
  }

  const heatDemandKwh = totals.space + totals.dhw;
  const gasKwh = boilerGasKwh(totals.boiler, building.boilerEfficiency);
  const ef = { gas: a.gasEmissionFactor, grid: a.gridEmissionFactor };
  const beforeT = co2BeforeT(heatDemandKwh, building.boilerEfficiency, building.electricityKwhA, ef);
  const afterT = co2AfterT(gasKwh, withBattery.gridImportKwh, ef);
  const coverage = coverageShare(totals.hpHeat, heatDemandKwh);
  const jaz = seasonalPerformanceFactor(totals.hpHeat, totals.hpEl);
  const reduction = co2Reduction(beforeT, afterT);

  return {
    annual: {
      heatLoss,
      designHeatLoadKw: designLoadKw,
      specificDesignHeatLoadWm2: (designLoadKw * 1000) / building.bgfM2,
      heatingLimitC: limitC,
      bivalencePointC: a.bivalencePointC,
      spaceHeatKwh: totals.space,
      dhwKwh: totals.dhw,
      heatDemandKwh,
      specificHeatDemandKwhM2: heatDemandKwh / building.bgfM2,
      hpRatedKw,
      hpHeatKwh: totals.hpHeat,
      boilerHeatKwh: totals.boiler,
      hpElectricityKwh: totals.hpEl,
      coverage,
      jaz,
      boilerGasKwh: gasKwh,
      hoursAboveMaxSupplyTemp: totals.blocked,
      pvKwp,
      pvKwh: totals.pv,
      pvSpecificYield: specificYield(totals.pv, pvKwp),
      batteryKwh,
      buildingElectricityKwh: building.electricityKwhA,
      loadKwh: totals.load,
      withBattery: toBalance(withBattery, totals.pv, totals.load, totals.hpEl),
      withoutBattery: toBalance(withoutBattery, totals.pv, totals.load, totals.hpEl),
      co2BeforeT: beforeT,
      co2AfterT: afterT,
      co2Reduction: reduction,
      wave: assignWave({ coverage, jaz, co2Reduction: reduction }, a),
    },
    monthly,
    hourly,
  };
}
