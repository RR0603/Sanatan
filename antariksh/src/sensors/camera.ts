// Live camera behind the sky (augmented view). Frames never leave the device: nothing is recorded or sent.
let stream: MediaStream | null = null;

export async function startCamera(video: HTMLVideoElement): Promise<'ok' | 'denied' | 'unsupported'> {
  if (!navigator.mediaDevices?.getUserMedia) return 'unsupported';
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
  } catch (e) {
    return (e as DOMException)?.name === 'NotAllowedError' ? 'denied' : 'unsupported';
  }
  video.srcObject = stream;
  video.hidden = false;
  await video.play().catch(() => undefined);
  return 'ok';
}

export function stopCamera(video: HTMLVideoElement) {
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  video.srcObject = null;
  video.hidden = true;
}
