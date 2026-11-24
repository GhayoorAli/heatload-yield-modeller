import { Card, PageHeader } from "@/components/ui";
import { ASSUMPTION_GROUPS, ASSUMPTION_KEYS, ASSUMPTIONS } from "@/domain/assumptions";
import { FORMULA_KEYS, FORMULA_SECTIONS, FORMULAS } from "@/domain/formulas";

const DATA_SOURCES = [
  { name: "Hourly weather and in-plane irradiance (2019)", source: "PVGIS 5.3 seriescalc, PVGIS-SARAH3 radiation, ERA5 temperature and wind, EU Joint Research Centre", url: "https://re.jrc.ec.europa.eu/pvg_tools/en/", licence: "Free use with attribution (© European Union)" },
  { name: "Electricity load shape G1, heat shape GKO", source: "BDEW standard load profiles via oemof.demand 0.2", url: "https://github.com/oemof/oemof-demand", licence: "oemof.demand: MIT" },
  { name: "Design outdoor temperatures", source: "DIN EN 12831 Beiblatt 1 (2004/2008) values as reproduced by Jagnow/Wolff 2020, Tafel 0-13", url: "https://www.delta-q.de/wp-content/uploads/Heizlastberechnung_2019.pdf", licence: "Cited values; the standard itself is not redistributed" },
  { name: "U-values by construction period", source: "Indicative table from the build brief (IWU/TABULA magnitudes); not yet replaced by cited per-band values", url: "https://episcope.eu/building-typology/country/de/", licence: "—" },
  { name: "Heat pump datasheet for η_C", source: "Viessmann Vitocal 250-A datasheet 6195458 (7/2023), EN 14511 points", url: "https://www.loebbeshop.de/media/69018/file/static/pdf/viessmann/datenblatt-vitocal-250-a.pdf", licence: "Manufacturer document, cited" },
  { name: "Emission factors", source: "UBA; same defaults as Project 1 (gas 0.201, grid 0.38 t/MWh)", url: "https://www.umweltbundesamt.de/", licence: "Cited values" },
];

export default function MethodologyPage() {
  return (
    <>
      <PageHeader
        title="Methodology"
        description="Every formula the engine uses, every adjustable parameter with unit, range, default and source, and the data behind the 40 buildings. Time step Δt = 1 h, so kW in one hour equals kWh."
      />
      <div className="space-y-6">
        {FORMULA_SECTIONS.map((section) => (
          <Card key={section.id} title={section.label}>
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-ink-2">
                <tr className="border-b border-line">
                  <th scope="col" className="py-2 pr-4 font-medium">Quantity</th>
                  <th scope="col" className="py-2 pr-4 font-medium">Rule</th>
                  <th scope="col" className="py-2 pr-4 font-medium">Unit</th>
                  <th scope="col" className="py-2 font-medium">Implementation</th>
                </tr>
              </thead>
              <tbody>
                {FORMULA_KEYS.filter((k) => FORMULAS[k].section === section.id).map((k) => (
                  <tr key={k} className="border-b border-line last:border-0 align-top">
                    <th scope="row" className="py-2 pr-4 text-left font-medium">{FORMULAS[k].label}</th>
                    <td className="py-2 pr-4 font-mono text-xs">{FORMULAS[k].formula}</td>
                    <td className="py-2 pr-4 text-ink-2">{FORMULAS[k].unit}</td>
                    <td className="py-2 font-mono text-xs text-ink-3">{FORMULAS[k].implementation}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        ))}

        <Card title="Parameters">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-ink-2">
              <tr className="border-b border-line">
                <th scope="col" className="py-2 pr-4 font-medium">Parameter</th>
                <th scope="col" className="py-2 pr-4 font-medium">Group</th>
                <th scope="col" className="py-2 pr-4 text-right font-medium">Default</th>
                <th scope="col" className="py-2 pr-4 text-right font-medium">Range</th>
                <th scope="col" className="py-2 pr-4 font-medium">Unit</th>
                <th scope="col" className="py-2 font-medium">Source</th>
              </tr>
            </thead>
            <tbody>
              {ASSUMPTION_KEYS.map((k) => {
                const spec = ASSUMPTIONS[k];
                return (
                  <tr key={k} className="border-b border-line last:border-0 align-top">
                    <th scope="row" className="py-2 pr-4 text-left font-medium">{spec.label}</th>
                    <td className="py-2 pr-4 text-ink-2">{ASSUMPTION_GROUPS.find((g) => g.id === spec.group)?.label}</td>
                    <td className="tabular py-2 pr-4 text-right">{spec.defaultValue}</td>
                    <td className="tabular py-2 pr-4 text-right text-ink-2">
                      {spec.min} … {spec.max}
                    </td>
                    <td className="py-2 pr-4 text-ink-2">{spec.unit}</td>
                    <td className="py-2 text-xs text-ink-2">{spec.source}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>

        <Card title="Data sources and licences">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-ink-2">
              <tr className="border-b border-line">
                <th scope="col" className="py-2 pr-4 font-medium">Data</th>
                <th scope="col" className="py-2 pr-4 font-medium">Source</th>
                <th scope="col" className="py-2 font-medium">Licence</th>
              </tr>
            </thead>
            <tbody>
              {DATA_SOURCES.map((d) => (
                <tr key={d.name} className="border-b border-line last:border-0 align-top">
                  <th scope="row" className="py-2 pr-4 text-left font-medium">{d.name}</th>
                  <td className="py-2 pr-4 text-ink-2">
                    <a href={d.url} target="_blank" rel="noreferrer" className="underline">
                      {d.source}
                    </a>
                  </td>
                  <td className="py-2 text-ink-2">{d.licence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card title="Out of scope">
          <ul className="list-disc space-y-1 pl-5 text-sm text-ink-2">
            <li>Dynamic thermal simulation (thermal mass, solar gains per facade, zones): internal and solar gains are represented by the heating limit.</li>
            <li>Cooling demand, hydraulics, pipe sizing and radiator-by-radiator analysis.</li>
            <li>Grid fees, tariffs and finance: that is Project 1 (Retrofit IRR Checker).</li>
            <li>Real customer buildings, personal data, user accounts and multi-tenancy; deployment to production.</li>
          </ul>
        </Card>
      </div>
    </>
  );
}
