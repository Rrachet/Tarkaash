/**
 * The guided demo tour. Each step either spotlights a real element on a real page (`path` + `target`,
 * matching a `data-tour="…"` attribute) or shows a sample screen (`preview`) for parts of the product
 * that sit behind a login. Edit the wording here; the tour engine lives in components/tour.
 */

export type TourChapter = "customer" | "vendor" | "team";

export type TourPreview =
  | "enquiry-sent"
  | "customer-account"
  | "vendor-register"
  | "vendor-dashboard"
  | "vendor-order"
  | "vendor-progress"
  | "team-approvals"
  | "team-queue"
  | "team-close";

export type TourStep = {
  id: string;
  chapter: TourChapter | "intro" | "outro";
  title: string;
  body: string;
  path?: string;
  target?: string;
  preview?: TourPreview;
};

export const TOUR_VENDOR_SLUG = "meeras-home-baking";

export const TOUR_CHAPTERS: { id: TourChapter; label: string; blurb: string }[] = [
  { id: "customer", label: "I'm a customer", blurb: "Find a provider and send an enquiry" },
  { id: "vendor", label: "I'm a vendor", blurb: "Register, get enquiries, get paid" },
  { id: "team", label: "Behind the scenes", blurb: "How the Tarkkash team coordinates" },
];

export const TOUR_STEPS: TourStep[] = [
  {
    id: "welcome", chapter: "intro", path: "/",
    title: "Welcome to Tarkkash",
    body: "This short tour shows how Tarkkash works from start to finish: a customer finding a home baker, the baker getting the order, and the Tarkkash team keeping everyone on track. The businesses you'll see are sample listings. Pick where to start, or just press Next.",
  },

  // ---------- Customer ----------
  {
    id: "customer-search", chapter: "customer", path: "/", target: "hero-search",
    title: "1. Say what you need",
    body: "Customers start here. Type anything, like \"birthday cake\" or \"maths tutor\", and pick your area of Hyderabad.",
  },
  {
    id: "customer-popular", chapter: "customer", path: "/", target: "hero-popular",
    title: "Popular searches",
    body: "Not sure what to type? These shortcuts jump straight to the most requested services.",
  },
  {
    id: "customer-categories", chapter: "customer", path: "/", target: "home-categories",
    title: "Browse by category",
    body: "Home bakers, tiffins, tutors, beauty, repairs, travel and more. Each category lists the local providers who offer it.",
  },
  {
    id: "customer-vendors", chapter: "customer", path: "/", target: "home-vendors",
    title: "Providers near you",
    body: "Every card shows the provider's area, rating and starting price. Verified providers carry a badge once Tarkkash has checked them.",
  },
  {
    id: "customer-how", chapter: "customer", path: "/", target: "home-how",
    title: "One enquiry, one point of contact",
    body: "This is the core idea: customers send one enquiry to Tarkkash. Tarkkash confirms the details, assigns the right provider and follows up until the job is done.",
  },
  {
    id: "customer-explore", chapter: "customer", path: "/services", target: "explore-filters",
    title: "Search and filter",
    body: "On the Explore page, customers narrow results by service, category and locality.",
  },
  {
    id: "customer-results", chapter: "customer", path: "/services", target: "explore-results",
    title: "Compare providers",
    body: "Results show who serves your area, their prices and reviews. Let's open one: Meera's Home Baking.",
  },
  {
    id: "customer-profile", chapter: "customer", path: `/vendors/${TOUR_VENDOR_SLUG}`, target: "vendor-hero",
    title: "The provider's profile",
    body: "Name, area, experience, languages, rating and the verified badge, all at a glance. Customers can save or like a provider too.",
  },
  {
    id: "customer-services", chapter: "customer", path: `/vendors/${TOUR_VENDOR_SLUG}`, target: "vendor-services",
    title: "Services, prices and reviews",
    body: "Each service has a clear price. The tabs show the provider's story, photos, latest updates and reviews from past customers.",
  },
  {
    id: "customer-enquiry", chapter: "customer", path: `/vendors/${TOUR_VENDOR_SLUG}`, target: "vendor-enquiry",
    title: "Send the enquiry",
    body: "The customer picks a service, a date and their locality, adds details and sends it to Tarkkash. Their phone number is never published; only the provider who takes the order sees it.",
  },
  {
    id: "customer-sent", chapter: "customer", preview: "enquiry-sent",
    title: "Instant confirmation",
    body: "The customer gets a reference ID straight away, plus an email and WhatsApp message. Tarkkash now checks availability with the provider.",
  },
  {
    id: "customer-account", chapter: "customer", preview: "customer-account",
    title: "Track every step",
    body: "Signed-in customers see each enquiry's progress in My account: received, assigned, accepted, in progress, completed. Then they can leave a review.",
  },

  // ---------- Vendor ----------
  {
    id: "vendor-join", chapter: "vendor", path: "/", target: "home-vendor-cta",
    title: "2. Providers join here",
    body: "Home bakers, tutors, beauticians and other local businesses list their service from here. There's no upfront listing fee during the pilot.",
  },
  {
    id: "vendor-register", chapter: "vendor", preview: "vendor-register",
    title: "A 2-minute registration",
    body: "After signing in (email or Google), a new vendor fills one short form: business name, owner, phone or WhatsApp, category, area and what they'd like help with. The Tarkkash team verifies and approves within 2 hours.",
  },
  {
    id: "vendor-dashboard", chapter: "vendor", preview: "vendor-dashboard",
    title: "The vendor portal",
    body: "Once approved, vendors get a dashboard with new enquiries, active orders, earnings and how many people viewed their profile. They manage services, photos and updates here too.",
  },
  {
    id: "vendor-order", chapter: "vendor", preview: "vendor-order",
    title: "A new order arrives",
    body: "When Tarkkash assigns an enquiry, the vendor gets an email and WhatsApp alert. They read the details, then accept it and set the agreed price, or decline so it goes to someone else.",
  },
  {
    id: "vendor-progress", chapter: "vendor", preview: "vendor-progress",
    title: "Deliver and get paid",
    body: "The vendor moves the order to In progress, then Completed, records the payment and submits it to Tarkkash. The customer is updated by email and WhatsApp at every step.",
  },

  // ---------- Team ----------
  {
    id: "team-approvals", chapter: "team", preview: "team-approvals",
    title: "3. Vendor approvals",
    body: "Every new registration lands here with a 2-hour countdown. The team calls or WhatsApps the vendor from the card, checks them, then approves or rejects with a reason.",
  },
  {
    id: "team-queue", chapter: "team", preview: "team-queue",
    title: "The enquiry queue",
    body: "Every customer enquiry comes to Tarkkash first. The team confirms details and assigns the best available provider. If a provider declines, the enquiry returns to the queue and is reassigned.",
  },
  {
    id: "team-close", chapter: "team", preview: "team-close",
    title: "Close the loop",
    body: "When a vendor submits a completed order, the team reviews the payment and closes it. Every email and WhatsApp sent along the way is in the delivery log.",
  },

  {
    id: "finish", chapter: "outro", path: "/",
    title: "That's Tarkkash, end to end",
    body: "Customers get one trusted point of contact. Providers get real enquiries without chasing them. Have a question? Ask Tarkkash below, any time.",
  },
];

export const TOUR_STEP_IDS = TOUR_STEPS.map((s) => s.id);

export function firstStepOf(chapter: TourChapter): number {
  return TOUR_STEPS.findIndex((s) => s.chapter === chapter);
}
