import React, { useEffect, useRef, useState } from 'react';
import { Move, RotateCcw, RotateCw, Upload, ZoomIn } from 'lucide-react';
import { Button, Modal } from '../ui';
import {
  DEFAULT_LOGO_EDIT_OPTIONS,
  getLogoCanvasDimensions,
  loadImageElement,
  readFileAsDataUrl,
  renderEditedLogoDataUrl,
  renderLogoToCanvas,
  type LogoAspectMode,
  type LogoBackgroundMode,
  type LogoEditOptions,
} from '../../utils/logoImage';

interface LogoEditorModalProps {
  open: boolean;
  initialSrc: string;
  pharmacyName: string;
  onSave: (croppedPngDataUrl: string) => Promise<void> | void;
  onClose: () => void;
}

export const LogoEditorModal: React.FC<LogoEditorModalProps> = ({
  open,
  initialSrc,
  pharmacyName,
  onSave,
  onClose,
}) => {
  const [sourceSrc, setSourceSrc] = useState(initialSrc);
  const [loadedImg, setLoadedImg] = useState<HTMLImageElement | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [opts, setOpts] = useState<LogoEditOptions>(DEFAULT_LOGO_EDIT_OPTIONS);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragState = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  useEffect(() => {
    if (!open) return;
    setSourceSrc(initialSrc);
    setOpts(DEFAULT_LOGO_EDIT_OPTIONS);
    setErrorMsg(null);
  }, [open, initialSrc]);

  useEffect(() => {
    if (!open || !sourceSrc) {
      setLoadedImg(null);
      return;
    }
    let cancelled = false;
    loadImageElement(sourceSrc)
      .then((img) => {
        if (cancelled) return;
        setLoadedImg(img);
        setErrorMsg(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadedImg(null);
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load image');
      });
    return () => {
      cancelled = true;
    };
  }, [open, sourceSrc]);

  useEffect(() => {
    if (!open || !loadedImg || !canvasRef.current) return;
    renderLogoToCanvas(canvasRef.current, loadedImg, opts);
  }, [open, loadedImg, opts]);

  const handlePickDifferentFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setSourceSrc(dataUrl);
      setOpts(DEFAULT_LOGO_EDIT_OPTIONS);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not read image');
    }
    e.target.value = '';
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragState.current = { active: true, lastX: e.clientX, lastY: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragState.current.active || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const dims = getLogoCanvasDimensions(opts.aspect);
    const scaleX = dims.width / Math.max(1, rect.width);
    const scaleY = dims.height / Math.max(1, rect.height);
    const dx = (e.clientX - dragState.current.lastX) * scaleX;
    const dy = (e.clientY - dragState.current.lastY) * scaleY;
    dragState.current.lastX = e.clientX;
    dragState.current.lastY = e.clientY;
    setOpts((prev) => ({
      ...prev,
      offsetX: Math.max(-220, Math.min(220, Math.round(prev.offsetX + dx))),
      offsetY: Math.max(-220, Math.min(220, Math.round(prev.offsetY + dy))),
    }));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragState.current.active = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleApply = async () => {
    if (!loadedImg) return;
    setSaving(true);
    try {
      const finalDataUrl = renderEditedLogoDataUrl(loadedImg, opts);
      await onSave(finalDataUrl);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save logo');
    } finally {
      setSaving(false);
    }
  };

  const rotateBy = (delta: 90 | -90) => {
    setOpts((prev) => {
      const next = (((prev.rotationDeg + delta) % 360) + 360) % 360;
      return { ...prev, rotationDeg: next as 0 | 90 | 180 | 270 };
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit & Resize Pharmacy Logo"
      subtitle="Automatically scaled to fit 80mm thermal rolls, A5, and A4 bills cleanly."
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        {errorMsg && (
          <div className="p-2.5 rounded-lg bg-status-crimson-bg border border-red-200 text-xs text-status-crimson-text font-medium">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          {/* Interactive Canvas */}
          <div className="md:col-span-7 space-y-2">
            <div className="rounded-xl border border-slate-300 bg-[repeating-conic-gradient(#f1f5f9_0%_25%,#ffffff_0%_50%)] bg-[length:16px_16px] p-4 flex flex-col items-center justify-center min-h-[250px]">
              <canvas
                ref={canvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                style={{ maxWidth: '100%', maxHeight: '220px' }}
                className="border border-dashed border-primary/50 rounded-lg cursor-grab active:cursor-grabbing shadow-sm touch-none"
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-on-surface-variant">
              <span className="inline-flex items-center gap-1">
                <Move className="w-3.5 h-3.5 text-primary" />
                Drag inside the box to reposition
              </span>
              <label className="inline-flex items-center gap-1.5 text-primary font-semibold cursor-pointer hover:underline">
                <Upload className="w-3.5 h-3.5" />
                <span>Choose another picture</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handlePickDifferentFile}
                />
              </label>
            </div>
          </div>

          {/* Controls */}
          <div className="md:col-span-5 space-y-3 bg-surface-container-low border border-slate-200 rounded-xl p-3">
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Logo Shape
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['WIDE', 'Wide (Banner)'],
                    ['SQUARE', 'Square'],
                    ['CIRCLE', 'Circle'],
                  ] as Array<[LogoAspectMode, string]>
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setOpts((prev) => ({ ...prev, aspect: mode }))}
                    className={`px-2 py-1.5 rounded border text-xs font-semibold transition-colors ${
                      opts.aspect === mode
                        ? 'bg-primary text-white border-primary'
                        : 'bg-white text-on-surface border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-on-surface-variant mb-1">
                <span className="inline-flex items-center gap-1">
                  <ZoomIn className="w-3.5 h-3.5 text-primary" />
                  Zoom
                </span>
                <span className="font-mono">{Math.round(opts.zoom * 100)}%</span>
              </div>
              <input
                aria-label="Logo Zoom"
                type="range"
                min={50}
                max={250}
                step={5}
                value={Math.round(opts.zoom * 100)}
                onChange={(e) =>
                  setOpts((prev) => ({ ...prev, zoom: Number(e.target.value) / 100 }))
                }
                className="w-full accent-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Background Fill
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ['TRANSPARENT', 'Transparent'],
                    ['WHITE', 'Clean White'],
                  ] as Array<[LogoBackgroundMode, string]>
                ).map(([bg, label]) => (
                  <button
                    key={bg}
                    type="button"
                    onClick={() => setOpts((prev) => ({ ...prev, background: bg }))}
                    className={`px-2 py-1.5 rounded border text-xs font-semibold transition-colors ${
                      opts.background === bg
                        ? 'bg-primary text-white border-primary'
                        : 'bg-white text-on-surface border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                icon={<RotateCcw className="w-3.5 h-3.5" />}
                onClick={() => rotateBy(-90)}
              >
                Left 90°
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                icon={<RotateCw className="w-3.5 h-3.5" />}
                onClick={() => rotateBy(90)}
              >
                Right 90°
              </Button>
              <button
                type="button"
                onClick={() =>
                  setOpts((prev) => ({ ...prev, zoom: 1, offsetX: 0, offsetY: 0, rotationDeg: 0 }))
                }
                className="ml-auto text-xs font-semibold text-primary hover:underline"
              >
                Center
              </button>
            </div>

            <div className="rounded-lg bg-white border border-slate-200 p-2 text-[11px] text-on-surface-variant">
              <div className="font-semibold text-on-surface mb-0.5">
                Print Guarantee for {pharmacyName || 'Your Store'}
              </div>
              Resized cleanly into a compact <strong>1 cm × 1 cm (10 mm × 10 mm)</strong> square on 80mm thermal rolls, A5, and A4 bills so printing never spans multiple pages.
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            disabled={!loadedImg || saving}
            onClick={() => void handleApply()}
          >
            {saving ? 'Applying…' : 'Apply & Save Logo'}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
