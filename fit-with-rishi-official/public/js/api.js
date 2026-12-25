// Fit With Rishi SaaS - REST API Client & Session Storage

(function (global) {
  'use strict';

  const TOKEN_KEY = 'fwr_saas_token';
  const USER_KEY = 'fwr_saas_user';

  function asArray(val) {
    if (Array.isArray(val)) return val;
    if (val === null || val === undefined) return [];
    return [val];
  }

  function getToken() {
    return localStorage.getItem(TOKEN_KEY) || '';
  }

  function setSession(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }

  function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }

  function getStoredUser() {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  async function request(method, path, body) {
    const headers = {};
    const token = getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    const res = await fetch(path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });

    let data = null;
    try {
      data = await res.json();
    } catch {
      data = {};
    }

    if (!res.ok) {
      const err = new Error((data && data.error) || `Request failed (${res.status})`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Failed to read selected file'));
      reader.readAsDataURL(file);
    });
  }

  async function uploadFile(file) {
    if (!file) throw new Error('No file selected');
    if (file.size > 4 * 1024 * 1024) throw new Error('File exceeds 4 MB limit');
    const dataUrl = await readFileAsDataUrl(file);
    return request('POST', '/api/upload', { fileName: file.name, dataUrl });
  }

  global.FWR_API = {
    asArray,
    getToken,
    setSession,
    clearSession,
    getStoredUser,
    uploadFile,
    getPublic: () => request('GET', '/api/public'),
    login: (payload) => request('POST', '/api/auth/login', payload),
    setupOwner: (payload) => request('POST', '/api/auth/setup', payload),
    requestOtp: (payload) => request('POST', '/api/auth/otp/request', payload),
    verifyOtp: (payload) => request('POST', '/api/auth/otp/verify', payload),
    me: () => request('GET', '/api/auth/me'),
    getDashboard: () => request('GET', '/api/dashboard'),
    getMembers: () => request('GET', '/api/members'),
    createMember: (payload) => request('POST', '/api/members', payload),
    updateMember: (id, payload) => request('PUT', `/api/members/${encodeURIComponent(id)}`, payload),
    deleteMember: (id) => request('DELETE', `/api/members/${encodeURIComponent(id)}`),
    renewMember: (id, payload) => request('POST', `/api/members/${encodeURIComponent(id)}/renew`, payload),
    addProgress: (id, payload) => request('POST', `/api/members/${encodeURIComponent(id)}/progress`, payload),
    getAttendance: () => request('GET', '/api/attendance'),
    checkIn: (memberId) => request('POST', '/api/attendance/checkin', { memberId }),
    checkOut: (memberId) => request('POST', '/api/attendance/checkout', { memberId }),
    getPlans: () => request('GET', '/api/plans'),
    createPlan: (payload) => request('POST', '/api/plans', payload),
    getPayments: () => request('GET', '/api/payments'),
    createPayment: (payload) => request('POST', '/api/payments', payload),
    markPaymentPaid: (id, method) => request('POST', `/api/payments/${encodeURIComponent(id)}/mark-paid`, { method }),
    getTrainers: () => request('GET', '/api/trainers'),
    createTrainer: (payload) => request('POST', '/api/trainers', payload),
    updateTrainer: (id, payload) => request('PUT', `/api/trainers/${encodeURIComponent(id)}`, payload),
    deleteTrainer: (id) => request('DELETE', `/api/trainers/${encodeURIComponent(id)}`),
    reviewTrainer: (id, payload) => request('POST', `/api/trainers/${encodeURIComponent(id)}/review`, payload),
    getGallery: () => request('GET', '/api/gallery'),
    createGalleryItem: (payload) => request('POST', '/api/gallery', payload),
    updateGalleryItem: (id, payload) => request('PUT', `/api/gallery/${encodeURIComponent(id)}`, payload),
    deleteGalleryItem: (id) => request('DELETE', `/api/gallery/${encodeURIComponent(id)}`),
    getWorkouts: () => request('GET', '/api/workouts'),
    createWorkout: (payload) => request('POST', '/api/workouts', payload),
    updateWorkout: (id, payload) => request('PUT', `/api/workouts/${encodeURIComponent(id)}`, payload),
    deleteWorkout: (id) => request('DELETE', `/api/workouts/${encodeURIComponent(id)}`),
    getDiets: () => request('GET', '/api/diets'),
    createDiet: (payload) => request('POST', '/api/diets', payload),
    updateDiet: (id, payload) => request('PUT', `/api/diets/${encodeURIComponent(id)}`, payload),
    deleteDiet: (id) => request('DELETE', `/api/diets/${encodeURIComponent(id)}`),
    getChat: (peerId) => request('GET', peerId ? `/api/chat?peerId=${encodeURIComponent(peerId)}` : '/api/chat'),
    sendChat: (payload) => request('POST', '/api/chat', payload),
    getNotifications: () => request('GET', '/api/notifications'),
    markNotificationsRead: () => request('POST', '/api/notifications/read', {}),
    getSupport: () => request('GET', '/api/support'),
    createTicket: (payload) => request('POST', '/api/support', payload),
    updateTicket: (id, payload) => request('PUT', `/api/support/${encodeURIComponent(id)}`, payload),
    updateSettings: (payload) => request('PUT', '/api/settings', payload)
  };
})(window);
