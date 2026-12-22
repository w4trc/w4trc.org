// Builds the list behind /search/: minutes, newsletters, articles and
// presentations. PDFs are read page by page when the site builds, so a new
// file is searchable as soon as it's listed on its page. Text that is only a
// picture (a scan, a photo of a slide) can't be read and isn't searchable.
import fs from "node:fs/promises";
import path from "node:path";
import { getCollection } from "astro:content";
import { getDocumentProxy } from "unpdf";
import config from "@/config/config.json";
import { articles, bios } from "@/data/member-articles.json";
import minutes from "@/data/minutes.json";
import newsletters from "@/data/newsletters.json";
import slides from "@/data/presentation-slides.json";
import { plainify } from "@/lib/utils/textConverter";

export type SearchKind = "minutes" | "newsletter" | "article" | "presentation";

export interface SearchDoc {
  kind: SearchKind;
  title: string;
  url: string;
  /** YYYY-MM-DD */
  date?: string;
  by?: string;
  /** Summary or page text. */
  text?: string;
  /** Text of each PDF page, in order. */
  pages?: string[];
}

const squash = (s: string) => s.replace(/\s+/g, " ").trim();

async function pdfPages(link: string): Promise<string[]> {
  const file = path.join(process.cwd(), "public", decodeURI(link));
  try {
    const pdf = await getDocumentProxy(new Uint8Array(await fs.readFile(file)));
    const pages: string[] = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const { items } = await (await pdf.getPage(n)).getTextContent();
      let text = "";
      let lastY: number | undefined;
      for (const item of items) {
        if (!("str" in item)) continue;
        const y = item.transform[5];
        // Text boxes on slides sit next to each other with no space between
        if (lastY !== undefined && Math.abs(y - lastY) > 1) text += " ";
        text += item.str + (item.hasEOL ? " " : "");
        lastY = y;
      }
      pages.push(squash(text));
    }
    await pdf.loadingTask.destroy();
    return pages;
  } catch (err) {
    // One bad PDF shouldn't stop the site from publishing; its title is still searchable.
    console.warn(`[search] Couldn't read ${link}: ${err instanceof Error ? err.message : err}`);
    return [];
  }
}

/** Path of a PDF hosted on this site, or undefined for anything else. */
function localPdf(url?: string) {
  if (!url) return undefined;
  const link = url.startsWith(config.site.base_url) ? url.slice(config.site.base_url.length) : url;
  return /^\/files\/.*\.pdf$/i.test(link) ? link : undefined;
}

export async function buildSearchIndex(): Promise<SearchDoc[]> {
  const docs: SearchDoc[] = [];
  const addPdf = async (doc: Omit<SearchDoc, "pages" | "url">, link: string) =>
    docs.push({ ...doc, url: encodeURI(decodeURI(link)), pages: await pdfPages(link) });

  for (const m of minutes) {
    await addPdf({ kind: "minutes", title: m.title, date: m.date.slice(0, 10), text: m.summary }, m.link);
  }
  for (const n of newsletters) {
    await addPdf({ kind: "newsletter", title: n.title, date: n.date.slice(0, 10), text: n.summary }, n.link);
  }
  for (const a of articles) await addPdf({ kind: "article", title: a.title }, a.link);
  for (const b of bios) await addPdf({ kind: "article", title: `Member bio: ${b.title}` }, b.link);
  for (const s of slides) {
    await addPdf({ kind: "presentation", title: `${s.title} (slides)`, date: s.date, by: s.presenter }, s.link);
  }

  for (const { id, data, body } of await getCollection("posts", ({ data }) => !data.draft)) {
    docs.push({
      kind: "article",
      title: data.title,
      url: data.externalUrl ?? `/posts/${id.replace(/\/index$/, "")}/`,
      date: data.date.slice(0, 10),
      by: data.author,
      text: squash(`${data.summary ?? ""} ${plainify(body ?? "")}`),
    });
  }

  for (const { id, data, body } of await getCollection("presentations", ({ data }) => !data.draft)) {
    const common = { kind: "presentation" as const, date: data.date, by: data.presenter };
    docs.push({
      ...common,
      title: data.title,
      url: `/presentations/${id}/`,
      text: squash(`${data.description ?? ""} ${plainify(body ?? "")}`),
    });
    const pdf = localPdf(data.slidesUrl);
    if (pdf) await addPdf({ ...common, title: `${data.title} (slides)` }, pdf);
  }

  return docs;
}
