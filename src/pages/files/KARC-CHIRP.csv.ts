import repeaters from "@/data/repeaters.json";

// Memory channels for the CHIRP radio programming software:
// https://w4trc.org/files/KARC-CHIRP.csv
//
// Built from src/data/repeaters.json, so a frequency or tone changed there
// changes here too. Only repeaters with a "chirpName" are included. Keep that
// name to 6 characters, because many radios cut off anything longer.

export const prerender = true;

const HEADER =
  "Location,Name,Frequency,Duplex,Offset,Tone,rToneFreq,cToneFreq,DtcsCode,DtcsPolarity,RxDtcsCode,CrossMode,Mode,TStep,Skip,Power,Comment,URCALL,RPT1CALL,RPT2CALL,DVCODE";

// "146.970 MHz (-0.6 MHz offset) PL 123.0 Hz PL Tone"
const FREQUENCY = /^(\d+\.\d+) MHz \(([+-])(\d+(?:\.\d+)?) MHz offset\) PL (\d+(?:\.\d+)?) Hz/;

export function GET() {
  const rows = repeaters.clubOnAir
    .filter((r) => r.chirpName)
    .map((r, i) => {
      const match = r.frequency.match(FREQUENCY);
      if (!match) throw new Error(`CHIRP file: can't read the frequency of ${r.name}: "${r.frequency}"`);
      const [, freq, duplex, offset, pl] = match;
      const tone = Number(pl).toFixed(1);
      // "Tone" sends the PL tone but doesn't need one to hear the repeater
      return [
        i + 1,
        r.chirpName,
        Number(freq).toFixed(6),
        duplex,
        Number(offset).toFixed(6),
        "Tone",
        tone,
        tone,
        "023",
        "NN",
        "023",
        "Tone->Tone",
        "FM",
        "5.00",
        "",
        "50W",
        `${r.callsign} ${r.location.replaceAll(",", "")}`,
        "",
        "",
        "",
        "",
      ].join(",");
    });

  return new Response([HEADER, ...rows].join("\r\n") + "\r\n", {
    headers: { "Content-Type": "text/csv; charset=utf-8" },
  });
}
