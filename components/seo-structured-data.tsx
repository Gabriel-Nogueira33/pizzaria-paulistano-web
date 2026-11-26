'use client';

import { useEffect, useState } from 'react';
import {
  DEFAULT_TENANT_ID,
  resolveTenantId,
  getTenantSeoProfile,
} from '@/lib/tenant';

interface SeoStructuredDataProps {
  initialTenantId?: string;
}

export default function SeoStructuredData({
  initialTenantId = DEFAULT_TENANT_ID,
}: SeoStructuredDataProps) {
  const [tenantId, setTenantId] = useState<string>(initialTenantId);

  useEffect(() => {
    setTenantId(resolveTenantId());
  }, []);

  const profile = getTenantSeoProfile(tenantId);
  const siteUrl =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    'https://pizzaria-paulistano.vercel.app';

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
    '@id': `${siteUrl}/#restaurant-${profile.tenantId}`,
    name: profile.storeName,
    description: profile.description,
    url: `${siteUrl}/?tenant=${profile.tenantId}`,
    telephone: profile.phone,
    priceRange: profile.priceRange,
    servesCuisine: profile.servesCuisine,
    image: [profile.coverImage, profile.logoImage],
    logo: profile.logoImage,
    address: {
      '@type': 'PostalAddress',
      streetAddress: profile.streetAddress,
      addressNeighborhood: profile.neighborhood,
      addressLocality: profile.addressLocality,
      addressRegion: profile.addressRegion,
      postalCode: profile.postalCode,
      addressCountry: profile.country,
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: profile.latitude,
      longitude: profile.longitude,
    },
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: [
          'Monday',
          'Tuesday',
          'Wednesday',
          'Thursday',
          'Sunday',
        ],
        opens: '18:00',
        closes: '23:30',
      },
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Friday', 'Saturday'],
        opens: '18:00',
        closes: '23:59',
      },
    ],
    potentialAction: {
      '@type': 'OrderAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${siteUrl}/?tenant=${profile.tenantId}`,
        inLanguage: 'pt-BR',
        actionPlatform: [
          'http://schema.org/DesktopWebPlatform',
          'http://schema.org/MobileWebPlatform',
        ],
      },
      deliveryMethod: ['http://purl.org/goodrelations/v1#DeliveryModeOwnFleet'],
    },
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}
