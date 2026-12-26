PassEntry --- Frontend Design Specification
Design direction: 70% District.in + 30% Apple.com
Product: PassEntry --- event discovery, ticket booking, digital
passes, and event management
Audience: People discovering and attending events; admins managing
events and bookings
Implementation target: React + Tailwind CSS
Purpose: This document is the visual and UX source of truth for
Antigravity when building the PassEntry frontend.

1. Product vision
PassEntry should feel like a polished, trustworthy event-discovery and
ticket-booking product.

The experience should combine:
- 70% District.in: event-first discovery, category browsing, event
  cards, location-aware exploration, clear event information, and
  booking-focused flows.
- 30% Apple.com: premium typography, strong visual hierarchy,
  generous spacing, cinematic imagery, restrained motion, refined
  transitions, and minimal interface clutter.
Do not reproduce either reference website. Create a distinct PassEntry
identity using the principles above.
Core product goals
1. Help visitors discover interesting events quickly.
2. Make event information easy to scan and compare.
3. Make booking and payment feel simple and trustworthy.
4. Give signed-in users a clear place to manage bookings and digital
   passes.
5. Give admins efficient tools to manage events and bookings.
Brand personality
- Modern
- Energetic
- Premium, but approachable
- Trustworthy
- Clear and uncomplicated
- Built around experiences and memories
Avoid a generic SaaS dashboard look on the public-facing website.
2. Design ratio and guiding principles
70% District-inspired interaction and structure
Use this for: - Homepage content structure - Event discovery and
exploration - Category navigation - Event listings and cards - Search
and filtering - Event details and booking entry points - Location and
date-based browsing
30% Apple-inspired visual refinement
Use this for: - Typography and hierarchy - Hero composition - Image
treatment - Whitespace and spacing - Minimal navigation -
Micro-interactions - Loading, empty, and success states - Checkout
visual simplicity
Non-negotiable principles
- Event imagery should be the visual focus.
- Users should understand what an event is, where it is, and when it
  happens without opening its detail page.
- Keep the primary action obvious on every page.
- Avoid excessive gradients, glassmorphism, glowing borders, and
  decorative effects.
- Avoid tiny text and crowded layouts.
- Use consistent spacing, radii, and component patterns.
- Build responsive layouts from the beginning.
- Never use fake event data in production-connected screens. Use
  clearly identifiable mock data only during development.
3. Visual identity
Colour palette
Use a restrained neutral base with one memorable accent. The suggested
accent is vivid violet, which gives PassEntry a distinctive identity
without making every screen colourful.
  Token                   Suggested value         Usage
  Brand / primary         #6D4AFF               Primary buttons, active
states, links, selected
filters

  Brand hover             #5938E8               Hover and pressed
states

  Main background         #FFFFFF               Main page background

  Soft background         #F6F6F8               Sections, filter
panels, subtle surfaces

  Main text               #17171B               Headings and primary
content

  Secondary text          #6B6B75               Supporting information

  Muted text              #92929B               Metadata and
placeholders

  Border                  #E8E8ED               Dividers, inputs, card
outlines

  Success                 #168A55               Confirmed bookings and
successful payment

  Warning                 #B7791F               Pending states and
warnings

  Error                   #D14343               Errors and failed
payment
Dark surface            #111116               Dark hero sections or
selected premium
sections
Colour rules: - Use violet as an accent, not as a page background. -
Keep most surfaces white or soft neutral. - Use semantic colours only
for meaningful status. - Ensure text and controls have accessible
contrast. - Support a dark section where it strengthens the hero or
campaign presentation, but do not force the entire site into dark mode.
Typography
Preferred font: - Geist or Inter. Use one font family
consistently.

Typography direction: - Large, confident homepage headline. - Clear page
titles. - Compact but readable event metadata. - Avoid too many font
weights and sizes.

Suggested scale: - Hero headline: 48--64px desktop; 34--42px mobile. -
Page title: 32--40px desktop; 26--32px mobile. - Section title:
22--28px. - Card title: 16--19px. - Body: 14--16px. - Metadata:
12--14px, never too low-contrast.

Use a consistent line-height and avoid overly tight text.
Shape and elevation
- Standard card radius: 14--18px.
- Large feature/hero radius: 20--24px.
- Inputs and buttons: 10--12px radius, or pill-shaped only where
  appropriate.
- Borders should be subtle.
- Shadows should be soft and rare.
- Do not put every component inside a card.
Iconography
- Use one consistent icon library, preferably Lucide.
- Use simple outline icons.
- Avoid mixing emoji, filled icons, and unrelated icon styles in the
  production interface.
- Icons should support labels, not replace important labels.
4. Layout system
Desktop
- Maximum content width: approximately 1200--1320px.
- Center the main content with consistent side gutters.
- Use a 12-column grid where useful.
- Keep section spacing generous.
- Use horizontal event-card rows or grids depending on the section.
Tablet
- Reduce outer gutters.
- Use 2--3 columns for event grids depending on available width.
- Keep filters accessible without taking over the screen.
Mobile
- Design mobile deliberately; do not merely shrink desktop.
- Use a compact header and clear navigation.
- Event cards should generally use a single-column layout or compact
  horizontal layout where it improves scanning.
- Keep primary actions reachable.
- Use a sticky booking CTA on event detail pages where useful.
- Avoid horizontal overflow.
- Filters should open in a bottom sheet or dedicated panel.
- Ensure tap targets are comfortably sized (around 44px minimum).
Spacing scale
Use a consistent spacing system based on 4px increments: - 4, 8, 12, 16,
20, 24, 32, 40, 48, 64, 80px.

Do not invent unrelated spacing values throughout the application.
5. Public website information architecture
Build the public-facing experience around these pages:
1. Home
2. Explore Events
3. Event Details
4. Login
5. Register
6. My Bookings
7. Booking Details / Digital Pass
8. User Profile
Admin routes should be separated from the public discovery experience:
1. Admin Dashboard
2. Manage Events
3. Create Event
4. Edit Event
5. Manage Bookings
6. Event / booking details
Use the actual routes and backend API contracts already present in the
project. Do not invent API endpoints or change backend behaviour just to
fit a visual design.
6. Header and navigation
Public desktop header
Create a clean, compact navigation bar.

Left: - PassEntry wordmark. Use a typographic logo if no official logo
asset exists.

Middle: - Explore - Categories (optional if the page has category
navigation) - Location selector or current city

Right: - Search entry point - My Bookings (when signed in) - Sign in /
Get Started (when signed out) - Profile menu (when signed in)

Behaviour: - Header can become sticky after scrolling if it does not
obscure content. - Keep the header visually light. - Use a subtle bottom
border or soft background. - Active navigation should be obvious but
understated.
Mobile header
- PassEntry wordmark on the left.
- Search and profile/menu controls on the right.
- Use a compact bottom navigation only if it improves the mobile
  experience. Do not duplicate too many navigation items.
7. Homepage
The homepage is the most important brand and discovery surface.
Section A --- Hero
Create a strong, cinematic, event-focused hero.

Content: - Short eyebrow text such as "FIND YOUR NEXT EXPERIENCE". -
Headline: "Your next experience starts here." - Supporting line:
"Discover events. Book tickets. Make memories." - Primary CTA: "Explore
events". - Optional secondary CTA: "Browse categories".

Visual direction: - Use a high-quality event photograph, such as a live
music crowd, festival, comedy show, or cultural performance. - Image
should feel authentic and editorial, not like generic AI stock art. -
Use a carefully controlled dark overlay only when required for readable
text. - Keep the headline readable and the CTA prominent. - Avoid
placing too many controls over the hero image.

Optional search bar: - Search events - Select city/location - Select
date - Search button

On smaller screens, stack search controls cleanly.
Section B --- Browse by category
Show categories as simple image tiles or icon-led tiles.

Possible categories: - Music - Comedy - Workshops - Theatre - Sports -
Nightlife - Arts & Culture - Food & Experiences

Requirements: - Use category names supplied by the application/backend
where available. - Make each category clickable. - Selected/hover states
should be subtle. - Do not use a different random colour for every
category.
Section C --- Trending / Popular events
Use a responsive event-card grid or horizontal carousel.

Each event card should show: - Event cover image - Event title - Date
and time - Venue / city - Starting price, if available - Optional
category label - Optional popularity label only if supported by real
data

Card behaviour: - Entire card may be clickable. - Include a clear hover
state. - Keep text hierarchy consistent. - Images should use a
consistent aspect ratio and crop. - Do not show fake ratings or fake
urgency.
Section D --- Upcoming events
Show more events with useful filters or tabs, for example: - This week -
This weekend - This month

Only show tabs if the filtering actually works.
Section E --- Editorial / promotional feature
Use an Apple-inspired editorial block to highlight a curated experience
or event collection.

Examples: - "Make your weekend unforgettable." - "Discover something new
in your city."

Use one large image, concise copy, and one CTA. Do not make this section
look like an unrelated advertisement.
Section F --- Footer
Include: - PassEntry logo/wordmark - Explore events - My bookings -
About - Contact / Help - Terms and conditions - Privacy policy - Social
links, only if real links exist - Copyright

Keep the footer clean and structured.
8. Explore events page
Purpose: help users browse, search, and narrow down events.

Layout: - Page heading: "Explore events" - Search input - Location
selector - Date filter - Category filter - Price filter, if supported -
Sort control, if supported - Event results grid - Pagination or
load-more behaviour according to the existing backend

Filter UX: - Selected filters should be visible as removable chips. -
Provide a clear-all action. - On mobile, filters should open in a bottom
sheet or full-screen panel. - Preserve filters when navigating to an
event and returning, where practical. - Include loading skeletons, empty
results, and error states.

Empty state example: - "No events found" - "Try changing your date,
location, or category filters."

Do not show filter controls that have no functional implementation.
9. Reusable event card
Create one reusable event card component and use it consistently.

Recommended content order: 1. Event image 2. Optional category/status
label 3. Event title 4. Date and time 5. Venue and city 6. Starting
price

Design: - White surface. - Subtle border. - Rounded corners. - Image at
the top with consistent aspect ratio. - Comfortable internal spacing. -
Title should support up to two lines. - Metadata should be readable and
muted. - Price should be easy to locate. - Hover: slight elevation or
border change, not a dramatic animation.

Handle: - Missing image with a designed fallback. - Long event titles. -
Missing optional metadata. - Sold-out or unavailable status only when
supplied by backend data.
10. Event details page
This page should combine District's booking clarity with Apple's
editorial presentation.
Top section
- Large event cover image or gallery.
- Event title.
- Category.
- Date and time.
- Venue and city.
- Availability/status, if available.
Main content
Use a two-column layout on desktop:

Left/main column: - About the event - Description - Event schedule, if
available - Venue information - Important information / terms -
Organiser information, if available

Right/booking panel: - Ticket type or pass selection, if supported. -
Quantity selector. - Price breakdown. - Primary CTA: "Book tickets" or
the existing booking action. - Short trust/help note.

On mobile: - Stack content. - Use a sticky bottom booking bar only if
appropriate. - Ensure it does not cover important content or system
navigation.

Booking panel: - Make the total and primary action clear. - Never invent
taxes, fees, discounts, ticket types, or availability. - Display only
values returned by the backend or explicitly configured in the product.
11. Authentication pages
Login and registration should feel lightweight and trustworthy.

Design: - Minimal layout. - PassEntry branding. - Clear title and
supporting copy. - Properly labelled form fields. - Show/hide password
control. - Inline validation messages. - Loading state on submit. -
Clear error feedback. - Link between login and registration. - Google
sign-in only if it is implemented in the existing application.

Avoid: - Unnecessary illustrations. - Long marketing copy. - Form fields
without labels. - Clearing user-entered data after a recoverable error.

Security and behaviour: - Use the existing authentication implementation
and API. - Do not store secrets in frontend code. - Do not expose tokens
or sensitive data in the UI. - Follow the project's existing
session/token handling.
12. My Bookings
Create a clear user dashboard focused on bookings rather than generic
analytics.

Include: - Page title: "My bookings" - Upcoming bookings - Past
bookings - Booking status - Event name and image - Event date and
venue - Booking reference, if available - Action to view booking /
digital pass

States: - Loading skeleton - No bookings yet - Upcoming bookings - Past
bookings - Cancelled / failed / pending states, only where supported by
backend status

Empty state: - "Your next experience is waiting." - CTA: "Explore
events"

Do not show admin metrics or unrelated charts in the user dashboard.
13. Booking details and digital pass
This page is important to the PassEntry identity.

Show: - Event title and cover image - Attendee / booking information, as
permitted - Event date and time - Venue - Booking reference -
Ticket/pass status - QR code or barcode only if generated and validated
by the backend - Relevant entry instructions - Download/share action
only if supported

Digital pass visual direction: - A clean, premium ticket-like surface. -
Strong event title and date. - Clear QR code area with enough quiet
space around it. - High contrast for scanning. - Avoid decorative
effects that reduce QR readability.

Never generate a fake QR code for a real booking. Never treat a
client-generated QR code as proof of payment or entry authorization.
14. Admin experience
The admin interface should prioritise operational clarity over marketing
visuals.

Visual direction: - Clean dashboard layout. - Neutral background. -
Sidebar navigation on desktop. - Responsive drawer navigation on
mobile. - Clear page titles and primary actions. - Tables with readable
columns. - Consistent status badges. - Search, filters, and pagination
where supported.
Admin dashboard
Show only useful metrics supported by backend data, such as: - Total
events - Upcoming events - Total bookings - Recent bookings

Do not invent revenue or payment analytics if the backend does not
provide them.
Manage events
- Event table/list
- Search and filters
- Create event CTA
- Edit event action
- Event status
- Event image thumbnail
- Date and venue
Create / edit event
- Group fields into logical sections.
- Use clear labels and helper text.
- Validate fields inline.
- Show image upload preview if uploads are supported.
- Disable duplicate submissions while saving.
- Confirm successful save and show actionable errors.
Manage bookings
- Search by booking reference or user where permitted.
- Filter by event and status where supported.
- Display payment/booking status accurately.
- Keep destructive actions visually distinct and require confirmation.
Role protection: - Admin pages must be protected by the existing backend
authorization. - Hiding admin links in the frontend is not
authorization. - Do not rely on frontend-only role checks for security.
15. Interaction and motion
Motion should feel deliberate and fast.

Use subtle transitions for: - Navigation hover/active states - Buttons -
Event card hover - Dropdowns and filter panels - Modal and bottom-sheet
entry - Page content appearance - Loading skeletons

Guidelines: - Typical interaction transition: 150--250ms. - Use easing
that feels natural. - Avoid parallax-heavy effects. - Avoid
scroll-jacking. - Avoid long intro animations. - Respect
prefers-reduced-motion. - Never delay a booking or payment action for
an animation.

Use Framer Motion only where it adds value. CSS transitions are
sufficient for most interactions.
16. Responsive behaviour
The frontend must be fully responsive at common viewport widths.

Test at minimum: - 360px mobile - 390px mobile - 768px tablet - 1024px
laptop - 1440px desktop

Check: - No horizontal overflow. - Header remains usable. - Event cards
reflow correctly. - Filters remain accessible. - Booking CTA is not
obscured. - Forms fit the viewport. - Tables have a deliberate mobile
treatment (horizontal scroll or card/list transformation). - Digital
pass and QR area remain readable.
17. Accessibility
- Use semantic HTML.
- Use buttons for actions and links for navigation.
- Every form control must have a visible or programmatic label.
- Provide keyboard focus states.
- Ensure logical tab order.
- Do not communicate status using colour alone.
- Provide alt text for meaningful event images.
- Maintain sufficient contrast.
- Support keyboard operation for menus, dialogs, and filters.
- Respect reduced-motion preferences.
- Make validation errors understandable and associated with their
  fields.
18. Technical implementation guidance
Preferred frontend stack
Use the stack already configured in the repository. If starting from
scratch, the preferred direction is:
- React
- Tailwind CSS
- React Router, if the project is not already using another routing
  solution
- Lucide React for icons
- Framer Motion for selected transitions only
Do not introduce a second styling system or unnecessary component
library.
Component architecture
Create reusable components where they represent repeated UI patterns.
Suggested components:
src/
  components/
    layout/
      PublicHeader
      PublicFooter
      AdminSidebar
      AdminHeader
    ui/
      Button
      Input
      Select
      Badge
      Modal
      BottomSheet
      Skeleton
      EmptyState
      ErrorState
    events/
      EventCard
      EventGrid
      EventFilters
      CategoryTile
      EventSearch
    bookings/
      BookingCard
      BookingStatus
      DigitalPass
      BookingSummary
  pages/
    public/
      HomePage
      ExploreEventsPage
      EventDetailsPage
    auth/
      LoginPage
      RegisterPage
    user/
      MyBookingsPage
      BookingDetailsPage
      ProfilePage
    admin/
      AdminDashboardPage
      ManageEventsPage
      CreateEventPage
      EditEventPage
      ManageBookingsPage
  hooks/
  services/
  utils/
  styles/
This is a suggested organisation, not a requirement to overwrite the
project's current structure. Inspect the repository first and adapt to
its existing conventions.
API integration
- Inspect existing backend routes, models, response formats, and
  authentication flow before connecting screens.
- Reuse existing API services where present.
- Keep API calls out of presentational components where practical.
- Handle loading, empty, success, and error states.
- Do not fabricate successful responses.
- Do not hardcode credentials, secrets, or private API keys.
- Do not change backend contracts without explicit approval.
- Keep payment initiation and verification aligned with the backend's
  authoritative payment flow.
- Never mark a booking as paid based only on a frontend redirect or
  client-side state.
Data handling
- Use realistic mock data only when backend integration is not yet
  available.
- Keep mock data separate from production API services.
- Label development-only placeholders clearly.
- Do not hardcode event listings into components as a permanent data
  source.
19. Content and image direction
Photography is central to the product.

Prefer: - Realistic event photography. - Live music and festival
scenes. - Comedy performances. - Workshops and creative experiences. -
Sports and cultural events. - Authentic crowds and venues.

Avoid: - Generic corporate stock photography. - Repeated use of the same
image. - Overly synthetic-looking AI imagery. - Images with embedded
text or fake logos. - Poorly cropped faces or important subjects.

Image rules: - Use consistent image aspect ratios within the same
component. - Use object-fit: cover for event card images. - Provide a
fallback for missing images. - Lazy-load below-the-fold imagery. - Use
optimised image sizes. - Do not allow images to shift the layout while
loading; reserve their aspect ratio.
20. States every important screen must support
Do not build only the happy path.

For data-driven screens, implement: - Initial loading - Skeleton
loading - Empty state - Error state - Success feedback - Disabled
state - Pending state, where relevant

For forms: - Idle - Invalid - Submitting - Success - Server error

For booking/payment: - Booking not started - Booking in progress -
Payment pending - Payment successful - Payment failed - Booking
unavailable or expired, if supported

Use backend truth for payment and booking status. Do not infer a
successful payment from a browser redirect.
21. What to avoid
- Do not clone District.in or Apple.com pixel-for-pixel.
- Do not make the homepage look like an admin dashboard.
- Do not use a giant gradient on every section.
- Do not use glassmorphism everywhere.
- Do not put every section in a bordered card.
- Do not use excessive rounded pills for all elements.
- Do not use random accent colours.
- Do not add decorative charts or fake statistics.
- Do not add fake reviews, ratings, attendee counts, discounts, or
  urgency.
- Do not make every element animate on scroll.
- Do not hide essential information behind hover interactions.
- Do not create non-functional buttons, filters, tabs, or links.
- Do not change backend logic or API contracts as part of frontend
  styling.
- Do not expose admin-only information to regular users.
22. Implementation order
Build in this order so the visual system is established before complex
screens:
1. Inspect the existing repository, routes, dependencies, and backend
   API contracts.
2. Establish design tokens, typography, spacing, and shared UI
   primitives.
3. Build public header and footer.
4. Build homepage.
5. Build reusable event card and category tile.
6. Build Explore Events page with functional filters.
7. Build Event Details page.
8. Build login and registration.
9. Build My Bookings.
10. Build Booking Details / Digital Pass.
11. Build admin layout and dashboard.
12. Build event management pages.
13. Build booking management pages.
14. Add responsive refinements, accessibility, and all
    loading/error/empty states.
15. Test all navigation and functional interactions against the existing
    backend.
After each stage, run the project and check desktop and mobile layouts
before continuing.
23. Acceptance checklist
The frontend is ready for review when:
- [ ] The product has a distinct PassEntry visual identity.
- [ ] The overall balance feels approximately 70% District-style
  discovery and 30% Apple-style refinement.
- [ ] Homepage clearly communicates what PassEntry does.
- [ ] Users can navigate to event discovery.
- [ ] Event cards are reusable and consistent.
- [ ] Search and filters work when connected to supported backend
  functionality.
- [ ] Event details clearly communicate date, venue, and price
  information.
- [ ] Booking actions connect to the existing booking flow.
- [ ] Authentication uses the existing backend flow.
- [ ] Users can view their bookings.
- [ ] Digital pass displays only backend-authoritative booking and QR
  data.
- [ ] Admin routes are protected by backend authorization.
- [ ] Admins can use the supported event and booking management flows.
- [ ] Loading, empty, error, and success states exist.
- [ ] Layout works at mobile, tablet, and desktop sizes.
- [ ] Keyboard focus and accessible labels are present.
- [ ] No visible control is non-functional.
- [ ] No fake payment success, fake booking status, or invented event
  data is presented as real.
24. Final instruction to the frontend agent
Treat this document as the design direction and implementation brief,
not permission to rewrite the application architecture.

First inspect the existing project. Preserve its current framework,
folder conventions, routes, authentication flow, API contracts, and
backend integration. Then implement the PassEntry frontend in small,
testable stages.

The final result should feel like a premium event discovery and
ticketing product: the discovery structure and energy of District.in,
refined with Apple's restraint, typography, spacing, and visual polish.