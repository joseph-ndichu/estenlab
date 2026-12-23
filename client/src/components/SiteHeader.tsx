// ---------------------------------------------------------------------------
// components/SiteHeader.tsx - the sticky masthead.
//
// Layout
//   desktop:  [EstenLab]            Home Research News Games Lab Projects  [Contact] [Dark]
//   phone:    [EstenLab]                                          [Contact] [Menu]
//             ... and the light/dark button sits inside the opened menu.
//
// v1's mobile menu behaviour is kept:
//   * a tap or keyboard focus anywhere outside the panel closes it
//   * choosing a link, pressing Escape, or widening past 1000px closes it
//   * on phones it is a compact card under the Menu button (two links per
//     row), over a lightly dimmed page; tapping the page closes it
// ---------------------------------------------------------------------------

import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { navigation, site } from "../../../shared/site";
import { isShown } from "../lib/drafts";
import { BrandMark } from "./Icons";
import { ThemeToggle } from "./ThemeToggle";

export function SiteHeader({ page }: { page: string }) {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navRef = useRef<HTMLElement | null>(null);
  const toggleRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (target: EventTarget | null) =>
      target instanceof Node && !navRef.current?.contains(target) && !toggleRef.current?.contains(target);
    const onPointerDown = (event: PointerEvent) => outside(event.target) && setOpen(false);
    const onFocusIn = (event: FocusEvent) => outside(event.target) && setOpen(false);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    const onResize = () => window.innerWidth >= 1000 && setOpen(false);
    // Capture phase: the menu closes before the tapped control acts (v1).
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  return (
    <header className={`masthead${open ? " nav-open" : ""}`} data-site-header="">
      <div className="masthead__inner">
        {/* The logo always goes Home; on Home itself it scrolls back to the top. */}
        <Link
          aria-label={`${site.name} home`}
          className="brand"
          to="/"
          onClick={() => {
            setOpen(false);
            if (location.pathname === "/") window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        >
          <span aria-hidden="true" className="brand__mark">
            <BrandMark />
          </span>
          <span className="brand__text">
            <span className="brand__title">{site.name}</span>
            <span className="brand__sub">{site.shortTagline}</span>
          </span>
        </Link>

        <nav ref={navRef} aria-label="Primary" className={`site-nav${open ? " is-open" : ""}`} id="site-nav">
          <ul className="site-nav__list">
            {navigation.filter((item) => isShown(item.key)).map((item) => (
              <li key={item.key}>
                <Link
                  aria-current={item.key === page ? "page" : undefined}
                  className={item.key === page ? "is-current" : undefined}
                  to={item.to}
                  onClick={() => setOpen(false)}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          {/* Phones: the light/dark button lives inside the menu. */}
          <div className="site-nav__theme">
            <ThemeToggle className="theme-toggle--menu" onToggle={() => setOpen(false)} />
          </div>
        </nav>

        {/* The prominent Contact button, always visible. */}
        <Link
          aria-current={page === "contact" ? "page" : undefined}
          className="btn btn--solid btn--small nav-contact"
          to="/contact"
          onClick={() => setOpen(false)}
        >
          Contact
        </Link>

        <button
          ref={toggleRef}
          aria-controls="site-nav"
          aria-expanded={open}
          aria-label={open ? "Close navigation menu" : "Open navigation menu"}
          className="nav-toggle"
          type="button"
          onClick={() => setOpen((value) => !value)}
        >
          <span aria-hidden="true" className="nav-toggle__icon">
            <span></span>
            <span></span>
          </span>
          Menu
        </button>

        {/* Desktop: the light/dark button sits at the end of the bar. */}
        <ThemeToggle className="theme-toggle--header" />
      </div>
    </header>
  );
}
