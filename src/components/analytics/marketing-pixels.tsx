"use client";

import { useEffect } from "react";

const GA4_ID = process.env.NEXT_PUBLIC_GA4_ID?.trim() || "";
const GOOGLE_ADS_ID = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID?.trim() || "";
const GOOGLE_ADS_LABEL = process.env.NEXT_PUBLIC_GOOGLE_ADS_CONVERSION_LABEL?.trim() || "";
const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim() || "";
const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_ID?.trim() || "";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    fbq?: ((...args: unknown[]) => void) & {
      callMethod?: (...args: unknown[]) => void;
      queue?: unknown[][];
      push?: (...args: unknown[]) => void;
      loaded?: boolean;
      version?: string;
    };
    _fbq?: unknown;
    clarity?: ((...args: unknown[]) => void) & { q?: unknown[][] };
  }
}

type Tag = "gtag" | "fbq";
const pendingEvents: Record<Tag, unknown[][]> = { gtag: [], fbq: [] };
let scriptsInjected = false;

function flushPending(tag: Tag) {
  const send = window[tag];
  if (typeof send !== "function") return;
  for (const args of pendingEvents[tag].splice(0)) {
    try {
      send(...args);
    } catch {
      // Tracking is best effort.
    }
  }
}

function injectTrackingScripts() {
  if (typeof window === "undefined" || scriptsInjected) return;
  scriptsInjected = true;

  const primaryGtagId = GA4_ID || GOOGLE_ADS_ID;
  if (primaryGtagId) {
    window.dataLayer = window.dataLayer || [];
    if (typeof window.gtag !== "function") {
      window.gtag = function gtag(...args: unknown[]) {
        window.dataLayer?.push(args);
      };
    }
    window.gtag("js", new Date());
    if (GA4_ID) window.gtag("config", GA4_ID, { send_page_view: true });
    if (GOOGLE_ADS_ID) window.gtag("config", GOOGLE_ADS_ID);
    flushPending("gtag");

    const googleTag = document.createElement("script");
    googleTag.async = true;
    googleTag.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(primaryGtagId)}`;
    document.head.appendChild(googleTag);
  }

  if (META_PIXEL_ID) {
    if (!window.fbq) {
      const fbqFn = function (...args: unknown[]) {
        if (fbqFn.callMethod) fbqFn.callMethod(...args);
        else fbqFn.queue?.push(args);
      } as NonNullable<Window["fbq"]>;
      fbqFn.queue = [];
      fbqFn.loaded = true;
      fbqFn.version = "2.0";
      fbqFn.push = fbqFn;
      window.fbq = fbqFn;
      if (!window._fbq) window._fbq = fbqFn;
    }
    window.fbq("init", META_PIXEL_ID);
    window.fbq("track", "PageView");
    flushPending("fbq");

    const metaScript = document.createElement("script");
    metaScript.async = true;
    metaScript.src = "https://connect.facebook.net/en_US/fbevents.js";
    document.head.appendChild(metaScript);
  }

  if (CLARITY_ID) {
    if (!window.clarity) {
      const clarityFn = function (...args: unknown[]) {
        (clarityFn.q = clarityFn.q || []).push(args);
      } as NonNullable<Window["clarity"]>;
      window.clarity = clarityFn;
    }
    const clarityScript = document.createElement("script");
    clarityScript.async = true;
    clarityScript.src = `https://www.clarity.ms/tag/${encodeURIComponent(CLARITY_ID)}`;
    document.head.appendChild(clarityScript);
  }
}

function track(tag: Tag, ...args: unknown[]) {
  if (!scriptsInjected && document.readyState === "complete") injectTrackingScripts();
  const send = window[tag];
  if (typeof send === "function") send(...args);
  else pendingEvents[tag].push(args);
}

export function fireGoogleAdsConversion() {
  if (typeof window === "undefined" || !GOOGLE_ADS_ID || !GOOGLE_ADS_LABEL) return;
  try {
    track("gtag", "event", "conversion", {
      send_to: `${GOOGLE_ADS_ID}/${GOOGLE_ADS_LABEL}`,
      value: 1.0,
      currency: "BRL",
    });
  } catch {
    // Tracking must not interrupt navigation or form submission.
  }
}

/** Fires conversion events across GA4, Google Ads, and Meta Pixel when a lead completes submission. */
export function fireLeadConversion(origin?: string, { googleAds = true } = {}) {
  if (typeof window === "undefined") return;
  try {
    if (GA4_ID) {
      track("gtag", "event", "generate_lead", {
        event_category: "lead",
        event_label: origin || "website",
      });
    }
    if (googleAds) fireGoogleAdsConversion();
    if (META_PIXEL_ID) {
      track("fbq", "track", "Lead", { content_name: origin || "Target Relocation" });
    }
  } catch {
    // non-blocking
  }
}

export function isWhatsAppLink(href: string): boolean {
  const url = URL.parse(href);
  return !!url && (url.protocol === "whatsapp:" || (url.protocol === "https:" &&
    (url.hostname === "wa.me" || url.hostname === "whatsapp.com" || url.hostname.endsWith(".whatsapp.com"))));
}

export function MarketingPixels() {
  useEffect(() => {
    if (!GA4_ID && !GOOGLE_ADS_ID && !META_PIXEL_ID && !CLARITY_ID) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = () => {
      if (pendingEvents.gtag.length || pendingEvents.fbq.length) injectTrackingScripts();
      else timer = setTimeout(injectTrackingScripts, 5000);
    };
    const onClick = (event: MouseEvent) => {
      if (!event.defaultPrevented && event.target instanceof Element) {
        const link = event.target.closest("a");
        if (link && isWhatsAppLink(link.href)) fireGoogleAdsConversion();
      }
    };
    if (!scriptsInjected) {
      if (document.readyState === "complete") load();
      else window.addEventListener("load", load, { once: true });
    }
    window.addEventListener("click", onClick, { passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener("load", load);
      window.removeEventListener("click", onClick);
    };
  }, []);

  return null;
}
