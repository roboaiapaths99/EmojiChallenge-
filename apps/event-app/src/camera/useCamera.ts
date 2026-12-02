import { useState, useEffect, useRef, useCallback } from "react";
import {
  cameraService,
  type CameraStreamResult,
  type CameraErrorDetails,
} from "./cameraService";
import type { CameraDeviceInfo, CameraDiagnostics } from "@emoji-face-challenge/shared-types";

const LOCAL_STORAGE_KEY_DEVICE_ID = "efc_selected_camera_id";
const RECONNECT_INTERVAL_MS = 2000;
const RECONNECT_MAX_ATTEMPTS = 15; // 30 seconds total

export interface UseCameraReturn {
  devices: CameraDeviceInfo[];
  selectedDeviceId: string;
  isPermissionGranted: boolean;
  isLoading: boolean;
  stream: MediaStream | null;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  diagnostics: CameraDiagnostics;
  error: CameraErrorDetails | null;
  isDisconnected: boolean;
  requestPermission: () => Promise<boolean>;
  selectDevice: (deviceId: string) => Promise<void>;
  retryConnection: () => Promise<void>;
  savePreferredDevice: () => void;
}

export function useCamera(
  externalVideoRef?: React.RefObject<HTMLVideoElement | null>
): UseCameraReturn {
  const [devices, setDevices] = useState<CameraDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>(() => {
    return localStorage.getItem(LOCAL_STORAGE_KEY_DEVICE_ID) || "";
  });
  const [isPermissionGranted, setIsPermissionGranted] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<CameraErrorDetails | null>(null);
  const [isDisconnected, setIsDisconnected] = useState<boolean>(false);

  const [diagnostics, setDiagnostics] = useState<CameraDiagnostics>({
    selectedDeviceId: "",
    selectedLabel: "No camera active",
    actualWidth: 0,
    actualHeight: 0,
    actualFps: 0,
    measuredFps: 0,
    isLive: false,
  });

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hookedVideoRef = useRef<HTMLVideoElement | null>(null);
  const frameCountRef = useRef<number>(0);
  const lastFpsTimeRef = useRef<number>(0);
  const reconnectTimerRef = useRef<number | null>(null);
  const reconnectAttemptsRef = useRef<number>(0);
  const activeStreamResultRef = useRef<CameraStreamResult | null>(null);

  // Hook video frame callbacks to track real arrival rate
  const onVideoFrameCallback = useCallback(
    function handleVideoFrame() {
      frameCountRef.current += 1;
      const v = externalVideoRef?.current || videoRef.current;
      if (v && "requestVideoFrameCallback" in v) {
        v.requestVideoFrameCallback(handleVideoFrame);
      }
    },
    [externalVideoRef]
  );

  // FPS measurement and automatic video frame callback attachment when video mounts
  useEffect(() => {
    let animId: number;
    let isRunning = true;
    lastFpsTimeRef.current = performance.now();

    const measureLoop = () => {
      if (!isRunning) return;

      const v = externalVideoRef?.current || videoRef.current;
      if (v && v !== hookedVideoRef.current && "requestVideoFrameCallback" in v) {
        hookedVideoRef.current = v;
        v.requestVideoFrameCallback(onVideoFrameCallback);
      }

      const now = performance.now();
      const elapsed = now - lastFpsTimeRef.current;

      if (elapsed >= 1000) {
        const measured = Math.round((frameCountRef.current * 1000) / elapsed);
        setDiagnostics((prev) => ({ ...prev, measuredFps: measured }));
        frameCountRef.current = 0;
        lastFpsTimeRef.current = now;
      }

      animId = requestAnimationFrame(measureLoop);
    };

    animId = requestAnimationFrame(measureLoop);

    return () => {
      isRunning = false;
      cancelAnimationFrame(animId);
    };
  }, [onVideoFrameCallback, externalVideoRef]);

  const attachStreamToVideo = useCallback((newStream: MediaStream) => {
    if (videoRef.current) {
      videoRef.current.srcObject = newStream;
      videoRef.current.play().catch((err) => {
        console.warn("Video play error on attach:", err);
      });

      if (videoRef.current !== hookedVideoRef.current && "requestVideoFrameCallback" in videoRef.current) {
        hookedVideoRef.current = videoRef.current;
        videoRef.current.requestVideoFrameCallback(onVideoFrameCallback);
      }
    }
  }, [onVideoFrameCallback]);

  const refreshDeviceList = useCallback(async () => {
    const list = await cameraService.enumerateVideoDevices();
    setDevices(list);
    return list;
  }, []);

  const startSelectedCamera = useCallback(
    async (deviceIdToStart?: string): Promise<boolean> => {
      setIsLoading(true);
      setError(null);

      try {
        const result = await cameraService.startCamera(deviceIdToStart);
        activeStreamResultRef.current = result;
        setStream(result.stream);
        setIsDisconnected(false);

        const currentId = result.settings.deviceId;
        setSelectedDeviceId(currentId);

        setDiagnostics({
          selectedDeviceId: currentId,
          selectedLabel: result.settings.label,
          actualWidth: result.settings.width,
          actualHeight: result.settings.height,
          actualFps: result.settings.frameRate,
          measuredFps: 0,
          isLive: true,
        });

        attachStreamToVideo(result.stream);
        return true;
      } catch (err: unknown) {
        console.error("Camera start failed:", err);
        const errDetails = err as CameraErrorDetails;
        setError(errDetails);
        setStream(null);
        setDiagnostics((prev) => ({
          ...prev,
          isLive: false,
          error: errDetails?.message || "Failed to start camera",
        }));
        return false;
      } finally {
        setIsLoading(false);
      }
    },
    [attachStreamToVideo]
  );

  const requestPermission = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      await refreshDeviceList();
      const savedId = localStorage.getItem(LOCAL_STORAGE_KEY_DEVICE_ID) || undefined;
      const started = await startSelectedCamera(savedId);
      setIsPermissionGranted(started);
      await refreshDeviceList();
      return started;
    } catch (err: unknown) {
      console.warn("Camera request permission error:", err);
      setError(err as CameraErrorDetails);
      setIsPermissionGranted(false);
      return false;
    } finally {
      await refreshDeviceList().catch(() => {});
      setIsLoading(false);
    }
  }, [refreshDeviceList, startSelectedCamera]);

  // Attempt camera initialization on mount
  useEffect(() => {
    const id = window.setTimeout(() => {
      requestPermission().catch(() => {});
    }, 0);
    return () => window.clearTimeout(id);
  }, [requestPermission]);

  const selectDevice = useCallback(
    async (newDeviceId: string) => {
      setSelectedDeviceId(newDeviceId);
      await startSelectedCamera(newDeviceId);
    },
    [startSelectedCamera]
  );

  const savePreferredDevice = useCallback(() => {
    if (selectedDeviceId) {
      localStorage.setItem(LOCAL_STORAGE_KEY_DEVICE_ID, selectedDeviceId);
    }
  }, [selectedDeviceId]);

  // Disconnection recovery: PRD §6.3 automatic re-acquisition for 30s
  const attemptReconnect = useCallback(() => {
    if (reconnectTimerRef.current) return;

    setIsDisconnected(true);
    reconnectAttemptsRef.current = 0;

    const runAttempt = async () => {
      reconnectAttemptsRef.current += 1;
      try {
        const availableDevices = await cameraService.enumerateVideoDevices();
        setDevices(availableDevices);

        const targetExists = availableDevices.some((d) => d.deviceId === selectedDeviceId);
        if (targetExists || availableDevices.length > 0) {
          const idToAttempt = targetExists ? selectedDeviceId : availableDevices[0].deviceId;
          await startSelectedCamera(idToAttempt);
          // Successfully restored!
          setIsDisconnected(false);
          if (reconnectTimerRef.current) {
            window.clearInterval(reconnectTimerRef.current);
            reconnectTimerRef.current = null;
          }
          return;
        }
      } catch (e) {
        console.warn(`Re-acquisition attempt ${reconnectAttemptsRef.current} failed:`, e);
      }

      if (reconnectAttemptsRef.current >= RECONNECT_MAX_ATTEMPTS) {
        if (reconnectTimerRef.current) {
          window.clearInterval(reconnectTimerRef.current);
          reconnectTimerRef.current = null;
        }
      }
    };

    reconnectTimerRef.current = window.setInterval(runAttempt, RECONNECT_INTERVAL_MS);
    runAttempt();
  }, [selectedDeviceId, startSelectedCamera]);

  const attemptReconnectRef = useRef(attemptReconnect);
  const refreshDeviceListRef = useRef(refreshDeviceList);
  const isDisconnectedRef = useRef(isDisconnected);

  useEffect(() => {
    attemptReconnectRef.current = attemptReconnect;
    refreshDeviceListRef.current = refreshDeviceList;
    isDisconnectedRef.current = isDisconnected;
  }, [attemptReconnect, refreshDeviceList, isDisconnected]);

  // Subscribe to disconnect and devicechange events ONCE on mount
  useEffect(() => {
    const unsubDisconnect = cameraService.subscribeDisconnect(() => {
      console.warn("Camera stream ended / disconnected.");
      attemptReconnectRef.current();
    });

    const unsubDeviceChange = cameraService.subscribeDeviceChange(async () => {
      console.info("Media devices changed.");
      const updatedList = await refreshDeviceListRef.current();
      if (isDisconnectedRef.current && updatedList.length > 0) {
        attemptReconnectRef.current();
      }
    });

    return () => {
      unsubDisconnect();
      unsubDeviceChange();
      if (reconnectTimerRef.current) {
        window.clearInterval(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
    };
  }, []);

  return {
    devices,
    selectedDeviceId,
    isPermissionGranted,
    isLoading,
    stream,
    videoRef,
    diagnostics,
    error,
    isDisconnected,
    requestPermission,
    selectDevice,
    retryConnection: async () => {
      await startSelectedCamera(selectedDeviceId || undefined);
    },
    savePreferredDevice,
  };
}
