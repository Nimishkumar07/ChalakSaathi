export async function speechRequest(path, token, body, signal, binary = false) {
  const controller = new AbortController(); const abort = () => controller.abort();
  if (signal?.aborted) abort(); else signal?.addEventListener('abort', abort, { once: true });
  let timer;
  try {
    const work = (async () => {
      const response = await fetch(`/api/v1/speech/${path}`, { method: 'POST', signal: controller.signal,
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': body instanceof Blob ? 'audio/wav' : 'application/json' },
        body: body instanceof Blob ? body : JSON.stringify(body),
      });
      if (!response.ok) { const data = await response.json().catch(() => ({})); throw Object.assign(new Error('Enhanced speech unavailable. Use browser speech or typing.'), { status: response.status, code: data.error?.code }); }
      if (!binary) return response.json();
      if (!response.headers.get('Content-Type')?.startsWith('audio/mpeg')) throw new Error('Invalid audio response');
      const data = await response.arrayBuffer(); if (!data.byteLength || data.byteLength > 1000000) throw new Error('Invalid audio size');
      return new Blob([data], { type: 'audio/mpeg' });
    })();
    const deadline = new Promise((_, reject) => {
      const cancel = () => reject(Object.assign(new Error('Speech cancelled or timed out.'), { name: 'AbortError' }));
      controller.signal.addEventListener('abort', cancel, { once: true });
      if (controller.signal.aborted) cancel();
      timer = setTimeout(() => controller.abort(), 18000);
    });
    return await Promise.race([work, deadline]);
  } finally { clearTimeout(timer); signal?.removeEventListener('abort', abort); }
}

// MediaRecorder negotiates its native supported format. Normalize locally to a
// small, verifiable PCM WAV; no audio is persisted or sent to another origin.
export function pcmWav(samples, sourceRate) {
  if (!samples.length || samples.length / sourceRate > 12 || !Number.isFinite(sourceRate) || sourceRate < 8000) throw new Error('Recording duration invalid');
  const frames = Math.floor(samples.length * 16000 / sourceRate); const buffer = new ArrayBuffer(44 + frames * 2); const v = new DataView(buffer);
  const word = (offset, value) => [...value].forEach((c, i) => v.setUint8(offset + i, c.charCodeAt(0)));
  word(0, 'RIFF'); v.setUint32(4, buffer.byteLength - 8, true); word(8, 'WAVE'); word(12, 'fmt '); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  word(36, 'data'); v.setUint32(40, frames * 2, true);
  for (let i = 0; i < frames; i++) { const at = i * sourceRate / 16000, left = Math.floor(at), f = at - left;
    const value = samples[left] * (1 - f) + samples[Math.min(left + 1, samples.length - 1)] * f;
    const clipped = Math.max(-1, Math.min(1, Number.isFinite(value) ? value : 0)); v.setInt16(44 + i * 2, clipped * (clipped < 0 ? 32768 : 32767), true);
  }
  return new Blob([buffer], { type: 'audio/wav' });
}
export async function recordingToWav(blob, signal) {
  if (!blob.size || blob.size > 1000000 || signal?.aborted) throw new Error('Recording unavailable');
  const Context = window.AudioContext || window.webkitAudioContext; const context = new Context();
  const close = () => { void context.close().catch(() => {}); }; signal?.addEventListener('abort', close, { once: true });
  try {
    const decoded = await context.decodeAudioData(await blob.arrayBuffer());
    if (signal?.aborted || decoded.duration > 12 || decoded.numberOfChannels < 1 || decoded.numberOfChannels > 2) throw new Error('Recording unavailable');
    const samples = new Float32Array(decoded.length);
    for (let channel = 0; channel < decoded.numberOfChannels; channel++) { const data = decoded.getChannelData(channel); for (let i = 0; i < data.length; i++) samples[i] += data[i] / decoded.numberOfChannels; }
    return pcmWav(samples, decoded.sampleRate);
  } finally { signal?.removeEventListener('abort', close); close(); }
}
