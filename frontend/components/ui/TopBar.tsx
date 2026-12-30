'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LogOut, Building2, User, Bot } from 'lucide-react';
import VersionBadge from '@/components/ui/VersionBadge';
import { useAuth } from '@/lib/authContext';

interface TopBarProps {
  variant?: 'customer' | 'dealer';
  rightSlot?: React.ReactNode;
}

export default function TopBar({ variant = 'customer', rightSlot }: TopBarProps) {
  const isDealer = variant === 'dealer';
  const { user, logout } = useAuth();
  const router = useRouter();

  function handleLogout() {
    logout();
    router.push('/login');
  }

  return (
    <header className="sticky top-0 z-20 glass-header border-b border-light-outline-variant">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-gutter-md px-gutter-lg">

        {/* Logo + Wordmark */}
        <div className="flex items-center gap-gutter-sm">
          <Link
            href={isDealer ? '/admin/dashboard' : '/chat'}
            className="flex items-center gap-gutter-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-md"
          >
            <span className="glass-logo-badge relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md">
              <Image src="/logo.png" alt="Manzilo logo" width={36} height={36} className="h-9 w-9 object-cover" priority />
            </span>
            <span className="font-headline text-headline-md text-light-on-surface">Manzilo</span>
          </Link>

          {isDealer && (
            <span className="hidden sm:inline-flex items-center rounded-full bg-light-surface-container px-gutter-sm py-gutter-xs text-light-on-surface-variant">
              <span className="font-label text-label-md">Dealer Console</span>
            </span>
          )}
        </div>

        {/* Right */}
        <div className="flex items-center gap-gutter-sm">
          <VersionBadge />
          {rightSlot}

          {/* Dealer nav links */}
          {isDealer && (
            <nav className="hidden md:flex items-center gap-gutter-xs">
              <Link href="/admin/dashboard"
                className="inline-flex items-center gap-gutter-xs rounded-full px-gutter-md py-gutter-xs font-label text-label-md text-light-on-surface-variant transition-colors hover:bg-light-surface-container-low hover:text-light-on-surface">
                Dashboard
              </Link>
              <Link href="/admin/agents"
                className="inline-flex items-center gap-gutter-xs rounded-full px-gutter-md py-gutter-xs font-label text-label-md text-light-on-surface-variant transition-colors hover:bg-light-surface-container-low hover:text-light-on-surface">
                <Bot size={14} />
                Agents
              </Link>
            </nav>
          )}

          {/* User pill */}
          {user && (
            <div className="hidden sm:flex items-center gap-gutter-sm glass-subcard rounded-full border border-light-outline-variant px-gutter-sm py-gutter-xs">
              <span className="flex items-center justify-center h-6 w-6 rounded-full bg-light-primary-container text-light-on-primary-container font-label text-label-sm">
                {user.avatarInitials}
              </span>
              <span className="flex items-center gap-gutter-xs font-label text-label-md text-light-on-surface">
                {user.role === 'dealer' ? <Building2 size={13} /> : <User size={13} />}
                <span className="max-w-[120px] truncate">{user.name}</span>
              </span>
            </div>
          )}

          {/* Switch view */}
          <Link
            href={isDealer ? '/chat' : '/admin/dashboard'}
            className="inline-flex items-center justify-center gap-gutter-sm rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm text-light-on-surface transition-colors duration-state-change hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
          >
            <span className="font-label text-label-lg">{isDealer ? 'Customer view' : 'Dealer console'}</span>
          </Link>

          {/* Logout */}
          {user && (
            <button type="button" onClick={handleLogout} aria-label="Sign out"
              className="inline-flex items-center justify-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest p-2 text-light-on-surface-variant transition-colors duration-state-change hover:bg-light-error-container hover:text-light-error focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary">
              <LogOut size={16} />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
