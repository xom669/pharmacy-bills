import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Pencil,
  Plus,
  Shield,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
} from 'lucide-react';
import type { PharmacySettings, UserRole } from '@medpulse/shared';
import type { AuthSession } from '../../stores/useAuthStore';
import { Button, Input, Modal, StatusBadge } from '../ui';

type ManagedUser = PharmacySettings['users'][number];

interface SecurityUsersPanelProps {
  draft: PharmacySettings;
  authSession: AuthSession | null;
  onPersistSettings: (next: PharmacySettings, toastTitle: string) => Promise<void>;
  onDraftChange: (next: PharmacySettings) => void;
  onSyncSessionCredentials: (patch: {
    userCode?: string;
    email?: string;
    name?: string;
  }) => void;
  onNotifyError: (title: string, description?: string) => void;
}

function createUserIdSlug(): string {
  return `usr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export const SecurityUsersPanel: React.FC<SecurityUsersPanelProps> = ({
  draft,
  authSession,
  onPersistSettings,
  onDraftChange,
  onSyncSessionCredentials,
  onNotifyError,
}) => {
  const isGuest = Boolean(authSession?.isGuest);
  const currentActorRole: UserRole = isGuest
    ? 'CASHIER'
    : (authSession?.role ?? draft.activeUser.role);
  const isOwner = !isGuest && currentActorRole === 'OWNER';

  // Add User modal/form state
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newUserCode, setNewUserCode] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('CASHIER');
  const [newPin, setNewPin] = useState('');
  const [newPinConfirm, setNewPinConfirm] = useState('');
  const [showNewPin, setShowNewPin] = useState(false);

  // Edit User modal state (can edit User ID, Password, Name, Email, Role for any user)
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null);
  const [editName, setEditName] = useState('');
  const [editUserCode, setEditUserCode] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('CASHIER');
  const [editPin, setEditPin] = useState('');
  const [editPinConfirm, setEditPinConfirm] = useState('');
  const [showEditPin, setShowEditPin] = useState(false);
  const [savingUser, setSavingUser] = useState(false);

  const [confirmDeleteUser, setConfirmDeleteUser] = useState<ManagedUser | null>(null);

  const hasDefaultZeroCredentials = draft.users.some(
    (u) => u.isActive && (u.userCode ?? '') === '0000' && u.pin === '0000'
  );

  const openAddModal = () => {
    setNewName('');
    setNewUserCode('');
    setNewEmail('');
    setNewRole('CASHIER');
    setNewPin('');
    setNewPinConfirm('');
    setShowNewPin(false);
    setAddOpen(true);
  };

  const openEditModal = (u: ManagedUser) => {
    setEditingUser(u);
    setEditName(u.name);
    setEditUserCode(u.userCode ?? u.id.toUpperCase());
    setEditEmail(u.email ?? '');
    setEditRole(u.role);
    setEditPin('');
    setEditPinConfirm('');
    setShowEditPin(false);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) {
      onNotifyError('Owner permission required', 'Sign in with an Owner account to add users.');
      return;
    }

    const cleanName = newName.trim();
    const cleanCode = newUserCode.trim().toUpperCase();
    const cleanEmail = newEmail.trim();
    const cleanPin = newPin.trim();
    const cleanConfirm = newPinConfirm.trim();

    if (!cleanName || !cleanCode || !cleanPin) {
      onNotifyError('Missing fields', 'Name, User ID, and Password / PIN are required.');
      return;
    }
    if (cleanPin.length < 4) {
      onNotifyError('Weak password / PIN', 'Use at least 4 characters for the password or PIN.');
      return;
    }
    if (cleanPin !== cleanConfirm) {
      onNotifyError('Password mismatch', 'Password and Confirm Password do not match.');
      return;
    }
    const duplicateCode = draft.users.some(
      (u) =>
        (u.userCode ?? u.id).trim().toLowerCase() === cleanCode.toLowerCase() ||
        u.id.trim().toLowerCase() === cleanCode.toLowerCase()
    );
    if (duplicateCode) {
      onNotifyError('Duplicate User ID', `User ID "${cleanCode}" is already assigned to another user.`);
      return;
    }
    if (cleanEmail) {
      const duplicateEmail = draft.users.some(
        (u) => (u.email ?? '').trim().toLowerCase() === cleanEmail.toLowerCase()
      );
      if (duplicateEmail) {
        onNotifyError('Duplicate Email', `Email "${cleanEmail}" is already used by another user.`);
        return;
      }
    }

    setSavingUser(true);
    try {
      const created: ManagedUser = {
        id: createUserIdSlug(),
        name: cleanName,
        userCode: cleanCode,
        email: cleanEmail,
        role: newRole,
        pin: cleanPin,
        isActive: true,
      };
      const nextDraft: PharmacySettings = {
        ...draft,
        users: [...draft.users, created],
      };
      await onPersistSettings(nextDraft, `User "${cleanName}" (${cleanCode}) added`);
      setAddOpen(false);
    } finally {
      setSavingUser(false);
    }
  };

  const handleSaveUserEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    const isSelf = authSession?.userId === editingUser.id;
    if (!isOwner && !isSelf) {
      onNotifyError(
        'Owner permission required',
        'Only an Owner can edit another operator’s credentials.'
      );
      return;
    }

    const cleanName = editName.trim();
    const cleanCode = editUserCode.trim().toUpperCase();
    const cleanEmail = editEmail.trim();
    const cleanPin = editPin.trim();
    const cleanConfirm = editPinConfirm.trim();

    if (!cleanName || !cleanCode) {
      onNotifyError('Missing fields', 'Display Name and User ID cannot be empty.');
      return;
    }
    if (cleanPin) {
      if (cleanPin.length < 4) {
        onNotifyError('Weak password / PIN', 'Use at least 4 characters for the new password.');
        return;
      }
      if (cleanPin !== cleanConfirm) {
        onNotifyError('Password mismatch', 'New Password and Confirm Password do not match.');
        return;
      }
    }

    const duplicateCode = draft.users.some(
      (u) =>
        u.id !== editingUser.id &&
        ((u.userCode ?? u.id).trim().toLowerCase() === cleanCode.toLowerCase() ||
          u.id.trim().toLowerCase() === cleanCode.toLowerCase())
    );
    if (duplicateCode) {
      onNotifyError('Duplicate User ID', `User ID "${cleanCode}" already belongs to another user.`);
      return;
    }

    if (cleanEmail) {
      const duplicateEmail = draft.users.some(
        (u) =>
          u.id !== editingUser.id &&
          (u.email ?? '').trim().toLowerCase() === cleanEmail.toLowerCase()
      );
      if (duplicateEmail) {
        onNotifyError('Duplicate Email', `Email "${cleanEmail}" already belongs to another user.`);
        return;
      }
    }

    const resolvedRole = isOwner ? editRole : editingUser.role;
    // Prevent demoting the last active OWNER
    const otherActiveOwnerExists = draft.users.some(
      (u) => u.id !== editingUser.id && u.isActive && u.role === 'OWNER'
    );
    if (editingUser.role === 'OWNER' && resolvedRole !== 'OWNER' && !otherActiveOwnerExists) {
      onNotifyError(
        'Cannot change last Owner role',
        'Keep at least one active Owner account in Authentications & Security.'
      );
      return;
    }

    setSavingUser(true);
    try {
      const nextUsers = draft.users.map((u) =>
        u.id === editingUser.id
          ? {
              ...u,
              name: cleanName,
              userCode: cleanCode,
              email: cleanEmail,
              role: resolvedRole,
              pin: cleanPin || u.pin,
            }
          : u
      );

      const nextActiveUser =
        draft.activeUser.id === editingUser.id
          ? { id: editingUser.id, name: cleanName, role: resolvedRole }
          : draft.activeUser;

      const nextDraft: PharmacySettings = {
        ...draft,
        users: nextUsers,
        activeUser: nextActiveUser,
      };

      await onPersistSettings(
        nextDraft,
        `Updated User ID & credentials for "${cleanName}" (${cleanCode})`
      );

      if (isSelf) {
        onSyncSessionCredentials({
          userCode: cleanCode,
          email: cleanEmail,
          name: cleanName,
        });
      }

      setEditingUser(null);
    } finally {
      setSavingUser(false);
    }
  };

  const handleToggleActive = async (target: ManagedUser) => {
    if (!isOwner) return;
    if (authSession?.userId === target.id && target.isActive) {
      onNotifyError('Cannot disable active login', 'Sign in with another Owner before disabling this account.');
      return;
    }
    const otherActiveOwner = draft.users.some(
      (u) => u.id !== target.id && u.isActive && u.role === 'OWNER'
    );
    if (target.isActive && target.role === 'OWNER' && !otherActiveOwner) {
      onNotifyError('Cannot disable last Owner', 'At least one active Owner account is required.');
      return;
    }

    const nextDraft: PharmacySettings = {
      ...draft,
      users: draft.users.map((u) =>
        u.id === target.id ? { ...u, isActive: !u.isActive } : u
      ),
    };
    await onPersistSettings(
      nextDraft,
      `${target.name} ${target.isActive ? 'disabled' : 'enabled'}`
    );
  };

  const handleDeleteUser = async (target: ManagedUser) => {
    if (!isOwner) return;
    if (authSession?.userId === target.id) {
      onNotifyError('Cannot delete current user', 'Sign in with another Owner account to remove this user.');
      return;
    }
    const otherActiveOwner = draft.users.some(
      (u) => u.id !== target.id && u.isActive && u.role === 'OWNER'
    );
    if (target.role === 'OWNER' && !otherActiveOwner) {
      onNotifyError('Cannot remove last Owner', 'At least one active Owner account must remain.');
      return;
    }

    const nextUsers = draft.users.filter((u) => u.id !== target.id);
    const fallbackUser = nextUsers.find((u) => u.isActive) ?? nextUsers[0];
    const nextActiveUser =
      draft.activeUser.id === target.id && fallbackUser
        ? { id: fallbackUser.id, name: fallbackUser.name, role: fallbackUser.role }
        : draft.activeUser;

    const nextDraft: PharmacySettings = {
      ...draft,
      users: nextUsers,
      activeUser: nextActiveUser,
    };
    await onPersistSettings(nextDraft, `Removed operator "${target.name}"`);
    setConfirmDeleteUser(null);
  };

  return (
    <div className="space-y-4">
      {hasDefaultZeroCredentials && (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 bg-status-amber-bg px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-xs text-status-amber-text">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">Default Login Credentials Active (0000 / 0000)</div>
              <p className="mt-0.5">
                For store security, change the default <strong>0000</strong> User ID and Password below, and create separate accounts for cashiers or pharmacists.
              </p>
            </div>
          </div>
          {isOwner && (
            <Button
              size="sm"
              variant="primary"
              icon={<KeyRound className="w-3.5 h-3.5" />}
              onClick={() => {
                const zeroUser = draft.users.find(
                  (u) => (u.userCode ?? '') === '0000' && u.pin === '0000'
                );
                if (zeroUser) openEditModal(zeroUser);
              }}
            >
              Change Default 0000 ID &amp; Password
            </Button>
          )}
        </div>
      )}

      {!isOwner && (
        <div className="rounded-xl border border-slate-200 bg-surface-container-low px-4 py-3 flex items-center gap-2.5 text-xs text-on-surface-variant">
          <Lock className="w-4 h-4 text-primary shrink-0" />
          <span>
            {isGuest
              ? 'You are signed in as Guest. Sign out and sign in with an Owner User ID (default 0000 / 0000) to add users or change User IDs and passwords.'
              : 'You are signed in as a non-Owner operator. You can update your own password, while only Owners can add, disable, or edit other users.'}
          </span>
        </div>
      )}

      {/* Multi-user Authentication & Credentials Management */}
      <div className="elevation-1 rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-on-surface flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-primary" />
              <span>Authorized Users, User IDs &amp; Passwords ({draft.users.length})</span>
            </h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Add staff accounts and manage User IDs, Emails, Roles, and Passwords for multiple operators.
            </p>
          </div>
          {isOwner && (
            <Button
              type="button"
              size="sm"
              variant="primary"
              icon={<UserPlus className="w-4 h-4" />}
              onClick={openAddModal}
            >
              Add User
            </Button>
          )}
        </div>

        <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden bg-white">
          {draft.users.map((u) => {
            const isSignedInUser = authSession?.userId === u.id;
            const isActiveOperator = draft.activeUser.id === u.id;
            const canEditThisUser = isOwner || isSignedInUser;
            const displayUserCode = u.userCode || u.id.toUpperCase();

            return (
              <div
                key={u.id}
                className={`p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                  isSignedInUser || isActiveOperator ? 'bg-[#F0FDFA]' : 'bg-white'
                } ${!u.isActive ? 'opacity-70' : ''}`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-on-surface">{u.name}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[11px] font-bold text-on-surface">
                      User ID: {displayUserCode}
                    </span>
                    <StatusBadge
                      variant={
                        u.role === 'OWNER'
                          ? 'in-stock'
                          : u.role === 'PHARMACIST'
                            ? 'near-expiry'
                            : 'info'
                      }
                      label={u.role}
                    />
                    {isSignedInUser && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[11px] font-semibold">
                        <CheckCircle2 className="w-3 h-3" />
                        Signed In
                      </span>
                    )}
                    {!u.isActive && (
                      <StatusBadge variant="expired" label="Disabled" />
                    )}
                  </div>
                  <div className="text-xs text-on-surface-variant flex flex-wrap items-center gap-3">
                    <span>Email: {u.email?.trim() || 'Not set'}</span>
                    <span>Max Discount: {draft.roleDiscountCapsBps[u.role] / 100}%</span>
                    <span className="font-mono text-[11px]">Password: ••••••</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {u.isActive && !isActiveOperator && (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      icon={<UserCheck className="w-3.5 h-3.5" />}
                      onClick={() =>
                        onDraftChange({
                          ...draft,
                          activeUser: { id: u.id, name: u.name, role: u.role },
                        })
                      }
                    >
                      Set Counter Active
                    </Button>
                  )}

                  {canEditThisUser && (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      icon={<Pencil className="w-3.5 h-3.5" />}
                      onClick={() => openEditModal(u)}
                    >
                      Edit ID &amp; Password
                    </Button>
                  )}

                  {isOwner && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={isSignedInUser && u.isActive}
                      icon={
                        u.isActive ? (
                          <UserX className="w-3.5 h-3.5" />
                        ) : (
                          <UserCheck className="w-3.5 h-3.5" />
                        )
                      }
                      onClick={() => void handleToggleActive(u)}
                    >
                      {u.isActive ? 'Disable' : 'Enable'}
                    </Button>
                  )}

                  {isOwner && draft.users.length > 1 && !isSignedInUser && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      icon={<Trash2 className="w-3.5 h-3.5 text-status-crimson" />}
                      onClick={() => setConfirmDeleteUser(u)}
                    >
                      Remove
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Role Security & Discount Guardrails */}
      <div className="elevation-1 rounded-xl p-4 space-y-3">
        <div>
          <h3 className="text-sm font-bold text-on-surface flex items-center gap-2">
            <Shield className="w-4 h-4 text-primary" />
            <span>Role Discount Caps &amp; Billing Guardrails</span>
          </h3>
          <p className="text-xs text-on-surface-variant mt-0.5">
            Maximum discount percentage an operator can apply on POS bills without Owner override. Click Save Settings to store changes.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {(['OWNER', 'PHARMACIST', 'CASHIER'] as UserRole[]).map((role) => (
            <Input
              key={role}
              label={`${role} Max Discount Cap (%)`}
              type="number"
              min={0}
              max={100}
              disabled={!isOwner}
              value={draft.roleDiscountCapsBps[role] / 100}
              onChange={(e) =>
                onDraftChange({
                  ...draft,
                  roleDiscountCapsBps: {
                    ...draft.roleDiscountCapsBps,
                    [role]: Math.round(Number(e.target.value) * 100),
                  },
                })
              }
            />
          ))}
        </div>
      </div>

      {/* Add User Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add New Operator Account"
        subtitle="Create login credentials (User ID & Password) for a pharmacist, cashier, or co-owner."
      >
        <form onSubmit={handleCreateUser} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Full Name *"
              placeholder="e.g. Priya Verma"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              autoFocus
            />
            <div>
              <label
                htmlFor="add-user-role"
                className="block text-xs font-semibold text-on-surface-variant mb-1"
              >
                Role *
              </label>
              <select
                id="add-user-role"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as UserRole)}
                className="w-full h-10 rounded border border-slate-300 bg-white px-2.5 text-sm"
              >
                <option value="CASHIER">Cashier (POS &amp; Billing)</option>
                <option value="PHARMACIST">Pharmacist (POS, Stock &amp; Schedule-H)</option>
                <option value="OWNER">Owner (Full Admin &amp; Security)</option>
              </select>
            </div>
            <Input
              label="User ID *"
              placeholder="e.g. PHARM01 or 1001"
              value={newUserCode}
              onChange={(e) => setNewUserCode(e.target.value.toUpperCase())}
              className="font-mono uppercase"
            />
            <Input
              label="Email (Optional)"
              type="email"
              placeholder="staff@pharmacy.in"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
            />
            <Input
              label="Password / PIN *"
              type={showNewPin ? 'text' : 'password'}
              placeholder="At least 4 characters"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              className="font-mono"
              rightAdornment={
                <button
                  type="button"
                  onClick={() => setShowNewPin((v) => !v)}
                  className="text-on-surface-variant hover:text-on-surface p-1"
                  aria-label={showNewPin ? 'Hide password' : 'Show password'}
                >
                  {showNewPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              }
            />
            <Input
              label="Confirm Password / PIN *"
              type={showNewPin ? 'text' : 'password'}
              placeholder="Re-enter password"
              value={newPinConfirm}
              onChange={(e) => setNewPinConfirm(e.target.value)}
              className="font-mono"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <Button type="button" variant="secondary" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={savingUser}
              icon={<Plus className="w-4 h-4" />}
            >
              {savingUser ? 'Creating…' : 'Create User'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit User Credentials Modal */}
      <Modal
        open={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title={`Edit Credentials — ${editingUser?.name ?? ''}`}
        subtitle="Update User ID, Email, Role, or set a new Password / PIN."
      >
        <form onSubmit={handleSaveUserEdit} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Display Name *"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              autoFocus
            />
            <div>
              <label
                htmlFor="edit-user-role"
                className="block text-xs font-semibold text-on-surface-variant mb-1"
              >
                Role
              </label>
              <select
                id="edit-user-role"
                value={editRole}
                disabled={!isOwner}
                onChange={(e) => setEditRole(e.target.value as UserRole)}
                className="w-full h-10 rounded border border-slate-300 bg-white px-2.5 text-sm disabled:opacity-60"
              >
                <option value="CASHIER">Cashier</option>
                <option value="PHARMACIST">Pharmacist</option>
                <option value="OWNER">Owner</option>
              </select>
            </div>
            <Input
              label="User ID *"
              value={editUserCode}
              onChange={(e) => setEditUserCode(e.target.value.toUpperCase())}
              className="font-mono uppercase"
            />
            <Input
              label="Email (Optional)"
              type="email"
              value={editEmail}
              onChange={(e) => setEditEmail(e.target.value)}
            />
            <Input
              label="New Password / PIN (leave blank to keep current)"
              type={showEditPin ? 'text' : 'password'}
              placeholder="Enter new password or PIN"
              value={editPin}
              onChange={(e) => setEditPin(e.target.value)}
              className="font-mono"
              rightAdornment={
                <button
                  type="button"
                  onClick={() => setShowEditPin((v) => !v)}
                  className="text-on-surface-variant hover:text-on-surface p-1"
                  aria-label={showEditPin ? 'Hide new password' : 'Show new password'}
                >
                  {showEditPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              }
            />
            <Input
              label="Confirm New Password / PIN"
              type={showEditPin ? 'text' : 'password'}
              placeholder="Confirm new password"
              value={editPinConfirm}
              onChange={(e) => setEditPinConfirm(e.target.value)}
              className="font-mono"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <Button type="button" variant="secondary" onClick={() => setEditingUser(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={savingUser}>
              {savingUser ? 'Saving…' : 'Save User Credentials'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete User Confirmation Modal */}
      <Modal
        open={Boolean(confirmDeleteUser)}
        onClose={() => setConfirmDeleteUser(null)}
        title="Remove User Account?"
        subtitle={`Remove "${confirmDeleteUser?.name ?? ''}" (${confirmDeleteUser?.userCode ?? ''}) from authorized operators?`}
      >
        <div className="space-y-4 text-xs text-on-surface-variant">
          <p>
            Past invoices created by this operator remain untouched in your sales history. They will no longer be able to sign in with these credentials.
          </p>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setConfirmDeleteUser(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={() => confirmDeleteUser && void handleDeleteUser(confirmDeleteUser)}
            >
              Remove User
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
