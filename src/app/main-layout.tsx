"use client";

import { AppSidebar } from "@/components/custom/app-sidebar";
import { MobileTopBar } from "@/components/custom/mobile-nav";
import { OnboardingDrawer } from "@/components/custom/onboarding-drawer";
import { PortalTour } from "@/components/custom/portal-tour";
import { ShopifyOauthReturn } from "@/components/custom/shopify-oauth-return";
import { WooCommerceReturn } from "@/components/custom/woocommerce-return";
import {
  StoreDeactivated,
  StoreDeactivatedBanner,
} from "@/components/custom/store-deactivated-banner";
import { StoreNotConnected } from "@/components/custom/store-not-connected";
import { StorePaused } from "@/components/custom/store-paused";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import {
  isAreaVisible,
  resolveSubSidebarKey,
  sidebarMenus,
  SubSidebarMenuItem,
} from "@/lib/sidebar-navs";
import {
  Suspense,
  useCallback,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { useSession } from "next-auth/react";
import { useIsBelowLg, useIsBelowXl } from "@/hooks/use-narrow-viewport";
import { useOnReturn } from "@/hooks/use-on-return";
import { useStorePaused } from "@/hooks/use-plan-feature";
import { useStoreConnection } from "@/hooks/use-store-connection";
import { SubSidebarContext } from "@/hooks/use-sub-sidebar";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { isAuthPage } from "@/lib/auth-routes";
import { cn } from "@/lib/utils";
import { GetStores } from "@/redux/api-slice/stores-slice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { usePathname, useRouter } from "next/navigation";

const noopSubscribe = () => () => {};

// What a paused store (no plan) can still open, read-only (user,
// 2026-12-10): the dashboard, threads, Catalog (customers and orders), the
// stores list, company info, staff (no new staff), AI usage, plans and
// payment history. Django refuses the rest.

const OPEN_WHILE_PAUSED = [
  "/",
  "/settings/general",
  "/settings/store",
  "/settings/staff-management",
  "/settings/billing",
];

// Full-screen inboxes: no deactivated banner over them (user, 2026-12-22).
const HIDE_DEACTIVATED_BANNER = ["/support", "/helpdesk"];
// Live chat has nothing to show while the app is uninstalled, so it gets
// a full page instead (user, 2026-12-22).
const DEACTIVATED_PAGE = "/support";

function StoreLoading() {
  return (
    <Empty className="w-full h-full">
      <EmptyHeader>
        <EmptyMedia>
          <Spinner />
        </EmptyMedia>
        <EmptyTitle>Retrieving Stores</EmptyTitle>
        <EmptyDescription>
          Please wait while we retrieve the stores of your account. Do not
          refresh the page.
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}

export default function MainLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { GetStoresIsLoading } = useAppSelector(
    (state) => state.GetStoresReducer.GetStoresState,
  );
  const pathname = usePathname();

  // Collapses the sub-sidebar only. The icon rail is the app's navigation
  // and stays put — the width worth reclaiming is the sub-sidebar's 14rem,
  // not the rail's 3.5rem.
  //
  // Below 1024px it starts collapsed. That is only the default: the toggle
  // on the rail still wins, until the viewport crosses the breakpoint
  // (rotating an iPad), when the default for the new size applies again.
  const isNarrow = useIsBelowLg();
  const isBelowXl = useIsBelowXl();

  // Derived from the route, so it survives a refresh and works on a deep
  // link. Computed here rather than in AppSidebar because the sidebar's
  // width is a provider-level CSS variable that both the layout gap and the
  // fixed container read.
  const routeSubSidebarKey = resolveSubSidebarKey(pathname);
  // A role that cannot open the area gets no area menu beside its lock
  // screen. Checked only after hydration: the server renders without a
  // session, so hiding it there would flash for everyone who may open it.
  const { data: session, status } = useSession();

  // The proxy's rule again, in the browser, for a sign-in page served from
  // a cache: a logged-in user goes to the dashboard. The other way round is
  // left to the proxy and to axios' 401 → sign-out: next-auth also reads a
  // failed session check (a network blip on tab focus) as "unauthenticated",
  // so acting on that here would throw logged-in users out.
  const router = useRouter();
  const authPage = isAuthPage(pathname);
  const loggedInOnAuthPage = status === "authenticated" && authPage;
  useEffect(() => {
    if (loggedInOnAuthPage) router.replace("/");
  }, [loggedInOnAuthPage, router]);
  const hydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  // No store yet: the company hasn't onboarded, so the owner gets the
  // onboarding drawer and the page behind it makes no data calls.
  const connection = useStoreConnection();
  // Back on this tab (the app may have been uninstalled or installed in
  // Shopify meanwhile): the stores again, quietly, so the deactivated
  // banner and Billing show the store as it is now.
  const dispatch = useAppDispatch();
  const signedIn = status === "authenticated" && !authPage;
  const refreshStores = useCallback(() => {
    dispatch(GetStores({ silent: true }));
  }, [dispatch]);
  useOnReturn(refreshStores, signedIn);
  const notConnectedPage = hydrated && connection === "none";
  const deactivatedPage =
    hydrated &&
    connection === "deactivated" &&
    (pathname === DEACTIVATED_PAGE ||
      !!pathname?.startsWith(`${DEACTIVATED_PAGE}/`));
  // A paused store shows its paused page instead of every other page.
  const paused = useStorePaused();
  const pausedPage =
    hydrated &&
    paused &&
    !OPEN_WHILE_PAUSED.some(
      // The page itself or a page under it ("/" is the dashboard only).
      (path) => pathname === path || pathname?.startsWith(`${path}/`),
    );
  // The paused page gets no area menu (the help desk's would show its
  // counts), except Settings: its menu leads to the pages still open.
  const subSidebarKey =
    routeSubSidebarKey &&
    hydrated &&
    (!isAreaVisible(routeSubSidebarKey, session?.user) ||
      (pausedPage && routeSubSidebarKey !== "settings"))
      ? null
      : routeSubSidebarKey;

  // The help desk needs an iPad's whole width for its list and
  // conversation, so its panel also starts collapsed below 1280px.
  const startsHidden = isNarrow || (subSidebarKey === "helpdesk" && isBelowXl);
  const [toggled, setToggled] = useState<{
    atNarrow: boolean;
    hidden: boolean;
  } | null>(null);
  const subSidebarHidden =
    toggled && toggled.atNarrow === startsHidden
      ? toggled.hidden
      : startsHidden;
  const subSidebarItems: SubSidebarMenuItem | null = subSidebarKey
    ? (sidebarMenus.navSubSidebar?.[subSidebarKey] ?? null)
    : null;
  const hasSubSidebar = subSidebarItems !== null;
  // On a narrow screen the open menu floats over the page rather than
  // taking 14rem out of it, and closes once a destination is picked.
  const subSidebarOverlays = isNarrow && hasSubSidebar && !subSidebarHidden;
  const toggleSubSidebar = () =>
    setToggled({ atNarrow: startsHidden, hidden: !subSidebarHidden });

  if (authPage) {
    return <>{children}</>;
  }

  return (
    // `open` is pinned false so the sidebar is permanently in its collapsed
    // (icon) state — that state is what drives every icon-mode style, so
    // letting it expand is what made labels spill out of the rail. Hiding is
    // therefore its own concern, not the provider's `open`.
    //
    // Widening happens through --sidebar-width-icon, the width a collapsed
    // sidebar actually uses, so a sub-sidebar gets its room while the rail
    // keeps its own fixed --rail-width.
    <SidebarProvider
      open={false}
      onOpenChange={() => {}}
      style={
        {
          // Literal values: the rail keeps 3.5rem, and the collapsed
          // sidebar grows by the sub-sidebar's width when one is open.
          //
          // 14rem, not 16: the longest label in any area is "Widget
          // Customisation" at roughly 12.5rem including its icon and
          // padding, so the extra two were empty gutter on every screen —
          // and the panes that matter are to the right of it.
          // The page only ever reserves the rail's width while the menu
          // overlays it.
          ...(isNarrow ? { "--sidebar-gap-width": "3.5rem" } : {}),
          "--sidebar-width-icon":
            hasSubSidebar && !subSidebarHidden
              ? "calc(3.5rem + 14rem)"
              : "3.5rem",
        } as React.CSSProperties
      }
    >
      {/* The sidebar reads the query string to decide which sub-nav entry
          is active, and useSearchParams opts a route out of static
          rendering unless it sits under a boundary. */}
      {subSidebarOverlays && (
        <div
          aria-hidden
          className="fixed inset-0 z-[9] bg-black/30"
          onClick={toggleSubSidebar}
        />
      )}
      <Suspense fallback={null}>
        <AppSidebar
          subSidebarItems={subSidebarItems}
          subSidebarHidden={subSidebarHidden}
          onToggleSubSidebar={toggleSubSidebar}
          onSubSidebarNavigate={() => {
            if (isNarrow) setToggled({ atNarrow: true, hidden: true });
          }}
          className={subSidebarOverlays ? "shadow-2xl" : undefined}
        />
      </Suspense>
      <SidebarInset>
        {/* Phone only: the hamburger that opens the navigation drawer. */}
        <MobileTopBar pathname={pathname} />
        {/* Read a store connect's return params from the query string. */}
        <Suspense fallback={null}>
          <ShopifyOauthReturn />
          <WooCommerceReturn />
          <OnboardingDrawer />
        </Suspense>
        {/* The first-visit guided tour, and its replay from the user menu. */}
        <PortalTour />
        <div className="flex flex-1 flex-col">
          <div className="@container/main flex flex-1 flex-col gap-2">
            {/* No vertical padding here: each page owns its spacing with a
                uniform p-4 container, and the full-bleed screens (help desk,
                live support, social inbox/feed) fill the viewport edge to
                edge. Padding added here would double up on every page. */}
            <div className={cn("flex flex-col", "h-full")}>
              <SubSidebarContext.Provider
                value={{ hidden: subSidebarHidden, toggle: toggleSubSidebar }}
              >
                {!GetStoresIsLoading &&
                  !HIDE_DEACTIVATED_BANNER.some(
                    (path) =>
                      pathname === path || pathname?.startsWith(`${path}/`),
                  ) && <StoreDeactivatedBanner />}
                {GetStoresIsLoading || connection === "loading" ? (
                  <StoreLoading />
                ) : notConnectedPage ? (
                  <StoreNotConnected />
                ) : deactivatedPage ? (
                  <StoreDeactivated />
                ) : pausedPage ? (
                  <StorePaused />
                ) : (
                  children
                )}
              </SubSidebarContext.Provider>
            </div>
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
