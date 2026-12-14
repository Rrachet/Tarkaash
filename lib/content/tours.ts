/**
 * Guided tours. Each tour belongs to one page and spotlights real elements marked with `data-tour="…"`.
 * A step without a target is shown as a centred card. `fallback` is used when the target is hidden
 * (for example sidebar links on a phone, where only the menu button is visible).
 * Edit the wording here; the engine lives in components/tour/tour.tsx.
 */

export const TOUR_KEYS = ["home", "customer", "vendor-register", "vendor", "admin"] as const;
export type TourKey = (typeof TOUR_KEYS)[number];

export function isTourKey(value: unknown): value is TourKey {
  return typeof value === "string" && (TOUR_KEYS as readonly string[]).includes(value);
}

export type TourStep = { target?: string; fallback?: string; title: string; body: string };
export type Tour = { label: string; steps: TourStep[]; finish?: "join" };

export const TOURS: Record<TourKey, Tour> = {
  home: {
    label: "How Tarkkash works",
    finish: "join",
    steps: [
      { target: "hero-search", title: "Say what you need", body: "Type a service, like \"birthday cake\" or \"maths tutor\", and choose your area of Hyderabad." },
      { target: "home-categories", title: "Browse by category", body: "Home bakers, tiffins, tutors, beauty, repairs and travel. Each category lists local providers and their prices." },
      { target: "home-vendors", title: "Providers near you", body: "Every provider shows their area, rating and starting price. A badge marks those the Tarkkash team has verified." },
      { target: "home-how", title: "One enquiry, one point of contact", body: "You send one enquiry. Tarkkash confirms the details, assigns a provider and follows up until the job is done." },
      { target: "home-showcase", title: "Track it all in one place", body: "Customers follow every enquiry step by step. Providers get orders, record payments and grow their following." },
      { title: "Ready to start?", body: "Create a free account as a customer to send and track enquiries, or as a business to receive them." },
    ],
  },
  customer: {
    label: "Your account",
    steps: [
      { target: "account-head", title: "Welcome to Tarkkash", body: "This is your account. Here's a quick look at what you can do. It takes less than a minute." },
      { target: "account-enquiries", title: "Your enquiries", body: "Every enquiry you send appears here with its reference number. You'll see it move from received to assigned, accepted, in progress and completed." },
      { target: "account-explore", title: "Find a service", body: "Search by service and area. When you find a provider you like, send an enquiry from their profile." },
      { target: "account-prefs", title: "How we reach you", body: "Choose email, SMS or WhatsApp for updates on your enquiries." },
      { target: "account-saved", title: "Saved and followed providers", body: "Tap the heart on a profile to save it, or follow a provider to hear about their new posts and offers." },
    ],
  },
  "vendor-register": {
    label: "Registering your business",
    steps: [
      { target: "register-steps", title: "Three steps to your listing", body: "Fill in this form once. The Tarkkash team checks your details and approves within 2 hours." },
      { target: "register-form", title: "Your business details", body: "Business name, your name, a phone or WhatsApp number, your category and area. We send enquiries to this number." },
      { target: "register-submit", title: "Send for approval", body: "After you submit, you'll see your reference number and the approval deadline. We'll message you once you're approved." },
    ],
  },
  vendor: {
    label: "Your vendor portal",
    steps: [
      { target: "vendor-stats", title: "Your business at a glance", body: "Profile views, enquiries, bookings, earnings and response time, for the period you choose above." },
      { target: "nav:/vendor/orders", fallback: "nav-toggle", title: "Orders and bookings", body: "When Tarkkash assigns you an enquiry it appears here. Accept it and set the price, or decline so it goes to someone else." },
      { target: "nav:/vendor/services", fallback: "nav-toggle", title: "Services and prices", body: "Add each service with a clear price and photos. Customers compare these before they enquire." },
      { target: "nav:/vendor/posts", fallback: "nav-toggle", title: "Posts", body: "Share new products, offers and photos. Each post is approved within 30 minutes and reaches everyone who follows you." },
      { target: "nav:/vendor/profile", fallback: "nav-toggle", title: "Your public profile", body: "Your story, photos, area and languages. A complete profile gets noticeably more enquiries." },
      { target: "nav:/vendor/payouts", fallback: "nav-toggle", title: "Payments and earnings", body: "Record payments against completed orders and see what you've earned over time." },
    ],
  },
  admin: {
    label: "The admin console",
    steps: [
      { target: "admin-stats", title: "The platform at a glance", body: "Vendors, enquiries, conversions, response time and revenue for the selected period." },
      { target: "nav:/admin/enquiries", fallback: "nav-toggle", title: "Enquiry queue", body: "Every customer enquiry lands here first. Confirm the details and assign the right provider. Declined enquiries come back here." },
      { target: "nav:/admin/approvals", fallback: "nav-toggle", title: "Vendor approvals", body: "New businesses wait here with a 2-hour countdown. Call or WhatsApp them, check them, then approve or reject with a reason." },
      { target: "nav:/admin/moderation", fallback: "nav-toggle", title: "Content approval", body: "Vendor posts wait here with a 30-minute countdown before they go live." },
      { target: "nav:/admin/orders", fallback: "nav-toggle", title: "Orders", body: "Follow every order, verify payments and close submitted orders." },
      { target: "nav:/admin/settings", fallback: "nav-toggle", title: "Settings", body: "Commission, the Assist fee, notification channels and contact details." },
    ],
  },
};

/** Steps whose target (or fallback) is on this page; steps without a target are always kept. */
export function availableSteps(steps: TourStep[], exists: (target: string) => boolean): TourStep[] {
  return steps.filter((s) => !s.target || exists(s.target) || (!!s.fallback && exists(s.fallback)));
}
