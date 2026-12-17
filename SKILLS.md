# IssueFlow UI and UX guide

Read this guide with PROJECT_REQUIREMENTS.md sections 3, 4, 6 and 7 before changing the interface. The requirements take precedence. Apply only the current phase's screens and controls.

## Start with the task

1. Identify the route, user goal, permitted actions, source of truth and return path. Keep one primary action per context.
2. Inspect existing components, tokens and interaction patterns. Reuse Tailwind, shadcn/ui foundations and Lucide. Keep the actual work prominent. Avoid hero sections, gradients, decorative charts, giant metrics and onboarding clutter.
3. Plan loading, empty, filtered-empty, success, validation, permission, stale, offline and recovery states before implementing. Hide unavailable future actions. Never render fictional records or counts.
4. Build semantic controls first. Verify keyboard and touch behavior, then check responsive layout and failure paths.

## Visual tokens

| Element | Specification |
| --- | --- |
| Identity | Two offset square outlines beside IssueFlow |
| Surfaces | White canvas, #F7F8FA rail and lanes, #E4E7EC borders |
| Text | #171A21 primary, #475467 secondary |
| Actions | #4338CA actions and focus, #B42318 errors, urgency and destructive actions |
| Typography | Bundled Inter or system sans, headings 22/28 px, body 14/20, metadata 12/16, monospace issue keys |
| Geometry | 4 px spacing grid, 1 px borders, 8 px control radius, 12 px panels |
| Elevation | Shadows only for floating menus, drawers and dialogs |
| Motion | 120–180 ms for hover and drawers, honor reduced motion |

## Responsive layout

- At 1024 px and above, use a 224 px rail once navigation exists, a 60 px breadcrumb header and 24 px content padding. Place the account menu at the bottom. Show only accessible projects.
- At 768–1023 px, collapse navigation into an accessible menu. Keep the title, view switch and primary action visible. Move secondary filters into a popover.
- Below 768 px, use a top menu, 16 px gutters, stacked rows and full-screen details. Keep form actions reachable above the keyboard. Show one board lane with a status switcher and counts. Prevent horizontal page overflow at 360 px.

## Screen contracts by phase

- **Connectivity.** Distinguish API reachability from database readiness. Keep the shell visible during outages and offer Retry.
- **Accounts.** Center a fluid form capped at 400 px. Provide persistent labels, password reveal, submit and account-switch links. Registration adds name and password confirmation. Focus the first invalid field and preserve safe values. Use generic login rejection. During session checks show a neutral shell. Network errors offer Retry. After sign-in show a welcome state with working sign-out until Projects exists.
- **Projects.** Show project name, key, viewer role and member count. Offer creation on first use. Open Members until Issues exists. Restrict edit and add-member controls to owners. Explain unknown accounts and duplicates without duplicating rows.
- **Issues.** Follow section 3 for tabs, filter order, 48 px rows and URL state. Link titles. Show one named assignee or Unassigned. Use hollow, half-filled and checked circles with To do, In progress and Done labels. Pair priority bars with Low, Medium, High or Urgent. Reset pagination on filter changes.
- **Editor.** Focus title first. Default to Medium, Unassigned, To do and no due date. Use a 520 px desktop drawer over the prior screen or a standalone direct route. Offer explicit save and cancel, confirm discarded changes and name the issue in delete confirmation. Preserve drafts on conflicts.
- **Board and overview.** Allow status changes by menu, keyboard and touch as well as drag. Restore focus and announce moves. Roll back failed moves and refresh affected views. Label UTC dates, distinguish overdue from total open and use real authorized counts. Follow section 3 limits for attention and activity.

## Interaction and review

- Use React Router for navigation, React Hook Form and shared Zod schemas for forms, TanStack Query for server records and the scoped Axios client for requests. Keep drafts local and shareable filters in the URL. Clear personal caches on account changes.
- Use visible labels, semantic links, headings, tables and buttons. Name icon controls, pair color with text, keep visible focus and target 44 px touch controls and 4.5:1 text contrast. Support Tab, Enter and Escape. Restore focus on dismissal. Never require hover or drag.
- Use skeletons for initial lists. Preserve prior data while updating and label stale results. Distinguish empty results from outages. Provide persistent inline errors with Retry and live-region feedback. Prevent duplicate submits. Never automatically retry writes or treat connectivity loss as logout.
- Check 1440, 768, 390 and 360 px widths, long content, keyboard-only navigation, mobile forms, direct links, refresh and recovery as applicable. Capture genuine screenshots at the required sizes when due. Report observed results and any unverified behavior.

## Charles workflow

Use skills.txt for paths, upstream revision and license details. For a new screen use charles-design-principles to map states and alignment, then charles-unslop to remove generic content. For high-priority screens such as authentication, use charles-unreasonable-craft to compare compositions and refine a useful detail within the product constraints. Use charles-color-analysis for contrast and hierarchy, charles-ux-animation for responsive controls and reduced motion, and charles-polish to review keyboard flow, layout shift and edge cases on real screens. For small fixes use the relevant subset. Never send private screenshots to external services.
