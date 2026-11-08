// Records one clip of a Playwright page with Chrome's CDP screencast, then turns the frames into
// a constant-30 fps H.264 mp4 with ffmpeg. Playwright's own recordVideo is low-bitrate VP8, too
// soft for a 1080p promo. Chrome only sends a frame when the page changes (up to ~60 fps), so
// each JPEG is held until the next one. Frame timestamps and Date.now() share the wall clock.
// (Not ffmpeg's concat demuxer: it stretches image frames shorter than 1/25 s.)
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const FPS = 30;

export async function startRecording(page, { name, tmpDir, viewport, dpr }) {
  const dir = path.join(tmpDir, name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });

  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
    const file = `${String(frames.length).padStart(5, "0")}.jpg`;
    frames.push({ file, t: metadata.timestamp });
    writeFileSync(path.join(dir, file), Buffer.from(data, "base64")); // sync: keeps order
    cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  });

  const t0 = Date.now() / 1000;
  await cdp.send("Page.startScreencast", {
    format: "jpeg",
    quality: 95,
    maxWidth: viewport.width * dpr,
    maxHeight: viewport.height * dpr,
    everyNthFrame: 1,
  });

  const events = [];
  return {
    /** Seconds since the clip started. */
    now: () => Date.now() / 1000 - t0,
    /** Taps, drags, scrolls… in CSS pixels, so the composition can draw a tap ring or cursor. */
    log: (event) => events.push({ t: +(Date.now() / 1000 - t0).toFixed(3), ...event }),

    async stop(outFile) {
      const t1 = Date.now() / 1000;
      await cdp.send("Page.stopScreencast");
      await cdp.detach().catch(() => {});
      if (frames.length === 0) throw new Error(`${name}: no frames recorded`);

      // Resample to constant 30 fps: output frame k shows the newest frame captured by
      // t0 + k/30 (the first frame stands in for anything earlier). Piped in order to ffmpeg.
      const total = Math.max(1, Math.round((t1 - t0) * FPS));
      mkdirSync(path.dirname(outFile), { recursive: true });
      const ff = spawn(
        "ffmpeg",
        [
          "-y", "-loglevel", "error",
          "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-",
          "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2:flags=lanczos,format=yuv420p",
          "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-r", String(FPS), "-movflags", "+faststart",
          outFile,
        ],
        { stdio: ["pipe", "ignore", "pipe"] },
      );
      let stderr = "";
      ff.stderr.on("data", (d) => (stderr += d));
      const exited = new Promise((resolve) => ff.on("close", resolve));
      let j = 0;
      for (let k = 0; k < total; k++) {
        const at = t0 + k / FPS;
        while (j + 1 < frames.length && frames[j + 1].t <= at) j++;
        const ok = ff.stdin.write(readFileSync(path.join(dir, frames[j].file)));
        if (!ok) await new Promise((r) => ff.stdin.once("drain", r));
      }
      ff.stdin.end();
      if ((await exited) !== 0) throw new Error(`ffmpeg failed for ${name}: ${stderr}`);
      rmSync(dir, { recursive: true, force: true });

      const duration = +(t1 - t0).toFixed(3);
      const meta = { name, fps: FPS, duration, viewport, dpr, frames: frames.length, events };
      writeFileSync(outFile.replace(/\.mp4$/, ".json"), JSON.stringify(meta, null, 2));
      return meta;
    },
  };
}

/**
 * Frame-by-frame recording for pages on Playwright's fake clock: the caller advances the clock
 * and calls frame() once per output frame (1/30 s of video each), so motion is perfectly even.
 */
export function startStepRecording(page, { name, viewport, dpr }) {
  const shots = [];
  const events = [];
  return {
    now: () => shots.length / FPS,
    log: (event) => events.push({ t: +(shots.length / FPS).toFixed(3), ...event }),
    async frame() {
      shots.push(await page.screenshot({ type: "jpeg", quality: 95 }));
    },
    async stop(outFile) {
      if (shots.length === 0) throw new Error(`${name}: no frames recorded`);
      mkdirSync(path.dirname(outFile), { recursive: true });
      await encode(shots, outFile, name);
      const duration = +(shots.length / FPS).toFixed(3);
      const meta = { name, fps: FPS, duration, viewport, dpr, frames: shots.length, events };
      writeFileSync(outFile.replace(/\.mp4$/, ".json"), JSON.stringify(meta, null, 2));
      return meta;
    },
  };
}

async function encode(buffers, outFile, name) {
  const ff = spawn(
    "ffmpeg",
    [
      "-y", "-loglevel", "error",
      "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-",
      "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2:flags=lanczos,format=yuv420p",
      "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-r", String(FPS), "-movflags", "+faststart",
      outFile,
    ],
    { stdio: ["pipe", "ignore", "pipe"] },
  );
  let stderr = "";
  ff.stderr.on("data", (d) => (stderr += d));
  const exited = new Promise((resolve) => ff.on("close", resolve));
  for (const b of buffers) {
    if (!ff.stdin.write(b)) await new Promise((r) => ff.stdin.once("drain", r));
  }
  ff.stdin.end();
  if ((await exited) !== 0) throw new Error(`ffmpeg failed for ${name}: ${stderr}`);
}
