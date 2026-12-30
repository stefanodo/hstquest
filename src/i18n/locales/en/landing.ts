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
    enter: "Log in",
  },
  hero: {
    eyebrow: "Bryan Haycock's HST method · Muscle building and hypertrophy",
    titleLine1: "HST without",
    titleLine2Prefix: "the ",
    titleEmphasis: "notebook",
    titleSuffix: ".",
    pitch:
      "Your muscle-building gym training method with the weights calculated: your cycle in your pocket and nothing left to do but open the app and train. No sheets of paper, no handwritten notes, and no cumbersome apps that take more time than the workout itself.",
    freeStrong: "Free to train.",
    freeRest: " The full method, no card and no fine print.",
    seeHow: "See how it works",
    strip: [
      "3 sessions a week",
      "15 · 10 · 5 blocks",
      "Strategic deconditioning respected",
    ],
    seo: "With Boost +10% and +20% you just add the weight you currently lift, your usual 15RM, to get that boost you are looking for with a realistic progression and without forcing it. The app calculates your cycle session by session; the Pro method stays for experienced users who customise their weights. Full body three times a week, 15, 10 and 5 rep blocks, calculated kilos, missions, medals and Apple Health on iPhone. ",
    seoLink: "What the HST method is",
  },
  update: {
    eyebrow: "Latest update · Available now",
    title: "Now it's much easier: Boost +10% and Boost +20%.",
    pitch:
      "With Boost, you just add the weight you currently lift to get that boost you have been chasing, with a realistic progression and no forcing it: add your exercise with your usual 15RM and the app calculates the whole cycle journey toward that goal, session by session. No filling in three maxes, no math.",
    cards: [
      {
        tag: "Boost +10%",
        title: "Your goal, step by step",
        text: "You start at your usual weight and the cycle takes you toward 10% more by the end. All you need is your everyday 15RM.",
      },
      {
        tag: "Boost +20%",
        title: "A bigger push",
        text: "The same simplicity with a goal 20% above your usual weight. The app calculates every session along the way.",
      },
      {
        tag: "Pro method",
        title: "For experienced lifters",
        text: "The Pro method stays: customize your weights your way with editable 15RM, 10RM and 5RM, just like always.",
      },
    ],
    note: "Available right now in the latest update, on web and iPhone.",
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
        text: "With Boost you only enter your usual 15RM; in Pro you customise 15RM, 10RM and 5RM. Every session starts with the exact weights up to the RM boss. No calculator, no handwritten notes.",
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
    enterApp: "Open the app",
    support: "Support",
  },
  loading: "Loading your adventure…",
};
