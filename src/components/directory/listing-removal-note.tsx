const REMOVAL_MAILTO =
  "mailto:info@obrtio.si?subject=" + encodeURIComponent("Odstranitev iz imenika Obrtio");

/**
 * Imenik vsebuje tudi podjetja, ki niso naše stranke in nas za objavo niso prosila.
 * Pravica do ugovora zahteva, da je pot do odstranitve vidna in enostavna —
 * ne skrita v pravnem besedilu.
 */
export function ListingRemovalNote() {
  return (
    <p className="mt-10 text-center text-[13px] leading-6 text-[#8A8694]">
      Podatki v imeniku so javno dostopni podatki o poslovnih subjektih; del podatkov zagotavljajo{" "}
      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="font-semibold text-[#6A5AE0] no-underline hover:underline"
      >
        sodelavci OpenStreetMap
      </a>
      .{" "}
      <a href={REMOVAL_MAILTO} className="font-semibold text-[#6A5AE0] no-underline hover:underline">
        Želite, da vas odstranimo?
      </a>{" "}
      Sporočite nam in vas umaknemo v enem delovnem dnevu.
    </p>
  );
}
