import { COUNTRY_NAME } from "./location";

/** Every country an address can be in, Philippines first since nearly every contact lives there. */
export const COUNTRIES = [
  COUNTRY_NAME,
  ...[
    "Afghanistan",
    "Albania",
    "Algeria",
    "Andorra",
    "Angola",
    "Antigua and Barbuda",
    "Argentina",
    "Armenia",
    "Australia",
    "Austria",
    "Azerbaijan",
    "Bahamas",
    "Bahrain",
    "Bangladesh",
    "Barbados",
    "Belarus",
    "Belgium",
    "Belize",
    "Benin",
    "Bhutan",
    "Bolivia",
    "Bosnia and Herzegovina",
    "Botswana",
    "Brazil",
    "Brunei",
    "Bulgaria",
    "Burkina Faso",
    "Burundi",
    "Cabo Verde",
    "Cambodia",
    "Cameroon",
    "Canada",
    "Central African Republic",
    "Chad",
    "Chile",
    "China",
    "Colombia",
    "Comoros",
    "Congo",
    "Costa Rica",
    "Côte d'Ivoire",
    "Croatia",
    "Cuba",
    "Cyprus",
    "Czechia",
    "Democratic Republic of the Congo",
    "Denmark",
    "Djibouti",
    "Dominica",
    "Dominican Republic",
    "Ecuador",
    "Egypt",
    "El Salvador",
    "Equatorial Guinea",
    "Eritrea",
    "Estonia",
    "Eswatini",
    "Ethiopia",
    "Fiji",
    "Finland",
    "France",
    "Gabon",
    "Gambia",
    "Georgia",
    "Germany",
    "Ghana",
    "Greece",
    "Grenada",
    "Guam",
    "Guatemala",
    "Guinea",
    "Guinea-Bissau",
    "Guyana",
    "Haiti",
    "Honduras",
    "Hong Kong",
    "Hungary",
    "Iceland",
    "India",
    "Indonesia",
    "Iran",
    "Iraq",
    "Ireland",
    "Israel",
    "Italy",
    "Jamaica",
    "Japan",
    "Jordan",
    "Kazakhstan",
    "Kenya",
    "Kiribati",
    "Kuwait",
    "Kyrgyzstan",
    "Laos",
    "Latvia",
    "Lebanon",
    "Lesotho",
    "Liberia",
    "Libya",
    "Liechtenstein",
    "Lithuania",
    "Luxembourg",
    "Macau",
    "Madagascar",
    "Malawi",
    "Malaysia",
    "Maldives",
    "Mali",
    "Malta",
    "Marshall Islands",
    "Mauritania",
    "Mauritius",
    "Mexico",
    "Micronesia",
    "Moldova",
    "Monaco",
    "Mongolia",
    "Montenegro",
    "Morocco",
    "Mozambique",
    "Myanmar",
    "Namibia",
    "Nauru",
    "Nepal",
    "Netherlands",
    "New Zealand",
    "Nicaragua",
    "Niger",
    "Nigeria",
    "North Korea",
    "North Macedonia",
    "Norway",
    "Oman",
    "Pakistan",
    "Palau",
    "Palestine",
    "Panama",
    "Papua New Guinea",
    "Paraguay",
    "Peru",
    "Poland",
    "Portugal",
    "Qatar",
    "Romania",
    "Russia",
    "Rwanda",
    "Saint Kitts and Nevis",
    "Saint Lucia",
    "Saint Vincent and the Grenadines",
    "Samoa",
    "San Marino",
    "São Tomé and Príncipe",
    "Saudi Arabia",
    "Senegal",
    "Serbia",
    "Seychelles",
    "Sierra Leone",
    "Singapore",
    "Slovakia",
    "Slovenia",
    "Solomon Islands",
    "Somalia",
    "South Africa",
    "South Korea",
    "South Sudan",
    "Spain",
    "Sri Lanka",
    "Sudan",
    "Suriname",
    "Sweden",
    "Switzerland",
    "Syria",
    "Taiwan",
    "Tajikistan",
    "Tanzania",
    "Thailand",
    "Timor-Leste",
    "Togo",
    "Tonga",
    "Trinidad and Tobago",
    "Tunisia",
    "Turkey",
    "Turkmenistan",
    "Tuvalu",
    "Uganda",
    "Ukraine",
    "United Arab Emirates",
    "United Kingdom",
    "United States",
    "Uruguay",
    "Uzbekistan",
    "Vanuatu",
    "Vatican City",
    "Venezuela",
    "Vietnam",
    "Yemen",
    "Zambia",
    "Zimbabwe",
  ],
] as const;

/** An address with no country, as older contacts have, is in the Philippines. */
export const isPhilippines = (country: string | null | undefined) =>
  !country || country === COUNTRY_NAME;

/**
 * Other ways an ID writes a country, beside its name. Short codes only count as a whole word at
 * the end of an address, where an ID puts the country.
 */
const countryAliases: Record<string, string[]> = {
  "United States": ["USA", "U S A", "UNITED STATES OF AMERICA", "US"],
  "United Kingdom": ["UK", "U K", "GREAT BRITAIN", "ENGLAND", "SCOTLAND", "WALES"],
  "United Arab Emirates": ["UAE", "U A E", "DUBAI", "ABU DHABI"],
  "South Korea": ["KOREA", "REPUBLIC OF KOREA"],
  Netherlands: ["HOLLAND"],
  Czechia: ["CZECH REPUBLIC"],
  Turkey: ["TURKIYE"],
};

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const spellings = COUNTRIES.slice(1)
  .flatMap((name) => [name, ...(countryAliases[name] ?? [])].map((text) => [plain(text), name]))
  // Longest first, so "SOUTH SUDAN" wins over "SUDAN".
  .sort(([a], [b]) => b.length - a.length);

/**
 * The country other than the Philippines an address ends with, and the address before it, or
 * null: "123 MAIN ST SEATTLE WA 98101 USA" → United States, "123 MAIN ST SEATTLE WA 98101".
 */
export function foreignCountryAtEnd(text: string): { country: string; rest: string } | null {
  const bare = text.normalize("NFD").replace(/[̀-ͯ]/g, "");
  const words = plain(bare);
  for (const [spelling, country] of spellings) {
    if (words !== spelling && !words.endsWith(` ${spelling}`)) continue;
    // The same words at the end of the text as written, whatever punctuation sits between them.
    const ending = new RegExp(
      `[^A-Z0-9]*${spelling.split(" ").join("[^A-Z0-9]*")}[^A-Z0-9]*$`,
      "i",
    );
    const rest = bare
      .replace(ending, "")
      .replace(/[\s,]+$/, "")
      .trim();
    return { country, rest };
  }
  return null;
}
