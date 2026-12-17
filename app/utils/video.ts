export type VideoKeyframe = {
  dataUrl: string;
  timestamp: number;
};

export function getVideoKeyframeTimestamps(
  duration: number,
  frameCount: number,
) {
  if (
    !Number.isFinite(duration) ||
    duration <= 0 ||
    !Number.isFinite(frameCount) ||
    frameCount <= 0
  ) {
    return [];
  }

  return Array.from(
    { length: Math.floor(frameCount) },
    (_, index) => (duration * (index + 1)) / (Math.floor(frameCount) + 1),
  );
}

export function formatVideoTimestamp(timestamp: number) {
  const totalSeconds = Math.max(0, Math.floor(timestamp));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function waitForMediaEvent(
  video: HTMLVideoElement,
  eventName: "loadedmetadata" | "seeked",
) {
  return new Promise<void>((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      cleanup();
      reject(new Error("读取视频超时，请尝试 MP4 或 WebM 文件"));
    }, 15000);

    const cleanup = () => {
      window.clearTimeout(timeout);
      video.removeEventListener(eventName, onReady);
      video.removeEventListener("error", onError);
    };
    const onReady = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error("浏览器无法读取这个视频格式"));
    };

    video.addEventListener(eventName, onReady, { once: true });
    video.addEventListener("error", onError, { once: true });
  });
}

async function seekVideo(video: HTMLVideoElement, timestamp: number) {
  const seeked = waitForMediaEvent(video, "seeked");
  video.currentTime = timestamp;
  await seeked;
}

export async function extractVideoKeyframes(
  file: File,
  frameCount = 3,
): Promise<VideoKeyframe[]> {
  if (
    !file.type.startsWith("video/") &&
    !/\.(mp4|mov|m4v|webm|ogv|ogg)$/i.test(file.name)
  ) {
    throw new Error("请选择视频文件");
  }

  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.preload = "metadata";
  video.muted = true;
  video.playsInline = true;

  try {
    const metadataReady = waitForMediaEvent(video, "loadedmetadata");
    video.src = objectUrl;
    await metadataReady;

    if (!video.videoWidth || !video.videoHeight) {
      throw new Error("视频没有可读取的画面");
    }

    const timestamps = getVideoKeyframeTimestamps(video.duration, frameCount);
    if (timestamps.length === 0) {
      throw new Error("视频时长无效，无法提取画面");
    }

    const scale = Math.min(
      1,
      640 / Math.max(video.videoWidth, video.videoHeight),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("无法处理视频画面");
    }

    const frames: VideoKeyframe[] = [];
    for (const timestamp of timestamps) {
      await seekVideo(video, timestamp);
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      frames.push({
        dataUrl: canvas.toDataURL("image/jpeg", 0.72),
        timestamp,
      });
    }
    return frames;
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(objectUrl);
  }
}
