/** kWh × t/MWh → t */
export function tonnes(kwh: number, emissionFactorTPerMwh: number): number {
  return (kwh / 1000) * emissionFactorTPerMwh;
}

/** Before [t] = Q_heat / η_boiler · EF_gas + E_building · EF_grid */
export function co2BeforeT(heatKwh: number, boilerEfficiency: number, buildingElectricityKwh: number, ef: { gas: number; grid: number }): number {
  return tonnes(heatKwh / boilerEfficiency, ef.gas) + tonnes(buildingElectricityKwh, ef.grid);
}

/** After [t] = gas_boiler · EF_gas + grid_import · EF_grid */
export function co2AfterT(boilerGasKwh: number, gridImportKwh: number, ef: { gas: number; grid: number }): number {
  return tonnes(boilerGasKwh, ef.gas) + tonnes(gridImportKwh, ef.grid);
}

/** Reduction share = 1 − after / before */
export function co2Reduction(beforeT: number, afterT: number): number {
  return beforeT > 0 ? 1 - afterT / beforeT : 0;
}
