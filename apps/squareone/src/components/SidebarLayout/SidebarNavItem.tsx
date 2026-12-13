import Link from 'next/link';
import type { KeyboardEvent, MouseEvent } from 'react';
import React, { useRef } from 'react';

import type { NavItem } from './SidebarLayout';
import styles from './SidebarNavItem.module.css';

export type SidebarNavItemProps = {
  item: NavItem;
  /** Whether this item is the sidebar's highlighted (active) item. */
  isActive: boolean;
  /**
   * Whether the active item is highlighted as an ancestor of the current page
   * (the page lies beneath the item's href) rather than being the page itself.
   * An exact match carries `aria-current="page"`; an ancestor match carries
   * `aria-current="true"`. Both get the active style.
   */
  isAncestor?: boolean;
  onNavigate: (e?: MouseEvent | KeyboardEvent) => void;
};

/*
 * Individual navigation item component that renders a single navigation link
 * with proper visual states including hover, focus, and active/current states.
 * Supports both desktop and mobile layouts with consistent styling.
 */
export default function SidebarNavItem({
  item,
  isActive,
  isAncestor = false,
  onNavigate,
}: SidebarNavItemProps) {
  const linkRef = useRef<HTMLAnchorElement>(null);

  const handleClick = (e: MouseEvent) => {
    onNavigate(e);
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      // Let Next.js Link handle navigation, only call onNavigate for side effects
      onNavigate(e);
    }
  };

  return (
    <Link
      ref={linkRef}
      href={item.href}
      className={isActive ? styles.linkActive : styles.link}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      aria-current={isActive ? (isAncestor ? 'true' : 'page') : undefined}
      data-testid="sidebar-nav-item"
    >
      {item.label}
    </Link>
  );
}
