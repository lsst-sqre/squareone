import type { KeyboardEvent, MouseEvent } from 'react';
import React from 'react';

import {
  type ActiveNavMatch,
  isNavItemExpanded,
  resolveActiveNavItem,
} from './activeNavItem';
import type { NavItem, NavSection } from './SidebarLayout';
import SidebarNavItem from './SidebarNavItem';
import styles from './SidebarNavSection.module.css';

export type SidebarNavSectionProps = {
  section: NavSection;
  sectionIndex: number;
  currentPath: string;
  /**
   * The sidebar's active item, resolved across every section (`null` when no
   * item contains the current path). When omitted, the section resolves the
   * active item among its own items.
   */
  activeMatch?: ActiveNavMatch | null;
  onNavigate: (e?: MouseEvent | KeyboardEvent) => void;
};

/*
 * Navigation section component that handles rendering of a single navigation
 * section with optional label and list of navigation items. Conditionally
 * renders the section label based on whether it's provided. An item's
 * children render as an indented nested list while the current path is the
 * item's page or lies beneath it.
 */
export default function SidebarNavSection({
  section,
  sectionIndex,
  currentPath,
  activeMatch,
  onNavigate,
}: SidebarNavSectionProps) {
  const active =
    activeMatch === undefined
      ? resolveActiveNavItem([section], currentPath)
      : activeMatch;

  const renderItems = (items: NavItem[], keyPrefix: string) =>
    items.map((item, itemIndex) => {
      const key = `${keyPrefix}-${itemIndex}`;
      const isActive = active !== null && active.href === item.href;
      return (
        <li className={styles.item} key={key}>
          <SidebarNavItem
            item={item}
            isActive={isActive}
            isAncestor={isActive && !active.exact}
            onNavigate={onNavigate}
          />
          {item.children && isNavItemExpanded(item, currentPath) && (
            <ul className={styles.childList}>
              {renderItems(item.children, key)}
            </ul>
          )}
        </li>
      );
    });

  return (
    <div className={styles.section} data-testid={`nav-section-${sectionIndex}`}>
      {section.label && (
        <h3 className={styles.label} data-testid="section-label">
          {section.label}
        </h3>
      )}

      <ul className={styles.list}>
        {renderItems(section.items, `${sectionIndex}`)}
      </ul>
    </div>
  );
}
