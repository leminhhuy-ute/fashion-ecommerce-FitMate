---
name: design-taste-frontend
description: >-
  Editorial anti-slop frontend design skill adapted from Leonxlnx/taste-skill (v2.6) for FitMate.
  Use when designing, polishing, or auditing FitMate storefront pages, product cards, lookbooks,
  fitting studio, or styling flows so layouts feel like a flagship D2C fashion brand rather than
  generic AI templates.
---

# Design Taste Frontend — FitMate Editorial System (Adapted from Taste Skill 2.6)

Respect the brand identity (**FITMATE**, **100% Online-Only Fashion E-Commerce D2C** shipping nationwide from its HCMC fulfillment hub — NO walk-in retail store or in-store pickup), existing real photography, Tailwind v4 stack, accessibility, and full e-commerce business logic. Scope edits carefully and fix the biggest visual flaw first.

## 1. Opening & Editorial Hierarchy
- **Three-second clarity:** Make the offer and primary action unmistakable in three seconds. Let one photograph or typographic idea carry the hero.
- **Display typography:** Set display headlines tightly (`leading-[1.06]` to `leading-[1.12]`, `tracking-[-0.03em]`), paired with calm body copy at readable size (`14.5px–16px`, max ~55ch).
- **Drop generic AI clutter:** Skip floating pill eyebrows on photography, decorative divider rules, routine arrows on every card, repeated giant brand marks, neon glows, stacked corner badges, and numbered `01 / 02` gimmicks.

## 2. Color, Surfaces & Restraint
- **One focal accent:** Ink (`#141722`) at three or four strengths carries structure; the single brand accent (`#2F45C5`) appears only where action or active state matters — never as decorative rings around unrelated thumbnails or rainbow icon tiles.
- **Quiet surfaces & hairlines:** Separate sections with generous negative space (`pt-16` to `pt-24`) or `1px` low-opacity ink hairlines (`border-[#E6E8EF]`). Avoid heavy drop shadows on resting cards.
- **Two levels, never three:** Never nest a bordered card inside a bordered card for text. Keep real product photography borderless on a quiet studio ground (`#F5F5F4`).

## 3. Photography & Grid Rhythm
- **Rhythm of sizes:** Equal uniform boxes belong only to comparable product grids (`ProductCard`). For brand collections, lookbooks, and store galleries, use asymmetric scale hierarchy (lead tall feature + smaller paired frames on one aligned grid with consistent gutters).
- **Scrims only where text needs legibility:** Never put a flat grey veil over a photograph. Use a localized directional gradient under text edges so subject details remain vivid at both desktop (`1440px`) and mobile (`390px`).
- **One subject, one crop:** Preserve natural framing (`object-top` for human models, `object-center` for studio banners) and never replace FitMate's real product photography with placeholders.

## 4. Interactive Tools & Dashboards (Fitting Studio, Stylist, Checkout, Admin)
- **Keep controls by results:** Keep mode switches, size selectors, and primary actions right next to the live preview or result list.
- **Do not strip commerce workflows:** Preserve every required retail capability (per-size stock, Quick-Add, Voucher/FitPoint/VAT/Sandbox OTP checkout, 15-day RMA, 15-SKU Admin pagination).
- **Verify both viewports before finishing:** Always check desktop (`1440×900`) and mobile (`390×844`) for text contrast, zero horizontal overflow, clean spacing, and working primary interactions.
