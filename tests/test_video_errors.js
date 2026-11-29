const { test } = require("node:test");
const assert = require("node:assert");
const { MomentsModule, StorageUploadError } = require("../index.js");

function makeModule() {
  let apiCalls = 0;
  const client = {
    session: { uid: "test-uid", getValidToken: async () => "test-token" },
    device: { defaultHeaders: {}, userAgent: "test" },
    postApi: async () => { apiCalls++; return {}; },
  };
  const moments = new MomentsModule(client);
  return { moments, calls: () => apiCalls };
}

// Point FFMPEG_PATH at something that cannot exist, run fn, then restore the env var.
async function withMissingFfmpeg(fn) {
  const previous = process.env.FFMPEG_PATH;
  process.env.FFMPEG_PATH = "definitely-not-a-real-ffmpeg-binary";
  try {
    return await fn();
  } finally {
    if (previous === undefined) delete process.env.FFMPEG_PATH;
    else process.env.FFMPEG_PATH = previous;
  }
}

test("extractThumbnail throws a clear error when ffmpeg is missing", async () => {
  const { moments } = makeModule();
  await withMissingFfmpeg(async () => {
    await assert.rejects(
      () => moments.extractThumbnail(Buffer.from("not a real video")),
      (err) => err instanceof StorageUploadError && /ffmpeg was not found/.test(err.message)
    );
  });
});

test("optimizeVideo throws a clear error when ffmpeg is missing", async () => {
  const { moments } = makeModule();
  await withMissingFfmpeg(async () => {
    await assert.rejects(
      () => moments.optimizeVideo(Buffer.from("not a real video")),
      (err) => err instanceof StorageUploadError && /ffmpeg was not found/.test(err.message)
    );
  });
});

test("post() with a video and no thumbnail fails before calling the API when ffmpeg is missing", async () => {
  const { moments, calls } = makeModule();
  await withMissingFfmpeg(async () => {
    await assert.rejects(
      () => moments.post({ video: Buffer.from("not a real video"), isPrivate: true }),
      (err) => err instanceof StorageUploadError && /ffmpeg was not found/.test(err.message)
    );
  });
  assert.strictEqual(calls(), 0);
});

test("uploadImage rejects empty image data instead of uploading nothing", async () => {
  const { moments } = makeModule();
  await assert.rejects(
    () => moments.uploadImage(Buffer.alloc(0)),
    (err) => err instanceof StorageUploadError && /empty/.test(err.message)
  );
});
