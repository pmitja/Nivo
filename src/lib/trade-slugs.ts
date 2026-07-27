/** Slovenian trade slug → English trade slug. Kept free of server imports so
 * client components (e.g. the language switcher) can use it too. */
export const englishTradeSlugs: Record<string, string> = {
  elektricar: "electrician",
  vodovodar: "plumber",
  krovec: "roofer",
  fasader: "exterior-contractor",
  "monter-klim": "hvac",
  "toplotne-crpalke": "heat-pump-installer",
  "soncne-elektrarne": "solar-installer",
  "gradbeno-podjetje": "general-contractor",
  keramicar: "tile-installer",
  mizar: "carpenter",
  slikopleskar: "painter",
};

export const slovenianTradeSlugs: Record<string, string> = Object.fromEntries(
  Object.entries(englishTradeSlugs).map(([sl, en]) => [en, sl]),
);
