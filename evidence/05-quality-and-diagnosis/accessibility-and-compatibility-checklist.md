# Accessibility, Compatibility & Regression Verification Checklist (M4)

- **Semantic Landmarks & Skip Navigation**: `public/index.html` uses `<header>`, `<nav>`, `<main id="main-content">`, `<section>`, `<dialog>`, and `<footer>`, plus a visible-on-focus `.skip-link`.
- **Labeled Controls**: Every `<input>` and `<select>` across the auth bar, J1 filter toolbar, J2 loan form, J3 loan filter/staff notes, and inventory CRUD form has an explicit `<label for="...">`.
- **Keyboard Focus Visibility**: `:focus-visible` applies a `3px solid #0b7a75` outline (`outline-offset: 2px`) across all buttons, links, inputs, and native `<dialog>` controls.
- **Screen-Reader Status Announcements**: Dynamic updates use `role="status" aria-live="polite"` (`#catalog-status`, `#loan-confirmation`, `#staff-feedback`) and error states use `role="alert"` (`#auth-error`, `#loan-error`).
- **Responsive Viewports**: Tested via live browser at `1440x900` (desktop) and `375x812` (mobile) using CSS Grid `minmax(min(100%, 19rem), 1fr)` and Flexbox wrapping with zero horizontal overflow.
- **Regression Suite**: Executed `npm test` (13 automated tests across rules, integration API, security controls, restart persistence, and last-unit concurrency) with 13 passed, 0 failed.
