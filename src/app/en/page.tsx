import { HomePage } from "@/components/home-page";
import { createMetadata } from "@/lib/seo";

export const metadata = createMetadata({
  title: "Websites and lead management for contractors",
  description: "A professional website and customer system with instant inquiry alerts, Google reviews, campaigns and ongoing support.",
  path: "/en",
  locale: "en_US",
  languages: { en: "/en", "sl-SI": "/", "x-default": "/" },
  keywords: ["contractor website", "lead management for contractors", "home service marketing"],
});

export default function EnglishHomePage() {
  return <HomePage locale="en" />;
}
