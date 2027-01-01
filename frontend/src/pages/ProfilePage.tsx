import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { KeyRound, LogOut, ShieldCheck, User } from 'lucide-react';
import { ErrorBanner } from '../components/ErrorBanner';
import { PageLoader } from '../components/LoadingSkeleton';
import { useAuth } from '../context/AuthContext';
import { api, ApiClientError } from '../lib/api';

export function ProfilePage() {
  const { user, loading, clearSession, setAuthenticatedUser } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMessage, setPwMessage] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);

  const [loggingOutAll, setLoggingOutAll] = useState(false);
  const [logoutAllError, setLogoutAllError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName);
      setPhone(user.phone ?? '');
    }
  }, [user]);

  if (loading) {
    return <PageLoader label="Loading profile" />;
  }

  if (!user) {
    return (
      <div className="subpage-shell editorial-container">
        <div className="mx-auto max-w-lg rounded-[22px] border border-limestone bg-chalk p-8 text-center shadow-card">
          <h1 className="font-serif text-4xl text-ocean">Sign In Required</h1>
          <p className="mt-3 text-sm text-slateink">
            Sign in to manage your profile details, password, and active sessions.
          </p>
          <Link to="/login?next=/profile" className="btn-primary mt-6">
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileMessage(null);
    const trimmedName = fullName.trim();
    if (trimmedName.length < 2) {
      setProfileError('Full name must be at least 2 characters.');
      return;
    }
    setProfileSaving(true);
    try {
      const res = await api.updateProfile({
        fullName: trimmedName,
        phone: phone.trim() || null,
      });
      setAuthenticatedUser(res.data);
      setProfileMessage('Profile details updated.');
    } catch (err) {
      setProfileError(
        err instanceof ApiClientError ? err.message : 'Unable to update profile.',
      );
    } finally {
      setProfileSaving(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwError(null);
    setPwMessage(null);
    if (!currentPassword) {
      setPwError('Current password is required.');
      return;
    }
    if (newPassword.length < 8) {
      setPwError('New password must be at least 8 characters.');
      return;
    }
    if (new TextEncoder().encode(newPassword).length > 72) {
      setPwError('New password must be 72 UTF-8 bytes or fewer.');
      return;
    }
    if (newPassword === currentPassword) {
      setPwError('New password must be different from your current password.');
      return;
    }
    setPwSaving(true);
    try {
      await api.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setPwMessage('Password updated and all other active sessions were revoked.');
    } catch (err) {
      setPwError(
        err instanceof ApiClientError ? err.message : 'Unable to change password.',
      );
    } finally {
      setPwSaving(false);
    }
  };

  const handleLogoutAll = async () => {
    setLogoutAllError(null);
    setLoggingOutAll(true);
    try {
      await api.logoutAll();
      clearSession();
      navigate('/');
    } catch (err) {
      setLogoutAllError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to revoke active sessions right now.',
      );
    } finally {
      setLoggingOutAll(false);
    }
  };

  return (
    <div className="subpage-shell editorial-container">
      <div className="mx-auto max-w-3xl space-y-8">
        <header className="border-b border-limestone pb-6">
          <p className="editorial-eyebrow">Account Settings</p>
          <h1 className="mt-2 font-serif text-4xl text-ocean sm:text-5xl">
            {user.fullName}
          </h1>
          <p className="mt-2 text-sm text-slateink">
            {user.email} &middot; Role: <span className="uppercase">{user.role}</span>
          </p>
        </header>

        {/* Profile Form */}
        <section className="rounded-[22px] border border-limestone bg-chalk p-6 shadow-card sm:p-8">
          <div className="flex items-center gap-2.5">
            <User className="h-4 w-4 text-terracotta" aria-hidden="true" />
            <h2 className="font-serif text-3xl text-ocean">Guest Profile</h2>
          </div>

          {profileError && <ErrorBanner className="mt-4" title="Update failed" message={profileError} />}
          {profileMessage && (
            <p role="status" className="mt-4 border-l-2 border-confirmed-ink bg-confirmed-bg px-4 py-2.5 text-xs text-confirmed-ink">
              {profileMessage}
            </p>
          )}

          <form noValidate onSubmit={(e) => void handleSaveProfile(e)} className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div>
              <label htmlFor="profile-name" className="editorial-label">
                Full Name
              </label>
              <input
                id="profile-name"
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  setProfileMessage(null);
                  setProfileError(null);
                }}
                className="editorial-input-underline"
              />
            </div>

            <div>
              <label htmlFor="profile-phone" className="editorial-label">
                Phone Number (Optional)
              </label>
              <input
                id="profile-phone"
                type="tel"
                maxLength={40}
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setProfileMessage(null);
                  setProfileError(null);
                }}
                placeholder="+41 22 555 0100"
                className="editorial-input-underline"
              />
            </div>

            <div className="sm:col-span-2 flex justify-end">
              <button type="submit" disabled={profileSaving} className="btn-primary px-6 py-2.5">
                {profileSaving ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          </form>
        </section>

        {/* Password Form */}
        <section className="rounded-[22px] border border-limestone bg-chalk p-6 shadow-card sm:p-8">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-4 w-4 text-terracotta" aria-hidden="true" />
            <h2 className="font-serif text-3xl text-ocean">Change Password</h2>
          </div>

          {pwError && <ErrorBanner className="mt-4" title="Password update failed" message={pwError} />}
          {pwMessage && (
            <p role="status" className="mt-4 border-l-2 border-confirmed-ink bg-confirmed-bg px-4 py-2.5 text-xs text-confirmed-ink">
              {pwMessage}
            </p>
          )}

          <form noValidate onSubmit={(e) => void handleChangePassword(e)} className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div>
              <label htmlFor="pw-current" className="editorial-label">
                Current Password
              </label>
              <input
                id="pw-current"
                type="password"
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => {
                  setCurrentPassword(e.target.value);
                  setPwMessage(null);
                  setPwError(null);
                }}
                className="editorial-input-underline"
              />
            </div>
            <div>
              <label htmlFor="pw-new" className="editorial-label">
                New Password
              </label>
              <input
                id="pw-new"
                type="password"
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  setPwMessage(null);
                  setPwError(null);
                }}
                className="editorial-input-underline"
              />
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <button type="submit" disabled={pwSaving} className="btn-secondary px-6 py-2.5">
                {pwSaving ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        </section>

        {/* Session Security */}
        <section className="space-y-4 rounded-[22px] border border-limestone bg-mist/60 p-6 shadow-card">
          {logoutAllError && (
            <ErrorBanner title="Could not revoke sessions" message={logoutAllError} />
          )}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-ocean" aria-hidden="true" />
              <div>
                <h2 className="font-serif text-2xl text-ocean">Active Sessions</h2>
                <p className="mt-1 text-xs text-slateink">
                  Revoke all refresh sessions across every device and browser immediately.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleLogoutAll()}
              disabled={loggingOutAll}
              className="btn-danger shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              {loggingOutAll ? 'Revoking...' : 'Sign Out All Devices'}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
