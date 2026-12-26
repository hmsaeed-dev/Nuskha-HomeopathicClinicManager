/**
 * Who makes Nuskha. Used by both the desktop shell and the screens.
 *
 * This is the software's identity, not the clinic's: it is fixed here and has
 * no setting. A clinic's own name and details live in Settings > Clinic Profile.
 */
export const PRODUCT = {
  name: 'Nuskha',
  tagline: 'Offline homoeopathic clinic software',
  maker: 'HMSaeed',
  makerUrl: 'https://hmsaeed.com',
  website: 'https://nuskha.hmsaeed.com',
  websiteLabel: 'nuskha.hmsaeed.com',
  sourceUrl: 'https://github.com/hmsaeed-dev/nuskha-clinic',
  copyright: '© 2026 HMSaeed',
  license: 'GNU AGPL v3',
  licenseUrl: 'https://www.gnu.org/licenses/agpl-3.0.html',
  /** Shown wherever the app states its license. The full terms are in NOTICE.md. */
  legalNotice:
    'Free software: you may share and change it under the GNU Affero General Public License, version 3. It comes with no warranty. Modified versions must credit Nuskha by HMSaeed and use a different name and logo.',
} as const;
