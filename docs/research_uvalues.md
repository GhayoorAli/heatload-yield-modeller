# Research: published typical U-values for German non-residential buildings by construction period

Researched 2026-11-25. All numbers below were read from the downloaded source PDFs
(`pdftotext -layout`); nothing is interpolated, averaged or recalled from memory.
Decimal commas are kept as printed in the German sources. Unit everywhere: W/(m²·K).
"k. A." / "keine Angabe" = the source gives no value for that cell.

## 0. Sources

| ID | Document | Publisher / date | URL | Status |
|---|---|---|---|---|
| S1 | "Bekanntmachung der Regeln zur Datenaufnahme und Datenverwendung im Nichtwohngebäudebestand", vom 8. Oktober 2020, BAnz AT 04.12.2020 B2, 21 pages | Bundesministerium für Wirtschaft und Energie + Bundesministerium des Innern, für Bau und Heimat; published in the Bundesanzeiger 4 Dec 2020 | https://www.bundesanzeiger.de/pub/publication/dKSgHHFEsKCYusfZibw/content/dKSgHHFEsKCYusfZibw/BAnz%20AT%2004.12.2020%20B2.pdf (same text also at https://www.gmodg.bund.de/GModG/DE/ErgaenzendeRegelungen/Bekanntmachungen/Bestandsberechnungen/Download/NWGDatenaufnahmeGEG_DL.pdf?__blob=publicationFile&v=2) | Official gazette. In force on the research date; replaced the edition of 7 April 2015 (BAnz AT 21.05.2015 B4). Will itself be replaced by S2 on 1 Jan 2027. |
| S2 | "Bekanntmachung der Regeln zur Datenaufnahme und Datenverwendung im Nichtwohngebäudebestand", vom 5. Oktober 2026, BAnz AT 20.11.2026 B2, 23 pages | Bundesministerium für Wirtschaft und Energie + Bundesministerium für Wohnen, Stadtentwicklung und Bauwesen; published 20 Nov 2026 | https://www.bundesanzeiger.de/pub/publication/Nex5BUR3i77uLhSigJ6/content/Nex5BUR3i77uLhSigJ6/BAnz%20AT%2020.11.2026%20B2.pdf | Official gazette. Text states: "Diese Bekanntmachung tritt am 1. Januar 2027 in Kraft" and replaces S1. Refers to the "Gebäudemodernisierungsgesetz (GModG)" and DIN/TS 18599. |
| S3 | Gebäudeenergiegesetz (GEG) vom 8. August 2020 (BGBl. I S. 1728), Anlage 2 (Fundstelle BGBl. I 2020, 1769–1773) and Anlage 3 (BGBl. I 2020, 1774) | Bundesministerium der Justiz / Bundesamt für Justiz, consolidated text, "Stand: Zuletzt geändert durch Art. 8 G v. 22.6.2026 I Nr. 191" | https://www.gesetze-im-internet.de/geg/GEG.pdf (HTML: https://www.gesetze-im-internet.de/geg/anlage_2.html) | Official consolidated text. Anlage 2 on PDF p. 71, Anlage 3 on PDF p. 75 (of 89). |
| S4 | Energieeinsparverordnung – EnEV, "nichtamtliche Lesefassung, Stand 28. Oktober 2015" (EnEV 2007 as amended by 1st amending regulation of 29 Apr 2009 and 2nd amending regulation of 18 Nov 2013, BGBl I S. 3951, in force 1 May 2014 = "EnEV 2014") | BBSR Info-Portal (now gmodg.bund.de) | https://www.gmodg.bund.de/GModG/DE/Archiv/EnEV/EnEV2013/Download/Lesefassung_EnEV2013_farbig_DL.pdf?__blob=publicationFile&v=4 | Non-official reading version of a federal authority; the binding text is BGBl. Anlage 2 Tabelle 1 on p. 48, Tabelle 2 on p. 53 (of 87). |
| S5 | "Energieeinsparverordnung 2009", Nichtamtliche Lesefassung (EnEV of 24 Jul 2007, BGBl I S. 1519, amended 29 Apr 2009, BGBl I S. 954; in force 1 Oct 2009) | BBSR Info-Portal | https://www.gmodg.bund.de/GModG/DE/Archiv/EnEV/EnEV2009/Download/EnEV2009_DL.pdf?__blob=publicationFile&v=2 | Non-official reading version. Anlage 2 Tabelle 1 on p. 39, Tabelle 2 on p. 43 (of 74). |
| S6 | EnEV 2007, Nichtamtliche Lesefassung ("Gültigkeitszeitraum dieses Textstandes: 1. Oktober 2007 bis 30. September 2009") | BBSR Info-Portal | https://www.gmodg.bund.de/GModG/DE/Archiv/EnEV/EnEV2007/Download/EnEV07_DL.pdf?__blob=publicationFile&v=3 | Non-official reading version. Anlage 2 Tabelle 1 on p. 39, Tabelle 2 on p. 44 (of 78). |
| S7 | EnEV 2002, Nichtamtliche Lesefassung ("Gültigkeitszeitraum dieses Textstandes: 1. Februar 2002 bis 7. Dezember 2004") | BBSR Info-Portal | https://www.gmodg.bund.de/GModG/DE/Archiv/EnEV/EnEV2002/Download/EnEV02_DL.pdf?__blob=publicationFile&v=3 | Non-official reading version. Anhang 1 Tabelle 1 on p. 18, Anhang 3 Tabelle 1 on p. 30 (of 32). |

Note: the old hosts `bbsr-energieeinsparung.de` / `bbsr-geg.de` now redirect to (or are replaced by)
`www.gmodg.bund.de`; the old deep links return 404.

## 1. Verbatim tables

### 1.1 S1 (edition 8 Oct 2020), Tabelle 2 — "Pauschalwerte für den Wärmedurchgangskoeffizienten nicht nachträglich gedämmter opaker Bauteile im Ausgangszustand" (pp. 4–6)

Column heading: "Baualtersklasse¹ … Pauschalwerte für den Wärmedurchgangskoeffizienten in W/(m²·K)".

| Bauteil | Konstruktion | bis 1918 | 1919 bis 1948 | 1949 bis 1957 | 1958 bis 1968 | 1969 bis 1978 | 1979 bis 1983 | 1984 bis 1994 | 1995 bis 2001 | ab 2002 |
|---|---|---|---|---|---|---|---|---|---|---|
| Dach (auch Wände zwischen beheiztem und unbeheiztem Dachgeschoss) | massive Konstruktion | 2,1 | 2,1 | 2,1 | 1,3 | 1,3 | 0,60 | 0,40 | 0,30 | 0,20 |
| | Holzkonstruktion | 2,6 | 1,4 | 1,4 | 1,4 | 0,80 | 0,70 | 0,50 | 0,30 | 0,20 |
| oberste Geschossdecke (auch Geschossdecke nach unten gegen Außenluft, z. B. über Durchfahrten) | massive Decke | 2,1 | 2,1 | 2,1 | 2,1 | 0,60 | 0,60 | 0,30 | 0,30 | 0,20 |
| | Holzbalkendecke | 1,0 | 1,0 | 0,8 | 0,70 | 0,60 | 0,40 | 0,30 | 0,30 | 0,20 |
| Außenwand massive Konstruktion (auch Wände zum Erdreich oder zu unbeheizten (Keller-)Räumen | Zweischalige Wandaufbauten ohne Dämmschicht | 1,3 | 1,3 | 1,3 | 1,4 | 1,0 | 0,80 | 0,60 | 0,50 | 0,40 |
| | Zweischalige Wandaufbauten mit Dämmschicht | (leer) | (leer) | 1,0 | 0,90 | 0,90 | 0,70 | 0,50 | 0,50 | 0,40 |
| | Massivwand aus Vollziegeln, wenig oder nicht porösem Naturstein, Kalksandstein, Bimsbetonvollsteinen oder vergleichbaren Materialien bis 20 cm Wandstärke (gegebenenfalls einschließlich Putz) | 2,8 | 2,8 | 2,8 | keine Angabe | keine Angabe | keine Angabe | keine Angabe | keine Angabe | keine Angabe |
| | wie vorstehend, jedoch 20 bis 30 cm Wandstärke (gegebenenfalls einschließlich Putz) | 1,8 | 1,8 | 1,8 | keine Angabe | keine Angabe | keine Angabe | keine Angabe | keine Angabe | keine Angabe |
| | wie vorstehend, jedoch über 30 cm Wandstärke (gegebenenfalls einschließlich Putz) | 1,5 | 1,5 | 1,5 | keine Angabe | keine Angabe | keine Angabe | keine Angabe | keine Angabe | keine Angabe |
| | Massivwand aus Hochlochziegeln, Bimsbeton-Hohlsteinen oder vergleichbaren porösen oder stark gelochten Materialien | 1,4 | 1,4 | 1,4 | 1,4 | 1,0 | 0,80 | 0,60 | 0,50 | 0,40 |
| | Sonstige massive Wandaufbauten bis 20 cm Wandstärke über alle Schichten | 3,0 | 3,0 | 3,0 | 1,4 | 1,0 | 0,80 | 0,70 | 0,70 | 0,40 |
| | Sonstige Wandaufbauten über 20 cm Wandstärke über alle Schichten, gegebenenfalls mit ursprünglicher Dämmung | 2,2 | 2,2 | 2,2 | 1,4 | 1,0 | 0,80 | 0,60 | 0,50 | 0,40 |
| Außenwand Holzkonstruktion (Fachwerk, Fertighaus oder ähnlich) | Massivholzwand (z. B. Blockhaus), Holzrahmen oder Holztafelwand mit dämmender Füllung | 0,50 | 0,50 | 0,50 | 0,50 | 0,50 | 0,50 | 0,40 | 0,40 | 0,30 |
| | Fachwerkwand mit Lehm-/Lehmziegelausfachung bis 25 cm Wandstärke einschließlich Putz | 1,5 | 1,5 | 1,5 | keine Angabe | keine Angabe | keine Angabe | keine Angabe | keine Angabe | keine Angabe |
| | Fachwerkwand mit Vollziegel oder massiver Natursteinausfachung bis 25 cm Wandstärke einschließlich Putz | 2,0 | 2,0 | 2,0 | keine Angabe | keine Angabe | keine Angabe | keine Angabe | keine Angabe | keine Angabe |
| | sonstige Holzkonstruktion | 2,0 | 2,0 | 1,5 | 1,4 | 0,60 | 0,50 | 0,40 | 0,40 | 0,30 |
| sonstige Bauteile gegen Erdreich oder zu unbeheizten (Keller-)Räumen | Kellerdecke Stahlbeton massiv | 1,6 | 1,6 | 2,3 | 1,0 | 1,0 | 0,80 | 0,60 | 0,60 | 0,50 |
| | Kellerdecke als Holzbalkendecke | 1,0 | 1,0 | 1,0 | 0,80 | 0,60 | 0,60 | 0,40 | 0,40 | 0,40 |
| | Kellerdecke als Ziegel- oder Hohlsteinkonstruktion | 1,2 | 1,2 | 1,5 | 1,0 | 1,0 | 0,80 | 0,60 | 0,60 | 0,50 |
| | Boden gegen Erdreich, Stahlbeton massiv | 1,6 | 1,6 | 2,3 | 1,2 | 1,2 | 0,80 | 0,60 | 0,60 | 0,50 |
| | Boden gegen Erdreich als Ziegel- oder Hohlsteinkonstruktion | 1,2 | 1,2 | 1,5 | 1,0 | 1,0 | 0,80 | 0,60 | 0,60 | 0,50 |
| | Boden gegen Erdreich/Hohlraum als Holzkonstruktion | 1,8 | 1,8 | 1,0 | 0,80 | 0,60 | 0,60 | 0,40 | 0,40 | 0,50 |
| | Decke gegen Tiefgarage massiv | keine Angabe | keine Angabe | 4,1 | 4,1 | 4,1 | 1,4 | 1,2 | 0,40 | 0,40 |
| Rollladenkasten | Ungedämmt | 3,6 | 3,6 | 3,6 | 3,6 | 3,6 | 3,6 | 3,6 | keine Angabe | keine Angabe |
| | Gedämmt | 2,2 | 2,2 | 2,2 | 1,8 | 1,8 | 1,8 | 1,5 | 1,4 | 0,85 |
| Türen | Im Wesentlichen aus Metall | 4,0 (one value for all classes) | | | | | | | | |
| | Im Wesentlichen aus Holz, Holzwerkstoffen oder Kunststoff | 2,9 (one value for all classes) | | | | | | | | |

Footnote 1 (verbatim): "Baualtersklasse des Gebäudes (bzw. des Bauteils bei nachträglich eingebauten Bauteilen).
Maßgebend für die Einordnung ist in Zweifelsfällen das Jahr der Fertigstellung des Gebäudes oder des Gebäudeteils,
zu dem das Bauteil gehört. Die Baualtersklasse 1984 bis 1994 betrifft Gebäude, die nach der Wärmeschutzverordnung
vom 24. Februar 1982 (Inkrafttreten 1. Januar 1984) errichtet wurden."

There is no separate "Flachdach" row in S1 (or S2); the only massive roof row is "Dach – massive Konstruktion".

### 1.2 S1 (edition 8 Oct 2020), Tabelle 3 — "Pauschalwerte für den Wärmedurchgangskoeffizienten transparenter Bauteile sowie für Fassaden im Ausgangszustand" (pp. 6–7)

Only five age classes in this table.

| Bauteil | Konstruktion | Eigenschaft | bis 1978 | 1979 bis 1983 | 1984 bis 1994 | 1995 bis 2001 | ab 2002 |
|---|---|---|---|---|---|---|---|
| Fenster, Fenstertüren | Holzfenster, einfach verglast | U_W | 5,0 | keine Angabe | keine Angabe | keine Angabe | keine Angabe |
| | | Glas | einfach | keine Angabe | keine Angabe | keine Angabe | keine Angabe |
| | | U_g | 5,8 | keine Angabe | keine Angabe | keine Angabe | keine Angabe |
| | Holzfenster, zwei Scheiben³ | U_W | 2,7 | 2,7 | 2,7 | 1,6 | 1,5 |
| | | Glas | zweifach | zweifach | zweifach | MSIV 2 | MSIV 2 |
| | | U_g | 2,9 | 2,9 | 2,9 | 1,4 | 1,2 |
| | Kunststofffenster, Isolierverglasung | U_W | 3,0 | 3,0 | 3,0 | 1,9 | 1,5 |
| | | Glas | zweifach | zweifach | zweifach | MSIV 2 | MSIV 2 |
| | | U_g | 2,9 | 2,9 | 2,9 | 1,4 | 1,2 |
| | Aluminium- oder Stahlfenster, Isolierverglasung | U_W | 4,3 | 4,3 | 3,2 | 1,9 | 1,5 |
| | | Glas | zweifach | zweifach | zweifach | MSIV 2 | MSIV 2 |
| | | U_g | 2,9 | 2,9 | 2,9 | 1,4 | 1,2 |
| zusätzliche Elemente von Vorhangfassaden | Paneel/opake Füllung | U_p | 1,5 | 1,2 | 0,90 | 0,60 | 0,40 |
| | Fassadenprofil | U_f | 5,8 | 4,5 | 3,0 | 2,6 | 2,2 |
| | Festverglasung | Ψ_g | 0,080 | 0,15 | 0,15 | 0,19 | 0,20 |
| | Paneel/opake Füllung | Ψ_p | 0,20 | 0,20 | 0,20 | 0,20 | 0,20 |
| | Fenster | Ψ_W | 0,070 | 0,070 | 0,070 | 0,070 | 0,070 |
| Vorhangfassade | Opaker Anteil ≥ 55 % | U_CW | 3,3 | 3,1 | 2,6 | 1,8 | 1,6 |
| | Opaker Anteil < 55 % | U_CW | 3,8 | 3,8 | 3,4 | 2,2 | 1,9 |

Footnote 3: "Isolierverglasung, Kastenfenster oder Verbundfenster."
Tabelle 4 (p. 7), Sonnenschutzverglasungen der Baualtersklassen bis 1994: U_g 2,90; g⊥ 0,51.

### 1.3 S2 (edition 5 Oct 2026, in force from 1 Jan 2027), Tabelle 2 (pp. 4–7) — rows for roof, top ceiling, massive wall, ground

Row set and several values differ from S1. Values exactly as printed (including "0,6", "1", "0,8").

| Bauteil | Konstruktion | bis 1918 | 1919 bis 1948 | 1949 bis 1957 | 1958 bis 1968 | 1969 bis 1978 | 1979 bis 1983 | 1984 bis 1994 | 1995 bis 2001 | ab 2002 |
|---|---|---|---|---|---|---|---|---|---|---|
| Dach (auch Wände zwischen beheiztem und unbeheiztem Dachgeschoss) | Massive Konstruktion | 2,1 | 2,1 | 2,1 | 1,3 | 1,3 | 0,6 | 0,4 | 0,3 | 0,2 |
| | Holzkonstruktion ohne Dämmung | 2,6 | 2,6 | 2,6 | 1,4 | 1,4 | k. A. | k. A. | k. A. | k. A. |
| | Holzkonstruktion mit Dämmung (HWL-Platten/Bimssteine/Dämmstoff) | 1,2 | 1,2 | 1,2 | 0,60 | 0,50 | 0,70 | 0,50 | 0,30 | 0,20 |
| Oberste Geschossdecke (auch Geschossdecke nach unten gegen Außenluft, z. B. über Durchfahrten) | Massive Decke ohne Dämmung | k. A. | k. A. | 3,2 | 3,2 | 3,2 | k. A. | k. A. | k. A. | k. A. |
| | Massive Decke mit Dämmung | k. A. | k. A. | 1,7 | 1,1 | 0,70 | 0,70 | 0,30 | 0,30 | 0,20 |
| | Holzbalkendecke | 1,0 | 1,0 | 0,90 | 0,70 | 0,60 | 0,40 | 0,30 | 0,30 | 0,20 |
| Außenwand massive Konstruktion (auch Wände zum Erdreich oder zu unbeheizten (Keller-)Räumen) | Zweischalige Wandaufbauten ohne Dämmschicht | 1,6 | 1,6 | 1,6 | 1,4 | 1,0 | 0,80 | 0,60 | 0,50 | 0,40 |
| | Zweischalige Wandaufbauten mit Dämmschicht | k. A. | k. A. | 1,0 | 0,90 | 0,90 | 0,70 | 0,50 | 0,50 | 0,40 |
| | Massivwand aus Vollziegeln, wenig oder nicht porösem Naturstein, Kalksandstein, Bimsbetonvollsteinen oder vergleichbaren Materialien unter 20 cm Wandstärke (gegebenenfalls einschließlich Putz) | 2,8 | 2,8 | 2,8 | k. A. | k. A. | k. A. | k. A. | k. A. | k. A. |
| | Wie vorstehend, jedoch 20 bis 30 cm Wandstärke | 1,8 | 1,8 | 1,8 | 1,2 | 1,2 | 1,2 | k. A. | k. A. | k. A. |
| | Wie vorstehend, jedoch über 30 cm Wandstärke | 1,5 | 1,5 | 1,5 | 1,4 | 1 | 0,80 | 0,60 | k. A. | k. A. |
| | Massivwand aus Hochlochziegeln, Bimsbeton-Hohlsteinen oder vergleichbaren porösen oder stark gelochten Materialien unter 30 cm Wandstärke | k. A. | 1,5 | 1,5 | 1,2 | 1,2 | 1,0 | 1,0 | 0,70 | 0,70 |
| | Wie vorstehend, jedoch 30 bis 35 cm Wandstärke | k. A. | 1,3 | 1,3 | 1,0 | 1,0 | 0,80 | 0,80 | 0,60 | 0,60 |
| | Wie vorstehend, jedoch über 35 cm Wandstärke | k. A. | 1,1 | 1,1 | 0,90 | 0,90 | 0,70 | 0,70 | 0,50 | 0,50 |
| | Sonstige massive Wandaufbauten bis 20 cm Wandstärke über alle Schichten | 3,0 | 3,0 | 3,0 | 1,4 | 1,0 | 0,80 | 0,70 | 0,70 | 0,40 |
| | Sonstige Wandaufbauten über 20 cm Wandstärke über alle Schichten (ohne Dämmung) | 2,2 | 2,2 | 2,2 | 1,4 | 1,0 | 0,80 | k. A. | k. A. | k. A. |
| | Sonstige Wandaufbauten über 20 cm Wandstärke über alle Schichten (mit Dämmung) | k. A. | k. A. | k. A. | 0,60 | 0,60 | 0,60 | 0,60 | 0,50 | 0,40 |
| Sonstige Bauteile gegen Erdreich oder zu unbeheizten (Keller-)Räumen | Kellerdecke Stahlbeton massiv ohne Dämmung | 1,6 | 1,6 | 1,6 | 1,6 | k. A. | k. A. | k. A. | k. A. | k. A. |
| | Kellerdecke Stahlbeton massiv mit Dämmung (HWL-Platten/Schüttung/Dämmstoff) | k. A. | k. A. | 1,0 | 1,0 | 0,90 | 0,70 | 0,60 | 0,60 | 0,50 |
| | Kellerdecke als Holzbalkendecke | 1,0 | 1,0 | 1,0 | 0,8 | 0,60 | 0,60 | 0,40 | 0,40 | 0,40 |
| | Kellerdecke als Ziegel- oder Hohlsteinkonstruktion | 1,2 | 1,2 | 1,5 | 1,0 | 1,0 | 0,80 | 0,60 | 0,60 | 0,50 |
| | Boden gegen Erdreich, Stahlbeton massiv | 1,6 | 1,6 | 2,3 | 1,2 | 1,2 | 0,80 | 0,60 | 0,60 | 0,50 |
| | Boden gegen Erdreich als Ziegel- od. Holzkonstruktion | 1,2 | 1,2 | 1,5 | 1,0 | 1,0 | 0,80 | 0,60 | 0,60 | k. A. |
| | Boden gegen Erdreich/Hohlraum als Holzkonstruktion | 1,8 | 1,8 | 1,0 | 0,8 | 0,60 | 0,60 | 0,40 | 0,40 | k. A. |
| | Decke gegen Tiefgarage massiv | k. A. | k. A. | 4,1 | 4,1 | 4,1 | 1,4 | 1,2 | 0,40 | 0,40 |

(S2 Tabelle 2 additionally contains Außenwand Holzkonstruktion, Rollladenkasten and Türen rows, not transcribed here.)

S2 Tabelle 3 (pp. 7–8): the U_W, U_g, U_p, U_f, Ψ and U_CW values are identical to S1 Tabelle 3
(checked cell by cell for all window, façade-element and Vorhangfassade rows). S2 adds a g-value line per window row:
single glazing 0,87; all three double-pane rows 0,78 / 0,78 / 0,78 / 0,67 / 0,60 (bis 1978 … ab 2002).

### 1.4 S7 — EnEV 2002 (in force 1 Feb 2002)

EnEV 2002 has **no component U-values for new non-residential buildings**. The envelope requirement is a
maximum specific transmission heat loss H_T′ as a function of A/V_e (Anhang 1, Tabelle 1, p. 18):

| A/V_e | Sp. 5: H_T′, "Nichtwohngebäude mit einem Fensterflächenanteil ≤30% und Wohngebäude" | Sp. 6: H_T′, "Nichtwohngebäude mit einem Fensterflächenanteil >30%" |
|---|---|---|
| ≤0,2 | 1,05 | 1,55 |
| 0,3 | 0,80 | 1,15 |
| 0,4 | 0,68 | 0,95 |
| 0,5 | 0,60 | 0,83 |
| 0,6 | 0,55 | 0,75 |
| 0,7 | 0,51 | 0,69 |
| 0,8 | 0,49 | 0,65 |
| 0,9 | 0,47 | 0,62 |
| 1 | 0,45 | 0,59 |
| ≥1,05 | 0,44 | 0,58 |

Interpolation (Nr. 1.2): Spalte 5 "HT´ = 0,3 + 0,15/(A/Ve)", Spalte 6 "HT´ = 0,35 + 0,24/(A/Ve)" in W/(m²·K).

Component values exist only for **changes to existing buildings** (Anhang 3, Tabelle 1, p. 30, "Höchstwerte der
Wärmedurchgangskoeffizienten bei erstmaligem Einbau, Ersatz und Erneuerung von Bauteilen", column 3 =
"Gebäude nach § 1 Abs. 1 Nr. 1", i.e. normal indoor temperatures):

| Zeile | Bauteil | Maßnahme nach | U_max Sp. 3 | U_max Sp. 4 (§ 1 Abs. 1 Nr. 2) |
|---|---|---|---|---|
| 1a | Außenwände | allgemein | 0,45 | 0,75 |
| 1b | Außenwände | Nr. 1 b, d und e | 0,35 | 0,75 |
| 2a | Außen liegende Fenster, Fenstertüren, Dachflächenfenster | Nr. 2 a und b | 1,7 | 2,8 |
| 2b | Verglasungen | Nr. 2 c | 1,5 | keine Anforderung |
| 2c | Vorhangfassaden | allgemein | 1,9 | 3,0 |
| 4a | Decken, Dächer und Dachschrägen | Nr. 4.1 | 0,30 | 0,40 |
| 4b | Dächer | Nr. 4.2 | 0,25 | 0,40 |
| 5a | Decken und Wände gegen unbeheizte Räume oder Erdreich | Nr. 5 b und e | 0,40 | keine Anforderung |
| 5b | Decken und Wände gegen unbeheizte Räume oder Erdreich | Nr. 5 a, c, d und f | 0,50 | keine Anforderung |

(Rows 3a–3c for Sonderverglasungen omitted.) These are retrofit limits, not new-build or typical values.

### 1.5 S6 — EnEV 2007 (in force 1 Oct 2007)

EnEV 2007 introduced the reference building for non-residential buildings, but its envelope is again defined
**only via H_T′**, not per component.

Anlage 2 Tabelle 1 "Ausführung des Referenzgebäudes", Lfd. Nr. 1 (p. 39):
- Raum-Solltemperaturen im Heizfall > 19 °C und Fensterflächenanteilen < 30 %: H′T = 0,23 W/(m²·K) + 0,12 W/(m³·K) / (A/Ve)
- … > 19 °C und Fensterflächenanteilen > 30 %: H′T = 0,27 W/(m²·K) + 0,18 W/(m³·K) / (A/Ve)
- … von 12 bis 19 °C: H′T = 0,53 W/(m²·K) + 0,10 W/(m³·K) / (A/Ve)

Anlage 2 Tabelle 2 "Höchstwerte des spezifischen, auf die wärmeübertragende Umfassungsfläche bezogenen
Transmissionswärmetransferkoeffizienten" (p. 44):
- > 19 °C, Fensterflächenanteil < 30 %: H′T = 0,30 + 0,15 / (A/Ve)
- > 19 °C, Fensterflächenanteil > 30 %: H′T = 0,35 + 0,24 / (A/Ve)
- 12 bis < 19 °C: H′T = 0,70 + 0,13 / (A/Ve)

### 1.6 S5 — EnEV 2009 (in force 1 Oct 2009), Anlage 2 Tabelle 1 "Ausführung des Referenzgebäudes" (p. 39)

| Zeile | Bauteil / System | Eigenschaft | Raum-Solltemperaturen im Heizfall ≥ 19 °C | von 12 bis < 19 °C |
|---|---|---|---|---|
| 1.1 | Außenwand, Geschossdecke gegen Außenluft | Wärmedurchgangskoeffizient | U = 0,28 | U = 0,35 |
| 1.2 | Vorhangfassade | Wärmedurchgangskoeffizient | U = 1,40 | U = 1,90 |
| 1.3 | Wand gegen Erdreich, Bodenplatte, Wände und Decken zu unbeheizten Räumen (außer Bauteile nach Zeile 1.4) | Wärmedurchgangskoeffizient | U = 0,35 | U = 0,35 |
| 1.4 | Dach (soweit nicht unter Zeile 1.5), oberste Geschossdecke, Wände zu Abseiten | Wärmedurchgangskoeffizient | U = 0,20 | U = 0,35 |
| 1.5 | Glasdächer | Wärmedurchgangskoeffizient | U_W = 2,70 | U_W = 2,70 |
| 1.6 | Lichtbänder | Wärmedurchgangskoeffizient | U_W = 2,4 | U_W = 2,4 |
| 1.7 | Lichtkuppeln | Wärmedurchgangskoeffizient | U_W = 2,70 | U_W = 2,70 |
| 1.8 | Fenster, Fenstertüren | Wärmedurchgangskoeffizient | U_W = 1,30 | U_W = 1,90 |
| 1.8 | | Gesamtenergiedurchlassgrad der Verglasung | g⊥ = 0,60 | g⊥ = 0,60 |
| 1.9 | Dachflächenfenster | Wärmedurchgangskoeffizient | U_W = 1,40 | U_W = 1,90 |
| 1.10 | Außentüren | Wärmedurchgangskoeffizient | U = 1,80 | U = 2,90 |
| 1.11 | Bauteile in Zeilen 1.1 und 1.3 bis 1.10 | Wärmebrückenzuschlag | ΔU_WB = 0,05 | ΔU_WB = 0,1 |

Anlage 2 Tabelle 2 "Höchstwerte der Wärmedurchgangskoeffizienten der wärmeübertragenden Umfassungsfläche von
Nichtwohngebäuden" (mean values per component group, p. 43):

| Zeile | Bauteil | Heizfall > 19 °C | 12 bis < 19 °C |
|---|---|---|---|
| 1 | Opake Außenbauteile, soweit nicht in Bauteilen der Zeilen 3 und 4 enthalten | 0,35 | 0,50 |
| 2 | Transparente Außenbauteile, soweit nicht in Bauteilen der Zeilen 3 und 4 enthalten | 1,90 | 2,80 |
| 3 | Vorhangfassade | 1,90 | 3,00 |
| 4 | Glasdächer, Lichtbänder, Lichtkuppeln | 3,10 | 3,10 |

### 1.7 S4 — EnEV 2014 (2nd amending regulation of 18 Nov 2013, in force 1 May 2014), Anlage 2 Tabelle 1 (p. 48)

Zeile 1.0 (verbatim): "Der nach einem der in Nummer 2 oder in Nummer 3 angegebenen Verfahren berechnete
Jahres-Primärenergiebedarf des Referenzgebäudes nach den Zeilen 1.1 bis 8 ist für Neubauvorhaben ab dem
1. Januar 2016 mit dem Faktor 0,75 zu multiplizieren. § 28 bleibt unberührt."

| Zeile | Bauteile/Systeme | Eigenschaft | ≥ 19 °C | von 12 bis < 19 °C |
|---|---|---|---|---|
| 1.1 | Außenwand (einschließlich Einbauten, wie Rollladenkästen), Geschossdecke gegen Außenluft | Wärmedurchgangskoeffizient | U = 0,28 | U = 0,35 |
| 1.2 | Vorhangfassade | Wärmedurchgangskoeffizient | U = 1,4 | U = 1,9 |
| 1.3 | Wand gegen Erdreich, Bodenplatte, Wände und Decken zu unbeheizten Räumen (außer Abseitenwänden nach Zeile 1.4) | Wärmedurchgangskoeffizient | U = 0,35 | U = 0,35 |
| 1.4 | Dach (soweit nicht unter Zeile 1.5), oberste Geschossdecke, Wände zu Abseiten | Wärmedurchgangskoeffizient | U = 0,20 | U = 0,35 |
| 1.5 | Glasdächer | Wärmedurchgangskoeffizient | U_W = 2,7 | U_W = 2,7 |
| 1.6 | Lichtbänder | Wärmedurchgangskoeffizient | U_W = 2,4 | U_W = 2,4 |
| 1.7 | Lichtkuppeln | Wärmedurchgangskoeffizient | U_W = 2,7 | U_W = 2,7 |
| 1.8 | Fenster, Fenstertüren | Wärmedurchgangskoeffizient | U_W = 1,3 | U_W = 1,9 |
| 1.8 | | Gesamtenergiedurchlassgrad der Verglasung | g⊥ = 0,60 | g⊥ = 0,60 |

Anlage 2 Tabelle 2, Höchstwerte der Mittelwerte Ū (p. 53), Zonen ≥ 19 °C (12 bis < 19 °C in brackets, one value per component group):

| Zeile | Bauteile | nach EnEV 2009 (a) | Neubauvorhaben bis 31. Dezember 2015 (b) | Neubauvorhaben ab 1. Januar 2016 (c) |
|---|---|---|---|---|
| 1 | Opake Außenbauteile | 0,35 | 0,35 | 0,28 (0,50) |
| 2 | Transparente Außenbauteile | 1,9 | 1,9 | 1,5 (2,8) |
| 3 | Vorhangfassade | 1,9 | 1,9 | 1,5 (3,0) |
| 4 | Glasdächer, Lichtbänder, Lichtkuppeln | 3,1 | 3,1 | 2,5 (3,1) |

### 1.8 S3 — GEG, Anlage 2 (zu § 18 Absatz 1) "Technische Ausführung des Referenzgebäudes (Nichtwohngebäude)" (PDF p. 71)

| Nummer | Bauteile/Systeme | Eigenschaft | Raum-Solltemperaturen im Heizfall ≥ 19 °C | von 12 bis < 19 °C |
|---|---|---|---|---|
| 1.1 | Außenwand (einschließlich Einbauten, wie Rollladenkästen), Geschossdecke gegen Außenluft | Wärmedurchgangskoeffizient | U = 0,28 | U = 0,35 |
| 1.2 | Vorhangfassade | Wärmedurchgangskoeffizient | U = 1,4 | U = 1,9 |
| 1.3 | Wand gegen Erdreich, Bodenplatte, Wände und Decken zu unbeheizten Räumen (außer Abseitenwände nach Nummer 1.4) | Wärmedurchgangskoeffizient | U = 0,35 | U = 0,35 |
| 1.4 | Dach (soweit nicht unter Nummer 1.5), oberste Geschossdecke, Wände zu Abseiten | Wärmedurchgangskoeffizient | U = 0,20 | U = 0,35 |
| 1.5 | Glasdächer | Wärmedurchgangskoeffizient | U_W = 2,7 | U_W = 2,7 |
| 1.6 | Lichtbänder | Wärmedurchgangskoeffizient | U_W = 2,4 | U_W = 2,4 |
| 1.7 | Lichtkuppeln | Wärmedurchgangskoeffizient | U_W = 2,7 | U_W = 2,7 |
| 1.8 | Fenster, Fenstertüren | Wärmedurchgangskoeffizient | U_W = 1,3 | U_W = 1,9 |
| 1.8 | | Gesamtenergiedurchlassgrad der Verglasung | g = 0,60 | g = 0,60 |
| 1.9 | Dachflächenfenster | Wärmedurchgangskoeffizient | U_W = 1,4 | U_W = 1,9 |

GEG Anlage 3 (zu § 19), Höchstwerte der Mittelwerte Ū (PDF p. 75): opake Außenbauteile 0,28 (0,50);
transparente Außenbauteile 1,5 (2,8); Vorhangfassade 1,5 (3,0); Glasdächer, Lichtbänder, Lichtkuppeln 2,5 (3,1)
— first value zones ≥ 19 °C, bracket 12 bis < 19 °C.

## 2. Proposed mapping to the five simulation bands

One documented source row per cell; no averaging. Decimal points used here.

| Band | Wall | Flat roof | Window (U_W) | Ground floor | Source column |
|---|---|---|---|---|---|
| before 1978 | 1.0 | 1.3 | 4.3 | 1.2 | S1 Tab. 2 class "1969 bis 1978"; Tab. 3 class "bis 1978" |
| 1979–1994 | 0.60 | 0.40 | 3.2 | 0.60 | S1 Tab. 2 / Tab. 3 class "1984 bis 1994" |
| 1995–2001 | 0.50 | 0.30 | 1.9 | 0.60 | S1 Tab. 2 / Tab. 3 class "1995 bis 2001" |
| 2002–2015 | 0.40 | 0.20 | 1.5 | 0.50 | S1 Tab. 2 / Tab. 3 class "ab 2002" |
| from 2016 | 0.28 | 0.20 | 1.3 | 0.35 | S4 (EnEV 2014) Anlage 2 Tab. 1 Zeilen 1.1 / 1.4 / 1.8 / 1.3, column ≥ 19 °C; identical in S3 (GEG) Anlage 2 Nr. 1.1 / 1.4 / 1.8 / 1.3 |

Source rows used (bands 1–4, all from S1, BAnz AT 04.12.2020 B2):

- **Wall**: Tabelle 2, "Außenwand massive Konstruktion" → row "Sonstige Wandaufbauten über 20 cm Wandstärke über alle
  Schichten, gegebenenfalls mit ursprünglicher Dämmung" (p. 5). Chosen because it is the generic massive row and does not
  presuppose a specific masonry type. For the four classes used, the rows "Zweischalige Wandaufbauten ohne Dämmschicht"
  and "Massivwand aus Hochlochziegeln …" carry the same values (1,0 / 0,60 / 0,50 / 0,40), so the choice of row does not
  change the number in S1.
- **Flat roof**: Tabelle 2, "Dach" → row "massive Konstruktion" (p. 4). The source has no flat-roof row; the massive
  roof row is the closest documented one (the alternative "Holzkonstruktion" row would give 0,80 / 0,50 / 0,30 / 0,20).
- **Window**: Tabelle 3, "Fenster, Fenstertüren" → row "Aluminium- oder Stahlfenster, Isolierverglasung", U_W (p. 6).
  **This is a judgement call**, made on the assumption that metal-framed windows are the usual office-building case;
  that assumption is not taken from the source. The documented alternatives are "Kunststofffenster, Isolierverglasung"
  (3,0 / 3,0 / 1,9 / 1,5 for bis 1978 / 1984–1994 / 1995–2001 / ab 2002) and "Holzfenster, zwei Scheiben"
  (2,7 / 2,7 / 1,6 / 1,5). From "ab 2002" all three frame types give 1,5.
- **Ground floor**: Tabelle 2, "sonstige Bauteile gegen Erdreich oder zu unbeheizten (Keller-)Räumen" → row "Boden
  gegen Erdreich, Stahlbeton massiv" (p. 6). If the sample building has an unheated basement instead, the row
  "Kellerdecke Stahlbeton massiv" gives 1,0 / 0,60 / 0,60 / 0,50.

Choices between Baualtersklassen (no averaging):

- **"before 1978"** spans five source classes for opaque components. Chosen: "1969 bis 1978" (the most recent class in
  the band). The neighbouring class "1958 bis 1968" has the same roof (1,3) and floor (1,2) values and differs only in
  the wall (1,4 instead of 1,0). Classes up to 1957 are much worse (wall 2,2; roof 2,1; floor 1,6 or 2,3). If the sample
  building is meant to be a 1950s/60s office, use that class's values instead. The window table has a single class
  "bis 1978", so no choice there. Note the source class is "bis 1978" (inclusive), while the band is labelled "before 1978".
- **"1979–1994"** spans "1979 bis 1983" and "1984 bis 1994". Chosen: "1984 bis 1994" (11 of the 16 band years; per
  footnote 1 it is the class of the Wärmeschutzverordnung of 24 Feb 1982). The "1979 bis 1983" class would give
  wall 0,80, roof 0,60, window (Alu/Stahl) 4,3, floor 0,80.
- **"1995–2001"** and "ab 2002" match source classes exactly.
- **"2002–2015"**: S1 "ab 2002" is the only published *typical* value set for this period. The regulations themselves
  give no per-component new-build values before 1 Oct 2009 (EnEV 2002/2007: H_T′ only, sections 1.4–1.5). From
  1 Oct 2009 the EnEV 2009 reference building (0,28 / 0,20 / 1,30 / 0,35, section 1.6) applies, so for a building
  from 2010–2015 the reference values would be the stricter documented alternative.
- **"from 2016"**: the Bekanntmachung has no class later than "ab 2002", so the EnEV 2014 / GEG reference-building
  values are used. Caveats: (i) these are *reference-building* specifications used to derive the primary-energy
  limit, not measured typical values and not per-component limits; (ii) from 1 Jan 2016 the reference primary energy
  is multiplied by 0,75 (S4 Zeile 1.0), so real buildings may have better envelopes; (iii) the binding envelope limits
  from 2016 are mean values Ū ≤ 0,28 (opaque) and Ū ≤ 1,5 (transparent) (S4 Anlage 2 Tab. 2 Zeilen 1c/2c; S3 Anlage 3).

Robustness against the new edition S2 (in force 1 Jan 2027): all 16 values of bands 1–4 also appear in S2, but the wall
row is split there — 1,0 (1969–1978) is in "Sonstige Wandaufbauten über 20 cm … (ohne Dämmung)", and 0,60 / 0,50 / 0,40
(1984–1994 / 1995–2001 / ab 2002) are in "… (mit Dämmung)"; the "(ohne Dämmung)" row has "k. A." from 1984. Roof
("Massive Konstruktion": 1,3 / 0,4 / 0,3 / 0,2), floor ("Boden gegen Erdreich, Stahlbeton massiv") and window values are
unchanged. If citing after 1 Jan 2027, cite S2 with those rows.

## 3. Not verified / limitations

- The **2015 edition** (7 April 2015, BAnz AT 21.05.2015 B4) was **not retrieved**; no freely accessible PDF link was
  found. Its existence and citation are confirmed only by the replacement clause in S1. Whether its tables equal S1's
  is not verified.
- S4–S7 are **non-official reading versions** ("nichtamtliche Lesefassung") from the federal BBSR portal; the binding
  texts are in the Bundesgesetzblatt, which was not consulted directly.
- The GEG text (S3) was read in the consolidated version as of the research date (last amended 22 Jun 2026); Anlage 2
  carries the Fundstelle "BGBl. I 2020, 1769 - 1773". The original 2020 BGBl. print was not compared separately.
  The header also lists amendments of 23 Jul 2026 "noch nicht berücksichtigt"; the BBSR portal and S2 refer to a
  "Gebäudemodernisierungsgesetz (GModG)". The content of that law and any change to reference U-values for new
  buildings from 2026/2027 were **not checked**.
- The share of window frame materials or construction types in the German office stock was not researched; the
  window-row and wall-row choices in section 2 are modelling judgements, not sourced facts.
- The Pauschalwerte are, per the source, simplifications for existing buildings "nicht nachträglich gedämmt … im
  Ausgangszustand", to be used when actual values are missing; they do not account for later retrofits. Thermal-bridge
  surcharges (ΔU_WB) and ground temperature correction factors (F_x) are separate and not included in the U-values.
- U-values for ground-contact components are component U-values as tabulated, not effective values to outdoor air.
