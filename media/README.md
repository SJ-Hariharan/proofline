# Demo production notes

The demo records the offline browser running the synthetic example. A scripted walkthrough performs real clicks, checks the downloaded brief and displays a pointer, highlights and captions. The timing study is demonstrated without generating or presenting a participant result.

## Optional reproduction

From the project root install the test dependencies with `npm ci` and install Chromium for Playwright. Install FFmpeg with ffprobe. The extra steps below are only for producing the demo.

```sh
mkdir -p .local/narration
printf '{"private":true,"type":"module"}\n' > .local/narration/package.json
npm install --prefix .local/narration kokoro-js@1.2.1
cp tools/narrate.mjs .local/narration/narrate.mjs
node .local/narration/narrate.mjs
node tools/graphics.js
QUICK=1 node demo.js
node demo.js
node tools/mix.js
```

The local narration build uses [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M), the [community ONNX conversion](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX), kokoro-js and its af_heart voice. The model is downloaded once and runs on the CPU. The build uses the included script, never interview notes. It is separate from the Proofline application. The timed captions are also available as a separate SRT file. Review the output before posting because browser recording speed varies.
