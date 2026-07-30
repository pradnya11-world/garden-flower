import {
  FilesetResolver,
  HandLandmarker,
  type NormalizedLandmark,
} from "@mediapipe/tasks-vision";

const WASM_URL =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm";
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

export type Landmarks = Array<{ x: number; y: number }>;

export async function createHandTracker(): Promise<HandLandmarker> {
  const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
  return HandLandmarker.createFromOptions(fileset, {
    baseOptions: {
      modelAssetPath: MODEL_URL,
      delegate: "GPU",
    },
    runningMode: "VIDEO",
    numHands: 2,
    minHandDetectionConfidence: 0.5,
    minHandPresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
}

/** [fingertip, PIP joint] pairs: index, middle, ring, pinky. */
const TIP_OVER_PIP: Array<[number, number]> = [
  [8, 6],
  [12, 10],
  [16, 14],
  [20, 18],
];

/** Every fingertip above its PIP joint → open palm → scatter. */
export function isOpenHand(lm: Landmarks | NormalizedLandmark[]): boolean {
  return TIP_OVER_PIP.every(([tip, pip]) => lm[tip].y < lm[pip].y);
}

/** Index extended, other three curled → wand → plant. */
export function isPointing(lm: Landmarks | NormalizedLandmark[]): boolean {
  return (
    lm[8].y < lm[6].y &&
    lm[12].y > lm[10].y &&
    lm[16].y > lm[14].y &&
    lm[20].y > lm[18].y
  );
}
