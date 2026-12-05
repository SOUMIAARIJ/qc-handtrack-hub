const BASE_PATH = "/mediapipe/hands";
const TIMEOUT_MS = 15000;

let loaderPromise = null;

/** Lazily loads self-hosted MediaPipe Hands UMD script only when a game requests the camera. */
export function loadMediaPipeHands() {
  if (typeof window !== "undefined" && window.Hands) {
    return Promise.resolve(window.Hands);
  }
  if (loaderPromise) return loaderPromise;

  loaderPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `${BASE_PATH}/hands.js`;
    script.async = true;
    script.dataset.mpHands = "selfhosted";

    const timer = window.setTimeout(() => {
      script.remove();
      loaderPromise = null;
      reject(new Error("MediaPipe load timeout"));
    }, TIMEOUT_MS);

    script.onload = () => {
      window.clearTimeout(timer);
      if (window.Hands) resolve(window.Hands);
      else {
        loaderPromise = null;
        reject(new Error("MediaPipe Hands global missing"));
      }
    };
    script.onerror = () => {
      window.clearTimeout(timer);
      script.remove();
      loaderPromise = null;
      reject(new Error("Failed to load MediaPipe Hands"));
    };
    document.head.appendChild(script);
  });

  return loaderPromise;
}
