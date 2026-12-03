"use client";

import { Camera, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogOverlay,
  DialogPopup,
  DialogPortal,
  DialogTitle,
} from "@/components/ui/dialog";

import { idFrame } from "../lib/id-frame";

/**
 * Takes the ID with the device's camera: a live view with an ID-card frame, and Capture keeps
 * only what is inside the frame, so the picture is the card and nothing else.
 */
export function IdCameraButton({ onCapture }: { onCapture: (file: File) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border/60 px-2.5 py-1 text-xs font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-primary/25 focus-visible:outline-none"
      >
        <Camera aria-hidden="true" className="size-3.5" />
        Take photo
      </button>
      {/* Opens from Move to Opportunity (z-60), so it sits above it. */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogPortal>
          <DialogOverlay className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-black/70 p-4">
            <DialogPopup
              aria-describedby={undefined}
              className="w-full max-w-2xl rounded-xl border border-border bg-card p-4 shadow-xl"
            >
              <DialogTitle className="text-[15px] font-semibold">
                Take a photo of the ID
              </DialogTitle>
              {open && (
                <CameraView
                  onCapture={(file) => {
                    setOpen(false);
                    onCapture(file);
                  }}
                />
              )}
            </DialogPopup>
          </DialogOverlay>
        </DialogPortal>
      </Dialog>
    </>
  );
}

function CameraView({ onCapture }: { onCapture: (file: File) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [taking, setTaking] = useState(false);

  useEffect(() => {
    let stream: MediaStream | undefined;
    let stopped = false;
    if (!navigator.mediaDevices?.getUserMedia) {
      void Promise.resolve().then(() =>
        setProblem("This browser can't use the camera. Upload a photo instead."),
      );
      return;
    }
    navigator.mediaDevices
      .getUserMedia({
        audio: false,
        // The back camera on a phone; as sharp as it offers, so the address reads well.
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
      })
      .then((media) => {
        if (stopped) return media.getTracks().forEach((track) => track.stop());
        stream = media;
        if (video.current) video.current.srcObject = media;
      })
      .catch((error: unknown) => {
        const name = error instanceof DOMException ? error.name : "";
        setProblem(
          name === "NotAllowedError"
            ? "Camera access is blocked. Allow it in the browser, or upload a photo instead."
            : name === "NotFoundError"
              ? "No camera found. Upload a photo instead."
              : "Couldn't start the camera. Upload a photo instead.",
        );
      });
    return () => {
      stopped = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const frame = size && idFrame(size.width, size.height);

  const capture = () => {
    const view = video.current;
    if (!view || !frame) return;
    setTaking(true);
    const canvas = document.createElement("canvas");
    canvas.width = frame.width;
    canvas.height = frame.height;
    canvas
      .getContext("2d")
      ?.drawImage(
        view,
        frame.x,
        frame.y,
        frame.width,
        frame.height,
        0,
        0,
        frame.width,
        frame.height,
      );
    canvas.toBlob(
      (blob) => {
        setTaking(false);
        if (blob) onCapture(new File([blob], `id-${Date.now()}.jpg`, { type: "image/jpeg" }));
        else setProblem("Couldn't take the photo. Try again.");
      },
      "image/jpeg",
      0.92,
    );
  };

  if (problem)
    return (
      <div className="mt-3 grid gap-4">
        <p className="text-[13px] text-muted-foreground">{problem}</p>
        <div className="flex justify-end">
          <DialogClose asChild>
            <Button type="button" variant="secondary">
              Close
            </Button>
          </DialogClose>
        </div>
      </div>
    );

  return (
    <div className="mt-3 grid gap-3">
      <div
        className="relative mx-auto w-full overflow-hidden rounded-lg bg-black"
        // Capped by width, not height, so the box keeps the video's shape and the frame lines up.
        style={{
          aspectRatio: size ? `${size.width} / ${size.height}` : "16 / 9",
          width: size ? `min(100%, calc(65vh * ${size.width / size.height}))` : "100%",
        }}
      >
        <video
          ref={video}
          autoPlay
          playsInline
          muted
          onLoadedMetadata={(event) =>
            setSize({
              width: event.currentTarget.videoWidth,
              height: event.currentTarget.videoHeight,
            })
          }
          className="absolute inset-0 size-full object-contain"
        />
        {frame && size ? (
          // The frame, in the video's own proportions: what is inside it is what is kept.
          <div
            aria-hidden="true"
            className="absolute rounded-xl border-2 border-white shadow-[0_0_0_100vmax_rgba(0,0,0,0.55)]"
            style={{
              left: `${(frame.x / size.width) * 100}%`,
              top: `${(frame.y / size.height) * 100}%`,
              width: `${(frame.width / size.width) * 100}%`,
              height: `${(frame.height / size.height) * 100}%`,
            }}
          />
        ) : (
          <Loader2
            aria-hidden="true"
            className="absolute top-1/2 left-1/2 size-6 -translate-1/2 animate-spin text-white/80 motion-reduce:animate-none"
          />
        )}
      </div>
      <p className="text-center text-[12.5px] text-muted-foreground">
        Fit the ID inside the frame, flat and in even light.
      </p>
      <div className="flex justify-end gap-2">
        <DialogClose asChild>
          <Button type="button" variant="secondary">
            Cancel
          </Button>
        </DialogClose>
        <Button type="button" onClick={capture} disabled={!frame || taking} className="gap-2">
          <Camera aria-hidden="true" className="size-4" />
          Capture
        </Button>
      </div>
    </div>
  );
}
