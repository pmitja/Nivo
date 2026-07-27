/**
 * Telefonske stevilke normaliziramo v E.164, preden jih uporabimo za posiljanje
 * ali za primerjavo z odjavami.
 *
 * Brez tega odjava (STOP) ne deluje: stranka odgovori s stevilke, ki jo operater
 * javi v mednarodni obliki (+38641123456), v bazi pa imamo isto stevilko
 * zapisano nacionalno (041 123 456). To sta dva razlicna niza in odjava bi tiho
 * zgresila kontakt.
 */

/** Klicne kode drzav, v katerih poslujemo. Kljuc je ISO2 iz companies.country. */
const DIALING_CODES: Record<string, string> = {
  SI: "386",
  US: "1",
  CA: "1",
  AT: "43",
  DE: "49",
  IT: "39",
  HR: "385",
  HU: "36",
  GB: "44",
};

export const DEFAULT_COUNTRY = "SI";

/** Drzave v severnoameriskem nacrtu stevilcenja nimajo vodilne nicle. */
const NANP_CODE = "1";

function digitsOnly(value: string) {
  return value.replace(/\D/g, "");
}

/**
 * Vrne stevilko v obliki +<klicna koda><nacionalna stevilka>.
 *
 * Ce stevilke ne moremo zanesljivo razresiti, vrnemo ocisceno vrednost brez
 * predpone. Klicatelj tako vidi, da normalizacija ni uspela, namesto da bi
 * dobil napacno stevilko z ugibano klicno kodo.
 */
export function normalizePhone(phone: string, country: string = DEFAULT_COUNTRY): string {
  const trimmed = phone.trim();
  if (!trimmed) return "";

  const code = DIALING_CODES[country.toUpperCase()] ?? DIALING_CODES[DEFAULT_COUNTRY];

  // Ze v mednarodni obliki: samo pocistimo locila.
  if (trimmed.startsWith("+")) {
    const digits = digitsOnly(trimmed);
    return digits ? `+${digits}` : "";
  }

  const digits = digitsOnly(trimmed);
  if (!digits) return "";

  // 00 je mednarodna izhodna predpona v Evropi.
  if (digits.startsWith("00")) {
    const rest = digits.slice(2);
    return rest ? `+${rest}` : "";
  }

  if (code === NANP_CODE) {
    // NANP: 10 mest je nacionalna stevilka, 11 mest z vodilno 1 je ze polna.
    if (digits.length === 10) return `+1${digits}`;
    if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
    return digits;
  }

  // Evropska nacionalna oblika ima vodilno niclo, ki jo klicna koda zamenja.
  if (digits.startsWith("0")) {
    const national = digits.replace(/^0+/, "");
    return national ? `+${code}${national}` : "";
  }

  // Stevilka je zapisana s klicno kodo, a brez +. Zahtevamo, da je za kodo se
  // dovolj mest, sicer bi npr. slovensko 386xxx zamenjali z nacionalno stevilko.
  if (digits.startsWith(code) && digits.length > code.length + 5) {
    return `+${digits}`;
  }

  return `+${code}${digits}`;
}

/**
 * Stevilka posiljatelja pri dohodnem sporocilu je vedno v mednarodni obliki,
 * le brez vodilnega plusa. Zato je ne smemo spuscati skozi normalizePhone z
 * neko privzeto drzavo — ameriski +1 212... bi tam dobil se slovensko predpono.
 */
export function normalizeInboundSender(sender: string): string {
  const trimmed = sender.trim();
  if (!trimmed) return "";

  const digits = digitsOnly(trimmed);
  if (!digits) return "";

  if (digits.startsWith("00")) {
    const rest = digits.slice(2);
    return rest ? `+${rest}` : "";
  }

  return `+${digits}`;
}

/**
 * Iz mednarodne stevilke sestavi vse zapise, pod katerimi jo lahko najdemo v
 * bazi. Obstojeci zapisi so nastali pred normalizacijo, zato so lahko
 * nacionalni, z 00 ali brez plusa.
 */
export function internationalPhoneVariants(e164: string): string[] {
  const digits = digitsOnly(e164);
  if (!digits) return [];

  const variants = new Set([`+${digits}`, digits, `00${digits}`]);

  for (const code of new Set(Object.values(DIALING_CODES))) {
    if (!digits.startsWith(code) || digits.length <= code.length) continue;

    const national = digits.slice(code.length);
    variants.add(national);
    if (code !== NANP_CODE) variants.add(`0${national}`);
  }

  return [...variants];
}

/**
 * Vrne vse oblike, pod katerimi je stevilka lahko zapisana v bazi.
 * Uporabimo pri iskanju obstojecih zapisov, ki se niso normalizirani.
 */
export function phoneVariants(phone: string, country: string = DEFAULT_COUNTRY): string[] {
  const normalized = normalizePhone(phone, country);
  if (!normalized.startsWith("+")) return [phone.trim(), normalized].filter(Boolean);

  const digits = normalized.slice(1);
  const code = DIALING_CODES[country.toUpperCase()] ?? DIALING_CODES[DEFAULT_COUNTRY];
  const national = digits.startsWith(code) ? digits.slice(code.length) : digits;

  const variants = new Set([
    phone.trim(),
    normalized,
    digits,
    `00${digits}`,
    national,
    code === NANP_CODE ? national : `0${national}`,
  ]);

  return [...variants].filter(Boolean);
}
