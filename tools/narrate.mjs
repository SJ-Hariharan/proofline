import { KokoroTTS } from "kokoro-js";
import fs from "node:fs";
const tts = await KokoroTTS.from_pretrained(
  "onnx-community/Kokoro-82M-v1.0-ONNX",
  { dtype: "q8", device: "cpu" },
);
const script = JSON.parse(
  fs.readFileSync(process.argv[2] || "media/narration.json"),
);
for (const [ix, entry] of script.entries()) {
  const audio = await tts.generate(entry.voice || entry.line, {
    voice: "af_heart",
    speed: 1.02,
  });
  await audio.save(".local/narration/voice-" + ix + ".wav");
  console.log(ix, audio.audio.length / audio.sampling_rate);
}
