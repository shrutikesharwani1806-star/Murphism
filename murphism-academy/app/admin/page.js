'use client';

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { 
  Search, Trash2, Clock, CheckCircle, User, Mail, Phone, 
  BookOpen, MessageSquare, LogOut, RefreshCw, Home, ChevronLeft, ChevronRight
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import BookLoader from '@/components/BookLoader';

const PAGE_SIZE = 25;

export default function AdminDashboard() {
  const router = useRouter();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authChecking, setAuthChecking] = useState(true);

  const [enrollments, setEnrollments] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('enrollments'); // 'enrollments' | 'contacts' | 'users'
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [courseFilter, setCourseFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [isMobileView, setIsMobileView] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null); // { id, type, name }
  const abortRef = useRef(null);

  useEffect(() => {
    const checkViewport = () => setIsMobileView(window.innerWidth < 768);
    checkViewport();
    window.addEventListener('resize', checkViewport, { passive: true });
    return () => window.removeEventListener('resize', checkViewport);
  }, []);

  const fetchData = useCallback(async () => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    try {
      const [resEnq, resUsers] = await Promise.all([
        fetch('/api/admin/enquiries', { signal: controller.signal }),
        fetch('/api/admin/users', { signal: controller.signal }),
      ]);
      const [data, dataUsers] = await Promise.all([resEnq.json(), resUsers.json()]);
      if (data.success) {
        setEnrollments(data.enrollments || []);
        setContacts(data.contacts || []);
      }
      if (dataUsers.success) {
        setUsers(dataUsers.users || []);
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.error('Error fetching data:', err);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  // Securely verify admin session on mount
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/auth/me', { signal: controller.signal })
      .then(r => r.json())
      .then(data => {
        if (data.success && data.user && data.user.isAdmin) {
          setIsAuthenticated(true);
          setAuthChecking(false);
          fetchData();
        } else {
          router.push('/');
        }
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          router.push('/');
        }
      });

    return () => {
      controller.abort();
      if (abortRef.current) abortRef.current.abort();
    };
  }, [fetchData, router]);

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    try {
      localStorage.removeItem('murphism_user');
    } catch {}
    setIsAuthenticated(false);
    setEnrollments([]);
    setContacts([]);
    setUsers([]);
    router.push('/');
  };

  const handleStatusChange = async (id, type, newStatus) => {
    try {
      const res = await fetch('/api/admin/enquiries', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, type, status: newStatus }),
      });
      const data = await res.json();
      if (data.success) {
        if (type === 'enrollment') {
          setEnrollments(prev => prev.map(item => item._id === id ? { ...item, status: newStatus } : item));
        } else {
          setContacts(prev => prev.map(item => item._id === id ? { ...item, status: newStatus } : item));
        }
      }
    } catch (err) {
      console.error('Error updating status:', err);
    }
  };

  const confirmDeleteEnquiry = async (id, type) => {
    try {
      const res = await fetch(`/api/admin/enquiries?id=${id}&type=${type}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success) {
        if (type === 'enrollment') {
          setEnrollments(prev => prev.filter(item => item._id !== id));
        } else {
          setContacts(prev => prev.filter(item => item._id !== id));
        }
      }
    } catch (err) {
      console.error('Error deleting:', err);
    }
  };

  const confirmDeleteUser = async (userId) => {
    try {
      const res = await fetch(`/api/admin/users?id=${userId}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success) {
        setUsers(prev => prev.filter(item => item._id !== userId));
      } else {
        alert(data.error || 'Failed to delete user');
      }
    } catch (err) {
      console.error('Error deleting user:', err);
    }
  };

  // Memoized filtered lists
  const normalizedQuery = searchQuery.toLowerCase();

  const filteredEnrollments = useMemo(() => {
    return enrollments.filter(item => {
      if (!item) return false;
      const name = item.name || '';
      const email = item.email || '';
      const mobile = item.mobile || '';
      const course = item.course || '';

      const matchesSearch = !normalizedQuery ||
        name.toLowerCase().includes(normalizedQuery) ||
        email.toLowerCase().includes(normalizedQuery) ||
        mobile.includes(searchQuery);
      const matchesStatus = statusFilter === 'all' || item.status === statusFilter;
      const matchesCourse = courseFilter === 'all' || course.toLowerCase() === courseFilter.toLowerCase();
      return matchesSearch && matchesStatus && matchesCourse;
    });
  }, [enrollments, normalizedQuery, searchQuery, statusFilter, courseFilter]);

  const filteredContacts = useMemo(() => {
    return contacts.filter(item => {
      if (!item) return false;
      const name = item.name || '';
      const email = item.email || '';
      const mobile = item.mobile || '';
      const subject = item.subject || '';
      const message = item.message || '';

      const matchesSearch = !normalizedQuery ||
        name.toLowerCase().includes(normalizedQuery) ||
        email.toLowerCase().includes(normalizedQuery) ||
        mobile.includes(searchQuery) ||
        subject.toLowerCase().includes(normalizedQuery) ||
        message.toLowerCase().includes(normalizedQuery);
      const matchesStatus = statusFilter === 'all' || item.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [contacts, normalizedQuery, searchQuery, statusFilter]);

  const filteredUsers = useMemo(() => {
    return users.filter(item => {
      if (!item) return false;
      const name = item.name || '';
      const email = item.email || '';
      const phone = item.phone || '';

      return !normalizedQuery ||
        name.toLowerCase().includes(normalizedQuery) ||
        email.toLowerCase().includes(normalizedQuery) ||
        phone.includes(searchQuery);
    });
  }, [users, normalizedQuery, searchQuery]);

  const activeList = activeTab === 'enrollments' ? filteredEnrollments : activeTab === 'contacts' ? filteredContacts : filteredUsers;
  const totalPages = Math.max(1, Math.ceil(activeList.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return activeList.slice(start, start + PAGE_SIZE);
  }, [activeList, safePage]);

  // Memoized stats calculation
  const { totalEnrollments, pendingEnrollments, enrolledCount, totalContacts, newContacts, uniqueCourses } = useMemo(() => ({
    totalEnrollments: enrollments.length,
    pendingEnrollments: enrollments.filter(e => e.status === 'pending').length,
    enrolledCount: enrollments.filter(e => e.status === 'enrolled').length,
    totalContacts: contacts.length,
    newContacts: contacts.filter(c => c.status === 'new').length,
    uniqueCourses: [...new Set(enrollments.map(e => e.course).filter(Boolean))],
  }), [enrollments, contacts]);

  return (
    <div className="min-h-screen bg-[#050505] text-[#f0ece0] font-sans pb-16">
      {/* Navbar — always visible so user can always navigate back to landing page */}
      <header className="border-b border-gray-900 bg-[#0a0907]/95 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link href="/" className="text-[#c9a227] font-bold text-xl tracking-wider hover:opacity-80 transition-all">
              MURPHISM <span className="text-white text-sm font-normal tracking-normal border-l border-gray-800 pl-3 ml-2">ADMIN</span>
            </Link>
          </div>
          <div className="flex items-center gap-3">
            <Link 
              href="/" 
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-gray-900/50 hover:bg-gray-900 text-gray-300 hover:text-white text-xs border border-gray-800 transition-all font-medium"
            >
              <Home className="w-3.5 h-3.5" />
              Home Page
            </Link>
            {isAuthenticated && (
              <>
                <button 
                  onClick={fetchData} 
                  className="p-2 rounded hover:bg-gray-900 text-gray-400 hover:text-white transition-all"
                  title="Refresh Data"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#c9a227]' : ''}`} />
                </button>
                <button 
                  onClick={handleLogout} 
                  className="flex items-center gap-2 px-3 py-1.5 rounded bg-red-950/30 hover:bg-red-900/30 text-red-400 hover:text-red-300 text-xs border border-red-900/40 transition-all font-medium"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {authChecking || !isAuthenticated ? (
        <div className="min-h-[75vh] flex items-center justify-center bg-[#050505] text-white">
          <BookLoader />
        </div>
      ) : (
      <main className="max-w-7xl mx-auto px-6 mt-8">
        {/* Welcome Block */}
        <div className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-white tracking-tight">Dashboard Overview</h1>
            <p className="text-gray-400 text-sm mt-1">Manage enquiries, student course enrollments, and communications.</p>
          </div>
        </div>

        {/* Statistics Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
          <div className="p-5 rounded-lg bg-[#0a0907] border border-gray-900 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Total Enrollments</p>
              <p className="text-2xl font-bold text-white mt-1">{totalEnrollments}</p>
            </div>
            <div className="p-3 bg-blue-950/40 rounded-full text-blue-400 border border-blue-900/40">
              <BookOpen className="w-5 h-5" />
            </div>
          </div>
          <div className="p-5 rounded-lg bg-[#0a0907] border border-gray-900 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Pending Review</p>
              <p className="text-2xl font-bold text-[#c9a227] mt-1">{pendingEnrollments}</p>
            </div>
            <div className="p-3 bg-amber-950/40 rounded-full text-[#c9a227] border border-amber-900/40">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className="p-5 rounded-lg bg-[#0a0907] border border-gray-900 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Enrolled Students</p>
              <p className="text-2xl font-bold text-green-400 mt-1">{enrolledCount}</p>
            </div>
            <div className="p-3 bg-green-950/40 rounded-full text-green-400 border border-green-900/40">
              <CheckCircle className="w-5 h-5" />
            </div>
          </div>
          <div className="p-5 rounded-lg bg-[#0a0907] border border-gray-900 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">General Enquiries</p>
              <p className="text-2xl font-bold text-purple-400 mt-1">{totalContacts} <span className="text-xs text-purple-400 font-normal">({newContacts} new)</span></p>
            </div>
            <div className="p-3 bg-purple-950/40 rounded-full text-purple-400 border border-purple-900/40">
              <MessageSquare className="w-5 h-5" />
            </div>
          </div>
          <div className="p-5 rounded-lg bg-[#0a0907] border border-gray-900 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Registered Users</p>
              <p className="text-2xl font-bold text-cyan-400 mt-1">{users.length}</p>
            </div>
            <div className="p-3 bg-cyan-950/40 rounded-full text-cyan-400 border border-cyan-900/40">
              <User className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Tab Controls & Filters */}
        <div className="bg-[#0a0907] border border-gray-900 rounded-xl p-6 shadow-xl mb-8">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-gray-900">
            {/* Tabs */}
            <div className="flex flex-col sm:flex-row gap-2 w-full lg:w-auto">
              <button
                onClick={() => { setActiveTab('enrollments'); setStatusFilter('all'); setPage(1); }}
                className={`px-4 py-2.5 rounded text-sm font-semibold tracking-wide transition-all text-center ${
                  activeTab === 'enrollments'
                    ? 'bg-[#c9a227] text-black shadow-md shadow-[#c9a227]/10'
                    : 'bg-[#100f0d] text-gray-400 hover:text-white border border-gray-800'
                }`}
              >
                Enrollment Requests ({filteredEnrollments.length})
              </button>
              <button
                onClick={() => { setActiveTab('contacts'); setStatusFilter('all'); setPage(1); }}
                className={`px-4 py-2.5 rounded text-sm font-semibold tracking-wide transition-all text-center ${
                  activeTab === 'contacts'
                    ? 'bg-[#c9a227] text-black shadow-md shadow-[#c9a227]/10'
                    : 'bg-[#100f0d] text-gray-400 hover:text-white border border-gray-800'
                }`}
              >
                General Contacts ({filteredContacts.length})
              </button>
              <button
                onClick={() => { setActiveTab('users'); setStatusFilter('all'); setPage(1); }}
                className={`px-4 py-2.5 rounded text-sm font-semibold tracking-wide transition-all text-center ${
                  activeTab === 'users'
                    ? 'bg-[#c9a227] text-black shadow-md shadow-[#c9a227]/10'
                    : 'bg-[#100f0d] text-gray-400 hover:text-white border border-gray-800'
                }`}
              >
                Registered Users ({filteredUsers.length})
              </button>
            </div>

            {/* Filters */}
            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 w-full lg:w-auto">
              {/* Search */}
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search name, email..."
                  value={searchQuery}
                  onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
                  className="pl-10 pr-4 py-2.5 rounded bg-[#100f0d] border border-gray-800 text-sm text-white focus:outline-none focus:border-[#c9a227] w-full transition-all"
                />
              </div>

              {/* Status Filter (hidden on users tab) */}
              {activeTab !== 'users' && (
                <select
                  value={statusFilter}
                  onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
                  className="px-3 py-2.5 rounded bg-[#100f0d] border border-gray-800 text-sm text-white focus:outline-none focus:border-[#c9a227] w-full sm:w-auto"
                >
                  <option value="all">All Statuses</option>
                  {activeTab === 'enrollments' ? (
                    <>
                      <option value="pending">Pending</option>
                      <option value="contacted">Contacted</option>
                      <option value="enrolled">Enrolled</option>
                      <option value="rejected">Rejected</option>
                    </>
                  ) : (
                    <>
                      <option value="new">New</option>
                      <option value="read">Read</option>
                      <option value="replied">Replied</option>
                    </>
                  )}
                </select>
              )}

              {/* Course Filter (Enrollments only) */}
              {activeTab === 'enrollments' && (
                <select
                  value={courseFilter}
                  onChange={(e) => { setCourseFilter(e.target.value); setPage(1); }}
                  className="px-3 py-2.5 rounded bg-[#100f0d] border border-gray-800 text-sm text-white focus:outline-none focus:border-[#c9a227] w-full sm:w-auto"
                >
                  <option value="all">All Courses</option>
                  {uniqueCourses.map(course => (
                    <option key={course} value={course}>{course}</option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* Table / List Container */}
          <div className="mt-6">
            {loading && activeList.length === 0 ? (
              <div className="py-16 flex justify-center">
                <BookLoader text="Loading Records..." />
              </div>
            ) : activeTab === 'enrollments' ? (
              filteredEnrollments.length === 0 ? (
                <div className="text-center py-12 text-gray-500 text-sm">
                  No enrollment requests found matching the current filters.
                </div>
              ) : !isMobileView ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-gray-900 text-gray-400 text-xs font-semibold uppercase tracking-wider">
                        <th className="py-4 px-4">Student Details</th>
                        <th className="py-4 px-4">Enrolling Course</th>
                        <th className="py-4 px-4">Message</th>
                        <th className="py-4 px-4">Submitted At</th>
                        <th className="py-4 px-4">Status</th>
                        <th className="py-4 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-900/60 text-sm">
                      {pagedItems.map((item) => (
                        <tr key={item._id} className="hover:bg-white/[0.01] transition-colors">
                          <td className="py-4 px-4">
                            <div className="font-semibold text-white text-base">{item.name}</div>
                            <div className="flex flex-col gap-0.5 mt-1 text-xs text-gray-400">
                              <span className="flex items-center gap-1.5"><Mail className="w-3 h-3 text-[#c9a227]" /> {item.email}</span>
                              {item.mobile && <span className="flex items-center gap-1.5"><Phone className="w-3 h-3 text-[#c9a227]" /> {item.mobile}</span>}
                            </div>
                          </td>
                          <td className="py-4 px-4">
                            <span className="px-2.5 py-1 rounded bg-[#c9a227]/10 text-[#c9a227] font-medium text-xs border border-[#c9a227]/20 uppercase tracking-wider">
                              {item.course}
                            </span>
                          </td>
                          <td className="py-4 px-4 max-w-xs">
                            <p className="text-gray-300 text-xs break-words line-clamp-3" title={item.message}>
                              {item.message || <span className="text-gray-600 italic">No message provided</span>}
                            </p>
                          </td>
                          <td className="py-4 px-4 text-xs text-gray-400">
                            {new Date(item.createdAt).toLocaleString()}
                          </td>
                          <td className="py-4 px-4">
                            <select
                              value={item.status}
                              onChange={(e) => handleStatusChange(item._id, 'enrollment', e.target.value)}
                              className={`px-2 py-1 rounded text-xs font-semibold focus:outline-none border transition-colors ${
                                item.status === 'pending' ? 'bg-amber-950/40 text-amber-400 border-amber-900/40' :
                                item.status === 'contacted' ? 'bg-blue-950/40 text-blue-400 border-blue-900/40' :
                                item.status === 'enrolled' ? 'bg-green-950/40 text-green-400 border-green-900/40' :
                                'bg-red-950/40 text-red-400 border-red-900/40'
                              }`}
                            >
                              <option value="pending" className="bg-[#0a0907] text-white">Pending</option>
                              <option value="contacted" className="bg-[#0a0907] text-white">Contacted</option>
                              <option value="enrolled" className="bg-[#0a0907] text-white">Enrolled</option>
                              <option value="rejected" className="bg-[#0a0907] text-white">Rejected</option>
                            </select>
                          </td>
                          <td className="py-4 px-4 text-right">
                            <button
                              onClick={() => setDeleteTarget({ id: item._id, type: 'enrollment', name: item.name })}
                              className="p-2 rounded bg-red-950/20 hover:bg-red-950/60 text-red-400 hover:text-red-200 border border-red-900/30 transition-colors"
                              title="Delete"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="space-y-4">
                  {pagedItems.map((item) => (
                    <div key={item._id} className="p-5 rounded-xl bg-[#0b0a08] border border-gray-900 shadow-md">
                      <div className="flex justify-between items-start gap-2 mb-3">
                        <div>
                          <h4 className="font-bold text-white text-base">{item.name}</h4>
                          <span className="inline-block mt-1.5 px-2 py-0.5 rounded bg-[#c9a227]/10 text-[#c9a227] font-medium text-[10px] border border-[#c9a227]/25 uppercase tracking-wider">
                            {item.course}
                          </span>
                        </div>
                        <button
                          onClick={() => setDeleteTarget({ id: item._id, type: 'enrollment', name: item.name })}
                          className="p-2 rounded bg-red-950/20 hover:bg-red-950/60 text-red-400 border border-red-900/30 transition-colors"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="space-y-1.5 text-xs text-gray-400 mb-4 border-t border-gray-900 pt-3">
                        <div className="flex items-center gap-1.5"><Mail className="w-3.5 h-3.5 text-[#c9a227]" /> {item.email}</div>
                        {item.mobile && <div className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-[#c9a227]" /> {item.mobile}</div>}
                        <div className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-[#c9a227]" /> {new Date(item.createdAt).toLocaleString()}</div>
                      </div>
                      <div className="p-3 bg-white/[0.02] border border-white/5 rounded-lg mb-4">
                        <p className="text-gray-300 text-xs break-words">
                          {item.message || <span className="text-gray-600 italic text-[11px]">No message provided</span>}
                        </p>
                      </div>
                      <div className="flex items-center justify-between pt-3 border-t border-gray-900">
                        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</span>
                        <select
                          value={item.status}
                          onChange={(e) => handleStatusChange(item._id, 'enrollment', e.target.value)}
                          className={`px-2.5 py-1 rounded text-xs font-semibold focus:outline-none border transition-colors ${
                            item.status === 'pending' ? 'bg-amber-950/40 text-amber-400 border-amber-900/40' :
                            item.status === 'contacted' ? 'bg-blue-950/40 text-blue-400 border-blue-900/40' :
                            item.status === 'enrolled' ? 'bg-green-950/40 text-green-400 border-green-900/40' :
                            'bg-red-950/40 text-red-400 border-red-900/40'
                          }`}
                        >
                          <option value="pending" className="bg-[#0a0907]">Pending</option>
                          <option value="contacted" className="bg-[#0a0907]">Contacted</option>
                          <option value="enrolled" className="bg-[#0a0907]">Enrolled</option>
                          <option value="rejected" className="bg-[#0a0907]">Rejected</option>
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : activeTab === 'contacts' ? (
              filteredContacts.length === 0 ? (
                <div className="text-center py-12 text-gray-500 text-sm">
                  No general contact enquiries found matching the current filters.
                </div>
              ) : !isMobileView ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-gray-900 text-gray-400 text-xs font-semibold uppercase tracking-wider">
                        <th className="py-4 px-4">Contact Details</th>
                        <th className="py-4 px-4">Subject</th>
                        <th className="py-4 px-4">Message</th>
                        <th className="py-4 px-4">Submitted At</th>
                        <th className="py-4 px-4">Status</th>
                        <th className="py-4 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-900/60 text-sm">
                      {pagedItems.map((item) => (
                        <tr key={item._id} className="hover:bg-white/[0.01] transition-colors">
                          <td className="py-4 px-4">
                            <div className="font-semibold text-white text-base">{item.name}</div>
                            <div className="flex flex-col gap-0.5 mt-1 text-xs text-gray-400">
                              <span className="flex items-center gap-1.5"><Mail className="w-3 h-3 text-[#c9a227]" /> {item.email}</span>
                              {item.mobile && <span className="flex items-center gap-1.5"><Phone className="w-3 h-3 text-[#c9a227]" /> {item.mobile}</span>}
                            </div>
                          </td>
                          <td className="py-4 px-4">
                            <span className="font-medium text-gray-200">
                              {item.subject || <span className="text-gray-600 italic">No subject</span>}
                            </span>
                          </td>
                          <td className="py-4 px-4 max-w-xs">
                            <p className="text-gray-300 text-xs break-words line-clamp-3" title={item.message}>
                              {item.message}
                            </p>
                          </td>
                          <td className="py-4 px-4 text-xs text-gray-400">
                            {new Date(item.createdAt).toLocaleString()}
                          </td>
                          <td className="py-4 px-4">
                            <select
                              value={item.status}
                              onChange={(e) => handleStatusChange(item._id, 'contact', e.target.value)}
                              className={`px-2 py-1 rounded text-xs font-semibold focus:outline-none border transition-colors ${
                                item.status === 'new' ? 'bg-amber-950/40 text-amber-400 border-amber-900/40' :
                                item.status === 'read' ? 'bg-blue-950/40 text-blue-400 border-blue-900/40' :
                                'bg-green-950/40 text-green-400 border-green-900/40'
                              }`}
                            >
                              <option value="new" className="bg-[#0a0907] text-white">New</option>
                              <option value="read" className="bg-[#0a0907] text-white">Read</option>
                              <option value="replied" className="bg-[#0a0907] text-white">Replied</option>
                            </select>
                          </td>
                          <td className="py-4 px-4 text-right">
                            <button
                              onClick={() => setDeleteTarget({ id: item._id, type: 'contact', name: item.name })}
                              className="p-2 rounded bg-red-950/20 hover:bg-red-950/60 text-red-400 hover:text-red-200 border border-red-900/30 transition-colors"
                              title="Delete"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="space-y-4">
                  {pagedItems.map((item) => (
                    <div key={item._id} className="p-5 rounded-xl bg-[#0b0a08] border border-gray-900 shadow-md">
                      <div className="flex justify-between items-start gap-2 mb-3">
                        <div>
                          <h4 className="font-bold text-white text-base">{item.name}</h4>
                          <span className="inline-block mt-1.5 px-2 py-0.5 rounded bg-purple-950/40 text-purple-400 font-medium text-[10px] border border-purple-900/30 uppercase tracking-wider">
                            {item.subject || 'General Enquiry'}
                          </span>
                        </div>
                        <button
                          onClick={() => setDeleteTarget({ id: item._id, type: 'contact', name: item.name })}
                          className="p-2 rounded bg-red-950/20 hover:bg-red-950/60 text-red-400 border border-red-900/30 transition-colors"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="space-y-1.5 text-xs text-gray-400 mb-4 border-t border-gray-900 pt-3">
                        <div className="flex items-center gap-1.5"><Mail className="w-3.5 h-3.5 text-[#c9a227]" /> {item.email}</div>
                        {item.mobile && <div className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-[#c9a227]" /> {item.mobile}</div>}
                        <div className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-[#c9a227]" /> {new Date(item.createdAt).toLocaleString()}</div>
                      </div>
                      <div className="p-3 bg-white/[0.02] border border-white/5 rounded-lg mb-4">
                        <p className="text-gray-300 text-xs break-words">
                          {item.message}
                        </p>
                      </div>
                      <div className="flex items-center justify-between pt-3 border-t border-gray-900">
                        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</span>
                        <select
                          value={item.status}
                          onChange={(e) => handleStatusChange(item._id, 'contact', e.target.value)}
                          className={`px-2.5 py-1 rounded text-xs font-semibold focus:outline-none border transition-colors ${
                            item.status === 'new' ? 'bg-amber-950/40 text-amber-400 border-amber-900/40' :
                            item.status === 'read' ? 'bg-blue-950/40 text-blue-400 border-blue-900/40' :
                            'bg-green-950/40 text-green-400 border-green-900/40'
                          }`}
                        >
                          <option value="new" className="bg-[#0a0907]">New</option>
                          <option value="read" className="bg-[#0a0907]">Read</option>
                          <option value="replied" className="bg-[#0a0907]">Replied</option>
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : activeTab === 'users' ? (
              filteredUsers.length === 0 ? (
                <div className="text-center py-12 text-gray-500 text-sm">
                  No registered users found matching the current filters.
                </div>
              ) : !isMobileView ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-gray-900 text-gray-400 text-xs font-semibold uppercase tracking-wider">
                        <th className="py-4 px-4">User Details</th>
                        <th className="py-4 px-4">Phone</th>
                        <th className="py-4 px-4">Role</th>
                        <th className="py-4 px-4">Registered At</th>
                        <th className="py-4 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-900/60 text-sm">
                      {pagedItems.map((item) => (
                        <tr key={item._id} className="hover:bg-white/[0.01] transition-colors">
                          <td className="py-4 px-4">
                            <div className="font-semibold text-white text-base">{item.name}</div>
                            <div className="flex items-center gap-1.5 mt-1 text-xs text-gray-400">
                              <Mail className="w-3 h-3 text-[#c9a227]" /> {item.email}
                            </div>
                          </td>
                          <td className="py-4 px-4 text-sm text-gray-300">
                            {item.phone ? (
                              <span className="flex items-center gap-1.5"><Phone className="w-3 h-3 text-[#c9a227]" /> {item.phone}</span>
                            ) : (
                              <span className="text-gray-600 italic">Not provided</span>
                            )}
                          </td>
                          <td className="py-4 px-4">
                            {item.isAdmin ? (
                              <span className="px-2.5 py-1 rounded bg-[#c9a227]/10 text-[#c9a227] font-medium text-xs border border-[#c9a227]/20 uppercase tracking-wider">Admin</span>
                            ) : (
                              <span className="px-2.5 py-1 rounded bg-gray-900/60 text-gray-400 font-medium text-xs border border-gray-800 uppercase tracking-wider">User</span>
                            )}
                          </td>
                          <td className="py-4 px-4 text-xs text-gray-400">
                            {new Date(item.createdAt).toLocaleString()}
                          </td>
                          <td className="py-4 px-4 text-right">
                            {!item.isAdmin && (
                              <button
                                onClick={() => setDeleteTarget({ id: item._id, type: 'user', name: item.name || item.email })}
                                className="p-2 rounded bg-red-950/20 hover:bg-red-950/60 text-red-400 hover:text-red-200 border border-red-900/30 transition-colors"
                                title="Delete User"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="space-y-4">
                  {pagedItems.map((item) => (
                    <div key={item._id} className="p-5 rounded-xl bg-[#0b0a08] border border-gray-900 shadow-md">
                      <div className="flex justify-between items-start gap-2 mb-3">
                        <div>
                          <h4 className="font-bold text-white text-base">{item.name}</h4>
                          <span className="inline-block mt-1.5 px-2 py-0.5 rounded bg-gray-900/60 text-gray-400 font-medium text-[10px] border border-gray-800 uppercase tracking-wider">
                            {item.isAdmin ? 'Admin' : 'User'}
                          </span>
                        </div>
                        {!item.isAdmin && (
                          <button
                            onClick={() => setDeleteTarget({ id: item._id, type: 'user', name: item.name || item.email })}
                            className="p-2 rounded bg-red-950/20 hover:bg-red-950/60 text-red-400 border border-red-900/30 transition-colors"
                            title="Delete User"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                      <div className="space-y-1.5 text-xs text-gray-400 mb-2 border-t border-gray-900 pt-3">
                        <div className="flex items-center gap-1.5"><Mail className="w-3.5 h-3.5 text-[#c9a227]" /> {item.email}</div>
                        {item.phone && <div className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-[#c9a227]" /> {item.phone}</div>}
                        <div className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-[#c9a227]" /> Registered {new Date(item.createdAt).toLocaleDateString()}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : null}

            {/* Pagination bar */}
            {activeList.length > PAGE_SIZE && (
              <div className="mt-6 pt-4 border-t border-gray-900 flex items-center justify-between text-xs text-gray-400">
                <span>
                  Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, activeList.length)} of {activeList.length}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={safePage === 1}
                    className="px-3 py-1.5 rounded bg-[#100f0d] border border-gray-800 hover:border-[#c9a227]/40 disabled:opacity-40 flex items-center gap-1"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> Prev
                  </button>
                  <span className="px-2">Page {safePage} / {totalPages}</span>
                  <button
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    disabled={safePage === totalPages}
                    className="px-3 py-1.5 rounded bg-[#100f0d] border border-gray-800 hover:border-[#c9a227]/40 disabled:opacity-40 flex items-center gap-1"
                  >
                    Next <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
      )}

      {/* Custom Confirmation Modal overlay */}
      {deleteTarget && (
        <div className="fixed inset-0 bg-black/85 z-[999] flex items-center justify-center p-4">
          <div className="bg-[#0f0e0b] border border-[rgba(201,162,39,0.2)] rounded-xl max-w-sm w-full p-6 text-center shadow-2xl">
            <div className="mx-auto w-12 h-12 rounded-full bg-red-950/30 flex items-center justify-center text-red-400 border border-red-900/40 mb-4">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 className="text-[#f0ece0] font-bold text-lg mb-2">Delete Confirmation</h3>
            <p className="text-gray-400 text-sm mb-6 leading-relaxed">
              Are you sure you want to delete <span className="text-[#e8bf5a] font-semibold">{deleteTarget.name}</span>? This action cannot be undone.
            </p>
            <div className="flex justify-center gap-3">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded bg-gray-900 hover:bg-gray-800 text-gray-300 font-semibold text-xs uppercase tracking-wider transition-all"
              >
                Cancel
              </button>
              <button
                id="modal-confirm-delete"
                onClick={() => {
                  if (deleteTarget.type === 'user') {
                    confirmDeleteUser(deleteTarget.id);
                  } else {
                    confirmDeleteEnquiry(deleteTarget.id, deleteTarget.type);
                  }
                  setDeleteTarget(null);
                }}
                className="px-4 py-2 rounded bg-red-950/40 hover:bg-red-900/40 text-red-400 border border-red-900/30 font-semibold text-xs uppercase tracking-wider transition-all"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
