---
title: TindaTrack
summary: Inventory and sales for small stores, like sari-⁠sari stores.
priority: 2
technologies:
  [
    React,
    TypeScript,
    Vite,
    Tailwind CSS,
    Node.js,
    Express,
    PostgreSQL,
    Prisma,
    Vitest,
    React Testing Library,
    Supertest,
  ]
role: My own project
dates: August – October 2026
cover:
  src: ../../assets/projects/tindatrack/dashboard.png
  alt: TindaTrack's dashboard, with today's sales, low stock, and buttons for a new sale or new stock.
links:
  - label: Try the demo
    href: https://tindatrack.pages.dev/
  - label: See the code
    href: https://github.com/RAbnza/TindaTrack
screens:
  - title: Record a sale.
    note: Only an estimate. The server checks prices and stock again before saving.
    src: ../../assets/projects/tindatrack/sell.png
    alt: A new sale with Coke, noodles, and sardines. The estimated total is ₱119.50, paid in cash.
    mark: [1575, 277, 290, 133]
    exit: 1472
    near: [1562, 90, 316, 320]
  - title: See where the stock went.
    note: What moved, who did it and when.
    src: ../../assets/projects/tindatrack/movements.png
    alt: The list of stock changes, each with its product, how many moved, who did it, and when.
    mark: [530, 530, 770, 59]
    exit: 365
    near: [525, 475, 782, 250]
  - title: Check the day.
    note: The sale from the first picture, now in the day’s total.
    src: ../../assets/projects/tindatrack/review.png
    alt: The report for October 3, with one sale and ₱119.50 in total.
    mark: [516, 398, 402, 109]
    exit: 1466
    near: [510, 270, 812, 390]
strengths:
  - title: Stock comes from its history.
    text: It’s worked out from every delivery, sale and correction, never from a number someone can overwrite.
  - title: A sale is saved completely or not at all.
    text: The sale, its items, the stock change and the record of who did it are saved together. If one fails, none are kept.
  - title: Two people can’t buy the last item.
    text: If two sales want it at the same moment, only one goes through. There’s a test for exactly that.
  - title: Staff can’t do what only the owner can.
    text: The server checks who’s asking every time. Hiding a button wouldn’t be enough.
limits:
  - It’s made for one store, with no accounting or online orders.
  - The demo uses sample data.
publication:
  published: true
---

I built and deployed all of it as a prototype for my family’s store: products, sales, stock, reports, and accounts for the owner and the staff.

The first screen shows what was sold today and what’s running low.
