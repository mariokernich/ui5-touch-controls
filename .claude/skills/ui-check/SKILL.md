---
name: ui-check
description: Check what the controls look like and how they feel after a visible change - a stylesheet, a renderer, a size, a theme, a new control. Measures the test page in a real browser (room, targets, level neighbours, focus ring, contrast, names for a screen reader, awkward texts) and says what is left to be looked at by hand. Use it before calling a change of the user interface done.
---

# Checking the user interface

A picture shows no focus, no hover and no half pixel, and nobody looks at five
widths in eight themes. So measure first, and look at what cannot be measured
afterwards.

## 1. Measure

```sh
npm run test:look                          # the version pinned in ui5-test.yaml
UI5_VERSION=1.102.17 npm run test:look     # the oldest supported release
```

It takes about a minute. A server that is already running is used with
`UI5_BASE_URL=http://localhost:8090`. What it checks, in `e2e/look`:

| Spec | What has to be true |
| --- | --- |
| `geometry` | nothing sticks out at 320, 480, 768, 1280 and 2560 px, nor from right to left; targets are 24 px at least and 44 px from size `L` on; icons are in the middle and the controls of a size are level, both within half a pixel; hovering moves nothing; the focus draws 2 px at least; movements take 200 ms at most, and none is left with `prefers-reduced-motion` |
| `content` | long words, sentences, emoji, Arabic, Japanese, text that looks like code and no text at all stay in the room they have and are shown as they are; a list of a thousand entries opens |
| `accessibility` | axe-core finds nothing after WCAG 2.2 A and AA in any of the eight themes; colors sap.m has as well are those of the theme |
| `original` | the controls that have an original in sap.m have its colors, lines, bold texts and paleness in every state and theme - in high contrast a dashed line is all that tells a warning |

A new control is checked as soon as it is in `test/cases.ts`. If it shows a text
of the application, add it to the list in `content.test.js`; if it is a field,
to the row in `geometry.test.js` that has to be level.

A finding is a fault of the control until shown otherwise. Do not raise a limit
or leave a control out to get rid of it. Where the measurement is wrong, correct
the measurement, and write down why.

## 2. Break it on purpose

A check that was never red proves nothing. After writing or changing one, take
the fix out once and see it fail - with the message somebody will need who has
never seen the code.

## 3. Look at what cannot be measured

```sh
npm run start:test
```

Go through the changed control, in Horizon and Horizon Dark at least:

- The states next to each other: default, hover, pressed, focused, disabled,
  read-only, every value state. Can they be told apart without the color?
- The original of sap.m in the same card. Every difference is on purpose.
- With the keyboard alone: is everything reached, in the order it is read, and
  does the focus come back to where it was when a popover closes?
- With a finger, on a device or with the touch emulation of the browser: a tap
  acts once, a scroll that starts on the control does not press it, and holding
  it brings up no menu.
- An open popover near each edge of the screen, and inside of a dialog.
- An error: it is said at the field, in words that tell what to do.
- The same page in German and in a language written from right to left.

## 4. Ask for a second opinion

For more than a small change, let the skill `ui-review` have another model look
at the pictures.

## Done means

- `npm run test:look`, `npm run test:unit` and `npm run test:ui` pass on the
  newest and on the oldest supported release.
- Every fault that was fixed has a test that has been red once.
- What was not checked is said, and not left out.
