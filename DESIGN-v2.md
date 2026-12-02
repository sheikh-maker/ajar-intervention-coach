# Ajar design system v2 ("Night room, warm light"): source of truth for all UI

Concept: the user is in a dark, tense moment. The warm light through a door that is ajar is hope.
Dark, calm canvas; one warm accent; big confident type; one signature visual (the isometric room).
Reference implementation: public/landing.html (home) and public/room.js (the room). Copy their tokens
and patterns exactly. Do NOT modify core/, server/ or test/.

## 1. Tokens (already defined in landing.html :root; reuse in styles.css)
--night #111519 page | --night-2 #151A1F alt section | --surface #1B2127 cards | --surface-2 #222930 raised
--line rgba(242,237,228,.09) borders/rails | --text #F2EDE4 | --muted #A3ABB4 | --light #F2B45A accent
--light-ink #1E1407 text on accent | --teal #3BA196 | --teal-deep #1E6B66 user bubbles | --good #6CCB95 | --alert #F29482
All pairs are WCAG AA or better (checked). Accent is for CTAs, eyebrow labels, key numbers, the light. Not body text.

## 2. Type (self-hosted in /fonts, no external requests)
Display: Bricolage (variable) 600, letter-spacing -0.03em, line-height ~1.0. Sizes: h1 clamp(44px,6.6vw,92px), h2 clamp(34px,4.4vw,60px), h3 22-32px.
Accent word: Instrument Serif italic in --light, ONE word per heading max ("open.", "Two", "tonight.").
Labels/eyebrows/meta: GeistMono 13px uppercase, letter-spacing .08em.
Body: system-ui 17px/1.6; lead 18-21px in --muted, max 34-44ch.

## 3. Layout
- Container 1120px + 24px padding. Two fixed 1px vertical grid rails at the container edges (body::before/after).
- Sections: 112px vertical padding (80px mobile), separated by a 1px --line top border.
- Section header = eyebrow (mono) + h2 on the left, one muted paragraph on the right (stacks on mobile).
- Breakpoint 880px: everything single column; room goes above the hero text.

## 4. Components
Buttons: pill, 52px tall. Primary = --light bg + --light-ink text, arrow that nudges 3px on hover. Ghost = 1px border.
Panels/cards: --surface, 1px --line, radius 20, padding 28.
Toggle (segmented): mono uppercase 13px, pressed item --surface-2.
Chat bubbles: you = --teal-deep right (radius 20, 6 bottom-right); them = --surface-2 left; each has a mono 12px "YOU"/name label; enter with rise animation (8px, .45s).
Coach: dashed 1px border box; mono pill "DOOR OPENED 20" (--good on 14% tint) or "DOOR CLOSED 25" (--alert tint); sentence after.
Meter: big number (display font) + "%", 6px bar in --light, mono caption; the mini room beside/below it.
Risk box: --surface, 1px border colored by level; mono label "WARNING SIGNS". Plan: numbered with mono numbers; step 1 in an accent-bordered card.
Share card: --night-2 with the room at --open 85, display headline, mono stats.

## 5. The room (signature)
public/room.js: renderRoom(svg) once, then setRoomOpen(svg, 0..100). Light spills from the door toward two chairs (the conversation).
Hero: opens to 25 on load, 45 when the primary CTA is hovered/focused. Chat meter: openness = 100 - resistance, tweened 700ms.
"How it works": sticky room that opens step by step (15/45/70/90). Done screen: 90.

## 6. Motion & calm
Ease cubic-bezier(.2,.8,.2,1). Headline words rise one by one (70ms stagger). Sections reveal on scroll once.
Footer "Calm mode" toggle disables all motion (stored in localStorage). prefers-reduced-motion = calm by default.
Animate only transform/opacity/width. No parallax, no particles, no WebGL.

## 7. Quality bar
360/390/768/1280 widths intentional; no horizontal scroll; 44px+ targets; visible focus (2px --light outline);
Enter sends, Shift+Enter newline; no layout shift when messages arrive; Lighthouse-friendly (fonts preloaded, no blocking scripts).
