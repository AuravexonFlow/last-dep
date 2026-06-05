# EduScore Project TODO

This file tracks the major UI/UX improvements for the EduScore application.

### Phase 1: Global Navigation & Layout

- [x] Create a new `components/Navbar.tsx` component.
- [x] Create a new shared layout at `app/[schoolSlug]/layout.tsx`.
- [x] Implement the left side of the navbar: Logo and clickable school name.
- [x] Implement the right side of thenavbar: Theme Toggle, Notifications, and User Profile/Login button.
- [x] Implement dynamic breadcrumbs in the center of the navbar.

### Phase 2: Dashboard (School Landing Page) Upgrade

- [x] Redesign the hero section in `components/SchoolLandingClient.tsx` to be slimmer and include a logo and summary metric.
- [x] Update `components/PerspectiveCard.tsx` to use meaningful icons from `lucide-react` instead of abstract shapes.
- [x] Improve typography on the perspective cards for English and Sinhala titles.
- [x] Add a circular progress ring component to each perspective card.

### Phase 3: Perspective & Event View Enhancements

- [x] Add a contextual header to the perspective view page.
- [x] Move the "Create Event" form from the bottom of the page into a modal triggered by a button at the top.
- [x] Implement consistent, color-coded status tags (e.g., Pending, Approved, Needs Revision) across the application.

### Post-Implementation

- [x] Review all changes for responsiveness and consistency.
- [x] Remove any mock data or components that were replaced.
- [x] Final report on completion.
