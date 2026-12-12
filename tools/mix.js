// Align narrated clips with actual browser actions, then export a captioned H.264 demo.
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");
const { video, timing, end } = JSON.parse(
  fs.readFileSync(".local/demo/timeline.json", "utf8"),
);
const script = require("../media/narration.json");
const length = Number(
  execFileSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "csv=p=0",
      video,
    ],
    { encoding: "utf8" },
  ),
);
// Browser shutdown can append stale frames. Read the visible progress strip to
// locate each scene on the video clock before synchronizing the voice track.
const pixels = execFileSync("ffmpeg", [
  "-loglevel",
  "error",
  "-i",
  video,
  "-vf",
  "fps=25,crop=1600:2:0:896,scale=" +
    timing.length +
    ":1:flags=area,format=gray",
  "-f",
  "rawvideo",
  "-",
]);
const starts = [];
for (let i = 0; i < pixels.length / timing.length; i++) {
  const lit = pixels
    .subarray(i * timing.length, (i + 1) * timing.length)
    .filter((x) => x >= 130).length;
  if (lit === starts.length + 1) starts.push(i / 25);
}
if (starts.length !== timing.length)
  throw Error("Missing captions on the recorded timeline");
const seconds = Math.min(length, starts.at(-1) + timing.at(-1).duration + 0.95);
if (!Number.isFinite(seconds) || seconds > 180)
  throw Error("Check recording length");
const files = [],
  filters = [],
  labels = [],
  captions = [];
function timestamp(s) {
  return new Date(Math.max(0, s) * 1000)
    .toISOString()
    .slice(11, 23)
    .replace(".", ",");
}
timing.forEach(({ offset: start, duration }, i) => {
  const t = starts[i] + 0.24;
  if (t + duration > (starts[i + 1] || seconds))
    throw Error("Clip too long at " + i);
  files.push("-i", ".local/narration/voice-" + i + ".wav");
  filters.push(
    "[" + (i + 1) + ":a]adelay=" + Math.round(t * 1000) + ":all=1[a" + i + "]",
  );
  labels.push("[a" + i + "]");
  captions.push(
    i +
      1 +
      "\n" +
      timestamp(t) +
      " --> " +
      timestamp(t + duration) +
      "\n" +
      script[i].line +
      "\n",
  );
});
filters.push(
  labels.join("") +
    "amix=inputs=" +
    labels.length +
    ":normalize=0,loudnorm=I=-16:TP=-1.5:LRA=9,apad[audio]",
);
fs.writeFileSync("media/Proofline.srt", captions.join("\n"));
execFileSync(
  "ffmpeg",
  [
    "-hide_banner",
    "-loglevel",
    "error",
    "-y",
    "-i",
    video,
    ...files,
    "-filter_complex",
    filters.join(";"),
    "-map",
    "0:v",
    "-map",
    "[audio]",
    "-t",
    String(seconds),
    "-c:v",
    "libx264",
    "-preset",
    "fast",
    "-crf",
    "16",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-ar",
    "48000",
    "-b:a",
    "144k",
    "-movflags",
    "+faststart",
    "Proofline.mp4",
  ],
  { stdio: "inherit" },
);
console.log(
  "Demo duration",
  seconds,
  "s. Verified",
  starts.length,
  "caption timings.",
);
