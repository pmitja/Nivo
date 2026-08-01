/**
 * SMS s sumniki se kodira v UCS-2, kjer je en segment dolg 70 znakov namesto 160.
 * Zato vsa besedila pretvorimo v GSM-7 in jih omejimo na en segment.
 *
 * Vsebina prihaja iz obrazca, ki ga izpolni stranka, zato lahko vsebuje karkoli
 * (pomisljaje, narekovaje, emoji). Karkoli od tega bi tiho podvojilo ceno SMS-a,
 * zato besedilo pocistimo do osnovnega nabora GSM-7.
 */
export const SMS_MAX_LENGTH = 160;

const GSM7_BASIC = new Set(
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà",
);

/** Znaki, ki jih NFD ne razstavi na osnovno crko, zato jih preslikamo rocno. */
const GSM7_REPLACEMENTS: Record<string, string> = {
  "–": "-",
  "—": "-",
  "−": "-",
  "•": "-",
  "‘": "'",
  "’": "'",
  "‚": "'",
  "“": '"',
  "”": '"',
  "„": '"',
  "…": "...",
  "€": "EUR",
  "đ": "d",
  "Đ": "D",
  "ø": "o",
  "Ø": "O",
  " ": " ",
};

export function toGsm7(text: string) {
  return [...text]
    .map((char) => GSM7_REPLACEMENTS[char] ?? char)
    .join("")
    // Razstavi crke z diakritiki (c -> c + stresica) in strehice odstrani.
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .split("")
    .filter((char) => GSM7_BASIC.has(char))
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

function truncate(value: string, maxLength: number) {
  if (value.length <= maxLength) return value;

  const cut = value.slice(0, maxLength);
  const lastSpace = cut.lastIndexOf(" ");
  const atWordBoundary = lastSpace > maxLength * 0.6 ? cut.slice(0, lastSpace) : cut;

  return atWordBoundary.replace(/[\s,.;:_-]+$/, "");
}

/**
 * Navodilo za odjavo.
 *
 * Namenoma NE pise "odgovorite STOP": posiljamo z alfanumericnega posiljatelja
 * (SEVEN_SMS_FROM="Obrtio"), na katerega prejemnik ne more odgovoriti. Obljuba
 * odjave, ki ne deluje, je slabsa od nobene — stranka napise STOP, sporocilo
 * izgine, mi ji cez teden posljemo naslednje.
 *
 * Ko bo posiljatelj prava stevilka z vklopljenim Inbound SMS, tukaj dodamo se
 * "odgovorite STOP". Obdelava na strani strezniki je ze pripravljena
 * (src/lib/sms-optout.ts). V ZDA je to obvezno: 10DLC brez delujocega STOP-a
 * ne gre skozi odobritev.
 */
const UNSUBSCRIBE_URL = "obrtio.si/odjava";

const OPT_OUT_FOOTER: Record<string, string> = {
  SI: ` Odjava: ${UNSUBSCRIBE_URL}`,
  US: ` Opt out: ${UNSUBSCRIBE_URL}`,
  CA: ` Opt out: ${UNSUBSCRIBE_URL}`,
  GB: ` Opt out: ${UNSUBSCRIBE_URL}`,
  DE: ` Abmelden: ${UNSUBSCRIBE_URL}`,
  AT: ` Abmelden: ${UNSUBSCRIBE_URL}`,
};

const DEFAULT_FOOTER_COUNTRY = "SI";

export function optOutFooter(country = DEFAULT_FOOTER_COUNTRY) {
  return OPT_OUT_FOOTER[country.toUpperCase()] ?? OPT_OUT_FOOTER[DEFAULT_FOOTER_COUNTRY];
}

/**
 * Odjavno navodilo je del proracuna dolzine, ne pripis na koncu. Ce bi ga
 * dodali sele po skrajsanju, bi truncate() odrezal ravno pravno obvezni del.
 */
function build(prefix: string, value: string, suffix: string, footer = "") {
  const budget = SMS_MAX_LENGTH - prefix.length - suffix.length - footer.length;
  const body = truncate(toGsm7(value), budget);
  // Prepreci dvojno locilo, ce se vsebina ze konca s piko ali klicajem.
  const joined = suffix.startsWith(".") && /[.!?]$/.test(body) ? suffix.slice(1) : suffix;

  return `${prefix}${body}${joined}${footer}`;
}

/**
 * Obvestilo obrtniku o novem povprasevanju. Brez odjavnega navodila: gre
 * lastniku racuna kot storitveno obvestilo, ne kot trzenje, in vsak znak je
 * tukaj potreben za vsebino povprasevanja.
 */
export function contractorLeadSms(name: string, location: string | null | undefined, service: string) {
  const details = [name, location, service].filter(Boolean).join(", ");

  return build("New inquiry: ", details, ". Open Obrtio for details.");
}

export function customerLeadConfirmationSms(companyName: string, country?: string) {
  // Pogosto prvo sporocilo, ki ga stranka sploh prejme, zato odjava spada sem.
  return build(
    "Thanks for your inquiry. ",
    companyName,
    " will get back to you as soon as possible.",
    optOutFooter(country),
  );
}

export function googleReviewSms(reviewUrl: string, companyName?: string, country?: string) {
  const footer = optOutFooter(country);
  const withoutName = "Thank you for choosing us. Please review our service: ";

  // Povezave ne krajsamo in ne ciscimo, ker bi postala neuporabna. Ce je ime
  // podjetja predolgo, ga raje izpustimo, kot da bi ga odrezali na pol besede.
  const name = companyName ? toGsm7(companyName) : "";
  const named = `${name}: thank you for choosing us. Please review our service: `;
  const prefix = name && named.length + reviewUrl.length + footer.length <= SMS_MAX_LENGTH ? named : withoutName;

  return `${prefix}${reviewUrl}${footer}`;
}
