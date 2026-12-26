// All profile content in one place. Source of truth: the October 2026 résumés
// and the CYD platform case study (github.com/VVarrior1/cyd-platform-case-study).

export const SITE_URL = "https://abdelrahmanm.dev";
export const RESUME_PATH = "/Abdelrahman_Mohamed_Resume.pdf";

export const profile = {
  name: "Abdelrahman Mohamed",
  firstName: "Abdelrahman",
  lastName: "Mohamed",
  role: "Full-stack and AI engineer",
  location: "Calgary, Alberta",
  email: "abdel.mohamed.engineer@gmail.com",
  github: "https://github.com/VVarrior1",
  linkedin: "https://www.linkedin.com/in/abdelrahman-mohamed-080488197/",
  intro:
    "I'm a software engineer who likes building things people actually use, then finding out exactly where they break.",
  personal:
    "When I'm not coding, I'm playing bullet chess (rated\u00a02000), at the gym, adding to a fragrance collection, or opening another Red Bull.",
  graduation: "Graduating December 2026.",
  availability: "Available full-time from January 2027",
  /** The same date, short: where the experience strip's axis ends. */
  availableFrom: "Jan 2027",
  workAuth: "Canadian citizen, TN-eligible for US roles (no H-1B needed). Open to relocation.",
  /** The hero's status line, under the intro: when, then the work authorization and where. The intro
   * already says "software engineer", so the role isn't repeated here. */
  status: "Available full-time from January 2027",
  facts: ["Canadian, TN-eligible for US roles", "Calgary, open to relocation", "Grad Dec 2026"],
  /** The same facts on the social card's three fixed lines. */
  cardFacts: ["Full-time from Jan 2027", "Canadian, TN-eligible", "Calgary, AB \u00b7 Grad Dec 2026"],
  /** The personal line above, set as a small spec sheet. Same words, nothing added. */
  offTheClock: [
    { label: "Chess", value: "Bullet, rated\u00a02000" },
    { label: "Training", value: "At the gym" },
    { label: "Collecting", value: "Fragrances" },
    { label: "Fuel", value: "Another Red Bull" },
  ],
  /** The contact console's spec block, restating workAuth and availability. */
  plate: [
    { label: "Based", value: "Calgary, AB" },
    { label: "Available", value: "Jan 2027" },
    { label: "Works in", value: "Canada \u00b7 US (TN)" },
    { label: "Relocation", value: "Open" },
  ],
};

export type Link = { label: string; href: string; track?: string };

export type Shot = {
  /** Path under /public. Width and height are the file's real pixels. */
  src: string;
  width: number;
  height: number;
  alt: string;
  /** Shown in the frame's address bar. */
  url: string;
  /** The same capture in a dark theme, at the same size; each theme shows only its own copy. */
  darkSrc?: string;
};

export type FeaturedProject = {
  slug: "cyd" | "dawnrank" | "groovi" | "eightfold";
  name: string;
  summary: string;
  role: string;
  facts: Array<{ value: string; label: string }>;
  hardPart: { title: string; body: string };
  stack: string[];
  links: Link[];
  /** One line, set over the project's picture. */
  line: string;
  /** What the picture shows, for screen readers. */
  pictureAlt: string;
  shot: Shot;
  phone?: Shot;
  /** The figure caption under the screenshots: what they show, in one sentence. */
  caption: string;
  /** The caption on phones, where `phone` replaces `shot`. */
  phoneCaption?: string;
  /** Smaller projects of the same kind, listed under this one. */
  also?: { title: string; items: Array<{ name: string; summary: string; link: Link }> };
};

export const featured: FeaturedProject[] = [
  {
    slug: "cyd",
    line: "Sign-up, payments and texts for a real academy.",
    pictureAlt: "A phone showing the academy's registration form, next to a football and two orange cones.",
    name: "CYD Soccer Academy platform",
    summary:
      "Registration, Stripe billing, SMS and email, and roster sync for a youth soccer academy in Calgary. Families sign up and pay without anyone entering data by hand.",
    role: "Sole engineer, May 2025 to now",
    facts: [
      { value: "~300", label: "active families" },
      { value: "5", label: "Calgary venues" },
      { value: "~190", label: "API routes" },
    ],
    hardPart: {
      title: "Text messages that cost what they should",
      body:
        "One curly apostrophe or emoji switches a whole SMS from GSM-7 to UCS-2, which cuts a billed segment from 160 characters to 70, so a 320-character notice went from 3 segments to 5 for every family. I added a sanitizer, a live segment and cost count in the broadcast composer, and the same check on the server.",
    },
    stack: ["Next.js", "TypeScript", "Stripe", "Twilio", "Resend", "Google Sheets API", "TeamSnap API"],
    links: [
      { label: "Case study", href: "https://github.com/VVarrior1/cyd-platform-case-study", track: "project:cyd-case-study" },
      { label: "Live site", href: "https://cydsoccer.com", track: "project:cyd-live" },
    ],
    shot: {
      src: "/work/cyd-venue-picker.jpg",
      width: 1662,
      height: 1110,
      alt: "The CYD venue picker: venues are filtered by the child's age, so a full group and a venue with no group for that age are shown but can't be picked.",
      url: "cydsoccer.com/register",
    },
    phone: {
      src: "/work/cyd-register-phone.jpg",
      width: 1170,
      height: 2532,
      alt: "Step one of the CYD registration flow on a phone: parent details and whether the child is new or returning.",
      url: "cydsoccer.com/register",
    },
    caption: "Venues are filtered by the child's age, so a full group still shows but can't be picked.",
    phoneCaption: "Step one of sign-up, on a phone.",
  },
  {
    slug: "dawnrank",
    line: "Solo Leveling, but for your real life.",
    pictureAlt: "Two phones in the dark running Dawnrank: a level-up screen with an armoured hero, and the day's quests.",
    name: "Dawnrank",
    summary:
      "An iPhone habit tracker inspired by Solo Leveling. You start at E rank. Every habit you finish is a quest that pays XP, a boss waits each week, and you level up until you reach S. A Vitals tab turns Apple Health or Google Health data into wellness scores.",
    role: "Solo project, open source, on TestFlight",
    facts: [
      { value: "E to S", label: "six ranks to climb" },
      { value: "3", label: "Home and Lock Screen widgets" },
      { value: "0", label: "third-party dependencies" },
    ],
    hardPart: {
      title: "A crash that only happened on real phones",
      body:
        "An iPhone's main thread has a 1\u00a0MB stack, but the simulator gives it 8, so one oversized SwiftUI view crashed at launch on a tester's phone and nowhere else. I reproduced it by linking the simulator build with a 1\u00a0MB stack, then split the view into smaller ones.",
    },
    stack: ["Swift 6", "SwiftUI", "HealthKit", "WidgetKit", "Metal"],
    links: [
      { label: "Website", href: "https://dawnrank.vercel.app", track: "project:dawnrank-site" },
      { label: "Code", href: "https://github.com/VVarrior1/dawnrank", track: "project:dawnrank-code" },
    ],
    shot: {
      src: "/work/dawnrank-screens.jpg",
      width: 1440,
      height: 1000,
      alt: "Three Dawnrank screens: today's quests, the hero's status and stats, and the vitals scores.",
      url: "dawnrank.vercel.app",
    },
    caption: "Quests, Status and Vitals. All data stays on the phone.",
  },
  {
    slug: "groovi",
    line: "A café website run by a cat.",
    pictureAlt: "A white cat sitting in a blue cup, next to a phone showing the Groovi Café website.",
    name: "Groovi Café",
    summary:
      "The website for a matcha, coffee and tea counter in northeast Calgary. The café's hand-drawn cat runs the page: it moves, it has house rules, and you can pet it.",
    role: "Client site, live since December 2026",
    facts: [
      { value: "17", label: "drinks on the menu" },
      { value: "3", label: "colours: black, white, blue" },
      { value: "1", label: "cat in charge" },
    ],
    hardPart: {
      title: "From a screenshot to a cat that moves",
      body:
        "The logo only existed as a screenshot. I traced it into vectors with a separate path for each part, so it stays sharp at any size and each part can move on its own. The site is plain HTML, CSS and JavaScript with no build step.",
    },
    stack: ["HTML", "CSS", "JavaScript", "SVG"],
    links: [{ label: "Visit", href: "https://groovicafe.ca", track: "project:groovi-live" }],
    shot: {
      src: "/work/groovi-home.jpg",
      width: 1440,
      height: 1000,
      alt: "The Groovi Café home page: a hand-drawn cat in a blue cup under the words oh, hello, this is Groovi Café.",
      url: "groovicafe.ca",
    },
    caption: "The home page. Pet the cat.",
  },
  {
    slug: "eightfold",
    line: "An army of yourself. Play it here.",
    pictureAlt: "A battle inside a small stone fort: a blue and a red fighter, both the same player, with bombs going off around them.",
    name: "Eightfold",
    summary:
      "You fight one 45-second battle up to eight times. After each round time rewinds, and your past selves fight beside you. Kill the commander to win.",
    role: "Solo project, made in Unity. Needs a computer with a keyboard and mouse",
    facts: [
      { value: "45", label: "seconds in every round" },
      { value: "8", label: "of you, at most" },
      { value: "4", label: "levels" },
    ],
    hardPart: {
      title: "Making time rewind exactly",
      body:
        "The battle runs in fixed steps, 30 a second, with nothing random in it, so the same moves always give the same fight. That lets your past selves repeat what you did, and it lets a new round change an old one: guard the archer who died last time and they can live.",
    },
    stack: ["Unity 6", "C#", "WebAssembly"],
    links: [{ label: "Play Eightfold", href: "/play/eightfold/index.html", track: "project:eightfold-play" }],
    shot: {
      src: "/work/eightfold.jpg",
      width: 1600,
      height: 900,
      alt: "Eightfold: coloured past selves fight grey knights across a stone fort, with the crowned commander at the far end.",
      url: "eightfold",
    },
    caption: "Everyone in colour is you. The one in the crown is the commander.",
    also: {
      title: "Two more games, made in Godot",
      items: [
        {
          name: "Linchpin",
          summary: "Two machines grow across one board, and you win by cutting the link that holds the other together.",
          link: { label: "Play Linchpin", href: "/play/linchpin.html", track: "project:linchpin-play" },
        },
        {
          name: "Ergo",
          summary: "A tower defence where you give each tower IF/THEN rules before the battle, and the enemy adapts to whatever hurts it most.",
          link: { label: "Play Ergo", href: "/play/ergo.html", track: "project:ergo-play" },
        },
      ],
    },
  },
];

export type AiWork = {
  slug: string;
  name: string;
  role: string;
  summary: string;
  hardPart: { title: string; body: string };
  stack: string;
  links: Link[];
  shot: { src: string; width: number; height: number; alt: string; caption: string };
  /** A score chart. Bars are drawn to scale from 0 to 100. */
  scores?: { title: string; rows: Array<{ label: string; value: number; own?: boolean }>; note: string };
};

/** The two AI projects shown large, in the block after the first featured project. */
export const aiWork: AiWork[] = [
  {
    slug: "genlabs",
    name: "Gen Labs",
    role: "Co-founder, team of four, June 2025 to January 2026",
    summary:
      "AI agents for online stores and sales teams. A shopper can type or talk to the agent, and it finds products, answers from the brochures and offers a next step.",
    hardPart: {
      title: "One agent, several places to look",
      body:
        "In the car-dealership demo, a Gemini agent decides where each answer comes from: vector search over the listings, retrieval over the brochures, or a web search. Voice streams both ways over a WebSocket. The search box uses embeddings in BigQuery, so a search can be a plain sentence.",
    },
    stack: "Python, Google ADK, Vertex AI, Gemini, BigQuery, FastAPI, WebSockets, React",
    links: [{ label: "genlabs.ca", href: "https://genlabs.ca", track: "project:genlabs-live" }],
    shot: {
      src: "/work/genlabs-demos.jpg",
      width: 1600,
      height: 825,
      alt: "The demos on genlabs.ca: a voice agent showing a car, a text agent in a chat panel, and semantic search over a car inventory.",
      caption: "Voice, text and search demos on genlabs.ca.",
    },
  },
  {
    slug: "motionlab",
    name: "Motionlab",
    role: "Solo project, open source",
    summary:
      "I trained a small neural network that finds the eight key moments of a golf swing in a phone video. It runs in the browser, so the video is never uploaded.",
    hardPart: {
      title: "What the score does and doesn't show",
      body:
        "My model has 109K parameters and SwingNet has 5.38M, but mine reads body positions from a pretrained pose network while SwingNet learns from raw video. So it isn't a like-for-like win. It is still weak on the first and last moments of the swing.",
    },
    stack: "PyTorch, MediaPipe, TypeScript, WebGL",
    links: [
      { label: "Try it", href: "https://motionlab-app.vercel.app", track: "project:motionlab-live" },
      { label: "Code", href: "https://github.com/VVarrior1/motionlab", track: "project:motionlab-code" },
    ],
    shot: {
      src: "/work/motionlab-swing.jpg",
      width: 1440,
      height: 1110,
      alt: "Motionlab after analysing a sample swing: a 3.0 to 1 tempo, a skeleton drawn over the golfer, and the eight events as a strip of frames.",
      caption: "A sample swing. Clip by TheHolstenthor, CC BY.",
    },
    scores: {
      title: "Swing events found, GolfDB benchmark",
      rows: [
        { label: "Motionlab", value: 81.0, own: true },
        { label: "SwingNet, as published", value: 76.1 },
        { label: "My hand-written rules", value: 53.6 },
      ],
      note: "Average of the four standard splits, 1,400 labelled swings.",
    },
  },
];

/** Smaller AI projects, listed under those two. */
export const aiSmall: Array<{ name: string; summary: string; stack?: string; href?: string }> = [
  {
    name: "Road object detection",
    summary:
      "Fine-tuned YOLOv8 and YOLOv11 on 12 classes of Egyptian traffic, including tuk-tuks and street banners that Western benchmarks leave out. In a team of three, I trained the v11 model and compared accuracy against size and speed.",
    stack: "PyTorch, Ultralytics",
  },
  {
    name: "Local models",
    summary: "I run open chat, image and video models at home on my own RTX 5080.",
  },
  {
    name: "Vectorized Fashion AI",
    summary: "Search a clothing catalogue by picture or by words. CLIP turns both into vectors, and a language model writes the descriptions.",
    href: "https://github.com/VVarrior1/Vectorized-fashion-ai",
    stack: "Python, CLIP, FAISS, Streamlit",
  },
];

/** The home page's Writing list: the most technical posts, in this order of preference. */
export const pinnedPosts = [
  "the-webhook-that-never-fired",
  "a-simulator-that-gives-the-same-answer-every-time",
  "one-curly-apostrophe-sms-segments",
  "writing-a-shell-in-c",
  "ai-with-api-function-calls",
  "machine-learning",
  "leetcode",
];

export const otherProjects: Array<{ name: string; summary: string; href?: string; stack: string }> = [
  {
    name: "Systemlab",
    summary: "A system design trainer on a discrete-event simulator I wrote. You build an architecture, send it traffic and see what breaks. It simulates 180,000 requests in under two seconds.",
    href: "https://system-design-playground-pi.vercel.app",
    stack: "Next.js, TypeScript, Web Workers",
  },
  {
    name: "KanDoIt",
    summary: "Kanban board with admin, manager and user roles.",
    href: "https://github.com/VVarrior1/KanDoIt",
    stack: "Next.js, Prisma, PostgreSQL, Docker",
  },
  {
    name: "Data bias detector",
    summary: "Upload a CSV and see class imbalance before you train on it.",
    href: "https://github.com/VVarrior1/Data_Bias_detector_and_Visualizer",
    stack: "Next.js, TypeScript",
  },
];

export type Experience = {
  company: string;
  role: string;
  start: string;
  end: string;
  place: string;
  summary: string;
  link?: string;
};

export const experience: Experience[] = [
  {
    company: "CYD Soccer Academy",
    role: "Software engineer and technical partner",
    start: "May 2025",
    end: "Now",
    place: "Calgary",
    link: "https://cydsoccer.com",
    summary:
      "Sole engineer on the academy's booking and payments platform: registration, Stripe billing, SMS and email, roster sync and the staff dashboard.",
  },
  {
    company: "City of Calgary",
    role: "Software engineer, capstone project",
    start: "Sep 2025",
    end: "Apr 2026",
    place: "Calgary",
    summary:
      "Built a Python ETL pipeline on Azure that pulls greenhouse-gas activity data from four business units into SQL Server, replacing a manual spreadsheet process, with validation that flags bad source data and Power BI reporting for staff.",
  },
  {
    company: "Mercor",
    role: "Software engineering expert, AI training",
    start: "Nov 2025",
    end: "Jan 2026",
    place: "Remote",
    summary:
      "Wrote agentic coding evaluations from real GitHub repositories (CLI tools, data science, full-stack apps) and scored model attempts for correctness and performance.",
  },
  {
    company: "Gen Labs",
    role: "Co-founder",
    start: "Jun 2025",
    end: "Jan 2026",
    place: "Calgary",
    link: "https://genlabs.ca",
    summary:
      "Co-founded a four-person startup building AI agents for online stores and sales teams, with voice, chat and semantic search demos on Google Vertex AI.",
  },
  {
    company: "Customer Maps",
    role: "AI/ML intern, Google Innovate Program",
    start: "Mar 2025",
    end: "Jun 2025",
    place: "Calgary",
    summary:
      "Built retail AI agents on Vertex AI and Google's Agent Development Kit to automate a recurring reporting workflow, with BigQuery pipelines over 100K+ records and React dashboards.",
  },
  {
    company: "DATech",
    role: "AI evaluation contractor (RLHF)",
    start: "Apr 2024",
    end: "Mar 2025",
    place: "Remote",
    summary:
      "Reviewed and scored 1,000+ model-written code samples in Python, JavaScript and SQL for correctness, security and style, producing preference data for RLHF training.",
  },
];

export const education = {
  school: "University of Calgary",
  degree: "BSc in Computer Science",
  graduation: "December 2026",
  honours: "Dean's List, Faculty of Science (Winter 2023)",
  coursework: [
    "Web-based systems",
    "Database management",
    "Data structures and algorithms",
    "Design and analysis of algorithms",
    "Deep learning for vision",
    "Operating systems",
    "Computer networks",
  ],
};

export const skills: Array<{ group: string; items: string }> = [
  { group: "Languages", items: "TypeScript, Python, SQL, Java" },
  { group: "Web and data", items: "Next.js, React, Node.js, PostgreSQL, Supabase, SQL Server, Prisma, Stripe" },
  { group: "AI and ML", items: "LLM pipelines and evals, RAG and vector search, Vertex AI, Gemini, PyTorch, YOLO" },
  { group: "Cloud and tools", items: "Vercel, GCP, BigQuery, Azure, Docker, GitHub Actions, Power BI" },
];
