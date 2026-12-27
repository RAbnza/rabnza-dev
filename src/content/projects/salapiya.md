---
title: Salapiya
summary: Money and life tracker for Windows and Android that works offline.
priority: 1
technologies:
  [
    Flutter,
    Dart,
    SQLite,
    PostgreSQL,
    Supabase,
    PowerSync,
    GitHub Actions,
    React,
    TypeScript,
    Next.js,
  ]
role: My own project
dates: October – December 2026
cover:
  src: ../../assets/projects/salapiya/windows-light-overview.png
  alt: Salapiya's Overview on Windows, with this month's money, what's owed, and what's due in the next seven days.
links:
  - label: Get the app
    href: https://salapiya.vercel.app/
  - label: See the code
    href: https://github.com/RAbnza/salapiya-app
screens:
  - title: Know what you have.
    note: Only money you can really spend. Card credit isn’t counted.
    src: ../../assets/projects/salapiya/windows-light-money.png
    alt: The Money screen on Windows, with ₱29,300.75 available and the balance of each account.
    mark: [372, 280, 442, 290]
    exit: 350
    phone:
      src: ../../assets/projects/salapiya/android-light-money.png
      alt: The Money screen on Android, with ₱29,300.75 available and the list of accounts.
      mark: [52, 372, 720, 456]
      exit: 20
  - title: See what’s due next.
    note: One step for every payment. Two of five are done.
    src: ../../assets/projects/salapiya/windows-light-debts.png
    alt: The Debts screen on Windows, with ₱63,010.00 owed, the progress of each debt, and what's due next.
    mark: [864, 710, 334, 135]
    exit: 1539
    phone:
      src: ../../assets/projects/salapiya/android-light-debts.png
      alt: The Debts screen on Android, with the total owed and the progress of each debt.
      mark: [116, 1294, 592, 78]
      exit: 20
  - title: Split bills without guessing.
    note: Someone says they’ve paid. It doesn’t count until you confirm it.
    src: ../../assets/projects/salapiya/windows-light-groups.png
    alt: The Groups screen on Windows. A household group owes ₱1,969.74 and has one payment to confirm.
    mark: [396, 422, 188, 52]
    exit: 350
    phone:
      src: ../../assets/projects/salapiya/android-light-groups.png
      alt: The Groups screen on Android, with one payment to confirm in the household group.
      mark: [92, 956, 238, 72]
      exit: 20
  - title: Plan around the money.
    note: Tasks, events and bills share one calendar.
    src: ../../assets/projects/salapiya/windows-light-life.png
    alt: The Life screen on Windows, with a calendar beside a task, a card payment, and a lunch on December 15.
    mark: [534, 964, 156, 97]
    exit: 1393
    phone:
      src: ../../assets/projects/salapiya/android-light-life.png
      alt: The Life screen on Android, with December 15 picked on the calendar.
      mark: [182, 1250, 108, 138]
      exit: 20
strengths:
  - title: Every centavo is counted.
    text: Split ₱100 three ways and it’s ₱33.34, ₱33.33 and ₱33.33. The shares always add up to the total.
  - title: Mistakes keep their history.
    text: A correction is added after the original and never replaces it, so what changed is always there to see.
  - title: Sent twice, counted once.
    text: If the connection drops while saving an expense, the app can send it again without it being saved twice.
  - title: It stays on your device.
    text: The data is encrypted there, and the whole app works without an account or internet.
limits:
  - Amounts are in Philippine pesos only, and it isn’t in any app store.
  - Windows shows a warning when you install it, because the installer isn’t signed.
  - Synced data isn’t end-to-end encrypted, so whoever runs the server could read it.
  - My own testing was only on my devices and emulators.
publication:
  published: true
---

My money was in banks, e-wallets, cards, debts and shared bills. I wanted a clear, private record of all of it, so I built one. I use it myself, and up to 30 people use it to manage their finances.

It started as a web prototype in Next.js and PostgreSQL, which I rebuilt for Windows and Android. One codebase makes both apps. Syncing between devices and sharing groups are there if you want them. React and TypeScript are for the website people download it from.
