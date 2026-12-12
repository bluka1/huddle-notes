// Records the meeting tab audio and the microphone as two separate tracks.
//
// Phases: idle -> (no-tab-audio) -> recording -> uploading -> navigate away
//         any failure returns to idle (or upload-failed, which keeps the files).
import { useCallback, useEffect, useRef, useState } from 'react';

const MIME = 'audio/webm;codecs=opus';
const TIMESLICE_MS = 1000;

export const NO_TAB_AUDIO_WARNING =
  "No tab audio — only your microphone will be recorded. Tick 'Share tab audio' and pick a tab to capture others.";

// Chrome (and other Chromium browsers) support tab audio capture.
export function isChromeLike() {
  if (typeof navigator === 'undefined') return false;
  const brands = navigator.userAgentData?.brands || [];
  const chromium = brands.some((b) => b.brand === 'Google Chrome' || b.brand === 'Chromium');
  return (
    chromium &&
    Boolean(navigator.mediaDevices?.getDisplayMedia) &&
    typeof MediaRecorder !== 'undefined' &&
    MediaRecorder.isTypeSupported(MIME)
  );
}

function stopStream(stream) {
  stream?.getTracks().forEach((t) => t.stop());
}

function makeRecorder(track) {
  const recorder = new MediaRecorder(new MediaStream([track]), { mimeType: MIME });
  const chunks = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };
  const stopped = new Promise((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: 'audio/webm' }));
  });
  return { recorder, stopped };
}

// `upload(form)` must POST the FormData and return the created meeting.
// `getSettings()` returns the current { title, language } from the form.
export function useRecorder({ upload, getSettings, onUploaded }) {
  const [phase, setPhase] = useState('idle');
  const [error, setError] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [hasTab, setHasTab] = useState(false);

  const streams = useRef({ display: null, mic: null });
  const recorders = useRef({ mic: null, tab: null });
  const startedAt = useRef(0);
  const timer = useRef(null);
  const finishing = useRef(false);
  const pendingForm = useRef(null);
  const unmounted = useRef(false);
  const discarded = useRef(false);
  const uploadAbort = useRef(null);

  const releaseAll = useCallback(() => {
    clearInterval(timer.current);
    stopStream(streams.current.display);
    stopStream(streams.current.mic);
    streams.current = { display: null, mic: null };
  }, []);

  const sendForm = useCallback(async (form) => {
    setPhase('uploading');
    setError(null);
    uploadAbort.current = new AbortController();
    try {
      const meeting = await upload(form, uploadAbort.current.signal);
      pendingForm.current = null;
      if (!unmounted.current && !discarded.current) onUploaded(meeting);
    } catch (err) {
      if (discarded.current || unmounted.current) return;
      pendingForm.current = form;
      setError(err.message);
      setPhase('upload-failed');
    }
  }, [upload, onUploaded]);

  // Shared path for "Stop recording" and Chrome's own "Stop sharing".
  const finish = useCallback(async () => {
    if (finishing.current) return;
    finishing.current = true;
    clearInterval(timer.current);
    const durationSeconds = Math.round((Date.now() - startedAt.current) / 1000);
    setPhase('uploading');

    const { mic, tab } = recorders.current;
    [mic, tab].forEach((r) => {
      if (r && r.recorder.state !== 'inactive') r.recorder.stop();
    });
    const [micBlob, tabBlob] = await Promise.all([mic.stopped, tab ? tab.stopped : null]);
    releaseAll();
    if (unmounted.current || discarded.current) return;

    const { title, language } = getSettings();
    const form = new FormData();
    form.append('mic', micBlob, 'mic.webm');
    if (tabBlob) form.append('tab', tabBlob, 'tab.webm');
    form.append('title', title.trim());
    form.append('duration_seconds', String(durationSeconds));
    form.append('language', language);
    await sendForm(form);
  }, [getSettings, releaseAll, sendForm]);

  const begin = useCallback((withTab) => {
    const { display, mic } = streams.current;
    finishing.current = false;
    discarded.current = false;
    recorders.current = {
      mic: makeRecorder(mic.getAudioTracks()[0]),
      tab: withTab ? makeRecorder(display.getAudioTracks()[0]) : null,
    };
    // The video track is kept alive (Chrome requires it) but never recorded.
    display.getVideoTracks()[0]?.addEventListener('ended', finish);

    recorders.current.mic.recorder.start(TIMESLICE_MS);
    recorders.current.tab?.recorder.start(TIMESLICE_MS);
    startedAt.current = Date.now();
    setElapsed(0);
    setHasTab(withTab);
    timer.current = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startedAt.current) / 1000));
    }, 500);
    setPhase('recording');
  }, [finish]);

  // Must be called directly from the click handler: getDisplayMedia first,
  // so it still has the user's click activation.
  const start = useCallback(async () => {
    setError(null);
    let display;
    try {
      display = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: { suppressLocalAudioPlayback: false },
        preferCurrentTab: false,
        selfBrowserSurface: 'exclude',
        systemAudio: 'exclude',
      });
    } catch {
      return; // the user closed the share picker
    }

    let mic;
    try {
      mic = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
    } catch {
      stopStream(display);
      setError('Microphone access is required to record');
      return;
    }

    streams.current = { display, mic };
    if (display.getAudioTracks().length === 0) {
      setPhase('no-tab-audio');
      return;
    }
    begin(true);
  }, [begin]);

  const continueMicOnly = useCallback(() => begin(false), [begin]);

  const cancel = useCallback(() => {
    releaseAll();
    setPhase('idle');
  }, [releaseAll]);

  // "Discard and leave": stop recorders and tracks, abort any upload, never upload.
  const discard = useCallback(() => {
    discarded.current = true;
    finishing.current = true;
    uploadAbort.current?.abort();
    const { mic, tab } = recorders.current;
    [mic, tab].forEach((r) => {
      if (r && r.recorder.state !== 'inactive') r.recorder.stop();
    });
    releaseAll();
    pendingForm.current = null;
    setPhase('idle');
  }, [releaseAll]);

  const retryUpload = useCallback(() => {
    if (pendingForm.current) sendForm(pendingForm.current);
  }, [sendForm]);

  // Warn before closing the tab while a recording would be lost.
  useEffect(() => {
    if (!['recording', 'uploading', 'upload-failed'].includes(phase)) return undefined;
    const guard = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', guard);
    return () => window.removeEventListener('beforeunload', guard);
  }, [phase]);

  // Leaving the page inside the app discards the recording and frees the devices.
  useEffect(() => {
    unmounted.current = false;
    return () => {
      unmounted.current = true;
      releaseAll();
    };
  }, [releaseAll]);

  // True while leaving the page would lose a recording.
  const active = ['recording', 'uploading', 'upload-failed'].includes(phase);

  return { phase, active, error, elapsed, hasTab, start, finish, continueMicOnly, cancel, retryUpload, discard };
}
