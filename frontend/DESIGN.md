# WWS Nursery design guide

Everything here lives in `src/app/globals.css`. Use these classes and variables so
every page looks like one product. Do not add new colours or fonts in your own pages.

## Colours (CSS variables)
| Variable | Use |
|---|---|
| `--ink` `#17284a` | headings, primary buttons |
| `--text` `#3b4a6b` | body and secondary text |
| `--blue` `#1d6fb8` | links, outlines, icons, focus ring |
| `--page` `#eaf4fc` | page background, soft panels |
| `--pink-soft` / `--pink-text` | parent colour, highlights, errors |
| `--sky` | teacher colour |
| `--sun` | admin colour, "Rendering" chip |
| `--green-soft` / `--green-text` | success |

## Type
Headings: Bricolage Grotesque. Body: Nunito Sans (both loaded in `app/layout.js`).

## Building blocks
- Buttons: `button button-primary`, `button button-secondary`, add `button-small` for compact ones. Works on `<Link>` and `<button>`.
- Page title and intro: `page-title`, `page-sub`.
- Forms: wrap in `form-card`, put each input inside a `<label>`. Messages: `form-error`, `form-error-box`, `form-success-box`.
- Tags: `pill`, `pill pink`, `pill green`.
- Public page section: `<section className="sec"><div className="wrap">...</div></section>`.
- Placeholder page: `<ComingSoon ... />` (replace the whole page file with your real page).
- Icons: `<Icon name="meals" />` (names are in `components/Icon.js`).

## Rules
- Every clickable thing needs a visible focus outline (already global) and at least 36px height.
- Text on coloured backgrounds uses `--ink`, never white (except on `--ink` buttons).
- Do not use emoji as icons.
