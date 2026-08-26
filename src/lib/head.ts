/**
 * Per-route document head for a single-page app.
 *
 * `index.html` ships one title and one description for every route, so /login, /dashboard,
 * /admin and the 404 page all announced themselves as the marketing homepage — bad for
 * bookmarks and browser history, and worse for search engines, which had no signal that the
 * portal shouldn't be indexed. Each page calls this with its own title.
 *
 * `noindex` is belt-and-braces alongside robots.txt: a crawler that reaches a portal URL from
 * an external link never consulted the disallow rule.
 */
import { useEffect } from "react";
import { CONTACT } from "./brand";

const SITE_NAME = "National Snow Removal";

/** Create the tag if it isn't in index.html yet, then set its content. */
function setMeta(selector: string, create: () => HTMLElement, apply: (el: HTMLElement) => void) {
  let el = document.head.querySelector<HTMLElement>(selector);
  if (!el) {
    el = create();
    document.head.appendChild(el);
  }
  apply(el);
  return el;
}

export function useDocumentHead(opts: {
  /** Page-specific part of the title. Omit on the homepage, which owns the full title. */
  title?: string;
  description?: string;
  /** Path only, e.g. "/login" — resolved against the canonical origin. */
  path?: string;
  noindex?: boolean;
}) {
  const { title, description, path, noindex } = opts;

  useEffect(() => {
    const previousTitle = document.title;
    if (title) document.title = `${title} · ${SITE_NAME}`;

    if (description) {
      setMeta(
        'meta[name="description"]',
        () => Object.assign(document.createElement("meta"), { name: "description" }),
        (el) => el.setAttribute("content", description)
      );
    }

    const canonical = setMeta(
      'link[rel="canonical"]',
      () => Object.assign(document.createElement("link"), { rel: "canonical" }),
      (el) => el.setAttribute("href", `${CONTACT.site}${path ?? "/"}`)
    );

    let robots: HTMLElement | null = null;
    // index.html carries the homepage's FAQPage markup, and an SPA serves that same HTML on
    // every route. Structured data describing content that isn't on the page is a manual-action
    // risk, so detach it while a portal route is mounted and put it back on the way out.
    let faq: { el: HTMLElement; next: Node | null } | null = null;
    if (noindex) {
      robots = setMeta(
        'meta[name="robots"]',
        () => Object.assign(document.createElement("meta"), { name: "robots" }),
        (el) => el.setAttribute("content", "noindex, nofollow")
      );

      const el = document.getElementById("ld-faq");
      if (el) {
        faq = { el, next: el.nextSibling };
        el.remove();
      }
    }

    return () => {
      document.title = previousTitle;
      // Leave description and canonical for the next route to overwrite, but drop noindex —
      // otherwise navigating portal → homepage would leave the marketing page unindexable.
      robots?.remove();
      if (faq) document.head.insertBefore(faq.el, faq.next);
      canonical.setAttribute("href", CONTACT.site);
    };
  }, [title, description, path, noindex]);
}
