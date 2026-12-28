/*
 * Landing copy (namespace "landing"), English. Typed against the
 * Spanish source shape: Widen turns the literal strings of the
 * `as const` Spanish resource into `string` while keeping every
 * key and tuple length, so a missing or extra key does not compile.
 */
type Widen<T> = T extends string ? string : { [K in keyof T]: Widen<T[K]> };

export const landing: Widen<typeof import("../es/landing").landing> = {
  ctaTrain: "Start training",
  nav: {
    ariaLabel: "Landing sections",
    howItWorks: "How it works",
    method: "The HST method",
    plans: "Free and Plus",
    contact: "Contact",
    enter: "Log in",
  },
  hero: {
    eyebrow: "Bryan Haycock's HST method",
    titleLine1: "HST without",
    titleLine2Prefix: "the ",
    titleEmphasis: "notebook",
    titleSuffix: ".",
    pitch:
      "Your weights calculated, your cycle in your pocket, and nothing left to do but open the app and train. No sheets of paper, no handwritten notes, and no cumbersome apps that take more time than the workout itself.",
    freeStrong: "Free to train.",
    freeRest: " The full method, no card and no fine print.",
    seeHow: "See how it works",
    strip: [
      "3 sessions a week",
      "15 · 10 · 5 blocks",
      "Strategic deconditioning respected",
    ],
  },
  phone: {
    eyebrow: "Today's mission · Block 2",
    title: "Session 4 of 6",
    rings: {
      cycle: "Cycle",
      week: "Week",
      level: "Level",
    },
    exercises: {
      squat: "Squat · 2×10",
      benchPress: "Bench press · 2×10",
      row: "Row · 2×10",
    },
    weights: {
      squat: "67.5 kg",
      benchPress: "52.5 kg",
    },
    done: "Done",
    cta: "Complete session · +120 XP",
    chipFree: "Free",
  },
  how: {
    eyebrow: "How it works",
    title: "Open it, check your weights, train.",
    blocks: [
      {
        title: "Calculated weights",
        text: "Enter your 15RM, 10RM and 5RM maxes once. Every session starts with the exact weights for the ladder, from 70% up to the RM boss. No calculator, no handwritten notes.",
      },
      {
        title: "Gamified cycle",
        text: "Cycle map, daily mission, XP, levels and twelve 3D medals you can spin with your finger. Haycock's full method, with strategic deconditioning respected as part of the game.",
      },
      {
        title: "Apple Health",
        text: "On iPhone, your body weight and strength workouts are saved to Health. On the web, the same account and the same progress. Open and train, on any screen.",
      },
    ],
  },
  compare: {
    eyebrow: "Notebook vs app",
    title: "The notebook can't do the math. This can.",
    notebookTitle: "The notebook",
    notebook: [
      "Recalculating the ladder for every block",
      "Writing down weights, sets and dates by hand",
      "Losing track of which session you're on",
      "Strategic deconditioning, if you remember",
    ],
    appTitle: "HST Quest",
    app: [
      "Today's weights, already calculated",
      "Sets checked off and saved to your account",
      "Cycle map: you always know where you are",
      "Deconditioning countdown and your next cycle ready",
    ],
  },
  plans: {
    eyebrow: "Plans",
    title: "Training is free. Plus keeps your history.",
    free: {
      tag: "For training",
      name: "Free",
      price: "€0",
      priceSuffix: " forever",
      features: [
        "Full HST method: 15/10/5, negatives and strategic deconditioning",
        "Weights calculated session by session",
        "Missions, XP, levels and all twelve medals",
        "Apple Health on iPhone and the same account on the web",
      ],
    },
    plus: {
      tag: "When you want more",
      name: "Plus",
      price: "€5.99",
      priceSuffix: "/month",
      yearly: "or €39.99/year",
      features: [
        "Archive of past cycles with comparisons",
        "Photo Lab and historical stats",
        "Planner, reminders and widget",
      ],
      note: "It's there for when you finish a cycle and want to keep your history. No pushing: training stays free.",
    },
  },
  final: {
    title: "Your next cycle starts without a notebook.",
  },
  footer: {
    brand: "HST Quest · Bryan Haycock's HST method",
    method: "What is the HST method",
    contact: "Contact and other projects",
    enterApp: "Open the app",
  },
  contact: {
    eyebrow: "Contact",
    title: "Let's talk about your cycle.",
    intro:
      "HST Quest is built by Stefano Dell'Olio Prada. If you have a question about the method, an idea for the app, or want to tell me how your cycle is going, message me on LinkedIn or open an issue on GitHub: I reply myself, no forms that get lost.",
    channelsTitle: "Where to find me",
    linkedin: "LinkedIn · Stefano Dell'Olio Prada",
    linkedinText: "The fast lane for questions, ideas and proposals.",
    github: "GitHub · stefanodo/hstquest",
    githubText: "Code, releases and bug reports for HST Quest.",
    recommendationsTitle: "Recommendations to get started",
    recommendations: [
      "Measure your 15RM, 10RM and 5RM maxes calmly before the first cycle: every weight comes from them.",
      "Train full body three days a week and respect the 9 to 14 days of deconditioning between cycles.",
      "Take your progress photo at the end of each session: the archive tells what the scale doesn't.",
      "If a block feels long, the short 10/5 variant keeps the method without losing rhythm.",
    ],
    projectsTitle: "Other projects",
    projects: [
      {
        name: "uxui media",
        text: "Marketing production company I run with my brother Domenico: digital marketing, photography and video.",
        href: "https://developer-iota-ten.vercel.app",
      },
      {
        name: "La Torre del Amanecer",
        text: "Turn-based RPG in Bevy/Rust, playable in the browser, on its way to the App Store.",
        href: "https://torre-del-amanecer.vercel.app",
      },
      {
        name: "More code on GitHub",
        text: "The rest of my projects and experiments, with HST Quest as the main showcase.",
        href: "https://github.com/stefanodo",
      },
    ],
    visit: "Visit",
    dataTitle: "Your data, your call",
    dataText:
      "Your progress lives on the server linked to your account. If you want it gone, Settings has the “Delete my account and my data” button: it deletes your user, your state, your hero photo and your progress photos, with no way back. If you can't get into your account, message me on LinkedIn and I'll delete it myself.",
    backHome: "Back to the home page",
  },
  loading: "Loading your adventure…",
};
