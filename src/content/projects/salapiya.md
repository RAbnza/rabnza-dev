---
title: "Salapiya"

summary: "An offline-first money and life tracker for Windows and Android. It keeps track of accounts, debts, shared bills, and everyday plans, encrypted on your device, with optional sync between devices."

type: "cross-platform-app"

priority: 1

featured: true

status: "completed"

technologies:
  - "Flutter"
  - "Dart"
  - "SQLite"
  - "PostgreSQL"
  - "Supabase"
  - "PowerSync"
  - "GitHub Actions"
  - "React"
  - "TypeScript"

contribution:
  role: "Solo project"
  teamContext: "Salapiya is my own project. I planned the product, made the design and architecture decisions, and released the app for Windows and Android along with the website people download it from."

dates:
  started: "October 2026"
  completed: "December 2026"

cover:
  src: "../../assets/projects/salapiya/windows-light-overview.png"
  alt: "Salapiya's Overview on Windows, showing ₱29,300.75 of available money, spending and income this month, what is owed, a chart of daily spending, and what is due in the next seven days."
  caption: "Overview on Windows. Every screenshot on this page uses the app's built-in demo data."

gallery:
  - src: "../../assets/projects/salapiya/windows-light-money.png"
    alt: "Salapiya's Money screen on Windows with ₱29,300.75 available, money in and out this month, and balances for a bank account, mobile wallet, and cash wallet."
    caption: "Money on Windows shows balances by account, with card credit kept separate from money you actually have."
    role: "money"
  - src: "../../assets/projects/salapiya/android-light-money.png"
    alt: "Salapiya's Money screen on Android with available money at the top, a note about what needs attention, and the list of accounts."
    caption: "The same records on Android."
    role: "money"
    device: "phone"

  - src: "../../assets/projects/salapiya/windows-light-debts.png"
    alt: "Salapiya's Debts screen on Windows with ₱63,010.00 owed in total, overdue and upcoming payments, and a table showing progress on each debt."
    caption: "Debts on Windows. Each bar step is one scheduled payment, and the most urgent debt comes first."
    role: "debts"
  - src: "../../assets/projects/salapiya/android-light-debts.png"
    alt: "Salapiya's Debts screen on Android with the total owed, a button to log a payment, and debts listed by urgency."
    caption: "Logging a payment stays one tap away on a phone."
    role: "debts"
    device: "phone"

  - src: "../../assets/projects/salapiya/windows-light-groups.png"
    alt: "Salapiya's Groups screen on Windows showing a Household group that owes the user ₱1,969.74, a Boracay trip where the user owes ₱2,560.00, and two archived groups."
    caption: "Groups on Windows. Each card says where you stand and whether a payment is waiting for you to confirm."
    role: "groups"
  - src: "../../assets/projects/salapiya/android-light-groups.png"
    alt: "Salapiya's Groups screen on Android with options to create or join a group, followed by the Household and Boracay trip groups."
    caption: "Groups can be joined with an invite code."
    role: "groups"
    device: "phone"

  - src: "../../assets/projects/salapiya/windows-light-life.png"
    alt: "Salapiya's Life screen on Windows with a December 2026 calendar beside today's task, card installment, and event, and a list of overdue items."
    caption: "Life on Windows puts tasks and events on the same calendar as bills and debt payments."
    role: "life"
  - src: "../../assets/projects/salapiya/android-light-life.png"
    alt: "Salapiya's Life screen on Android with a summary of today above the December 2026 calendar."
    caption: "The calendar on Android."
    role: "life"
    device: "phone"

links:
  demo: "https://salapiya.vercel.app/"
  source: "https://github.com/RAbnza/salapiya-app"

publication:
  published: true
  homepage: true
---

Money ends up in a lot of places: bank accounts, e-wallets, credit cards, debts you are still paying, and bills you split with family and friends. I built Salapiya to keep a clear, private record of all of it. It never holds, sends, or lends money itself.

It started in October 2026 as a web app built with Next.js and PostgreSQL. I then rebuilt it in Flutter so it could work fully offline, with one codebase for Windows and Android. The financial rules I had already worked out for the web version carried over. Version 0.9.0 came out in December 2026.

You can use the whole app without an account or an internet connection. Signing in with Google is optional, and it adds sync between devices and shared groups.

The [download website](https://salapiya.vercel.app/) is a separate project built with React, TypeScript, and Anime.js, and [its source](https://github.com/RAbnza/salapiya-web) is public too. It rebuilds itself when I publish a release, and the build fails if the release's signature doesn't check out.
