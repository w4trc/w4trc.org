# W4TRC.org — Kingsport Amateur Radio Club Website

The official website for the **Kingsport Amateur Radio Club (KARC)**, callsign **W4TRC**, located in Kingsport, Tennessee. Built with [Astro](https://astro.build/), [Tailwind CSS](https://tailwindcss.com/), and TypeScript.

Live site: [https://w4trc.org](https://w4trc.org)

---

## About the Club

The Kingsport Amateur Radio Club was formed in March 1947 and affiliated with the American Radio Relay League (ARRL) on October 2, 1947. It was started by veteran amateur radio operators with a mission to advance the art of radio and welcome all who wanted to learn and grow.

Over the decades, KARC built a close relationship with Eastman Corporation, and club members working there helped establish a sister organization — the Bays Mountain Radio Club (BMRC) — in 1953. The two clubs later merged in the 1970s to become KARC/BMRC.

Today, KARC continues its mission with monthly meetings, on-air nets, fox hunts, POTA/SOTA activations, Field Day, and ongoing technical projects.

---

## Tech Stack

- **Framework:** [Astro](https://astro.build/) v7
- **Styling:** [Tailwind CSS](https://tailwindcss.com/) v4
- **Language:** TypeScript
- **Content:** Markdown / MDX

---

## Getting Started

### Prerequisites

- Node.js 24 (see `.node-version`)
- npm (comes with Node)

### Install dependencies

```bash
npm install
```

### Run the development server

```bash
npm run dev
```

### Build for production

```bash
npm run build
```

Merging to `main` builds and deploys the site on Cloudflare. Other branches get a preview.

---

## Project Structure

```
src/
  content/       # Markdown/MDX content (posts, events, meetings, officers, etc.)
  data/          # Repeaters, minutes, newsletters and other lists (JSON)
  components/    # Reusable Astro and React components
  layouts/       # Astro layout components
  pages/         # Astro page routes
  config/        # Site configuration (config.json)
  lib/           # Utility functions
  styles/        # Global CSS
public/          # Images, PDFs and other files served as they are
scripts/         # Page checks and generators for the printable cards
worker/          # Small Cloudflare Worker behind the contact form
qrz.html         # Source for the club's QRZ.com page
```

Most site content lives in `src/content/`. Adding or editing a post, event, meeting, or officer profile is as simple as creating or editing a Markdown file in the appropriate subdirectory.

---

## Contributing

Contributions are welcome, especially from club members. You can write content (posts, events, meeting recaps), fix bugs, or improve the site.

See [CONTRIBUTING.md](CONTRIBUTING.md) for how to edit content in Pages CMS or locally, the content and code guidelines, and how to submit a pull request.

---

## Contact

For questions about the website or to report an issue:

**Joshua Carmack, N4JHC**
[n4jhc@w4trc.org](mailto:n4jhc@w4trc.org)

For general club inquiries, use the contact form at [w4trc.org/contact](https://w4trc.org/contact/).

---

## License

Site code is open source under the [MIT License](LICENSE). Content (text, images) is copyright the Kingsport Amateur Radio Club unless otherwise noted.
