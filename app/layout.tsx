import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Inter, Space_Grotesk, Playfair_Display } from "next/font/google";
import "./globals.css";
import { DEFAULT_TENANT_ID, getTenantSeoProfile } from "@/lib/tenant";
import SeoStructuredData from "@/components/seo-structured-data";
import PwaRegister from "@/components/pwa-register";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
  preload: true,
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
  preload: true,
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-serif",
  display: "swap",
  preload: true,
});

async function resolveServerTenantId(): Promise<string> {
  try {
    const headerList = await headers();
    const explicitTenant = headerList.get("x-tenant-id")?.trim().toLowerCase();
    if (explicitTenant && /^[a-z0-9-]+$/.test(explicitTenant)) {
      return explicitTenant;
    }

    const host = (headerList.get("host") || "").toLowerCase().split(":")[0];
    if (
      host &&
      host !== "localhost" &&
      !host.startsWith("127.") &&
      !host.endsWith(".vercel.app") &&
      !host.endsWith(".run.app")
    ) {
      const parts = host.split(".");
      if (parts.length >= 3 && parts[0] !== "www" && /^[a-z0-9-]+$/.test(parts[0])) {
        return parts[0];
      }
    }
  } catch {
    // Fallback to environment / default tenant
  }

  const envTenant = process.env.NEXT_PUBLIC_TENANT_ID?.trim().toLowerCase();
  if (envTenant && /^[a-z0-9-]+$/.test(envTenant)) {
    return envTenant;
  }

  return DEFAULT_TENANT_ID;
}

export async function generateViewport(): Promise<Viewport> {
  const tenantId = await resolveServerTenantId();
  const profile = getTenantSeoProfile(tenantId);
  return {
    themeColor: profile.primaryColor,
    width: "device-width",
    initialScale: 1,
  };
}

export async function generateMetadata(): Promise<Metadata> {
  const tenantId = await resolveServerTenantId();
  const profile = getTenantSeoProfile(tenantId);
  const siteUrl =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    "https://pizzaria-paulistano.vercel.app";

  const fullTitle = `${profile.storeName} — ${profile.tagline}`;
  const richDescription = `${profile.description} 📍 ${profile.streetAddress}, ${profile.neighborhood} - ${profile.addressLocality}/${profile.addressRegion}.`;

  return {
    metadataBase: new URL(siteUrl),
    manifest: "/manifest.json",
    applicationName: profile.storeName,
    appleWebApp: {
      capable: true,
      statusBarStyle: "black-translucent",
      title: profile.storeName,
    },
    icons: {
      icon: [
        { url: "/icon-192.svg", sizes: "192x192", type: "image/svg+xml" },
        { url: "/icon-512.svg", sizes: "512x512", type: "image/svg+xml" },
      ],
      apple: [
        { url: "/icon-192.svg", sizes: "192x192", type: "image/svg+xml" },
      ],
    },
    title: {
      default: fullTitle,
      template: `%s | ${profile.storeName}`,
    },
    description: richDescription,
    keywords: profile.keywords,
    alternates: {
      canonical: `${siteUrl}/?tenant=${profile.tenantId}`,
    },
    openGraph: {
      type: "website",
      locale: "pt_BR",
      url: `${siteUrl}/?tenant=${profile.tenantId}`,
      siteName: profile.storeName,
      title: fullTitle,
      description: richDescription,
      images: [
        {
          url: profile.coverImage,
          width: 1200,
          height: 630,
          alt: `${profile.storeName} - Cardápio Digital e Delivery`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description: richDescription,
      images: [profile.coverImage],
    },
    other: {
      "mobile-web-app-capable": "yes",
      "apple-mobile-web-app-capable": "yes",
      "apple-mobile-web-app-status-bar-style": "black-translucent",
      "geo.region": `BR-${profile.addressRegion}`,
      "geo.placename": `${profile.neighborhood}, ${profile.addressLocality}`,
      "geo.position": `${profile.latitude};${profile.longitude}`,
      ICBM: `${profile.latitude}, ${profile.longitude}`,
    },
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const tenantId = await resolveServerTenantId();

  return (
    <html
      lang="pt-BR"
      className={`${inter.variable} ${spaceGrotesk.variable} ${playfair.variable}`}
    >
      <body className="antialiased font-sans bg-[#FFFDFB] text-[#2D1B14]">
        <PwaRegister />
        <SeoStructuredData initialTenantId={tenantId} />
        {children}
      </body>
    </html>
  );
}
