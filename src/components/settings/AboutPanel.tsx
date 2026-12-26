import React from 'react';
import Image from 'next/image';
import { CodeXml, ExternalLink, Globe, Scale, UserRound } from 'lucide-react';
import { PRODUCT } from '../../../desktop/product';

const LINKS = [
  { label: 'Website', value: PRODUCT.websiteLabel, href: PRODUCT.website, icon: Globe },
  { label: 'Made by', value: PRODUCT.maker, href: PRODUCT.makerUrl, icon: UserRound },
  { label: 'Source code', value: 'GitHub', href: PRODUCT.sourceUrl, icon: CodeXml },
  { label: 'Licence', value: PRODUCT.license, href: PRODUCT.licenseUrl, icon: Scale },
];

export const AboutPanel: React.FC = () => (
  <div className="flex flex-col gap-6">
    <div className="flex items-center gap-4">
      <Image
        src="/logos/nuskha-logomark-full-color.svg"
        alt=""
        width={64}
        height={64}
        className="w-16 h-16 shrink-0"
      />
      <div>
        <h3 className="font-display text-2xl font-bold tracking-tight text-content-primary">
          {PRODUCT.name}
        </h3>
        <p className="text-sm text-content-secondary">{PRODUCT.tagline}</p>
        <p className="text-sm tabular-nums text-content-secondary">
          Version {process.env.NEXT_PUBLIC_APP_VERSION}
        </p>
      </div>
    </div>

    <ul className="flex flex-col divide-y divide-border-subtle border-y border-border-subtle">
      {LINKS.map(({ label, value, href, icon: Icon }) => (
        <li key={label}>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 py-3.5 text-sm text-content-primary hover:text-brand-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary rounded-md"
          >
            <Icon className="w-4 h-4 shrink-0 text-brand-primary" />
            <span className="text-content-secondary">{label}</span>
            <span className="ml-auto font-semibold">{value}</span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0 text-content-secondary" />
          </a>
        </li>
      ))}
    </ul>

    <div className="flex flex-col gap-2 text-xs leading-relaxed text-content-secondary">
      <p>{PRODUCT.legalNotice}</p>
      <p>
        {PRODUCT.copyright}. The Nuskha name and logo belong to {PRODUCT.maker}.
      </p>
    </div>
  </div>
);
