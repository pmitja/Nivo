import { HomePage } from "@/components/home-page";
import { createMetadata } from "@/lib/seo";

export const metadata = createMetadata({
  title: "Spletne strani in več povpraševanj za obrtnike",
  description: "Profesionalna spletna stran, povpraševanja, SMS obvestila, Google ocene in kampanje za slovenske obrtnike.",
  path: "/",
  languages: { en: "/en", "sl-SI": "/", "x-default": "/" },
  keywords: ["spletna stran za obrtnike", "povpraševanja", "SMS obvestila", "Google ocene"],
});

export default function SlovenianHomePage() {
  return <HomePage />;
}
