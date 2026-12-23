import type { Metadata } from "next";
import { Inter, Cairo, Bricolage_Grotesque, Righteous } from "next/font/google";
import { notFound } from "next/navigation";
import "../globals.css";
import { LOCALES, directionOf, getDictionary, hasLocale } from "@/lib/i18n";
import { SITE_ALT_NAME, SITE_NAME, SITE_URL, SUPPORT_EMAIL, SUPPORT_PHONE } from "@/lib/site";
import { alternatesFor } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import ScrollProgress from "@/components/ScrollProgress";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const cairo = Cairo({ subsets: ["arabic", "latin"], variable: "--font-cairo", display: "swap" });
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap" });
const righteous = Righteous({ subsets: ["latin"], weight: "400", variable: "--font-righteous", display: "swap" });

type Props = { children: React.ReactNode; params: Promise<{ lang: string }> };

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: Pick<Props, "params">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: dict.meta.siteTitle, template: `%s | ${SITE_ALT_NAME}` },
    description: dict.meta.siteDescription,
    alternates: alternatesFor("", lang),
    openGraph: { siteName: SITE_NAME, type: "website", locale: lang, title: dict.meta.siteTitle, description: dict.meta.siteDescription },
    twitter: { card: "summary_large_image" },
    // Proves to Google Search Console that this site belongs to us
    verification: { google: "TjBg0kbr5p6-QRT-0qQv9-G-PdCvdkCbHTTje0Cmqmc" },
  };
}

export default async function RootLayout({ children, params }: Props) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();

  return (
    <html lang={lang} dir={directionOf(lang)} data-scroll-behavior="smooth" className={`${inter.variable} ${cairo.variable} ${bricolage.variable} ${righteous.variable}`}>
      <body className="flex min-h-screen flex-col">
        <ScrollProgress />
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "Organization",
            name: SITE_NAME,
            alternateName: SITE_ALT_NAME,
            url: SITE_URL,
            logo: `${SITE_URL}/logo-black.svg`,
            email: SUPPORT_EMAIL,
            areaServed: { "@type": "Country", name: "Morocco" },
            contactPoint: { "@type": "ContactPoint", contactType: "customer support", email: SUPPORT_EMAIL, telephone: SUPPORT_PHONE, availableLanguage: ["fr", "ar", "en"] },
          }}
        />
        {children}
      </body>
    </html>
  );
}
