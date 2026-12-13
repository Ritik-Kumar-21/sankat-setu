import { useCallback, useEffect, useRef, useState } from "react";
import type { UiLocale } from "@/lib/types";

interface UseVoiceRecorderOptions {
  maxAudioFiles: number;
  currentAudioCount: number;
  uiLocale?: UiLocale;
  onRecordedFile: (file: File) => Promise<void>;
  onNotice: (message: string) => void;
}

export function useVoiceRecorder({
  maxAudioFiles,
  currentAudioCount,
  uiLocale = "en",
  onRecordedFile,
  onNotice,
}: UseVoiceRecorderOptions) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  const stopCleanup = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopCleanup();
    };
  }, [stopCleanup]);

  const startRecording = useCallback(async () => {
    if (currentAudioCount >= maxAudioFiles) {
      onNotice(
        uiLocale === "hi"
          ? `प्रति रिपोर्ट अधिकतम ${maxAudioFiles} ऑडियो क्लिप की अनुमति है।`
          : `Maximum ${maxAudioFiles} audio clips allowed per report.`,
      );
      return;
    }

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      onNotice(
        uiLocale === "hi"
          ? "इस ब्राउज़र में वॉइस रिकॉर्डिंग उपलब्ध नहीं है। कृपया ऑडियो फ़ाइल अपलोड करें।"
          : "Voice recording is unavailable in this browser. Upload an audio file instead.",
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const preferredTypes = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/ogg;codecs=opus",
        "audio/mp4",
      ];
      const supportedMime = preferredTypes.find((type) =>
        MediaRecorder.isTypeSupported(type),
      );
      const recorder = supportedMime
        ? new MediaRecorder(stream, { mimeType: supportedMime })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const mime = recorder.mimeType || supportedMime || "audio/webm";
        const ext = mime.includes("ogg") ? "ogg" : mime.includes("mp4") ? "m4a" : "webm";
        const blob = new Blob(chunksRef.current, { type: mime });
        stopCleanup();
        setIsRecording(false);
        setRecordingSeconds(0);

        if (blob.size < 256) {
          onNotice(
            uiLocale === "hi"
              ? "रिकॉर्डिंग बहुत छोटी थी; कृपया स्पष्ट बोलकर फिर प्रयास करें।"
              : "Recording was too short to capture speech.",
          );
          return;
        }

        const recordedFile = new File([blob], `voice-note-${Date.now()}.${ext}`, {
          type: mime,
        });
        await onRecordedFile(recordedFile);
      };

      const AudioCtx = window.AudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const drawWaveform = () => {
          const canvas = canvasRef.current;
          if (!canvas) return;
          const g = canvas.getContext("2d");
          if (!g) return;
          analyser.getByteFrequencyData(dataArray);
          g.clearRect(0, 0, canvas.width, canvas.height);
          const barCount = 24;
          const gap = 3;
          const barWidth = (canvas.width - gap * (barCount - 1)) / barCount;
          for (let i = 0; i < barCount; i++) {
            const val = dataArray[i] ?? 0;
            const barHeight = Math.max(4, (val / 255) * (canvas.height - 4));
            const x = i * (barWidth + gap);
            const y = (canvas.height - barHeight) / 2;
            g.fillStyle = "#b93815";
            g.fillRect(x, y, barWidth, barHeight);
          }
          animFrameRef.current = requestAnimationFrame(drawWaveform);
        };
        animFrameRef.current = requestAnimationFrame(drawWaveform);
      }

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);

      timerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => {
          if (prev >= 120) {
            mediaRecorderRef.current?.stop();
            return prev;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      stopCleanup();
      setIsRecording(false);
      onNotice(
        uiLocale === "hi"
          ? "माइक्रोफ़ोन अनुमति अस्वीकृत या अनुपलब्ध है। आप ऑडियो फ़ाइल अपलोड कर सकते हैं।"
          : "Microphone access denied or unavailable. You can upload an audio file instead.",
      );
    }
  }, [currentAudioCount, maxAudioFiles, onNotice, onRecordedFile, stopCleanup, uiLocale]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
  }, []);

  return {
    canvasRef,
    isRecording,
    recordingSeconds,
    startRecording,
    stopRecording,
  };
}
