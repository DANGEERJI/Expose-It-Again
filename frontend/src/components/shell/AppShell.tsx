"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  Home,
  Compass,
  Plus,
  User,
  LogOut,
  MapPin,
  Flame,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { Logo } from "@/components/ui/Logo";
import { Avatar } from "@/components/ui/Avatar";
import { Tooltip, TooltipProvider } from "@/components/ui/Tooltip";
import { Skeleton } from "@/components/ui/Skeleton";
import { useCurrentUser } from "@/lib/hooks/useCurrentUser";
import { useStatesSummary } from "@/lib/hooks/useStatesSummary";
import { CATEGORIES } from "@/lib/categories";
import { logout } from "@/lib/api/auth";

export interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data: currentUser, isLoading: isUserLoading } = useCurrentUser();
  const { states, isError: isStatesError } = useStatesSummary();

  const handleLogout = async () => {
    try {
      await logout();
    } catch {
      // ignore network errors on logout
    }
    queryClient.clear();
    router.push("/login");
  };

  const username = currentUser?.userName || "User";
  const profileHref = currentUser?.userName ? `/u/${currentUser.userName}` : "/login";

  // Navigation Items
  const navItems = [
    {
      label: "Home",
      href: "/dashboard",
      icon: Home,
      isActive: pathname === "/dashboard",
    },
    {
      label: "Explore",
      href: "/explore",
      icon: Compass,
      isActive: pathname.startsWith("/explore"),
    },
    {
      label: "Profile",
      href: profileHref,
      icon: User,
      isActive: pathname.startsWith("/u/"),
    },
  ];

  // Top 5 states by postCount for RightRail
  const topStates = React.useMemo(() => {
    if (isStatesError || !states || states.length === 0) return [];
    const sorted = [...states]
      .filter((s) => s.postCount > 0)
      .sort((a, b) => b.postCount - a.postCount)
      .slice(0, 5);
    return sorted;
  }, [states, isStatesError]);

  // Loading Skeleton State for AppShell
  if (isUserLoading) {
    return (
      <div className="min-h-screen w-full bg-canvas text-fg flex flex-col md:flex-row">
        {/* Skeleton SideNav */}
        <aside className="hidden md:flex flex-col shrink-0 h-screen sticky top-0 border-r border-line bg-surface/40 md:w-[4.5rem] lg:w-[15rem] h-dvh px-3 lg:px-4 py-4 justify-between">
          <div className="space-y-6">
            <Skeleton className="w-8 h-8 rounded-[8px]" />
            <div className="space-y-3 pt-4">
              <Skeleton className="w-full h-10 rounded-[--radius-control]" />
              <Skeleton className="w-full h-10 rounded-[--radius-control]" />
              <Skeleton className="w-full h-10 rounded-[--radius-control]" />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Skeleton className="w-9 h-9 rounded-full shrink-0" />
            <Skeleton className="hidden lg:block w-24 h-4" />
          </div>
        </aside>

        {/* Skeleton Center Content */}
        <main className="flex-1 min-w-0 min-h-screen px-[clamp(1rem,2vw,2.5rem)] pt-4 md:pt-6 pb-24 md:pb-8 space-y-4">
          <Skeleton className="w-48 h-8 rounded-[--radius-control]" />
          <Skeleton className="w-full h-24 rounded-[--radius-card]" />
          <Skeleton className="w-full h-48 rounded-[--radius-card]" />
        </main>
      </div>
    );
  }

  return (
    <TooltipProvider delayDuration={200}>
      <div className="min-h-screen w-full bg-canvas text-fg flex flex-col">
        {/* Skip to Content accessible link */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-accent focus:text-accent-fg focus:rounded-[--radius-control] focus:outline-none focus:shadow-lg font-medium text-xs tracking-wide"
        >
          Skip to content
        </a>

        {/* Mobile TopBar (< md) */}
        <header className="md:hidden sticky top-0 z-30 w-full h-14 bg-canvas border-b border-line px-4 flex items-center justify-between">
          <Logo size="sm" href="/dashboard" />
          <Link
            href={profileHref}
            className="flex items-center gap-2 p-1 rounded-full hover:ring-2 hover:ring-accent transition-all"
            aria-label={`Profile of ${username}`}
          >
            <Avatar username={username} size={28} />
          </Link>
        </header>

        {/* Body Container */}
        <div className="flex-1 w-full max-w-[120rem] mx-auto flex">
          {/* SideNav (Tablet 72px rail, Desktop 240px rail) */}
          <nav
            aria-label="Main Navigation"
            className="hidden md:flex flex-col shrink-0 h-screen sticky top-0 border-r border-line bg-surface/30 backdrop-blur-xs select-none md:w-[4.5rem] lg:w-[15rem] h-dvh px-2.5 lg:px-4 py-5 justify-between"
          >
            {/* Top section: Logo & Nav items */}
            <div className="space-y-6">
              {/* Logo */}
              <div className="flex items-center px-1">
                <Logo
                  size="md"
                  showText={true}
                  href="/dashboard"
                  className="hidden lg:inline-flex"
                />
                <Logo
                  size="md"
                  showText={false}
                  href="/dashboard"
                  className="inline-flex lg:hidden mx-auto"
                />
              </div>

              {/* Navigation links */}
              <div className="space-y-1.5 pt-2">
                {/* Home */}
                <Tooltip side="right" content="Home" className="lg:hidden">
                  <Link
                    href="/dashboard"
                    aria-current={navItems[0].isActive ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3.5 px-3 py-2.5 rounded-[--radius-control] text-sm font-medium transition-colors",
                      navItems[0].isActive
                        ? "bg-accent-soft text-accent font-semibold"
                        : "text-fg-muted hover:bg-surface-2 hover:text-fg",
                      "justify-center lg:justify-start"
                    )}
                  >
                    <Home className="w-5 h-5 shrink-0" />
                    <span className="hidden lg:inline">Home</span>
                  </Link>
                </Tooltip>

                {/* Explore */}
                <Tooltip side="right" content="Explore" className="lg:hidden">
                  <Link
                    href="/explore"
                    aria-current={navItems[1].isActive ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3.5 px-3 py-2.5 rounded-[--radius-control] text-sm font-medium transition-colors",
                      navItems[1].isActive
                        ? "bg-accent-soft text-accent font-semibold"
                        : "text-fg-muted hover:bg-surface-2 hover:text-fg",
                      "justify-center lg:justify-start"
                    )}
                  >
                    <Compass className="w-5 h-5 shrink-0" />
                    <span className="hidden lg:inline">Explore</span>
                  </Link>
                </Tooltip>

                {/* Profile */}
                <Tooltip side="right" content="Profile" className="lg:hidden">
                  <Link
                    href={profileHref}
                    aria-current={navItems[2].isActive ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3.5 px-3 py-2.5 rounded-[--radius-control] text-sm font-medium transition-colors",
                      navItems[2].isActive
                        ? "bg-accent-soft text-accent font-semibold"
                        : "text-fg-muted hover:bg-surface-2 hover:text-fg",
                      "justify-center lg:justify-start"
                    )}
                  >
                    <User className="w-5 h-5 shrink-0" />
                    <span className="hidden lg:inline">Profile</span>
                  </Link>
                </Tooltip>
              </div>

              {/* Create Issue Action Button */}
              <div className="pt-2">
                <Tooltip side="right" content="Report issue" className="lg:hidden">
                  <Link
                    href="/create"
                    className="w-full flex items-center justify-center gap-2 h-11 rounded-[--radius-control] bg-accent hover:bg-accent-hover text-accent-fg font-medium shadow-sm transition-colors active:scale-98"
                    aria-label="Report issue"
                  >
                    <Plus className="w-5 h-5" />
                    <span className="hidden lg:inline">Report issue</span>
                  </Link>
                </Tooltip>
              </div>
            </div>

            {/* Bottom Section: User Mini-card & Log out */}
            <div className="pt-4 border-t border-line/60">
              {/* Desktop User Mini-card */}
              <div className="hidden lg:flex items-center justify-between p-1.5 rounded-[--radius-control] hover:bg-surface-2 transition-colors">
                <Link
                  href={profileHref}
                  className="flex items-center gap-2.5 min-w-0"
                  aria-label={`Logged in as ${username}`}
                >
                  <Avatar username={username} size={36} />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-fg truncate">
                      {username}
                    </p>
                    <p className="text-[11px] text-fg-subtle truncate">
                      View profile
                    </p>
                  </div>
                </Link>

                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Log out"
                  className="p-1.5 text-fg-muted hover:text-danger rounded-[4px] hover:bg-surface-3 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>

              {/* Tablet Icon Rail Mini-Card */}
              <div className="flex lg:hidden flex-col items-center gap-3">
                <Tooltip side="right" content={`Profile: ${username}`}>
                  <Link href={profileHref} aria-label={`Profile of ${username}`}>
                    <Avatar username={username} size={36} />
                  </Link>
                </Tooltip>

                <Tooltip side="right" content="Log out">
                  <button
                    type="button"
                    onClick={handleLogout}
                    aria-label="Log out"
                    className="p-2 text-fg-muted hover:text-danger rounded-[--radius-control] hover:bg-surface-2 transition-colors"
                  >
                    <LogOut className="w-5 h-5" />
                  </button>
                </Tooltip>
              </div>
            </div>
          </nav>

          {/* Centre Main Content (max 680px) */}
          <main
            id="main-content"
            className="flex-1 min-w-0 w-full min-h-screen px-[clamp(1rem,2vw,2.5rem)] pt-4 md:pt-6 pb-24 md:pb-8"
          >
            {children}
          </main>

          {/* RightRail (Desktop >= xl sticky 320px) */}
          <aside
            aria-label="Explore and categories"
            className="hidden xl:block w-[clamp(18rem,22vw,23rem)] shrink-0 sticky top-0 h-dvh overflow-y-auto pl-6 pr-2 py-6 space-y-6"
          >
            {/* Top 5 States by Issue Count */}
            {topStates.length > 0 && (
              <div className="p-4 rounded-[--radius-card] border border-line bg-surface/60 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-fg-muted uppercase tracking-wider">
                  <Flame className="w-3.5 h-3.5 text-accent" />
                  <span>Browse by state</span>
                </div>
                <div className="divide-y divide-line/40">
                  {topStates.map((state) => (
                    <Link
                      key={state.code}
                      href={`/dashboard?state=${encodeURIComponent(state.code)}`}
                      className="py-2.5 flex items-center justify-between text-xs text-fg hover:text-accent transition-colors group"
                    >
                      <div className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-fg-muted group-hover:text-accent" />
                        <span className="font-medium">{state.name}</span>
                      </div>
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-accent/10 text-accent font-semibold">
                        {state.postCount}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Category Quick Filters */}
            <div className="p-4 rounded-[--radius-card] border border-line bg-surface/60 space-y-3">
              <h3 className="text-xs font-semibold text-fg-muted uppercase tracking-wider">
                Categories
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map((cat) => {
                  const Icon = cat.icon;
                  return (
                    <Link
                      key={cat.value}
                      href={`/dashboard?cat=${encodeURIComponent(cat.value)}`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-surface-2 hover:bg-surface-3 text-fg-muted hover:text-fg border border-line hover:border-line-strong transition-colors"
                    >
                      <Icon className="w-3 h-3 text-accent" />
                      <span>{cat.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Small Footer */}
            <footer className="pt-2 text-xs text-fg-subtle">
              © ExposeIt
            </footer>
          </aside>
        </div>

        {/* Mobile BottomNav (< md) */}
        <nav
          aria-label="Mobile Navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-canvas border-t border-line px-4 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex items-center justify-around"
        >
          {/* Home */}
          <Link
            href="/dashboard"
            aria-current={navItems[0].isActive ? "page" : undefined}
            aria-label="Home"
            className={cn(
              "flex flex-col items-center gap-1 p-2 rounded-[--radius-control] text-xs font-medium transition-colors",
              navItems[0].isActive ? "text-accent" : "text-fg-muted hover:text-fg"
            )}
          >
            <Home className="w-5 h-5" />
            <span className="text-[10px]">Home</span>
          </Link>

          {/* Explore */}
          <Link
            href="/explore"
            aria-current={navItems[1].isActive ? "page" : undefined}
            aria-label="Explore"
            className={cn(
              "flex flex-col items-center gap-1 p-2 rounded-[--radius-control] text-xs font-medium transition-colors",
              navItems[1].isActive ? "text-accent" : "text-fg-muted hover:text-fg"
            )}
          >
            <Compass className="w-5 h-5" />
            <span className="text-[10px]">Explore</span>
          </Link>

          {/* Centre Create Circle */}
          <Link
            href="/create"
            aria-label="Report issue"
            className="w-11 h-11 -mt-4 rounded-full bg-accent text-accent-fg flex items-center justify-center shadow-md active:scale-95 transition-transform"
          >
            <Plus className="w-6 h-6 stroke-[2.5]" />
          </Link>

          {/* Profile */}
          <Link
            href={profileHref}
            aria-current={navItems[2].isActive ? "page" : undefined}
            aria-label="Profile"
            className={cn(
              "flex flex-col items-center gap-1 p-2 rounded-[--radius-control] text-xs font-medium transition-colors",
              navItems[2].isActive ? "text-accent" : "text-fg-muted hover:text-fg"
            )}
          >
            <User className="w-5 h-5" />
            <span className="text-[10px]">Profile</span>
          </Link>
        </nav>
      </div>
    </TooltipProvider>
  );
}
