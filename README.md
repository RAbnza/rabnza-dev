<p align="center">
  <img src="public/favicon.svg" alt="My logo, the letters r and a" width="96">
</p>

<h1 align="center">My portfolio</h1>

<p align="center">I build apps, from the screen you tap to the data behind it. This is where I show them.</p>

<p align="center">
  <img src="https://img.shields.io/badge/Astro-7-BC52EE?logo=astro&logoColor=white" alt="Astro 7">
  <img src="https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white" alt="TypeScript 6">
  <img src="https://img.shields.io/badge/Anime.js-4-2a1650" alt="Anime.js 4">
  <img src="https://img.shields.io/badge/tested%20with-Playwright-2EAD33" alt="Tested with Playwright">
  <img src="https://img.shields.io/badge/license-all%20rights%20reserved-lightgrey" alt="License: all rights reserved">
</p>

<p align="center"><a href="https://rabnza-dev.vercel.app/"><strong>Visit my portfolio</strong></a> · <a href="https://rabnza-dev.vercel.app/projects/">My projects</a> · <a href="https://rabnza-dev.vercel.app/resume/">My résumé</a></p>

## Table of Contents

- [About](#about)
- [Screenshots](#screenshots)
- [Tech Stack](#tech-stack)
- [Contributing](#contributing)
- [License](#license)
- [Contact](#contact)
- [Acknowledgments](#acknowledgments)

## About

**The idea.** One purple line runs through the whole page. It finishes my name, draws my desk, becomes a git history of my projects, and ends at a merge button. Purple because it's my favorite color.

**Who it's for.** Anyone who wants to know what I make and how I work. If you're in a hurry, the menu takes you straight to any part, and my résumé is a page of its own.

**What makes it different.**

- **It tells a story as you scroll.** Every part turns into the next one. The first page ends up on the screen on my desk, and that screen becomes the git history.
- **It's written like the work I do.** My projects are branches you can check out, and getting in touch means merging a pull request.
- **It still works without the show.** With motion turned off, or without scripts, everything is there as an ordinary page.
- **It's light.** The pages are static, and a test fails if the scripts, fonts or pictures get too big.

## Screenshots

**The first page.** Half finished, half still being built. You can drag the line.

<img src="src/assets/projects/portfolio/landing.webp" alt="The first page, with my name half finished and half still outlines" width="760">

**My desk and my projects.** A bit about me, then every project as a branch.

| My desk                                                                                                                         | Git history                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| <img src="src/assets/projects/portfolio/desk.webp" alt="A drawing of my desk, with a monitor, books and my degree" width="420"> | <img src="src/assets/projects/portfolio/history.webp" alt="My projects as a git history, with Salapiya's branch open" width="420"> |

**The pull request.** What I'd add to your next project, and the button that merges it.

| Add me to your next project                                                                                | Ready to merge                                                                                                     |
| ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| <img src="src/assets/projects/portfolio/request.webp" alt="A pull request with three changes" width="420"> | <img src="src/assets/projects/portfolio/merge.webp" alt="The merge box, with a button to write to me" width="420"> |

**On a phone.** The same story, laid out for a small screen.

| First page                                                                                  | My desk                                                                           | Contact                                                                                    |
| ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| <img src="docs/screenshots/phone-landing.webp" alt="The first page on a phone" width="220"> | <img src="docs/screenshots/phone-desk.webp" alt="My desk on a phone" width="220"> | <img src="docs/screenshots/phone-contact.webp" alt="The merge box on a phone" width="220"> |

## Tech Stack

| Area         | Technology                                                       |
| ------------ | ---------------------------------------------------------------- |
| Pages        | Astro 7, built as static pages, with TypeScript 6                |
| Style        | Tailwind CSS 4 and plain CSS, with Geist as the font             |
| Motion       | Anime.js 4, with custom code that ties the line to the scrolling |
| Drawings     | SVG, right in the components                                     |
| Projects     | Markdown files, checked when the site is built                   |
| Contact form | EmailJS, without a server of my own                              |
| Testing      | Playwright with axe, ESLint and Prettier                         |
| Hosting      | Vercel                                                           |

## Contributing

This is my own portfolio, so I'm not taking pull requests, apart from the one on the page. If something looks broken, please open an [issue](https://github.com/RAbnza/rabnza-dev/issues).

## License

This repository has no license file, so default copyright applies: all rights reserved. You're welcome to read the code and learn from it, but please don't reuse my photo, my résumé or my texts. Geist is under the SIL Open Font License ([`public/GEIST-LICENSE.txt`](public/GEIST-LICENSE.txt)).

## Contact

Rendel Abainza: [abainzarendel11@gmail.com](mailto:abainzarendel11@gmail.com) · [LinkedIn](https://www.linkedin.com/in/rendel-abainza/) · [GitHub](https://github.com/RAbnza)

## Acknowledgments

- [Astro](https://astro.build), [Anime.js](https://animejs.com) and [Tailwind CSS](https://tailwindcss.com), which the site is built with.
- [Geist](https://vercel.com/font) for the font, and [Lucide](https://lucide.dev) for the small icons.
