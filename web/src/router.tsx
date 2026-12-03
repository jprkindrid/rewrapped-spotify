import {
    Outlet,
    createRootRoute,
    createRoute,
    createRouter,
    lazyRouteComponent,
    redirect,
} from "@tanstack/react-router";

import { NotFound } from "@/pages/NotFound";
import { Landing } from "@/pages/Landing";
import { validateScope } from "@/lib/scope";
import { isSignedIn, readStoredSession } from "@/lib/session";

/* Route tree (code-based, no generator):
     /               landing + sign in
     /auth/verify    emailed links land here (?token=)
     /upload         add or replace your history
     /account        profile, password, save guest data, delete
     /you            everything about your listening, scoped by ?from&to&by
       /             overview
       /top          ranked artists & tracks
       /trends       rank changes, time, variety
       /habits       when you listen, streaks
       /discovery    when you found each artist
       /on-this-day  this calendar day in every year (?day=MM-DD&year=)
       /focus        one artist (?artist=), track (&track=) or album (&album=)
   Pages other than the landing are code-split (loaded on first visit). */

const rootRoute = createRootRoute({
    component: () => <Outlet />,
    notFoundComponent: NotFound,
});

const landingRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    component: Landing,
});

const verifyRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/auth/verify",
    validateSearch: (s: Record<string, unknown>): { token?: string } => ({
        token: typeof s.token === "string" ? s.token : undefined,
    }),
    component: lazyRouteComponent(() => import("@/pages/Verify"), "VerifyPage"),
});

const uploadRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/upload",
    component: lazyRouteComponent(() => import("@/pages/Upload"), "UploadPage"),
});

const accountRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/account",
    beforeLoad: () => {
        if (readStoredSession().status !== "user") throw redirect({ to: "/" });
    },
    component: lazyRouteComponent(
        () => import("@/pages/Account"),
        "AccountPage"
    ),
});

const youRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/you",
    validateSearch: validateScope,
    beforeLoad: () => {
        if (!isSignedIn()) throw redirect({ to: "/" });
    },
    component: lazyRouteComponent(
        () => import("@/components/YouLayout"),
        "YouLayout"
    ),
});

// Each child is written out in full (not via a helper taking `path: string`)
// so TypeScript keeps the literal paths and can type-check <Link to>.
const overviewRoute = createRoute({
    getParentRoute: () => youRoute,
    path: "/",
    component: lazyRouteComponent(
        () => import("@/pages/Overview"),
        "OverviewPage"
    ),
});
const topRoute = createRoute({
    getParentRoute: () => youRoute,
    path: "/top",
    // Adds ?tab=tracks on top of the shared scope params.
    validateSearch: (
        s: Record<string, unknown>
    ): { tab?: "artists" | "tracks" } => ({
        tab: s.tab === "tracks" ? "tracks" : undefined,
    }),
    component: lazyRouteComponent(() => import("@/pages/Top"), "TopPage"),
});
const trendsRoute = createRoute({
    getParentRoute: () => youRoute,
    path: "/trends",
    component: lazyRouteComponent(() => import("@/pages/Trends"), "TrendsPage"),
});

const habitsRoute = createRoute({
    getParentRoute: () => youRoute,
    path: "/habits",
    component: lazyRouteComponent(() => import("@/pages/Habits"), "HabitsPage"),
});

const discoveryRoute = createRoute({
    getParentRoute: () => youRoute,
    path: "/discovery",
    // Adds ?artist=Name, which opens that artist's panel.
    validateSearch: (s: Record<string, unknown>): { artist?: string } => ({
        artist: typeof s.artist === "string" && s.artist ? s.artist : undefined,
    }),
    component: lazyRouteComponent(
        () => import("@/pages/Discovery"),
        "DiscoveryPage"
    ),
});

const onThisDayRoute = createRoute({
    getParentRoute: () => youRoute,
    path: "/on-this-day",
    // Adds ?day=MM-DD (without it the page shows today) and ?year=YYYY,
    // which scrolls to that year's card (set when coming from Habits).
    validateSearch: (
        s: Record<string, unknown>
    ): { day?: string; year?: number } => ({
        day:
            typeof s.day === "string" && /^\d{2}-\d{2}$/.test(s.day)
                ? s.day
                : undefined,
        year:
            Number.isInteger(Number(s.year)) && Number(s.year) > 1900
                ? Number(s.year)
                : undefined,
    }),
    component: lazyRouteComponent(
        () => import("@/pages/OnThisDay"),
        "OnThisDayPage"
    ),
});

const focusRoute = createRoute({
    getParentRoute: () => youRoute,
    path: "/focus",
    // Adds ?artist=Name, plus ?track=Title or ?album=Title to focus on one
    // of their songs or albums (never both).
    validateSearch: (
        s: Record<string, unknown>
    ): { artist?: string; track?: string; album?: string } => {
        const str = (v: unknown) =>
            typeof v === "string" && v ? v : undefined;
        const track = str(s.track);
        return {
            artist: str(s.artist),
            track,
            album: track ? undefined : str(s.album),
        };
    },
    component: lazyRouteComponent(() => import("@/pages/Focus"), "FocusPage"),
});

const routeTree = rootRoute.addChildren([
    landingRoute,
    verifyRoute,
    uploadRoute,
    accountRoute,
    youRoute.addChildren([
        overviewRoute,
        topRoute,
        trendsRoute,
        habitsRoute,
        discoveryRoute,
        onThisDayRoute,
        focusRoute,
    ]),
]);

export const router = createRouter({
    routeTree,
    defaultPreload: "intent", // start loading a page's code on link hover
    scrollRestoration: true,
});

// Teaches TypeScript our routes, so <Link to="..."> is type-checked.
declare module "@tanstack/react-router" {
    interface Register {
        router: typeof router;
    }
}
