import React, { useState } from 'react';
import { Button, Input, Modal } from '../../components/ui';

interface CustomChargeModalProps {
  open: boolean;
  onClose: () => void;
  gstSlabsBps: number[];
  onAdd: (name: string, amountPaise: number, gstRateBps: number) => void;
}

export const CustomChargeModal: React.FC<CustomChargeModalProps> = ({
  open,
  onClose,
  gstSlabsBps,
  onAdd,
}) => {
  const [name, setName] = useState('Home Delivery Charge');
  const [amountRupees, setAmountRupees] = useState('30');
  const [gstBps, setGstBps] = useState(0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(amountRupees);
    if (!name.trim() || Number.isNaN(val) || val <= 0) return;
    onAdd(name.trim(), Math.round(val * 100), gstBps);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add Custom Charge"
      subtitle="Non-inventory service line (e.g., delivery, cold-pack, dressing)"
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <Input
          label="Charge Description"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Amount (₹, incl. GST)"
            type="number"
            step="0.01"
            min="1"
            value={amountRupees}
            onChange={(e) => setAmountRupees(e.target.value)}
          />
          <div>
            <label className="block text-xs font-semibold text-on-surface-variant mb-1">
              GST Slab
            </label>
            <select
              value={gstBps}
              onChange={(e) => setGstBps(Number(e.target.value))}
              className="w-full h-10 rounded border border-slate-300 bg-white px-2.5 text-sm"
            >
              {gstSlabsBps.map((b) => (
                <option key={b} value={b}>
                  {b / 100}%
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            Add Line
          </Button>
        </div>
      </form>
    </Modal>
  );
};
