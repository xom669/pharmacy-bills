import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { PauseCircle, Play, Trash2 } from 'lucide-react';
import { Button, Input, Modal } from '../../components/ui';
import { db } from '../../db/dexie';
import type { PosDraftSnapshot } from '../../stores/usePosStore';
import { useToastStore } from '../../stores/useToastStore';

interface HoldRecallModalProps {
  open: boolean;
  onClose: () => void;
  hasActiveLines: boolean;
  onHoldCurrent: (label: string) => Promise<void>;
  onRecallDraft: (snapshot: PosDraftSnapshot, heldId: string) => Promise<void>;
}

export const HoldRecallModal: React.FC<HoldRecallModalProps> = ({
  open,
  onClose,
  hasActiveLines,
  onHoldCurrent,
  onRecallDraft,
}) => {
  const [label, setLabel] = useState('');
  const pushToast = useToastStore((s) => s.pushToast);
  const heldBills = useLiveQuery(() => db.heldBills.orderBy('heldAt').reverse().toArray(), [open]);

  const handleHold = async () => {
    if (!hasActiveLines) return;
    await onHoldCurrent(label.trim());
    setLabel('');
    pushToast({ kind: 'info', title: 'Bill placed on hold' });
    onClose();
  };

  const handleRecall = async (id: string, payloadJson: string) => {
    const parsed = JSON.parse(payloadJson) as PosDraftSnapshot;
    await onRecallDraft(parsed, id);
    pushToast({ kind: 'success', title: 'Held bill recalled to POS' });
    onClose();
  };

  const handleDelete = async (id: string) => {
    await db.heldBills.delete(id);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Hold / Recall Bills"
      subtitle="Park an active counter bill or resume a previously held draft."
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-4">
        {hasActiveLines && (
          <div className="p-3 rounded-lg bg-surface-container-low border border-slate-200 space-y-2">
            <div className="text-xs font-semibold text-on-surface">Hold Current Draft</div>
            <div className="flex gap-2">
              <Input
                placeholder="Optional note (e.g., Patient gone for ATM)"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
              />
              <Button
                variant="primary"
                icon={<PauseCircle className="w-4 h-4" />}
                onClick={handleHold}
              >
                Hold Bill
              </Button>
            </div>
          </div>
        )}

        <div>
          <div className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-2">
            Held Bills ({heldBills?.length ?? 0})
          </div>
          {!heldBills || heldBills.length === 0 ? (
            <div className="text-sm text-on-surface-variant py-6 text-center border border-dashed border-slate-300 rounded-lg">
              No bills currently on hold.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
              {heldBills.map((hb) => {
                const snap = JSON.parse(hb.payloadJson) as PosDraftSnapshot;
                return (
                  <div
                    key={hb.id}
                    className="p-3 bg-white flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-on-surface truncate">
                        {hb.label || snap.customerName || 'Walk-in Customer'}
                      </div>
                      <div className="text-xs text-on-surface-variant font-mono">
                        {snap.lines.length} items · Held{' '}
                        {new Date(hb.heldAt).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        size="sm"
                        variant="primary"
                        icon={<Play className="w-3.5 h-3.5" />}
                        onClick={() => handleRecall(hb.id, hb.payloadJson)}
                      >
                        Recall
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        icon={<Trash2 className="w-3.5 h-3.5" />}
                        onClick={() => handleDelete(hb.id)}
                        aria-label="Discard held bill"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};
