# Swiss politicians' criminal convictions, 2000–2026

An interactive site showing criminal convictions of Swiss politicians since 2000, compiled exclusively from public, cited sources: press reports and court communiqués, with a link for every case. You can break the cases down by party, canton, language region, gender, office level, offence type, sanction and political position. The site is available in English, French, German and Italian.

**Live site:** https://verdicts.kurcze.dev

## Data
`data/convictions.csv` has one row per conviction (132 rows, 122 people). Each row includes its source URL(s).

| Column | Meaning |
|---|---|
| `name` | as named in the press (initials, or no name, where the press withheld it) |
| `gender` | M / F |
| `canton`, `region` | canton code, language region |
| `party`, `party_raw` | normalised party group / affiliation as reported at the time |
| `level`, `office` | office level at the time (federal, cantonal, communal, party/candidate) and office held |
| `offense_year`, `conviction_year` | year of the offence and year of the key judgment or penal order |
| `category`, `detail` | normalised offence type / description as reported |
| `sentence`, `severity` | sentence as reported / normalised sanction |
| `status` | `final`, `appealed/pending`, `unknown` |
| `sources` | press or court URLs, separated by `; ` |

**Who is included:** people holding elected office (federal, cantonal or communal), a party office or a candidacy. The conviction can be a court verdict (first-instance verdicts are flagged) or an accepted penal order (Strafbefehl / ordonnance pénale / decreto d'accusa), dated 2000 or later.

**Who is excluded:** people who were only investigated or were acquitted, people with a contested penal order still pending, and convictions later overturned on appeal.

**Political positions** come from the 2010–14 party positions published by Sotomo / UZH / Tages-Anzeiger (2014), as reproduced on [Wikipedia](https://fr.wikipedia.org/wiki/Liste_des_partis_politiques_en_Suisse).

**Baselines** come from the BFS (2023 National Council election results, criminal conviction statistics 2025, main languages 2020) and SRF.

## Limits
- There is no official register. The BFS conviction statistics do not record a person's profession or mandate, so this is a sample built from media reports. Prominent people and well-covered regions are over-represented.
- About half of the verdicts have unknown finality.
- Verdicts marked as under appeal are not final, and the presumption of innocence applies.

## Corrections and removal requests
Please [open an issue](https://github.com/vgazzola/swiss-infractions/issues/new) and include a source.

## Run locally
```sh
python3 -m http.server 8766
```
It is a static site: plain HTML, CSS and JavaScript, with no build step and no external dependencies.

## Licence
- Code: MIT.
- Dataset (`data/`): CC BY 4.0. The underlying press articles remain the property of their publishers.
