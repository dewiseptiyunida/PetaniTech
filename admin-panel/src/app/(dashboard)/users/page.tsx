'use client';
import { useEffect, useState } from 'react';
import api, { resolveAssetUrl } from '@/lib/api';
import { useDialog } from '@/components/DialogProvider';

interface User {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  location?: string;
  avatar?: string;
  role: string;
  status: string;
  created_at: string;
}

export default function UsersPage() {
  const { showAlert, showConfirm } = useDialog();
  const [users, setUsers] = useState<User[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  const fetchUsers = async () => {
    try {
      const response = await api.get('/users/');
      const raw = response.data;
      const list = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.data)
          ? raw.data
          : Array.isArray(raw?.value)
            ? raw.value
            : [];
      setUsers(list);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Gagal mengambil data pengguna. Pastikan Anda sudah login.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleChangeRole = async (user: User, nextRole: string) => {
    const currentRole = (user.role || 'user').toLowerCase();
    if (nextRole === currentRole) return;
    const ok = await showConfirm(`Ubah role "${user.first_name || user.email}" menjadi "${nextRole}"?`, {
      title: 'Ubah Role Pengguna',
      confirmText: 'Ya, Ubah Role',
    });
    if (!ok) return;

    setBusyUserId(user.id);
    try {
      await api.put(`/admin/users/${user.id}/role`, { role: nextRole });
      await fetchUsers();
      if (selectedUser?.id === user.id) {
        setSelectedUser({ ...user, role: nextRole });
      }
    } catch (err: any) {
      void showAlert(err.response?.data?.error || 'Gagal mengubah role pengguna.', {
        title: 'Gagal',
        variant: 'danger',
      });
    } finally {
      setBusyUserId(null);
    }
  };

  const handleToggleStatus = async (user: User) => {
    const currentlySuspended = (user.status || '').toLowerCase() === 'suspended';
    const nextStatus = currentlySuspended ? 'active' : 'suspended';
    const label = currentlySuspended ? 'Aktifkan kembali' : 'Blokir / Suspend';
    const ok = await showConfirm(`${label} akun "${user.first_name || user.email}"?`, {
      title: `${label} Akun`,
      confirmText: 'Ya, Lanjutkan',
      variant: currentlySuspended ? 'info' : 'danger',
    });
    if (!ok) return;

    setBusyUserId(user.id);
    try {
      await api.put(`/admin/users/${user.id}/status`, { status: nextStatus });
      await fetchUsers();
      if (selectedUser?.id === user.id) {
        setSelectedUser({ ...user, status: nextStatus });
      }
    } catch (err: any) {
      void showAlert(err.response?.data?.error || 'Gagal mengubah status pengguna.', {
        title: 'Gagal',
        variant: 'danger',
      });
    } finally {
      setBusyUserId(null);
    }
  };

  const handleDeleteUser = async (user: User) => {
    const ok = await showConfirm(
      `Hapus permanen akun "${user.first_name || user.email}"? Tindakan ini tidak dapat dibatalkan.`,
      {
        title: 'Hapus Akun Pengguna',
        confirmText: 'Hapus Permanen',
        variant: 'danger',
      }
    );
    if (!ok) return;

    setBusyUserId(user.id);
    try {
      await api.delete(`/admin/users/${user.id}`);
      if (selectedUser?.id === user.id) {
        setSelectedUser(null);
      }
      await fetchUsers();
    } catch (err: any) {
      void showAlert(err.response?.data?.error || 'Gagal menghapus akun pengguna.', {
        title: 'Gagal Menghapus',
        variant: 'danger',
      });
    } finally {
      setBusyUserId(null);
    }
  };

  const getAvatarUrl = (avatar?: string) => resolveAssetUrl(avatar);

  const getInitials = (user: User) => {
    const f = (user.first_name || '').trim();
    const l = (user.last_name || '').trim();
    const joined = `${f ? f[0] : ''}${l ? l[0] : ''}`.toUpperCase();
    if (joined) return joined;
    const emailChar = (user.email || '').trim()[0];
    return emailChar ? emailChar.toUpperCase() : 'PT';
  };

  const safeUsers = Array.isArray(users) ? users : [];
  const filteredUsers = safeUsers.filter((u) => {
    const fullName = `${u.first_name || ''} ${u.last_name || ''}`.toLowerCase();
    const email = (u.email || '').toLowerCase();
    const phone = (u.phone || '').toLowerCase();
    const location = (u.location || '').toLowerCase();
    const query = searchQuery.toLowerCase();
    return (
      fullName.includes(query) ||
      email.includes(query) ||
      phone.includes(query) ||
      location.includes(query)
    );
  });

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#183326] tracking-tight">Daftar Pengguna</h1>
          <p className="text-xs text-[#64746A] mt-1">
            Data petani dan pengelola ekosistem PetaniTech
          </p>
        </div>
        <div className="flex items-center gap-3">
          {/* View Toggle */}
          <div className="flex items-center bg-[#F2FBF5] p-1 rounded-xl">
            <button
              onClick={() => setViewMode('cards')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${viewMode === 'cards'
                  ? 'bg-white text-[#183326] shadow-2xs'
                  : 'text-[#64746A] hover:text-[#183326]'
                }`}
              title="Tampilan Kartu"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.65} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
              </svg>
              <span>Kartu</span>
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${viewMode === 'table'
                  ? 'bg-white text-[#183326] shadow-2xs'
                  : 'text-[#64746A] hover:text-[#183326]'
                }`}
              title="Tampilan Tabel Data"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.65} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
              </svg>
              <span>Tabel</span>
            </button>
          </div>

          <span className="text-xs font-semibold px-3.5 py-1.5 rounded-full bg-[#EAF4EE] text-[#31572C]">
            Total: {users.length} Akun
          </span>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-[#FBF0F0] text-[#9E4747] rounded-2xl border border-[#F3D8D8] text-sm font-medium flex items-center gap-3">
          <svg className="w-5 h-5 text-[#B85C5C] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.65} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>{error}</span>
        </div>
      )}

      {/* Search Bar */}
      <div className="bg-white px-4 py-3 rounded-2xl border border-[#DDE8E0] shadow-[0_2px_10px_rgba(31,53,39,0.03)] flex items-center gap-3">
        <div className="text-[#629D70]">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.65} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Cari berdasarkan nama, email, no. handphone, atau wilayah..."
          className="w-full text-sm text-[#183326] bg-transparent outline-none placeholder-[#A3B4A5]"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery('')}
            className="text-xs text-[#367B5C] hover:text-[#183326] px-2.5 py-1 rounded-lg bg-[#F2F7F3] font-medium"
          >
            Reset
          </button>
        )}
      </div>

      {/* Loading State */}
      {isLoading ? (
        <div className="bg-white rounded-3xl p-16 text-center border border-[#DDE8E0]">
          <div className="flex flex-col items-center justify-center space-y-3">
            <div className="w-7 h-7 border-2 border-[#40916C] border-t-transparent rounded-full animate-spin"></div>
            <span className="text-xs font-medium text-[#64746A]">Memuat data pengguna PetaniTech...</span>
          </div>
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="bg-white rounded-3xl p-16 text-center border border-[#DDE8E0]">
          <div className="w-14 h-14 rounded-2xl bg-[#F2FBF5] text-[#689A78] flex items-center justify-center mx-auto mb-3">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
          </div>
          <p className="text-sm font-semibold text-[#183326]">Tidak ada data pengguna yang sesuai.</p>
          <p className="text-xs text-[#7E9180] mt-1">Coba gunakan kata kunci pencarian yang lain.</p>
        </div>
      ) : viewMode === 'cards' ? (
        /* ── TAMPILAN KARTU PENGGUNA ── */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredUsers.map((user) => {
            const initials = getInitials(user);
            const isAdmin = user.role?.toLowerCase() === 'admin';
            const isSuspended = (user.status || '').toLowerCase() === 'suspended';
            const isActive = !isSuspended;
            const avatarUrl = getAvatarUrl(user.avatar);

            return (
              <div
                key={user.id}
                className="bg-white rounded-3xl border border-[#DDE8E0] shadow-[0_2px_14px_rgba(31,53,39,0.03)] hover:shadow-[0_8px_24px_rgba(31,53,39,0.06)] transition-shadow overflow-hidden flex flex-col justify-between"
              >
                <div>
                  {/* Soft Tinted Profile Header */}
                  <div className="bg-[#F2FBF5] px-6 py-6 text-center border-b border-[#DDE8E0]">
                    <div className="relative inline-block mx-auto mb-3">
                      <div className="w-18 h-18 rounded-full bg-white p-1 shadow-2xs ring-1 ring-[#DDE8E0] overflow-hidden flex items-center justify-center">
                        {avatarUrl ? (
                          <img
                            src={avatarUrl}
                            alt={`${user.first_name} ${user.last_name}`}
                            className="w-full h-full object-cover rounded-full"
                            onError={(e) => {
                              (e.target as HTMLImageElement).style.display = 'none';
                              (e.target as HTMLImageElement).nextElementSibling?.classList.remove('hidden');
                            }}
                          />
                        ) : null}
                        <div
                          className={`w-full h-full rounded-full flex items-center justify-center font-bold text-base ${avatarUrl ? 'hidden' : ''
                            } ${isAdmin ? 'bg-[#40916C] text-white' : 'bg-[#EAF4EE] text-[#31572C]'}`}
                        >
                          {initials || 'PT'}
                        </div>
                      </div>
                    </div>

                    <h3 className="font-bold text-base text-[#183326] truncate px-2">
                      {user.first_name || user.last_name
                        ? `${user.first_name} ${user.last_name}`.trim()
                        : user.email || 'Pengguna Petani'}
                    </h3>

                    <div className="mt-2 flex items-center justify-center gap-2">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${isAdmin
                            ? 'bg-[#D1F5E8] text-[#31572C]'
                            : 'bg-white text-[#367B5C] border border-[#DDE8E0]'
                          }`}
                      >
                        {user.role || 'petani'}
                      </span>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${isActive
                            ? 'bg-[#EAF4EE] text-[#31572C]'
                            : 'bg-[#FBF0F0] text-[#9E4747]'
                          }`}
                      >
                        {isActive ? 'Active' : 'Suspended'}
                      </span>
                    </div>
                  </div>

                  {/* Clean Flat Info Rows (No stacked inner boxes) */}
                  <div className="px-5 py-2 divide-y divide-[#F2FBF5]">
                    <div className="flex items-center gap-3 py-3 text-xs">
                      <svg className="w-4 h-4 text-[#629D70] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] text-[#7E9180] font-medium">Email</p>
                        <p className="font-medium text-[#183326] truncate">{user.email || '-'}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 py-3 text-xs">
                      <svg className="w-4 h-4 text-[#629D70] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
                      </svg>
                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] text-[#7E9180] font-medium">No. Handphone</p>
                        <p className="font-medium text-[#183326] truncate">{user.phone || 'Belum diisi'}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 py-3 text-xs">
                      <svg className="w-4 h-4 text-[#629D70] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] text-[#7E9180] font-medium">Wilayah / Alamat</p>
                        <p className="font-medium text-[#183326] truncate">{user.location || 'Indonesia'}</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer with Role/Status Controls and Detail */}
                <div className="px-5 py-3.5 bg-[#F9FCFA] border-t border-[#DDE8E0] space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <select
                      value={(user.role || 'user').toLowerCase()}
                      disabled={busyUserId === user.id}
                      onChange={(e) => handleChangeRole(user, e.target.value)}
                      aria-label={`Ubah role ${user.first_name || user.email}`}
                      className="px-2.5 py-1 bg-white border border-[#DDE8E0] rounded-lg text-[11px] font-semibold text-[#183326] focus:outline-none focus:ring-2 focus:ring-[#40916C]/20"
                    >
                      <option value="user">Role: user</option>
                      <option value="seller">Role: seller</option>
                      <option value="admin">Role: admin</option>
                    </select>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleToggleStatus(user)}
                        disabled={busyUserId === user.id}
                        className={`px-2.5 py-1 rounded-lg font-semibold text-[11px] transition-colors disabled:opacity-50 ${isActive
                            ? 'bg-[#FBF3E4] hover:bg-[#F5E6CA] text-[#8D6529]'
                            : 'bg-[#EAF4EE] hover:bg-[#EAF4EE] text-[#31572C]'
                          }`}
                      >
                        {isActive ? 'Blokir' : 'Aktifkan'}
                      </button>
                      <button
                        onClick={() => handleDeleteUser(user)}
                        disabled={busyUserId === user.id}
                        className="px-2.5 py-1 bg-[#FBF0F0] hover:bg-[#F7E2E2] text-[#9E4747] rounded-lg font-semibold text-[11px] transition-colors disabled:opacity-50"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[#7E9180] text-[11px]">
                      Bergabung: {user.created_at ? new Date(user.created_at).toLocaleDateString('id-ID', { month: 'short', year: 'numeric' }) : '-'}
                    </span>
                    <button
                      onClick={() => setSelectedUser(user)}
                      className="px-3 py-1 bg-white hover:bg-[#EAF4EE] text-[#31572C] border border-[#DDE8E0] rounded-lg font-semibold text-[11px] transition-colors"
                    >
                      Detail Profil
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* ── TAMPILAN TABEL PENGGUNA ── */
        <div className="bg-white rounded-3xl shadow-[0_2px_14px_rgba(31,53,39,0.03)] border border-[#DDE8E0] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F2FBF5] border-b border-[#DDE8E0] text-[#367B5C] text-xs font-semibold uppercase tracking-wider">
                  <th className="p-4">Pengguna</th>
                  <th className="p-4">Email</th>
                  <th className="p-4">No. Handphone</th>
                  <th className="p-4">Wilayah / Alamat</th>
                  <th className="p-4">Role</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Tanggal Bergabung</th>
                  <th className="p-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2FBF5]">
                {filteredUsers.map((user) => {
                  const initials = getInitials(user);
                  const isAdmin = user.role?.toLowerCase() === 'admin';
                  const isSuspended = (user.status || '').toLowerCase() === 'suspended';
                  const isActive = !isSuspended;
                  const avatarUrl = getAvatarUrl(user.avatar);

                  return (
                    <tr key={user.id} className="hover:bg-[#F2FBF5] transition-colors">
                      {/* Avatar & Nama Pengguna */}
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full border border-[#DDE8E0] bg-[#EAF4EE] overflow-hidden flex items-center justify-center shrink-0">
                            {avatarUrl ? (
                              <img
                                src={avatarUrl}
                                alt={user.first_name}
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).style.display = 'none';
                                  (e.target as HTMLImageElement).nextElementSibling?.classList.remove('hidden');
                                }}
                              />
                            ) : null}
                            <div
                              className={`w-full h-full flex items-center justify-center font-semibold text-xs ${avatarUrl ? 'hidden' : ''
                                } ${isAdmin ? 'bg-[#40916C] text-white' : 'bg-[#EAF4EE] text-[#31572C]'}`}
                            >
                              {initials || 'PT'}
                            </div>
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-[#183326]">
                              {user.first_name} {user.last_name}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Email */}
                      <td className="p-4 text-xs font-medium text-[#64746A]">
                        {user.email}
                      </td>

                      {/* No. Handphone */}
                      <td className="p-4 text-xs font-medium text-[#183326]">
                        {user.phone ? (
                          <span>{user.phone}</span>
                        ) : (
                          <span className="text-[#7E9180] italic">Belum diisi</span>
                        )}
                      </td>

                      {/* Wilayah / Alamat */}
                      <td className="p-4 text-xs text-[#64746A] min-w-[180px]">
                        {user.location ? (
                          <span className="leading-relaxed whitespace-normal block">
                            {user.location}
                          </span>
                        ) : (
                          <span className="text-[#7E9180] italic">Indonesia</span>
                        )}
                      </td>

                      {/* Role */}
                      <td className="p-4">
                        <select
                          value={(user.role || 'user').toLowerCase()}
                          disabled={busyUserId === user.id}
                          onChange={(e) => handleChangeRole(user, e.target.value)}
                          aria-label={`Ubah role ${user.first_name || user.email}`}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold border border-[#DDE8E0] focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 ${isAdmin
                              ? 'bg-[#D1F5E8] text-[#31572C]'
                              : 'bg-[#FAF9F6] text-[#367B5C]'
                            }`}
                        >
                          <option value="user">user</option>
                          <option value="seller">seller</option>
                          <option value="admin">admin</option>
                        </select>
                      </td>

                      {/* Status */}
                      <td className="p-4">
                        <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${isActive
                            ? 'bg-[#EAF4EE] text-[#31572C]'
                            : 'bg-[#FBF0F0] text-[#9E4747]'
                          }`}>
                          {isActive ? 'Active' : 'Suspended'}
                        </span>
                      </td>

                      {/* Tanggal Bergabung */}
                      <td className="p-4 text-xs text-[#64746A]">
                        {user.created_at ? new Date(user.created_at).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric'
                        }) : '-'}
                      </td>

                      {/* Aksi */}
                      <td className="p-4 text-center whitespace-nowrap space-x-1.5">
                        <button
                          onClick={() => handleToggleStatus(user)}
                          disabled={busyUserId === user.id}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 ${isActive
                              ? 'bg-[#FBF3E4] hover:bg-[#F5E6CA] text-[#8D6529]'
                              : 'bg-[#EAF4EE] hover:bg-[#EAF4EE] text-[#31572C]'
                            }`}
                        >
                          {isActive ? 'Blokir' : 'Aktifkan'}
                        </button>
                        <button
                          onClick={() => handleDeleteUser(user)}
                          disabled={busyUserId === user.id}
                          className="px-2.5 py-1.5 bg-[#FBF0F0] hover:bg-[#F7E2E2] text-[#9E4747] rounded-lg text-xs font-semibold transition-colors disabled:opacity-50"
                        >
                          Hapus
                        </button>
                        <button
                          onClick={() => setSelectedUser(user)}
                          className="px-2.5 py-1.5 bg-[#F2FBF5] hover:bg-[#DDE8E0] text-[#31572C] rounded-lg text-xs font-semibold transition-colors"
                        >
                          Detail
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── MODAL DETAIL PROFIL PENGGUNA ── */}
      {selectedUser && (
        <div className="fixed inset-0 bg-[#183326]/35 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full overflow-hidden shadow-xl border border-[#DDE8E0] animate-in fade-in zoom-in-95 duration-200">
            {/* Soft Header Profil */}
            <div className="bg-[#F2FBF5] px-6 py-6 text-center border-b border-[#DDE8E0] relative">
              <button
                onClick={() => setSelectedUser(null)}
                className="absolute top-3.5 right-3.5 w-7 h-7 rounded-full bg-white hover:bg-[#EAF4EE] text-[#64746A] flex items-center justify-center text-sm border border-[#DDE8E0]"
              >
                ✕
              </button>

              <div className="w-20 h-20 rounded-full bg-white p-1 mx-auto mb-3 shadow-2xs ring-1 ring-[#DDE8E0] flex items-center justify-center overflow-hidden">
                {getAvatarUrl(selectedUser.avatar) ? (
                  <img
                    src={getAvatarUrl(selectedUser.avatar)}
                    alt={selectedUser.first_name}
                    className="w-full h-full object-cover rounded-full"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src =
                        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100';
                    }}
                  />
                ) : (
                  <div className="w-full h-full rounded-full bg-[#EAF4EE] text-[#31572C] font-bold text-xl flex items-center justify-center">
                    {getInitials(selectedUser)}
                  </div>
                )}
              </div>

              <h3 className="font-bold text-lg text-[#183326]">
                {selectedUser.first_name} {selectedUser.last_name}
              </h3>
              <p className="text-xs text-[#64746A] mt-0.5">{selectedUser.email}</p>

              <div className="mt-3 inline-flex items-center px-3 py-1 rounded-full bg-white text-xs font-semibold text-[#31572C] border border-[#DDE8E0]">
                {selectedUser.role || 'user'} · {selectedUser.status || 'active'}
              </div>
            </div>

            {/* Clean Flat Info Rows */}
            <div className="p-6">
              <h4 className="text-[11px] font-bold text-[#64746A] uppercase tracking-wider mb-2">
                Informasi Pengguna
              </h4>

              <div className="divide-y divide-[#F2FBF5]">
                <div className="py-3 flex items-center gap-3">
                  <svg className="w-4 h-4 text-[#629D70] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                  <div>
                    <p className="text-[10px] text-[#7E9180] font-medium">Email Terdaftar</p>
                    <p className="text-xs font-semibold text-[#183326]">{selectedUser.email}</p>
                  </div>
                </div>

                <div className="py-3 flex items-center gap-3">
                  <svg className="w-4 h-4 text-[#629D70] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
                  </svg>
                  <div>
                    <p className="text-[10px] text-[#7E9180] font-medium">Nomor Handphone</p>
                    <p className="text-xs font-semibold text-[#183326]">{selectedUser.phone || 'Belum diisi'}</p>
                  </div>
                </div>

                <div className="py-3 flex items-center gap-3">
                  <svg className="w-4 h-4 text-[#629D70] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  <div>
                    <p className="text-[10px] text-[#7E9180] font-medium">Wilayah / Alamat</p>
                    <p className="text-xs font-semibold text-[#183326]">{selectedUser.location || 'Indonesia'}</p>
                  </div>
                </div>

                <div className="py-3 flex items-center gap-3">
                  <svg className="w-4 h-4 text-[#629D70] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <div>
                    <p className="text-[10px] text-[#7E9180] font-medium">Tanggal Bergabung</p>
                    <p className="text-xs font-semibold text-[#183326]">
                      {selectedUser.created_at ? new Date(selectedUser.created_at).toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric'
                      }) : '-'}
                    </p>
                  </div>
                </div>
              </div>

              <button
                onClick={() => setSelectedUser(null)}
                className="w-full mt-4 py-2.5 bg-[#40916C] hover:bg-[#367B5C] text-white font-semibold text-xs rounded-xl transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
