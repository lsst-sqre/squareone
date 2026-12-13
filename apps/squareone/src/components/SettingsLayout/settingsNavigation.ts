import type { AppConfigContextValue } from '../../hooks/useStaticConfig';
import type { NavSection } from '../SidebarLayout';

/**
 * Generates settings navigation configuration based on app config.
 * Filters navigation items based on configuration settings.
 *
 * Account (`/settings`) is the section root, not the parent of the pages
 * beside it, so it is `exact`: highlighted only on its own page. Each other
 * item stays highlighted, as an ancestor, on the pages beneath it.
 */
export function getSettingsNavigation(
  _config: AppConfigContextValue
): NavSection[] {
  const navigation: NavSection[] = [
    {
      items: [
        { href: '/settings', label: 'Account', exact: true },
        { href: '/settings/tokens', label: 'Access tokens' },
        { href: '/settings/quotas', label: 'Quotas' },
        { href: '/settings/sessions', label: 'Sessions' },
      ],
    },
  ];

  return navigation;
}
