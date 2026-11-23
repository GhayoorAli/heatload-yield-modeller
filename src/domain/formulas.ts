/**
 * Every calculation rule of the engine in plain language, in display order. The
 * methodology page renders this list; each entry names the function that implements
 * it, and the unit tests are named "formula: <key>" so tests per formula can be counted.
 */

export const FORMULA_SECTIONS = [
  { id: "envelope", label: "Envelope and design heat load (simplified DIN EN 12831-1)" },
  { id: "demand", label: "Hourly heat demand" },
  { id: "heatPump", label: "Air-water heat pump, bivalent parallel" },
  { id: "pv", label: "Photovoltaics" },
  { id: "balance", label: "Electricity balance, battery, self-consumption" },
  { id: "co2", label: "CO₂ and rollout waves" },
] as const;
export type FormulaSection = (typeof FORMULA_SECTIONS)[number]["id"];

export interface FormulaSpec {
  label: string;
  section: FormulaSection;
  unit: string;
  formula: string;
  implementation: string;
}

export const FORMULAS = {
  geometry: { label: "Geometry", section: "envelope", unit: "m², m³", formula: "footprint = BGF ÷ floors; L ÷ W = aspect ratio; facade = 2(L + W) · floors · 3.5 m; windows = window ratio · facade; V = BGF · 3.0 m", implementation: "building.ts geometry" },
  transmission: { label: "Transmission coefficient H_T", section: "envelope", unit: "W/K", formula: "Σ U_i · A_i · f_i + ΔU_WB · A_envelope (f = 1 against outdoor air, f_ground for the ground floor)", implementation: "heatLoad.ts transmissionCoefficient" },
  effectiveAirChange: { label: "Effective air change n_eff", section: "envelope", unit: "1/h", formula: "n · (1 − η_HR)", implementation: "heatLoad.ts effectiveAirChange" },
  ventilation: { label: "Ventilation coefficient H_V", section: "envelope", unit: "W/K", formula: "0.34 Wh/(m³K) · n_eff · V", implementation: "heatLoad.ts ventilationCoefficient" },
  designHeatLoad: { label: "Design heat load Φ_HL", section: "envelope", unit: "kW", formula: "(H_T + H_V) · (θ_int − θ_e,design) ÷ 1000", implementation: "heatLoad.ts designHeatLoadKw" },
  heatingLimit: { label: "Heating limit θ_limit", section: "demand", unit: "°C", formula: "linear from the oldest band's limit (15 °C) to the newest band's limit (12 °C)", implementation: "heatLoad.ts heatingLimitC" },
  spaceHeat: { label: "Space heating Φ_SH(t)", section: "demand", unit: "kW", formula: "(H_T + H_V) · max(0, θ_limit − θ_e(t)) ÷ 1000 · setback(t)", implementation: "heatLoad.ts spaceHeatKw, setbackMultiplier" },
  dhw: { label: "Domestic hot water Φ_DHW(t)", section: "demand", unit: "kW", formula: "dhw_kwh_a · shape_dhw(t)", implementation: "heatLoad.ts dhwKw" },
  totalHeat: { label: "Total heat Φ(t) and Q_heat", section: "demand", unit: "kWh", formula: "Φ(t) = Φ_SH(t) + Φ_DHW(t); Q_heat = Σ Φ(t) · 1 h", implementation: "simulate.ts" },
  heatingCurve: { label: "Heating curve T_flow(θ_e)", section: "heatPump", unit: "°C", formula: "linear from T_flow,design at θ_e,design to T_flow,min at θ_limit, clamped outside; DHW at 55 °C", implementation: "heatPump.ts heatingCurveC" },
  cop: { label: "COP(t)", section: "heatPump", unit: "–", formula: "η_C · T_sink[K] ÷ (T_sink − T_source), clamped to [1, 7]", implementation: "heatPump.ts cop" },
  carnotCalibration: { label: "Carnot efficiency η_C", section: "heatPump", unit: "–", formula: "mean over datasheet points of COP · (T_sink − T_source) ÷ T_sink[K]", implementation: "heatPump.ts calibrateCarnotEfficiency" },
  capacity: { label: "Available capacity P_HP(θ_e)", section: "heatPump", unit: "kW", formula: "P_rated · (1 + k · (θ_e − 7)), ≥ 0", implementation: "heatPump.ts availableCapacityKw" },
  sizing: { label: "Sizing P_rated", section: "heatPump", unit: "kW", formula: "P_rated such that P_HP(θ_biv) = Φ_SH(θ_biv)", implementation: "heatPump.ts ratedCapacityKw" },
  dispatch: { label: "Bivalent dispatch per hour", section: "heatPump", unit: "kWh", formula: "Q_HP = T_flow ≤ T_max ? min(Φ_SH, P_HP) : 0, then DHW with the remaining capacity; Q_boiler = Φ − Q_HP", implementation: "heatPump.ts dispatchHour" },
  hpElectricity: { label: "Heat pump electricity W_el(t)", section: "heatPump", unit: "kWh", formula: "Q_HP,SH ÷ COP(T_flow) + Q_HP,DHW ÷ COP(55 °C)", implementation: "heatPump.ts dispatchHour" },
  coverage: { label: "Coverage share", section: "heatPump", unit: "%", formula: "Σ Q_HP ÷ Σ Φ", implementation: "heatPump.ts coverageShare" },
  jaz: { label: "Jahresarbeitszahl (JAZ)", section: "heatPump", unit: "–", formula: "Σ Q_HP ÷ Σ W_el (compressor only, no auxiliary or pump energy)", implementation: "heatPump.ts seasonalPerformanceFactor" },
  boilerGas: { label: "Boiler gas", section: "heatPump", unit: "kWh", formula: "Σ Q_boiler ÷ η_boiler", implementation: "heatPump.ts boilerGasKwh" },
  pvCapacity: { label: "Installed PV capacity", section: "pv", unit: "kWp", formula: "roof area · usable share · power density; 50 % east (−90°), 50 % west (+90°), 10° tilt", implementation: "pv.ts installedCapacityKwp" },
  solarPosition: { label: "Sun position and incidence", section: "pv", unit: "°", formula: "Spencer (1971) declination and equation of time; cos θ = cos Z cos β + sin Z sin β cos(γ_sun − γ_plane)", implementation: "solar.ts sunPosition, cosIncidence" },
  iam: { label: "Reflection losses (IAM)", section: "pv", unit: "W/m²", formula: "G_eff = G_b · (1 − e^(−cos θ ÷ a_r)) ÷ (1 − e^(−1 ÷ a_r)) + G_d · F_d(β) + G_r · F_r(β) (Martin & Ruiz 2001)", implementation: "pv.ts effectiveIrradiance" },
  cellTemp: { label: "Module temperature", section: "pv", unit: "°C", formula: "θ_e + G_eff ÷ (U0 + U1 · wind) (Faiman 2008)", implementation: "pv.ts moduleTempC" },
  dcPower: { label: "DC power", section: "pv", unit: "kW", formula: "kWp · G' · (1 + k1 ln G' + k2 ln²G' + T'(k3 + k4 ln G' + k5 ln²G') + k6 T'²), G' = G_eff ÷ 1000, T' = T_m − 25 (Huld 2011, c-Si)", implementation: "pv.ts dcPowerKw, relativePower" },
  acPower: { label: "AC power", section: "pv", unit: "kW", formula: "DC · (1 − system losses)", implementation: "pv.ts acPowerKw" },
  specificYield: { label: "Specific yield", section: "pv", unit: "kWh/kWp", formula: "annual AC yield ÷ kWp", implementation: "pv.ts specificYield" },
  load: { label: "Electric load L(t)", section: "balance", unit: "kWh", formula: "building electricity · G1(t) + W_el(t)", implementation: "simulate.ts" },
  battery: { label: "Battery dispatch (greedy)", section: "balance", unit: "kWh", formula: "D = min(PV, L); surplus charges (C-rate, √η_rt), rest exported; deficit discharges down to SOC_min, rest imported; start at SOC_min", implementation: "battery.ts dispatchBatteryHour" },
  selfConsumption: { label: "Self-consumption ratio", section: "balance", unit: "%", formula: "(Σ D + Σ discharge) ÷ Σ PV", implementation: "battery.ts selfConsumptionRatio" },
  autarky: { label: "Autarky", section: "balance", unit: "%", formula: "(Σ D + Σ discharge) ÷ Σ L", implementation: "battery.ts autarky" },
  hpPvShare: { label: "PV share of heat pump", section: "balance", unit: "%", formula: "self-used PV allocated pro rata W_el(t) ÷ L(t); hpPvShare = Σ PV_to_HP ÷ Σ W_el", implementation: "battery.ts pvToHeatPumpKwh" },
  co2Before: { label: "CO₂ before", section: "co2", unit: "t/a", formula: "Q_heat ÷ η_boiler · EF_gas + E_building · EF_grid", implementation: "co2.ts co2BeforeT" },
  co2After: { label: "CO₂ after", section: "co2", unit: "t/a", formula: "gas_boiler · EF_gas + grid_import · EF_grid", implementation: "co2.ts co2AfterT" },
  co2Reduction: { label: "CO₂ reduction", section: "co2", unit: "%", formula: "1 − after ÷ before", implementation: "co2.ts co2Reduction" },
  waves: { label: "Rollout wave", section: "co2", unit: "–", formula: "Welle 1 if coverage ≥ 85 %, JAZ ≥ 2.8 and CO₂ reduction ≥ 50 %; Welle 2 if JAZ ≥ 2.5; otherwise Prüfen", implementation: "waves.ts assignWave" },
} as const satisfies Record<string, FormulaSpec>;

export type FormulaKey = keyof typeof FORMULAS;
export const FORMULA_KEYS = Object.keys(FORMULAS) as FormulaKey[];
