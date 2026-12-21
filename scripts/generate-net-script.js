#!/usr/bin/env node
// Generates public/files/KARC-Net-Script.pdf, the script net control reads on the air.
// Run: node scripts/generate-net-script.js
// Update REVISED whenever the wording changes.

import PDFDocument from "pdfkit";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const REVISED = "December 2026";

const NAVY  = "#0b1220";
const AMBER = "#f59e0b";
const BLUE  = "#2b6cb0";
const MUTED = "#4a5868";

// say = read aloud, cue = instruction to net control (not read aloud)
const SCRIPT = [
  ["Before the net", [
    ["cue", "Open nets.w4trc.org/live on your phone or computer. Fill in your callsign as net control. You will log check-ins there."],
    ["cue", "About 8:25 PM, check that the repeater is clear, then announce:"],
    ["say", "Is the frequency in use? This is [your call]."],
    ["say", "The Kingsport Amateur Radio Club Sunday evening net will begin on this repeater at 8:30. This is [your call]."],
  ]],
  ["1. Open the net (8:30 PM)", [
    ["cue", "Log the net start time."],
    ["say", "Calling the Kingsport Amateur Radio Club Sunday evening net. This is [your call]. My name is [your name], and I'll be your net control station this evening."],
    ["say", "This net meets every Sunday evening at 8:30 on the W4TRC repeater, 146.970, to pass traffic and share information and ideas. You can also join us through EchoLink on node W4TRC-R. All licensed amateurs are welcome."],
    ["say", "This is a directed net, so please call net control before calling another station. You can follow the check-in list tonight at nets.w4trc.org/watch."],
  ]],
  ["2. Emergency traffic and backup", [
    ["say", "Is there any emergency or priority traffic for the net? If you have emergency traffic at any time, please break in."],
    ["cue", "Pause. Handle any emergency traffic first."],
    ["say", "Is there a station that can serve as backup net control this evening?"],
    ["cue", "Log the backup's callsign. If no one answers, carry on without one."],
  ]],
  ["3. Take check-ins", [
    ["say", "I'll now take check-ins. Please give your callsign phonetically, your name and your location. Then tell me one of three things: \"in and out\" if you have no traffic, \"comment\" if you'd like to make a comment, or \"announcement\" if you have an announcement."],
    ["say", "I'll come back to comments and announcements after everyone has checked in. This is [your call], net control for the W4TRC Sunday evening net. Any station, please call now."],
    ["cue", "Acknowledge each station by callsign and name. Log it as In & out, Comment or Announcement. Repeat the call until no one answers."],
    ["say", "Are there any stations on EchoLink, or any late check-ins?"],
    ["cue", "Read back the check-in list and fix any corrections."],
  ]],
  ["4. Comments and announcements", [
    ["say", "Thank you all for checking in. We'll now go back to the stations with comments and announcements."],
    ["cue", "Call each station marked Comment or Announcement, one at a time:"],
    ["say", "[Their call], go ahead with your [comment / announcement]."],
    ["say", "Does anyone else have a comment or announcement for the net?"],
  ]],
  ["5. Swap shop", [
    ["say", "Now it's time for the swap shop. If you have amateur radio items to sell or trade, or you're looking for something, please call now."],
    ["cue", "Take listings and allow time for replies."],
  ]],
  ["6. Hams Helping Hams", [
    ["say", "Next is Hams Helping Hams. If you have a radio question, a problem you can't solve, or a project you'd like a hand with, please call now."],
    ["cue", "Once someone offers to help, ask them to move to another frequency or wait until the net closes."],
  ]],
  ["7. Close the net", [
    ["say", "This is the last call for check-ins, or for anything else for the net. Please call now."],
    ["say", "With nothing further, thank you to everyone who checked in and to everyone who stood by. Thank you to the Kingsport Amateur Radio Club for the use of the W4TRC repeater."],
    ["say", "If you'd like to try being net control, sign up at nets.w4trc.org/signup. This is [your call]. The net is now closed, and the repeater is back to normal use. 73 and good night."],
    ["cue", "Log the net end time, then submit the log."],
  ]],
];

const M = 54;
const doc = new PDFDocument({
  size: "LETTER",
  margins: { top: 48, bottom: 48, left: M, right: M },
  bufferPages: true,
  info: { Title: "KARC Net Control Script", Author: "Kingsport Amateur Radio Club" },
});
const out = path.join(ROOT, "public", "files", "KARC-Net-Script.pdf");
doc.pipe(fs.createWriteStream(out));

const W = doc.page.width - M * 2;
const bottom = () => doc.page.height - 60;

function setStyle(kind) {
  if (kind === "say") doc.font("Helvetica").fontSize(12).fillColor(NAVY);
  else doc.font("Helvetica-Oblique").fontSize(10).fillColor(MUTED);
}
const indent = (kind) => (kind === "say" ? 0 : 14);
const opts = (kind) => ({ width: W - indent(kind), lineGap: kind === "say" ? 2.5 : 1.5 });
function height(kind, text) {
  setStyle(kind);
  return doc.heightOfString(text, opts(kind)) + 7;
}

doc.font("Helvetica-Bold").fontSize(20).fillColor(NAVY).text("KARC Net Control Script", M, 48);
doc.font("Helvetica").fontSize(10.5).fillColor(MUTED)
  .text("Sundays at 8:30 PM  |  W4TRC 146.970 (-) PL 123.0  |  EchoLink W4TRC-R (874789)", { paragraphGap: 3 });
doc.text("Read the regular text aloud. Lines in italics with a bar are notes for you. Give your callsign at least every 10 minutes and at the end.", { width: W });
doc.moveDown(0.6);

for (const [heading, lines] of SCRIPT) {
  // Keep each section on one page.
  const need = 22 + lines.reduce((sum, [k, t]) => sum + height(k, t), 0);
  if (doc.y + need > bottom()) doc.addPage();

  doc.font("Helvetica-Bold").fontSize(12.5).fillColor(BLUE).text(heading, M, doc.y + 4);
  doc.y += 4;
  for (const [kind, text] of lines) {
    const y = doc.y;
    const h = height(kind, text);
    setStyle(kind);
    doc.text(text, M + indent(kind), y, opts(kind));
    if (kind === "cue") doc.rect(M + 3, y - 1, 2.5, h - 6).fill(AMBER);
    doc.y = y + h;
  }
  doc.y += 4;
}

const { count } = doc.bufferedPageRange();
for (let i = 0; i < count; i++) {
  doc.switchToPage(i);
  doc.page.margins.bottom = 0;
  doc.font("Helvetica").fontSize(8.5).fillColor(MUTED)
    .text(`Revised ${REVISED}  |  w4trc.org  |  Page ${i + 1} of ${count}`, M, doc.page.height - 38, { width: W, align: "center", lineBreak: false });
}

doc.end();
console.log(`Wrote ${out}`);
