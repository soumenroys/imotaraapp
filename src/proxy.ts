import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
// 🔑 One definition, no manual sync. This module has no imports and no side
// effects, so it is safe to pull into Edge middleware. See that file for why
// httpOnly must NOT be reintroduced.
import { SUPABASE_COOKIE_OPTIONS } from "@/lib/supabase/cookieOptions";
import { canonicalRedirect } from "@/lib/seo/canonicalHost";
import { astroAllowedFor, isStarsPath } from "@/lib/astro/mode";
import { isInternalAccount } from "@/lib/analytics/internalVisitor";


function isProd() {
    return process.env.NODE_ENV === "production";
}

export async function middleware(req: NextRequest) {
    // #167: one address for the site's PAGES (never /api) ⇒ lib/seo/canonicalHost.
    const to = canonicalRedirect(req.headers.get("host"), req.method, req.nextUrl.pathname, req.nextUrl.search);
    if (to) return NextResponse.redirect(to, 308);

    // Block internal/dev-only routes in production (defense-in-depth).
    if (isProd()) {
        const { pathname } = req.nextUrl;
        const blockedPrefixes = [
            "/dev",
            "/debug",
            "/_debug",
            "/admin/dev",
            "/internal",
            "/license-debug",
        ];
        if (blockedPrefixes.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
            return new NextResponse("Not found", { status: 404 });
        }
    }

    // Refresh the Supabase session so server-side auth reads valid cookies.
    let response = NextResponse.next({ request: req });

    const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
            cookies: {
                getAll() {
                    return req.cookies.getAll();
                },
                setAll(cookiesToSet) {
                    cookiesToSet.forEach(({ name, value }) => req.cookies.set(name, value));
                    response = NextResponse.next({ request: req });
                    cookiesToSet.forEach(({ name, value, options }) =>
                        response.cookies.set(name, value, options)
                    );
                },
            },
            cookieOptions: SUPABASE_COOKIE_OPTIONS,
        }
    );

    const { data } = await supabase.auth.getUser();

    // #334: /stars is a real 404 (status + the site's not-found page) unless the switch allows this
    // account — decided here, before the page streams, so nothing about it shows (not even its title).
    if (isStarsPath(req.nextUrl.pathname) && !astroAllowedFor(isInternalAccount(data?.user))) {
        return NextResponse.rewrite(new URL("/__not-found", req.url), { status: 404 });
    }

    return response;
}

export const config = {
    matcher: ["/((?!_next/static|_next/image|favicon\\.ico|robots\\.txt|sitemap\\.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};

export default middleware;
