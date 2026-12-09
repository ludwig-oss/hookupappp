const WASM_BASE = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm";
const MODEL_URL = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

type Landmarker = {
  detect: (image: HTMLCanvasElement) => { faceLandmarks?: Array<Array<{ x: number; y: number }>> };
};

let loading: Promise<Landmarker> | null = null;

export function loadFaceLandmarker() {
  if (!loading) loading = createLandmarker();
  return loading;
}

async function createLandmarker(): Promise<Landmarker> {
  const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
  let vision: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>;
  try {
    vision = await FilesetResolver.forVisionTasks(WASM_BASE);
  } catch (reason) {
    loading = null;
    const detail = reason instanceof Error ? reason.message : "network error";
    throw new Error(`Could not load the on-device face model (${detail}).`);
  }
  try {
    return (await FaceLandmarker.createFromOptions(vision, options("GPU"))) as Landmarker;
  } catch {
    return FaceLandmarker.createFromOptions(vision, options("CPU")) as Promise<Landmarker>;
  }
}

function options(delegate: "GPU" | "CPU") {
  return {
    baseOptions: { modelAssetPath: MODEL_URL, delegate },
    runningMode: "IMAGE" as const,
    numFaces: 1,
    outputFaceBlendshapes: false,
    outputFacialTransformationMatrixes: false,
  };
}

export async function canvasFromUrl(url: string) {
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error("Could not read that photo."));
    element.src = url;
  });
  const maxEdge = 960;
  const scale = Math.min(1, maxEdge / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export async function detectFacePoints(canvas: HTMLCanvasElement) {
  const landmarker = await loadFaceLandmarker();
  let landmarks: Array<{ x: number; y: number }> | undefined;
  try {
    landmarks = landmarker.detect(canvas).faceLandmarks?.[0];
  } catch (reason) {
    const detail = reason instanceof Error ? reason.message : "detection failed";
    throw new Error(`Could not read the face (${detail}).`);
  }
  if (!landmarks || landmarks.length < 468) {
    throw new Error("No face found in that photo. Use a front-facing picture.");
  }
  return landmarks.map((point) => ({ x: point.x * canvas.width, y: point.y * canvas.height }));
}
