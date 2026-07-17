/* ========================================
   DentaCare Pro — Application Logic
   ======================================== */

(function () {
  'use strict';
  console.log('%c✅ APP.JS v10 LOADED — NEW CODE IS RUNNING', 'background: #16a34a; color: white; font-size: 14px; padding: 4px 8px; border-radius: 4px;');

  // Make togglePassword globally available for the inline onclick handler
  window.togglePassword = function(inputId, btn) {
    const input = document.getElementById(inputId);
    if (!input) return;
    
    if (input.type === 'password') {
      input.type = 'text';
      btn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>';
    } else {
      input.type = 'password';
      btn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
    }
  };

  // ==================== DATA LAYER ====================
  const STORAGE_KEYS = { PATIENTS: 'dc_patients', APPOINTMENTS: 'dc_appointments', WISHLIST: 'dc_wishlist', INVENTORY: 'dc_inventory', PAYMENTS: 'dc_payments', REPORTS: 'dc_reports' };

  // ONE-TIME RESET SCRIPT FOR REFERRALS
  if (!localStorage.getItem('dc_referral_reset_v1')) {
    localStorage.removeItem('dc_referral_points');
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && (key.startsWith('dc_used_referral_') || key.startsWith('dc_rewarded_referral_') || key.startsWith('dc_referral_codes'))) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(k => localStorage.removeItem(k));
    localStorage.setItem('dc_referral_reset_v1', 'done');
    console.log('All referral points, codes, and counts have been successfully reset.');
  }

  function loadData(key) {
    try {
      const userKey = currentUser ? `${key}_${currentUser.id}` : key;
      return JSON.parse(localStorage.getItem(userKey)) || [];
    } catch {
      return [];
    }
  }

  function saveData(key, data) {
    const userKey = currentUser ? `${key}_${currentUser.id}` : key;
    localStorage.setItem(userKey, JSON.stringify(data));
  }

  function mergeById(local, cloud) {
    if (!Array.isArray(local)) local = [];
    if (!Array.isArray(cloud)) cloud = [];
    const map = new Map();
    const noIdItems = [];
    
    // First, add all cloud items
    cloud.forEach(item => {
      if (item && item.id) map.set(item.id, item);
      else if (item) noIdItems.push(item);
    });
    
    // Then, local items overwrite cloud if they have the same ID
    local.forEach(item => {
      if (item && item.id) {
        // If cloud had it, we keep the local version (local is more recent during refresh if sync failed)
        // Actually, we should probably prefer the most recently updated, but local changes
        // that haven't synced should win.
        map.set(item.id, item);
      } else if (item) {
        // Avoid duplicating no-id items if they exactly match
        const exists = noIdItems.some(cItem => JSON.stringify(cItem) === JSON.stringify(item));
        if (!exists) noIdItems.push(item);
      }
    });
    
    return [...noIdItems, ...Array.from(map.values())];
  }

  async function fetchTableData(tableName) {
    if (!currentUser) return [];
    try {
      const { data, error } = await supabase
        .from(tableName)
        .select('*')
        .eq('user_id', currentUser.id);
      
      if (error) {
        console.error(`Error fetching ${tableName}:`, error);
        return null;
      }
      return data || [];
    } catch (err) {
      console.error(`Exception fetching ${tableName}:`, err);
      return null;
    }
  }

  async function loadAllFromCloud() {
    if (!currentUser) return;
    
    const [cloudPatients, cloudAppts, cloudWish, cloudPersonalInfo] = await Promise.all([
      fetchTableData('patients'),
      fetchTableData('appointments'),
      fetchTableData('wishlist'),
      fetchTableData('personal_info')
    ]);

    if (cloudPatients !== null) {
      patients = cloudPatients;
      localStorage.setItem(`${STORAGE_KEYS.PATIENTS}_${currentUser.id}`, JSON.stringify(patients));
    }
    if (cloudAppts !== null) {
      appointments = cloudAppts;
      localStorage.setItem(`${STORAGE_KEYS.APPOINTMENTS}_${currentUser.id}`, JSON.stringify(appointments));
    }
    if (cloudWish !== null) {
      wishlist = cloudWish;
      localStorage.setItem(`${STORAGE_KEYS.WISHLIST}_${currentUser.id}`, JSON.stringify(wishlist));
    }
    if (cloudPersonalInfo && cloudPersonalInfo.length > 0) {
      const pInfo = cloudPersonalInfo[0];
      if (pInfo.full_name) {
        if ($('#personalFullName')) $('#personalFullName').value = pInfo.full_name;
        if ($('#profileName')) $('#profileName').textContent = pInfo.full_name;
        if ($('#profileAvatar')) $('#profileAvatar').textContent = pInfo.full_name.replace('Dr.','').trim().charAt(0).toUpperCase();
      }
      if (pInfo.hospital_name && $('#personalHospitalName')) $('#personalHospitalName').value = pInfo.hospital_name;
      if (pInfo.phone && $('#personalPhoneNumber')) $('#personalPhoneNumber').value = pInfo.phone;
      if (pInfo.hospital_phone && $('#personalHospitalPhone')) $('#personalHospitalPhone').value = pInfo.hospital_phone;
      if (pInfo.hospital_email && $('#personalHospitalEmail')) $('#personalHospitalEmail').value = pInfo.hospital_email;
      if (pInfo.hospital_address && $('#personalHospitalAddress')) $('#personalHospitalAddress').value = pInfo.hospital_address;
    }
  }

  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  // ==================== REFERRAL MANAGER ====================
  const ReferralManager = {
    generateCode(userId, name) {
      let codes = JSON.parse(localStorage.getItem('dc_referral_codes')) || {};
      if (!codes[userId]) {
        const cleanName = (name || 'USER').replace(/\s+/g, '').substring(0, 4).toUpperCase();
        codes[userId] = 'DENT-' + cleanName + Math.floor(1000 + Math.random() * 9000);
        localStorage.setItem('dc_referral_codes', JSON.stringify(codes));
      }
      return codes[userId];
    },
    getCode(userId) {
      const codes = JSON.parse(localStorage.getItem('dc_referral_codes')) || {};
      return codes[userId] || null;
    },
    getUserIdByCode(code) {
      if (!code) return null;
      const codes = JSON.parse(localStorage.getItem('dc_referral_codes')) || {};
      for (const [userId, userCode] of Object.entries(codes)) {
        if (userCode.toLowerCase() === code.toLowerCase()) return userId;
      }
      return null;
    },
    getPoints(userId) {
      const pointsMap = JSON.parse(localStorage.getItem('dc_referral_points')) || {};
      return pointsMap[userId] || 0;
    },
    addPoints(userId, points) {
      if (!userId) return;
      const pointsMap = JSON.parse(localStorage.getItem('dc_referral_points')) || {};
      pointsMap[userId] = (pointsMap[userId] || 0) + points;
      localStorage.setItem('dc_referral_points', JSON.stringify(pointsMap));
    }
  };

  let patients = loadData(STORAGE_KEYS.PATIENTS);
  let appointments = loadData(STORAGE_KEYS.APPOINTMENTS);
  let wishlist = loadData(STORAGE_KEYS.WISHLIST);
  let payments = loadData(STORAGE_KEYS.PAYMENTS);
  let reports = loadData(STORAGE_KEYS.REPORTS);

  // ==================== UTILITY ====================
  function $(selector) { return document.querySelector(selector); }
  function $$(selector) { return document.querySelectorAll(selector); }

  function formatDate(dateStr) {
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  }

  function formatTime(timeStr) {
    if (!timeStr) return '';
    const [h, m] = timeStr.split(':');
    const hour = parseInt(h);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const h12 = hour % 12 || 12;
    return `${h12}:${m} ${ampm}`;
  }

  function getISTDateString() {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });
    const parts = formatter.formatToParts(new Date());
    let y, m, d;
    parts.forEach(p => {
      if (p.type === 'year') y = p.value;
      if (p.type === 'month') m = p.value;
      if (p.type === 'day') d = p.value;
    });
    return `${y}-${m}-${d}`;
  }

  function todayStr() {
    return getISTDateString();
  }

  function todayMonthStr() {
    return getISTDateString().substring(0, 7);
  }
  
  // Helper to prevent UTC conversion bugs when doing prev/next date math
  function toLocalYYYYMMDD(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function getInitials(name) {
    return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
  }

  function escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function showToast(message, type = 'success') {
    const container = document.getElementById('toastContainer') || document.body;
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    const icons = { success: '✓', error: '✕', info: 'ℹ' };
    
    toast.innerHTML = `
      <div style="display: flex; align-items: center; justify-content: space-between; width: 100%;">
        <div><span>${icons[type] || '✓'}</span> ${escapeHtml(message)}</div>
        ${type === 'error' ? '<button onclick="this.parentElement.parentElement.remove()" style="margin-left: 15px; background: rgba(255,255,255,0.2); border: none; padding: 4px 8px; border-radius: 4px; color: white; cursor: pointer;">✕</button>' : ''}
      </div>
    `;
    
    container.appendChild(toast);
    if (type !== 'error') {
      setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
      }, 3000);
    }
  }

  // ==================== SUPABASE & AUTHENTICATION ====================
  // WARNING: Replace this email with your actual Admin email if it is different
  const ADMIN_EMAIL = 'drkirti@example.com';
  
  const supabaseUrl = window.ENV?.SUPABASE_URL || 'MISSING_URL';
  const supabaseKey = window.ENV?.SUPABASE_ANON_KEY || 'MISSING_KEY';
  const supabase = window.supabase.createClient(supabaseUrl, supabaseKey);

  let currentUser = null;
  let currentAccessToken = null; // stored at login so we never call getSession() again
  let isAdmin = false;
  let appInitialized = false;

  const authGate = $('#authGate');
  const authLoading = $('#authLoading');
  const authLoginCard = $('#authLoginCard');
  const authStatusCard = $('#authStatusCard');
  const loginForm = $('#loginForm');
  const signupForm = $('#signupForm');

  // Check initial session to avoid flicker
  supabase.auth.getSession().then(async ({ data: { session } }) => {
    if (session) {
      currentUser = session.user;
      currentAccessToken = session.access_token; // ← store token immediately
      isAdmin = currentUser.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
      await verifyUserAccess();
    } else {
      currentUser = null;
      currentAccessToken = null;
      isAdmin = false;
      showLoginScreen();
    }
  }).catch(err => {
    console.error("Session error:", err);
    showLoginScreen();
  });

  // Listen for subsequent Auth State Changes
  supabase.auth.onAuthStateChange(async (event, session) => {
    if (event === 'INITIAL_SESSION') return; // Handled by getSession()
    
    if (event === 'SIGNED_IN' && session) {
      currentUser = session.user;
      currentAccessToken = session.access_token;
      isAdmin = currentUser.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
      // Cleanly transition away from auth screens to the main dashboard workspace
      await unlockApp();
    } else if (session) {
      currentUser = session.user;
      currentAccessToken = session.access_token; // ← keep token fresh
      isAdmin = currentUser.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
      await verifyUserAccess();
    } 
    
    if (event === 'SIGNED_OUT' || !session) {
      currentUser = null;
      currentAccessToken = null;
      isAdmin = false;
      
      // Force the app to clear memory to prevent data leaks between sessions
      patients = [];
      appointments = [];
      wishlist = [];
      
      showLoginScreen();
    }
  });

  async function verifyUserAccess() {
    // 1. Fetch current authenticated session user profile parameters
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      console.log("Session invalid or dropped. Offloading to login interface.");
      showLoginScreen();
      return;
    }

    console.log("Authenticated User ID:", user.id);
    console.log("Metadata Source passed:", user.user_metadata?.signup_source);

    // 2. Read the centralized status mapping from the Dashboard Supabase Server
    const { data: clinic, error: dbError } = await supabase
      .from('clinics')
      .select('subscription_status, subscription_plan')
      .eq('id', user.id)
      .single();

    const intent = user.user_metadata?.signup_source || 'direct_unauthorized';

    // 3. INTENT-BASED STRICT WHITELIST BARRIER
    let isBlocked = false;
    let heading = "Payment Required";
    let description = "To unlock your dedicated clinical dashboard, please finalize your plan selection below.";

    // If they explicitly requested a free trial from the marketing page, grant optimistic access
    if (intent === 'marketing_trial') {
      if (clinic && clinic.subscription_status === 'expired') {
        isBlocked = true; // Trial expired
        heading = "Free Trial Expired";
        description = "Your 14-day introductory trial has ended seamlessly. Please select a billing plan below to reactivate your workspace.";
      } else if (clinic && clinic.subscription_status === 'pending_payment') {
        isBlocked = true;
      }
    } else {
      // If they did NOT request a trial, they MUST have actually paid for a dashboard plan.
      // We block them if there's an error, no clinic row, status is not active, or they don't have a paid plan recorded.
      if (dbError || !clinic || clinic.subscription_status !== 'active' || !clinic.subscription_plan || clinic.subscription_plan === 'trial') {
        isBlocked = true;
        if (clinic && clinic.subscription_status === 'expired') {
          heading = "Subscription Expired";
          description = "Your access period has concluded. Please select a billing plan below to reactivate your workspace.";
        }
      }
    }

    if (isBlocked) {
      console.log("🚨 Gatekeeper Blocked: Valid paid plan or active trial intent not found.");

      let paywall = document.getElementById('paywall-overlay');
      if (!paywall) {
        paywall = document.createElement('div');
        paywall.id = 'paywall-overlay';
        document.body.appendChild(paywall);
      }

      // Render the premium dark paywall screen overlay blocking the layout view
      paywall.innerHTML = `
        <div class="fixed inset-0 bg-black flex flex-col items-center justify-center text-center p-6 z-[9999]" style="position: fixed; inset: 0; background: #000; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 24px; z-index: 9999;">
          <span class="text-xs font-mono tracking-widest text-amber-500 uppercase mb-4" style="font-family: monospace; letter-spacing: 2px; color: #f59e0b; text-transform: uppercase; margin-bottom: 16px; font-size: 12px;">Access Suspended</span>
          <h2 class="text-3xl font-bold text-white mb-2" style="font-size: 32px; font-weight: bold; color: #fff; margin-bottom: 8px;">${heading}</h2>
          <p class="text-neutral-400 text-sm max-w-sm mb-8" style="color: #a3a3a3; max-width: 400px; margin-bottom: 32px; font-size: 14px;">${description}</p>
          
          <a href="https://pages.razorpay.com/your_page_id" class="bg-white text-black font-semibold px-8 py-3 rounded-full hover:bg-neutral-200 transition-all shadow-2xl" style="background: #fff; color: #000; font-weight: 600; padding: 12px 32px; border-radius: 99px; text-decoration: none; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1); transition: all 0.2s;">
            Complete Subscription Activation
          </a>
        </div>
      `;
      
      // Explicitly guarantee the main application structure container is kept hidden
      const mainApp = document.getElementById('main-app-layout');
      if (mainApp) mainApp.classList.add('hidden');
      document.getElementById('authGate').classList.add('hidden');
      return;
    }
    
    // 4. UNLOCK ONLY WHEN PERMISSIONS ARE EXPLICITLY VALID
    console.log("✅ Whitelist verified successfully. Opening main framework workspace panels.");
    await unlockApp();
  }

  let isAppUnlocked = false;

  function showLoginScreen() {
    isAppUnlocked = false;
    try { localStorage.removeItem('dc_last_auth_state'); } catch(e) {}
    document.documentElement.classList.remove('optimistic-unlock');
    authGate.classList.remove('hidden');
    authLoading.classList.add('hidden');
    authStatusCard.classList.add('hidden');
    authLoginCard.classList.remove('hidden');

    // ==================== REVIEW MANAGEMENT ====================
    window.loadPendingReviews = async function() {
      const list = document.getElementById('pendingReviewsList');
      if (!list) return;
      list.innerHTML = '<tr><td colspan="6" class="empty-state">Loading reviews...</td></tr>';
      
      try {
        const { data: pendingReviews, error } = await supabase
          .from('clinic_reviews')
          .select('*')
          .eq('is_approved', false)
          .order('created_at', { ascending: false });
          
        if (error) throw error;
        
        if (!pendingReviews || pendingReviews.length === 0) {
          list.innerHTML = '<tr><td colspan="6" class="empty-state">No pending reviews found.</td></tr>';
          return;
        }
        
        list.innerHTML = pendingReviews.map(r => `
          <tr>
            <td>${new Date(r.created_at).toLocaleDateString()}</td>
            <td style="font-weight: 600;">${escapeHtml(r.clinic_name || 'N/A')}</td>
            <td>${escapeHtml(r.reviewer_name || 'Anonymous')}</td>
            <td>
              <div style="color: #fbbf24; font-size: 16px;">
                ${'★'.repeat(r.rating || 5)}${'☆'.repeat(5 - (r.rating || 5))}
              </div>
            </td>
            <td style="max-width: 300px; white-space: normal; font-size: 13px; color: var(--text-secondary);">
              ${escapeHtml(r.review_text || '')}
            </td>
            <td>
              <button class="btn btn-primary" style="padding: 6px 12px; font-size: 12px; margin-bottom: 4px; width: 100%;" onclick="approveReview('${r.id}')">Approve</button>
              <button class="btn btn-secondary" style="padding: 6px 12px; font-size: 12px; color: #ef4444; border-color: rgba(239, 68, 68, 0.2); width: 100%;" onclick="deleteReview('${r.id}')">Delete</button>
            </td>
          </tr>
        `).join('');
      } catch(err) {
        console.error(err);
        list.innerHTML = `<tr><td colspan="6" class="empty-state" style="color: #ef4444;">Failed to load reviews.</td></tr>`;
      }
    };

    window.approveReview = async function(id) {
      if(!confirm('Approve this review for public display?')) return;
      try {
        const { error } = await supabase.from('clinic_reviews').update({ is_approved: true }).eq('id', id);
        if(error) throw error;
        showToast('Review approved!', 'success');
        window.loadPendingReviews();
      } catch(err) {
        showToast('Error approving review', 'error');
      }
    };

    window.deleteReview = async function(id) {
      if(!confirm('Permanently delete this review?')) return;
      try {
        const { error } = await supabase.from('clinic_reviews').delete().eq('id', id);
        if(error) throw error;
        showToast('Review deleted!', 'success');
        window.loadPendingReviews();
      } catch(err) {
        showToast('Error deleting review', 'error');
      }
    };

    // Handle SPA routing via URL parameters
    const urlParams = new URLSearchParams(window.location.search);
    const view = urlParams.get('view');
    if (view === 'signup') {
      loginForm.classList.add('hidden');
      signupForm.classList.remove('hidden');
      
      // Auto pre-fill email if passed from marketing site
      const passedEmail = urlParams.get('email');
      if (passedEmail) {
        document.getElementById('signupEmail').value = passedEmail;
      }
    } else {
      signupForm.classList.add('hidden');
      loginForm.classList.remove('hidden');
    }
  }

  function showStatusScreen(status) {
    try { localStorage.removeItem('dc_last_auth_state'); } catch(e) {}
    document.documentElement.classList.remove('optimistic-unlock');
    authGate.classList.remove('hidden');
    authLoading.classList.add('hidden');
    authLoginCard.classList.add('hidden');
    authStatusCard.classList.remove('hidden');

    const icon = $('#statusIcon');
    const title = $('#statusTitle');
    const msg = $('#statusMessage');

    if (status === 'rejected') {
      icon.textContent = '❌';
      title.textContent = 'Access Denied';
      msg.textContent = 'Your request to access this portal was declined by the administrator.';
    } else {
      icon.textContent = '⏳';
      title.textContent = 'Access Pending';
      msg.textContent = 'Your request has been submitted. Please wait for the administrator to approve your account before you can access the portal.';
    }
  }

  async function unlockApp() {
    if (isAppUnlocked) return;
    isAppUnlocked = true;
    console.log('🔵 [1] unlockApp called. currentUser:', currentUser ? currentUser.email : 'NULL');
    try { localStorage.setItem('dc_last_auth_state', 'unlocked'); } catch(e) {}
    authGate.classList.add('hidden');
    
    const mainApp = document.getElementById('main-app-layout');
    if (mainApp) mainApp.classList.remove('hidden');
    
    // Personalize UI
    if (currentUser) {
      console.log('🔵 [2] currentUser confirmed, setting UI...');
      const metadata = currentUser.user_metadata || {};
      let fullName = metadata.full_name;
      
      if (!fullName) {
        fullName = currentUser.email.split('@')[0];
        fullName = fullName.charAt(0).toUpperCase() + fullName.slice(1);
        if (isAdmin && fullName.toLowerCase() === 'drkirti') fullName = 'Dr. Kirti Garje';
      }

      const displayName = fullName.startsWith('Dr.') ? fullName : `Dr. ${fullName}`;
      
      $('#profileName').textContent = displayName;
      $('#profileAvatar').textContent = getInitials(fullName);
      $('#dashboardGreeting').textContent = `Welcome back, ${displayName}! Here's your practice overview.`;

      console.log('🔵 [3] UI personalized. Loading referral info...');

      // Load Referral Info
      const myCode = ReferralManager.generateCode(currentUser.id, fullName);
      const myPoints = ReferralManager.getPoints(currentUser.id);
      
      let myReferralCount = 0;
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('dc_used_referral_')) {
          if (localStorage.getItem(key) === myCode) {
            const emailKey = key.replace('dc_used_referral_', '');
            if (localStorage.getItem('dc_rewarded_referral_' + emailKey)) {
              myReferralCount++;
            }
          }
        }
      }

      if ($('#personalReferralCodeDisplay')) $('#personalReferralCodeDisplay').textContent = myCode;
      if ($('#referralPointsDisplay')) $('#referralPointsDisplay').textContent = myPoints;
      if ($('#referralCountDisplay')) $('#referralCountDisplay').textContent = myReferralCount;

      if (isAdmin) {
        if ($('#nav-refer')) {
          $('#nav-refer').dataset.page = 'boss-referrals';
          $('#nav-refer').querySelector('span').textContent = 'Referrals (Boss)';
        }
        if ($('#nav-reviews')) $('#nav-reviews').classList.remove('hidden');
        if ($('#nav-admin')) $('#nav-admin').classList.remove('hidden');
      }

      console.log('🔵 [4] About to fetch from Supabase...');

      // Helper: adds an 8-second timeout to any promise so a hung fetch never blocks the app
      function withTimeout(promise, label) {
        return Promise.race([
          promise,
          new Promise((_, reject) => setTimeout(() => reject(new Error(`TIMEOUT: ${label} took too long`)), 8000))
        ]);
      }

      // Run all fetches in parallel — if one hangs/fails, others still complete
      const results = await Promise.allSettled([
        withTimeout(fetchPatients(), 'fetchPatients'),
        withTimeout(fetchAppointments(), 'fetchAppointments'),
        withTimeout(fetchWishlist(), 'fetchWishlist'),
        withTimeout(fetchInventory(), 'fetchInventory'),
        withTimeout(fetchPersonalInfo(), 'fetchPersonalInfo'),
        withTimeout(fetchPayments(), 'fetchPayments'),
        withTimeout(fetchReports(), 'fetchReports'),
      ]);

      results.forEach((r, i) => {
        const names = ['fetchPatients', 'fetchAppointments', 'fetchWishlist', 'fetchInventory', 'fetchPersonalInfo', 'fetchPayments', 'fetchReports'];
        if (r.status === 'rejected') console.error(`❌ ${names[i]} FAILED:`, r.reason);
        else console.log(`✅ ${names[i]} OK`);
      });

      // Always re-render EVERYTHING after cloud data is loaded
      console.log('🔵 [5] Cloud data loaded. Patients:', patients.length, 'Appointments:', appointments.length);
      migrateLegacyPayments();
      refreshDashboard();
      renderPatients();
      renderAppointments();
      renderPayments();
      renderWishlist();
      renderInventory();
    } else {
      console.warn('⚠️ unlockApp called but currentUser is NULL — skipping fetch!');
    }

    if (!appInitialized) {
      refreshDashboard();
      appInitialized = true;
    }
  }

  // Auth Forms Logic
  $('#showSignup').addEventListener('click', (e) => {
    e.preventDefault();
    loginForm.classList.add('hidden');
    signupForm.classList.remove('hidden');
  });

  $('#showLogin').addEventListener('click', (e) => {
    e.preventDefault();
    signupForm.classList.add('hidden');
    loginForm.classList.remove('hidden');
  });

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('#loginEmail').value;
    const password = $('#loginPassword').value;
    const errorEl = $('#loginError');
    const btn = loginForm.querySelector('button[type="submit"]');

    btn.disabled = true;
    btn.textContent = 'Logging in...';

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    
    if (error) {
      errorEl.textContent = error.message;
      errorEl.classList.add('show');
      setTimeout(() => errorEl.classList.remove('show'), 3000);
      btn.disabled = false;
      btn.textContent = 'Login';
    }
  });

  signupForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fullName = $('#signupName').value;
    const email = $('#signupEmail').value;
    const password = $('#signupPassword').value;
    const referralCode = $('#signupReferral') ? $('#signupReferral').value.trim() : '';
    const errorEl = $('#signupError');
    const btn = signupForm.querySelector('button[type="submit"]');

    btn.disabled = true;
    btn.textContent = 'Submitting Request...';

    const urlParams = new URLSearchParams(window.location.search);
    const registrationSource = urlParams.get('source') || 'direct_unauthorized'; 

    const { data, error } = await supabase.auth.signUp({ 
      email, 
      password,
      options: {
        data: {
          full_name: fullName,
          signup_source: registrationSource
        }
      }
    });
    
    if (error) {
      errorEl.textContent = error.message;
      errorEl.classList.add('show');
      setTimeout(() => errorEl.classList.remove('show'), 3000);
      btn.disabled = false;
      btn.textContent = 'Submit Request';
    } else {
      if (!data.session) {
        showToast('Account created! But Supabase is waiting for Email Confirmation. Check your Supabase settings.', 'info');
        btn.disabled = false;
        btn.textContent = 'Submit Request';
      } else {
        // Handle referral points if code is provided (DEFERRED TO APPROVAL)
        if (referralCode && data.user) {
          const referrerId = ReferralManager.getUserIdByCode(referralCode);
          if (referrerId) {
            localStorage.setItem('dc_used_referral_' + email.toLowerCase(), referralCode);
            showToast('Referral code logged. Points will be awarded upon approval.', 'success');
          } else {
            showToast('Invalid referral code, but account created successfully.', 'info');
          }
        } else {
          showToast('Request submitted successfully', 'success');
        }
      }
    }
  });

  $('#btnSignOut').addEventListener('click', async (e) => {
    e.preventDefault();
    e.target.disabled = true;
    e.target.innerHTML = 'Signing out...';
    supabase.auth.signOut().catch(err => console.warn(err));
    // Clear Supabase session data manually just in case signOut failed
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (key && key.startsWith('sb-') && key.endsWith('-auth-token')) localStorage.removeItem(key);
    }
    sessionStorage.clear();
    window.location.reload();
  });

  $('#btnSidebarLogout').addEventListener('click', async (e) => {
    e.preventDefault();
    e.currentTarget.style.opacity = '0.5';
    supabase.auth.signOut().catch(err => console.warn(err));
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (key && key.startsWith('sb-') && key.endsWith('-auth-token')) localStorage.removeItem(key);
    }
    sessionStorage.clear();
    window.location.reload();
  });

  // ==================== ADMIN PANEL ====================
  async function loadAdminPanel() {
    const list = $('#adminList');
    list.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:20px;color:#64748b;">Loading requests...</td></tr>`;

    try {
      const { data, error } = await supabase
        .from('access_requests')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      const nonAdminUsers = data.filter(u => u.email.toLowerCase() !== ADMIN_EMAIL.toLowerCase());

      if (nonAdminUsers.length === 0) {
        list.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:20px;color:#64748b;">No access requests found.</td></tr>`;
        return;
      }

      list.innerHTML = nonAdminUsers.map(user => {
        const date = new Date(user.created_at).toLocaleDateString('en-IN', {
          day: 'numeric', month: 'short', year: 'numeric'
        });
        
        let statusBadge = '';
        if (user.status === 'approved') statusBadge = `<span style="background:rgba(52,211,153,0.1);color:#10b981;padding:4px 10px;border-radius:20px;font-size:11px;font-weight:700;text-transform:uppercase;">Approved</span>`;
        else if (user.status === 'rejected') statusBadge = `<span style="background:rgba(239,68,68,0.1);color:#ef4444;padding:4px 10px;border-radius:20px;font-size:11px;font-weight:700;text-transform:uppercase;">Rejected</span>`;
        else statusBadge = `<span style="background:rgba(251,191,36,0.1);color:#f59e0b;padding:4px 10px;border-radius:20px;font-size:11px;font-weight:700;text-transform:uppercase;">Pending</span>`;

        const usedCode = localStorage.getItem('dc_used_referral_' + user.email.toLowerCase());
        const referralBadge = usedCode ? `<span style="font-family:monospace;background:var(--bg-body);padding:2px 6px;border-radius:4px;border:1px solid var(--border);">${escapeHtml(usedCode)}</span>` : `<span style="color:var(--text-muted);font-size:12px;">-</span>`;

        return `
          <tr>
            <td>
              <strong>${escapeHtml(user.full_name || 'User')}</strong><br>
              <span style="font-size:12px;color:var(--text-muted);">${escapeHtml(user.email)}</span>
            </td>
            <td>${referralBadge}</td>
            <td>${date}</td>
            <td>${statusBadge}</td>
            <td style="text-align: right;">
              <button class="btn btn-sm btn-secondary btn-approve" data-id="${user.id}" ${user.status === 'approved' ? 'disabled' : ''} style="margin-right:6px;">Approve</button>
              <button class="btn btn-sm btn-danger btn-reject" data-id="${user.id}" ${user.status === 'rejected' ? 'disabled' : ''}>Reject</button>
            </td>
          </tr>
        `;
      }).join('');

      // Wire up buttons
      list.querySelectorAll('.btn-approve').forEach(btn => {
        btn.addEventListener('click', () => updateAccessStatus(btn.dataset.id, 'approved'));
      });
      list.querySelectorAll('.btn-reject').forEach(btn => {
        btn.addEventListener('click', () => updateAccessStatus(btn.dataset.id, 'rejected'));
      });

    } catch (err) {
      console.error('Failed to load admin panel', err);
      list.innerHTML = `<tr><td colspan="4" style="text-align:center;padding:20px;color:#ef4444;">Error loading requests. Ensure you have run the SQL script.</td></tr>`;
    }
  }

  async function updateAccessStatus(userId, status) {
    try {
      // Get user email before updating status to process potential referral rewards
      const { data: user, error: fetchError } = await supabase
        .from('access_requests')
        .select('email')
        .eq('id', userId)
        .single();

      if (fetchError) throw fetchError;

      const { error } = await supabase
        .from('access_requests')
        .update({ status })
        .eq('id', userId);

      if (error) throw error;
      
      let toastMsg = `User marked as ${status}`;
      
      // Referral Points Logic
      if (status === 'approved' && user && user.email) {
        const emailKey = user.email.toLowerCase();
        const usedCode = localStorage.getItem('dc_used_referral_' + emailKey);
        const rewardedKey = 'dc_rewarded_referral_' + emailKey;
        
        if (usedCode && !localStorage.getItem(rewardedKey)) {
          const referrerId = ReferralManager.getUserIdByCode(usedCode);
          if (referrerId) {
            ReferralManager.addPoints(referrerId, 100);
            ReferralManager.addPoints(userId, 100);
            localStorage.setItem(rewardedKey, 'true');
            toastMsg += ' & Referral points awarded!';
          }
        }
      }

      showToast(toastMsg, 'success');
      loadAdminPanel(); // Refresh list
    } catch (err) {
      console.error('Failed to update status', err);
      showToast('Error updating status', 'error');
    }
  }

  $('#btnRefreshAdmin').addEventListener('click', loadAdminPanel);

  // ==================== BOSS REFERRALS ====================
  async function loadBossReferrals() {
    const list = $('#bossReferralsList');
    if (!list) return;
    list.innerHTML = `<tr><td colspan="4" style="text-align:center;padding:20px;color:#64748b;">Loading referrals...</td></tr>`;

    try {
      const { data, error } = await supabase
        .from('access_requests')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      const referrals = [];
      data.forEach(user => {
        const usedCode = localStorage.getItem('dc_used_referral_' + user.email.toLowerCase());
        if (usedCode) {
          const referrerId = ReferralManager.getUserIdByCode(usedCode);
          let referrerEmail = 'Unknown';
          if (referrerId) {
            const referrer = data.find(u => u.id === referrerId);
            if (referrer) referrerEmail = referrer.email;
            else if (referrerId === currentUser.id) referrerEmail = currentUser.email;
          }
          referrals.push({
            referee: user.email,
            referrer: referrerEmail,
            code: usedCode,
            date: user.created_at
          });
        }
      });

      if (referrals.length === 0) {
        list.innerHTML = `<tr><td colspan="4" style="text-align:center;padding:20px;color:#64748b;">No referrals found.</td></tr>`;
        return;
      }

      list.innerHTML = referrals.map(ref => {
        const date = new Date(ref.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
        return `
          <tr>
            <td><strong>${escapeHtml(ref.referee)}</strong></td>
            <td><span style="color:var(--text-muted);">${escapeHtml(ref.referrer)}</span></td>
            <td><span style="font-family:monospace;background:var(--bg-body);padding:2px 6px;border-radius:4px;border:1px solid var(--border);">${escapeHtml(ref.code)}</span></td>
            <td>${date}</td>
          </tr>
        `;
      }).join('');
    } catch (err) {
      console.error('Failed to load referrals', err);
      list.innerHTML = `<tr><td colspan="4" style="text-align:center;padding:20px;color:#ef4444;">Error loading data.</td></tr>`;
    }
  }

  if ($('#btnRefreshReferrals')) {
    $('#btnRefreshReferrals').addEventListener('click', loadBossReferrals);
  }

  // ==================== FETCH / SAVE UTILS ====================
  // We use direct fetch() REST calls instead of the supabase JS client for data operations
  // because the supabase client's REST queries hang in the browser with the new key format.
  // Auth still uses the supabase client (it works fine).

  async function sbFetch(table, method = 'GET', body = null, filter = '', extraHeaders = {}) {
    // Use the stored access token — NEVER call getSession() which triggers a hanging network refresh
    const token = currentAccessToken || supabaseKey;
    const url = `${supabaseUrl}/rest/v1/${table}${filter ? '?' + filter : ''}`;
    const opts = {
      method,
      headers: {
        'apikey': supabaseKey,
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=minimal', // Don't return data, avoids JSON parse errors
        ...extraHeaders
      }
    };
    if (body) opts.body = JSON.stringify(body);
    const res = await fetch(url, opts);
    if (!res.ok) {
      const text = await res.text();
      let err = {};
      try { err = JSON.parse(text); } catch(e) { err = { message: text || res.statusText }; }
      throw new Error(`${table} ${method}: ${err.message || err.code || res.status}`);
    }
    // 204 No Content and 201/200 with empty body — both are success
    const text = await res.text();
    if (!text) return null;
    try { return JSON.parse(text); } catch(e) { return null; }
  }
  let currentPatientOffset = 0;
  const PATIENT_BATCH_SIZE = 20;

  async function fetchPatients(isLoadMore = false) {
    if (!isLoadMore) {
      currentPatientOffset = 0;
      if (patients.length === 0 && $('#patientsList')) {
        let skeletons = '';
        for(let i=0; i<3; i++) {
          skeletons += `
            <div class="patient-card" style="pointer-events:none;">
              <div class="patient-main" style="width: 100%;">
                <div class="patient-avatar" style="background:#e2e8f0; color:transparent; animation: pulse 1.5s infinite;"></div>
                <div class="patient-details" style="width: 100%;">
                  <div class="patient-name" style="height:18px; width:120px; background:#e2e8f0; border-radius:4px; margin-bottom:8px; animation: pulse 1.5s infinite;"></div>
                  <div class="patient-meta" style="display:flex; gap:12px;">
                    <div style="height:12px; width:60px; background:#e2e8f0; border-radius:4px; animation: pulse 1.5s infinite;"></div>
                    <div style="height:12px; width:90px; background:#e2e8f0; border-radius:4px; animation: pulse 1.5s infinite;"></div>
                  </div>
                </div>
              </div>
            </div>`;
        }
        $('#patientsList').innerHTML = skeletons;
      }
    }
    try {
      const data = await sbFetch('patients', 'GET', null, `select=*&user_id=eq.${currentUser.id}&is_deleted=eq.false&order=id.desc&limit=${PATIENT_BATCH_SIZE}&offset=${currentPatientOffset}`);
      console.log('✅ fetchPatients: loaded', data ? data.length : 0, 'patients');
      
      if (data && data.length > 0) {
        if (isLoadMore) {
          patients = [...patients, ...data];
        } else {
          patients = data;
        }
        currentPatientOffset += PATIENT_BATCH_SIZE;
        
        if ($('#btnLoadMorePatients')) {
          $('#btnLoadMorePatients').style.display = (data.length < PATIENT_BATCH_SIZE) ? 'none' : 'inline-block';
        }
      } else if (!isLoadMore) {
        patients = [];
        if ($('#btnLoadMorePatients')) $('#btnLoadMorePatients').style.display = 'none';
      }
      
      saveData(STORAGE_KEYS.PATIENTS, patients);
      if ($('#page-patients').classList.contains('active')) {
        renderPatients($('#patientSearch') ? $('#patientSearch').value : '');
      }
    } catch(e) { 
      console.error('❌ fetchPatients failed:', e.message); 
      showToast('Unable to connect to the cloud right now. Displaying offline cached records.', 'error');
    }
  }

  async function fetchPayments() {
    try {
      const data = await sbFetch('payments', 'GET', null, `select=*&user_id=eq.${currentUser.id}&order=id.desc`);
      if (data) payments = data;
      saveData(STORAGE_KEYS.PAYMENTS, payments);
    } catch(e) { console.error('❌ fetchPayments failed:', e.message); }
  }

  async function migrateLegacyPayments() {
    if (localStorage.getItem(`dc_migrated_payments_v2_${currentUser.id}`)) return;
    if (patients.length === 0) return;

    const legacyPatientsWithBills = patients.filter(p => (parseFloat(p.totalBill) || 0) > 0 || (parseFloat(p.amountPaid) || 0) > 0);
    if (legacyPatientsWithBills.length === 0) {
       localStorage.setItem(`dc_migrated_payments_v2_${currentUser.id}`, 'true');
       return;
    }

    // Don't migrate if there are already payments on the server (avoids duplication on multiple devices)
    if (payments.length > 0) {
       localStorage.setItem(`dc_migrated_payments_v2_${currentUser.id}`, 'true');
       return;
    }

    const payload = legacyPatientsWithBills.map(p => ({
        id: generateId(),
        user_id: currentUser.id,
        patient_id: p.id,
        patient_name: p.name,
        total_bill: parseFloat(p.totalBill) || 0,
        amount_paid: parseFloat(p.amountPaid) || 0,
        payment_date: p.visitDate || (p.createdAt ? p.createdAt.split('T')[0] : todayStr()),
        notes: "Legacy migrated record"
    }));

    try {
        await sbFetch('payments', 'POST', payload);
        payments = [...payload, ...payments];
        saveData(STORAGE_KEYS.PAYMENTS, payments);
        localStorage.setItem(`dc_migrated_payments_v2_${currentUser.id}`, 'true');
        console.log(`✅ Successfully bulk migrated ${payload.length} legacy payments.`);
        if ($('#page-payments')?.classList.contains('active')) renderPayments();
    } catch(err) {
        console.error("Migration error:", err);
    }
  }

  async function fetchReports() {
    try {
      const data = await sbFetch('reports', 'GET', null, `select=*&user_id=eq.${currentUser.id}&order=id.desc`);
      if (data) reports = data;
      saveData(STORAGE_KEYS.REPORTS, reports);
    } catch(e) { console.error('❌ fetchReports failed:', e.message); }
  }
  
  async function fetchAppointments() {
    try {
      if (appointments.length === 0 && $('#appointmentsList')) {
        $('#appointmentsList').innerHTML = `
          <div class="empty-state large" style="animation: pulse 1.5s infinite;">
            <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.5"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg>
            <h3>Loading appointments...</h3>
            <p>Syncing securely with the cloud.</p>
          </div>`;
      }
      const data = await sbFetch('appointments', 'GET', null, `select=*&user_id=eq.${currentUser.id}&is_deleted=eq.false&order=id.desc&limit=200`);
      console.log('✅ fetchAppointments: loaded', data.length, 'appointments');
      appointments = data || [];
      saveData(STORAGE_KEYS.APPOINTMENTS, appointments);
    } catch(e) { 
      console.error('❌ fetchAppointments failed:', e.message); 
      showToast('Unable to connect to the cloud right now. Displaying offline cached records.', 'error');
    }
  }

  async function fetchPersonalInfo() {
    try {
      const data = await sbFetch('personal_info', 'GET', null, `select=*&user_id=eq.${currentUser.id}`);
      if (data && data.length > 0) {
        const pInfo = data[0];
        if (pInfo.full_name) {
          if ($('#personalFullName')) $('#personalFullName').value = pInfo.full_name;
          if ($('#profileName')) $('#profileName').textContent = pInfo.full_name;
          if ($('#profileAvatar')) $('#profileAvatar').textContent = pInfo.full_name.replace('Dr.','').trim().charAt(0).toUpperCase();
        }
        if (pInfo.hospital_name && $('#personalHospitalName')) $('#personalHospitalName').value = pInfo.hospital_name;
        if (pInfo.phone && $('#personalPhoneNumber')) $('#personalPhoneNumber').value = pInfo.phone;
        if (pInfo.hospital_phone && $('#personalHospitalPhone')) $('#personalHospitalPhone').value = pInfo.hospital_phone;
        if (pInfo.hospital_email && $('#personalHospitalEmail')) $('#personalHospitalEmail').value = pInfo.hospital_email;
        if (pInfo.hospital_address && $('#personalHospitalAddress')) $('#personalHospitalAddress').value = pInfo.hospital_address;
      }
    } catch(e) { console.error('❌ fetchPersonalInfo failed:', e.message); }
  }
  
  async function fetchWishlist() {
    try {
      const data = await sbFetch('wishlist', 'GET', null, `select=*&user_id=eq.${currentUser.id}`);
      console.log('✅ fetchWishlist: loaded', data.length, 'wishlist items');
      wishlist = data || [];
      saveData(STORAGE_KEYS.WISHLIST, wishlist);
    } catch(e) { console.error('❌ fetchWishlist failed:', e.message); }
  }

  async function fetchInventory() {
    try {
      const data = await sbFetch('inventory', 'GET', null, `select=*&user_id=eq.${currentUser.id}`);
      console.log('✅ fetchInventory: loaded', data.length, 'inventory entries');
      let invData = {};
      data.forEach(row => {
        invData[row.month] = {
          rent: row.rent || '',
          staff: row.staff || '',
          electricity: row.electricity || '',
          lab: row.lab || '',
          materials: typeof row.materials === 'string' ? JSON.parse(row.materials) : (row.materials || [])
        };
      });
      saveData(STORAGE_KEYS.INVENTORY, invData);
    } catch(e) { console.warn('⚠️ fetchInventory failed (OK if table not yet created):', e.message); }
  }

  // (saveLocal has been replaced by saveData)

  // ==================== NAVIGATION ====================
  const navButtons = $$('.nav-btn');
  const pages = $$('.page');

  function navigateTo(pageId) {
    navButtons.forEach(btn => btn.classList.toggle('active', btn.dataset.page === pageId));
    pages.forEach(page => page.classList.toggle('active', page.id === `page-${pageId}`));
    closeMobileSidebar();

    if (pageId === 'dashboard') refreshDashboard();
    if (pageId === 'patients') renderPatients();
    if (pageId === 'appointments') renderAppointments();
    if (pageId === 'payments') renderPayments();
    if (pageId === 'wishlist') renderWishlist();
    if (pageId === 'boss-referrals') loadBossReferrals();
    if (pageId === 'analytics') renderAnalytics();
    if (pageId === 'inventory') renderInventory();
    if (pageId === 'reviews') window.loadPendingReviews();
  }

  navButtons.forEach(btn => {
    btn.addEventListener('click', () => navigateTo(btn.dataset.page));
  });

  // ==================== MOBILE SIDEBAR ====================
  const sidebar = $('#sidebar');
  const hamburger = $('#hamburger');
  const overlay = $('#sidebarOverlay');

  function openMobileSidebar() {
    sidebar.classList.add('open');
    overlay.classList.add('show');
  }

  function closeMobileSidebar() {
    sidebar.classList.remove('open');
    overlay.classList.remove('show');
  }

  hamburger.addEventListener('click', openMobileSidebar);
  overlay.addEventListener('click', closeMobileSidebar);

  // ==================== DASHBOARD ====================
  function refreshDashboard() {
    const today = todayStr();
    const todayAppts = appointments.filter(a => a.date === today && a.status !== 'Cancelled');
    const pendingAppts = appointments.filter(a => a.status === 'Scheduled' && a.date >= today);
    const totalRevenue = patients.reduce((sum, p) => sum + (parseFloat(p.amountPaid) || 0), 0);

    $('#statPatients').textContent = patients.length;
    $('#statAppointmentsToday').textContent = todayAppts.length;
    $('#statRevenue').textContent = `₹${totalRevenue.toLocaleString('en-IN')}`;
    $('#statPending').textContent = pendingAppts.length;

    // Header date
    $('#headerDate').textContent = new Date().toLocaleDateString('en-IN', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    });

    // Today's schedule
    const scheduleEl = $('#todaySchedule');
    if (todayAppts.length === 0) {
      scheduleEl.innerHTML = `
        <div class="empty-state">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.4"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
          <p>No appointments scheduled for today</p>
        </div>`;
    } else {
      const sorted = [...todayAppts].sort((a, b) => a.time.localeCompare(b.time));
      scheduleEl.innerHTML = sorted.map(appt => {
        const patient = patients.find(p => p.id === appt.patientId);
        return `
          <div class="schedule-item">
            <span class="schedule-time">${formatTime(appt.time)}</span>
            <div class="schedule-info">
              <div class="schedule-patient">${escapeHtml(patient?.name || 'Unknown')}</div>
              <div class="schedule-type">${escapeHtml(appt.type || 'General')}</div>
            </div>
            <span class="status-badge status-${appt.status.toLowerCase().replace(' ', '')}">${escapeHtml(appt.status)}</span>
          </div>`;
      }).join('');
    }

    // Recent patients
    const recentEl = $('#recentPatients');
    if (patients.length === 0) {
      recentEl.innerHTML = `
        <div class="empty-state">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.4"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
          <p>No patients added yet</p>
        </div>`;
    } else {
      const recent = [...patients].reverse().slice(0, 5);
      recentEl.innerHTML = recent.map(p => `
        <div class="recent-item" style="cursor:pointer" data-patient-id="${p.id}">
          <div class="recent-avatar">${getInitials(p.name)}</div>
          <div class="recent-info">
            <div class="recent-name">${escapeHtml(p.name)}</div>
            <div class="recent-condition">${escapeHtml(p.condition || 'No condition noted')}</div>
          </div>
        </div>`).join('');

      recentEl.querySelectorAll('.recent-item').forEach(item => {
        item.addEventListener('click', () => openPatientDetail(item.dataset.patientId));
      });
    }
  }

  // ==================== PATIENTS ====================
  const patientDateInput = $('#patientDateFilter');
  patientDateInput.value = todayStr();
  let patientDateMode = 'all'; // 'date' or 'all' — default to 'all' so patients are always visible

  function renderPatients(filter = '') {
    const list = $('#patientsList');
    let filtered = [...patients].reverse(); // newest first

    // Apply date filter if in date mode
    if (patientDateMode === 'date' && patientDateInput.value) {
      const selectedDate = patientDateInput.value;
      filtered = filtered.filter(p => p.visitDate === selectedDate);
    }

    if (filter) {
      const q = filter.toLowerCase();
      filtered = filtered.filter(p =>
        p.name.toLowerCase().includes(q) ||
        (p.phone && p.phone.includes(q)) ||
        (p.condition && p.condition.toLowerCase().includes(q))
      );
    }

    // Update the active state of date buttons
    if ($('#btnPatientAllDates')) $('#btnPatientAllDates').classList.toggle('btn-active', patientDateMode === 'all');
    if ($('#btnPatientToday')) $('#btnPatientToday').classList.toggle('btn-active', patientDateMode === 'date' && patientDateInput.value === todayStr());

    // Group patients by unique identifier (phone or name)
    const groupedPatients = {};
    filtered.forEach(p => {
      const key = (p.phone || p.name || '').toLowerCase().trim();
      if (!key) return; // Skip empty
      
      if (!groupedPatients[key]) {
        groupedPatients[key] = {
          base: p, // The most recent record
          totalBalance: 0,
          visits: []
        };
      }
      const balance = (parseFloat(p.totalBill) || 0) - (parseFloat(p.amountPaid) || 0);
      groupedPatients[key].totalBalance += balance;
      groupedPatients[key].visits.push(p);
    });

    const groupedList = Object.values(groupedPatients);

    if (groupedList.length === 0) {
      const dateLabel = patientDateMode === 'date' && patientDateInput.value
        ? ` for ${formatDate(patientDateInput.value)}`
        : '';
      list.innerHTML = `
        <div class="empty-state large">
          <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.3"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>
          <h3>${filter ? 'No Matching Patients' : `No Patients${dateLabel}`}</h3>
          <p>${filter ? 'Try a different search term.' : 'Click "Add Patient" to start building your records.'}</p>
        </div>`;
      return;
    }

    list.innerHTML = groupedList.map(group => {
      const p = group.base;
      const balance = group.totalBalance;
      const visitLabel = p.visitDate ? formatDate(p.visitDate) : '';
      return `
        <div class="patient-card" data-patient-id="${p.id}">
          <div class="patient-main">
            <div class="patient-avatar">${getInitials(p.name)}</div>
            <div class="patient-details">
              <div class="patient-name">${escapeHtml(p.name)}</div>
              <div class="patient-meta">
                <span>Age: ${escapeHtml(String(p.age || '-'))}</span>
                <span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="opacity: 0.7;"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg> ${escapeHtml(p.phone || '-')}</span>
                ${visitLabel ? `<span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="opacity: 0.7;"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg> Last Visit: ${visitLabel}</span>` : ''}
                ${balance > 0 ? `<span style="color:var(--brand-highlight); font-weight:600;">Total Balance: ₹${balance.toLocaleString('en-IN')}</span>` : ''}
              </div>
            </div>
          </div>
          <div class="patient-actions">
            <button class="btn btn-secondary btn-sm btn-edit-patient" data-id="${p.id}" title="Edit Latest Visit">✎ Edit</button>
            <button class="btn btn-danger btn-sm btn-delete-patient" data-id="${p.id}" title="Delete Visit">✕</button>
          </div>
        </div>`;
    }).join('');

    // Click card to view detail
    list.querySelectorAll('.patient-card').forEach(card => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('.btn-edit-patient') || e.target.closest('.btn-delete-patient')) return;
        openPatientDetail(card.dataset.patientId);
      });
    });

    // Edit buttons
    list.querySelectorAll('.btn-edit-patient').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openPatientForm(btn.dataset.id);
      });
    });

    // Delete buttons
    list.querySelectorAll('.btn-delete-patient').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const patientId = btn.dataset.id;
        const patientName = patients.find(p => p.id === patientId)?.name || 'this patient';
        
        if (confirm(`Are you absolutely sure you want to delete ${patientName}? This will permanently wipe all their scheduled appointments and wishlist entries.`)) {
          showToast('Deleting patient and associated records...', 'info');
          
          // 1. Explicitly execute deletes using the exact HTTP methods required by the schema (PATCH for soft deletes, DELETE for hard deletes)
          try {
            await Promise.all([
              sbFetch(`patients?id=eq.${patientId}`, 'PATCH', { is_deleted: true }),
              sbFetch(`appointments?patientId=eq.${patientId}`, 'PATCH', { is_deleted: true }),
              sbFetch(`wishlist?patientId=eq.${patientId}`, 'DELETE'),
              sbFetch(`payments?patient_id=eq.${patientId}`, 'DELETE')
            ]);
          } catch (error) {
            console.error("Delete Error:", error);
            showToast(`Failed to execute data deletion cycle: ${error.message}`, 'error');
            return;
          }

          showToast('Patient record and all associated logs fully wiped.', 'success');

          // 2. Refresh local screen data layers immediately from the cloud
          await Promise.all([
            fetchPatients(),
            fetchAppointments(),
            fetchWishlist(),
            fetchPayments()
          ]);
          
          // 3. Re-render active UI sections
          renderPatients($('#patientSearch').value);
          if ($('#page-appointments').classList.contains('active')) renderAppointments();
          if ($('#page-wishlist').classList.contains('active')) renderWishlist();
          if ($('#page-payments').classList.contains('active')) renderPayments();
          refreshDashboard();
        }
      });
    });
  }

  // Patient date navigator controls
  patientDateInput.addEventListener('change', () => {
    patientDateMode = 'date';
    renderPatients($('#patientSearch').value);
  });

  // Removed prev/next patient date listeners at user request

  $('#btnPatientToday').addEventListener('click', () => {
    patientDateInput.value = todayStr();
    patientDateMode = 'date';
    renderPatients($('#patientSearch').value);
  });

  $('#btnPatientAllDates').addEventListener('click', () => {
    patientDateMode = 'all';
    renderPatients($('#patientSearch').value);
  });

  // Patient search
  $('#patientSearch').addEventListener('input', (e) => {
    renderPatients(e.target.value.trim());
  });

  // Universal Custom Select Logic
  document.addEventListener('click', (e) => {
    // 1. Handle Trigger Click
    const trigger = e.target.closest('.custom-select-trigger');
    if (trigger) {
      e.stopPropagation();
      const parentSelect = trigger.closest('.custom-select');
      // Close others
      document.querySelectorAll('.custom-select.open').forEach(sel => {
        if (sel !== parentSelect) sel.classList.remove('open');
      });
      parentSelect.classList.toggle('open');
      return;
    }

    // 2. Handle Option Click
    const option = e.target.closest('.custom-option');
    if (option) {
      e.stopPropagation();
      const parentSelect = option.closest('.custom-select');
      if (!parentSelect) return;
      
      // Find the hidden input (should be right after the .custom-select div)
      let hiddenInput = parentSelect.nextElementSibling;
      while (hiddenInput && hiddenInput.tagName !== 'INPUT') {
        hiddenInput = hiddenInput.nextElementSibling;
      }
      
      const val = option.getAttribute('data-value');
      if (hiddenInput) {
        hiddenInput.value = val;
      }
      
      const displaySpan = parentSelect.querySelector('.custom-select-trigger span');
      if (displaySpan) {
        displaySpan.textContent = option.textContent;
      }
      
      parentSelect.querySelectorAll('.custom-option').forEach(opt => opt.classList.remove('selected'));
      option.classList.add('selected');
      parentSelect.classList.remove('open');
      return;
    }

    // 3. Click outside closes all
    document.querySelectorAll('.custom-select.open').forEach(sel => sel.classList.remove('open'));
  });

  window.setCustomSelectValue = function(inputId, val, defaultText = 'Select...') {
    const hiddenInput = $('#' + inputId);
    if (hiddenInput) hiddenInput.value = val;
    
    const parentSelect = $('#' + inputId + 'Selector');
    if (!parentSelect) return;
    
    const displaySpan = parentSelect.querySelector('.custom-select-trigger span');
    let found = false;
    
    parentSelect.querySelectorAll('.custom-option').forEach(opt => {
      if (opt.getAttribute('data-value') === val) {
        opt.classList.add('selected');
        if (displaySpan) displaySpan.textContent = opt.textContent;
        found = true;
      } else {
        opt.classList.remove('selected');
      }
    });
    
    if (!found && displaySpan) {
      displaySpan.textContent = val ? val : defaultText;
    }
  };


  // Patient Form Modal
  // Phone Masking Logic
  const phoneInput = $('#patientPhone');
  if (phoneInput) {
    phoneInput.addEventListener('input', function(e) {
      let digits = e.target.value.replace(/\D/g, '');
      if (digits.startsWith('91')) digits = digits.substring(2);
      if (digits.length > 10) digits = digits.substring(0, 10);
      
      let formatted = '';
      if (digits.length > 0) {
        formatted = '+91 ';
        if (digits.length > 5) {
          formatted += digits.substring(0, 5) + '-' + digits.substring(5);
        } else {
          formatted += digits;
        }
      }
      e.target.value = formatted;
    });
  }

  function openPatientForm(editId = null, prefillData = null) {
    const modal = $('#patientModal');
    const form = $('#patientForm');
    form.reset();
    $('#patientId').value = '';
    const btn = $('#patientForm button[type="submit"]');
    if(btn) { btn.disabled = false; btn.innerText = 'Save Patient'; }
    window.setCustomSelectValue('patientGender', '', 'Select Gender'); // reset custom gender UI

    function setVisitDate(dateStr) {
      if ($('#patientVisitDate')._flatpickr) {
        $('#patientVisitDate')._flatpickr.setDate(dateStr);
      } else {
        $('#patientVisitDate').value = dateStr;
      }
    }

    if (editId) {
      modal.classList.remove('add-visit-mode');
      const p = patients.find(x => x.id === editId);
      if (!p) return;
      $('#patientModalTitle').textContent = 'Edit Patient';
      $('#patientId').value = p.id;
      $('#patientName').value = p.name || '';
      $('#patientAge').value = p.age || '';
      $('#patientPhone').value = p.phone || '';
      window.setCustomSelectValue('patientGender', p.gender || '', 'Select Gender');
      setVisitDate(p.visitDate || '');
      $('#patientAddress').value = p.address || '';
      $('#patientCondition').value = p.condition || '';
      $('#patientPresentTreatment').value = p.presentTreatment || '';
      $('#patientTotalBill').value = p.totalBill || '';
      $('#patientAmountPaid').value = p.amountPaid || '';
      $('#patientNotes').value = p.notes || '';
    } else if (prefillData) {
      modal.classList.add('add-visit-mode');
      $('#patientModalTitle').textContent = 'Add Patient Visit';
      $('#patientName').value = prefillData.name || '';
      $('#patientAge').value = prefillData.age || '';
      $('#patientPhone').value = prefillData.phone || '';
      window.setCustomSelectValue('patientGender', prefillData.gender || '', 'Select Gender');
      setVisitDate(todayStr());
      $('#patientAddress').value = prefillData.address || '';
      $('#patientCondition').value = prefillData.condition || '';
    } else {
      modal.classList.remove('add-visit-mode');
      $('#patientModalTitle').textContent = 'Add New Patient';
      setVisitDate(todayStr());
    }

    modal.classList.add('show');
    setTimeout(() => $('#patientName').focus(), 100);
  }

  function closePatientFormModal() {
    $('#patientModal').classList.remove('show');
  }

  if ($('#btnLoadMorePatients')) {
    $('#btnLoadMorePatients').addEventListener('click', () => fetchPatients(true));
  }
  $('#btnAddPatient').addEventListener('click', () => openPatientForm());

  // PDF Download — open filter modal
  $('#btnDownloadPDF').addEventListener('click', () => {
    if (patients.length === 0) {
      showToast('No patient records to download.', 'error');
      return;
    }
    // Set month picker to current month
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    $('#downloadMonthFilter').value = currentMonth;
    updateDownloadFilterCount();
    $('#downloadFilterModal').classList.add('show');
  });

  function closeDownloadFilterModal() {
    $('#downloadFilterModal').classList.remove('show');
  }

  $('#closeDownloadFilterModal').addEventListener('click', closeDownloadFilterModal);

  function getMonthLabel(monthStr) {
    if (!monthStr) return '';
    const [year, month] = monthStr.split('-');
    const d = new Date(parseInt(year), parseInt(month) - 1, 1);
    return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  }

  function filterPatientsByMonth(monthStr) {
    if (!monthStr) return patients;
    // monthStr is "YYYY-MM"
    return patients.filter(p => {
      if (!p.visitDate) return false;
      return p.visitDate.startsWith(monthStr);
    });
  }

  function updateDownloadFilterCount() {
    const monthStr = $('#downloadMonthFilter').value;
    const filtered = filterPatientsByMonth(monthStr);
    $('#downloadFilterCount').textContent = `${filtered.length} patient${filtered.length !== 1 ? 's' : ''}`;
  }

  $('#downloadMonthFilter').addEventListener('change', updateDownloadFilterCount);

  $('#downloadSelectedMonth').addEventListener('click', () => {
    const monthStr = $('#downloadMonthFilter').value;
    if (!monthStr) {
      showToast('Please select a month.', 'error');
      return;
    }
    const filtered = filterPatientsByMonth(monthStr);
    if (filtered.length === 0) {
      showToast(`No patients found for ${getMonthLabel(monthStr)}.`, 'error');
      return;
    }
    closeDownloadFilterModal();
    generatePDF(filtered, `Patient Records — ${getMonthLabel(monthStr)}`);
  });

  $('#downloadAllMonths').addEventListener('click', () => {
    closeDownloadFilterModal();
    generatePDF(patients, 'Patient Records — All Time');
  });

  function generatePDF(patientList, reportTitle) {
    const today = new Date().toLocaleDateString('en-IN', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    });
    
    const docName = document.getElementById('profileName') ? document.getElementById('profileName').textContent : 'Doctor';
    const docAvatar = document.getElementById('profileAvatar') ? document.getElementById('profileAvatar').textContent : 'Dr';

    let totalBillSum = 0, totalPaidSum = 0;
    patientList.forEach(p => {
      totalBillSum += parseFloat(p.totalBill) || 0;
      totalPaidSum += parseFloat(p.amountPaid) || 0;
    });
    const totalBalance = totalBillSum - totalPaidSum;

    const rows = patientList.map((p, idx) => {
      const total = parseFloat(p.totalBill) || 0;
      const paid = parseFloat(p.amountPaid) || 0;
      const balance = total - paid;
      const status = balance <= 0 ? 'Paid' : balance >= total ? 'Unpaid' : 'Incomplete';
      const statusColor = status === 'Paid' ? '#059669' : '#dc2626'; // Both Unpaid and Incomplete are red
      const balanceColor = balance > 0 ? '#dc2626' : '#059669';
      const visitDateStr = p.visitDate ? new Date(p.visitDate + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
      return `<tr>
        <td style="text-align:center;color:#64748b;">${idx + 1}</td>
        <td><strong>${escapeHtml(p.name || '—')}</strong></td>
        <td style="text-align:center;">${p.age || '—'}</td>
        <td style="text-align:center;">${escapeHtml(p.gender || '—')}</td>
        <td>${escapeHtml(p.phone || '—')}</td>
        <td style="text-align:center;">${visitDateStr}</td>
        <td style="font-size:11px;">${escapeHtml(p.presentTreatment || p.condition || '—')}</td>
        <td style="text-align:right;">₹${total.toLocaleString('en-IN')}</td>
        <td style="text-align:right;color:#059669;font-weight:600;">₹${paid.toLocaleString('en-IN')}</td>
        <td style="text-align:right;color:${balanceColor};font-weight:600;">₹${balance.toLocaleString('en-IN')}</td>
        <td style="text-align:center;"><span style="background:${statusColor}18;color:${statusColor};padding:3px 12px;border-radius:20px;font-size:10px;font-weight:700;letter-spacing:0.3px;">${status}</span></td>
      </tr>`;
    }).join('');

    const clinicName = document.getElementById('personalHospitalName') && document.getElementById('personalHospitalName').value ? document.getElementById('personalHospitalName').value : 'My Clinic';
    const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>${escapeHtml(clinicName)} — ${escapeHtml(reportTitle)}</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Poppins:wght@600;700&display=swap');
  * { margin:0; padding:0; box-sizing:border-box; }
  body { font-family:'Plus Jakarta Sans',sans-serif; background:#f1f5f9; color:#1e293b; padding:20px; }
  @media print {
    body { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; background:#fff; padding:0; }
    @page { size: A4 landscape; margin: 8mm 10mm; }
    .no-print { display:none !important; }
    .pdf-container { box-shadow: none !important; border: none !important; padding: 0 !important; }
  }
  .pdf-container { max-width: 1100px; margin: 0 auto; background: #fff; border-radius: 20px; box-shadow: 0 10px 30px rgba(0,0,0,0.05); overflow: hidden; border: 1px solid rgba(0,0,0,0.05); }
  .header { position:relative; background:#fff; border-bottom:1px solid #e2e8f0; padding:24px 32px; display:flex; justify-content:space-between; align-items:center; }
  .brand { display:flex; align-items:center; }
  .sidebar-logo { height: 58px; width: auto; object-fit: contain; }
  .header-right { text-align:right; }
  .content { padding:28px 32px; background:#fff; }
  .title-section { margin-bottom:24px; }
  .title-section h1 { font-family:'Poppins', sans-serif; font-size:22px; font-weight:700; color:#0f172a; margin-bottom:4px; letter-spacing: -0.5px; }
  .title-section .subtitle { font-size:13px; color:#64748b; margin-top:2px; }
  .title-section .accent-line { width:60px; height:3px; background:linear-gradient(90deg,#3b82f6,#8b5cf6); border-radius:3px; margin-top:8px; }
  .summary-cards { display:flex; gap:16px; margin-bottom:28px; }
  .summary-card { flex:1; padding:16px 20px; border-radius:14px; position:relative; overflow:hidden; border: 1px solid #e2e8f0; background: #fff; box-shadow: 0 2px 10px rgba(0,0,0,0.02); }
  .summary-card::before { content:''; position:absolute; top:0; left:0; right:0; height:3px; }
  .sc-count::before { background:linear-gradient(90deg,#3b82f6,#60a5fa); }
  .sc-total::before { background:linear-gradient(90deg,#8b5cf6,#a78bfa); }
  .sc-paid::before { background:linear-gradient(90deg,#10b981,#34d399); }
  .sc-balance::before { background:linear-gradient(90deg,#ef4444,#f87171); }
  .summary-card .label { font-size:11px; color:#64748b; font-weight:600; letter-spacing:0.5px; }
  .summary-card .value { font-family:'Poppins', sans-serif; font-size:24px; font-weight:700; margin-top:6px; color:#0f172a; letter-spacing: -0.5px; }
  table { width:100%; border-collapse:separate; border-spacing:0; font-size:13px; border:1px solid #e2e8f0; border-radius:12px; overflow:hidden; }
  thead th { background:#f8fafc; color:#475569; padding:12px 16px; text-align:left; font-size:11px; font-weight:600; text-transform:uppercase; letter-spacing:0.5px; border-bottom:1px solid #e2e8f0; }
  tbody td { padding:12px 16px; border-bottom:1px solid #f1f5f9; vertical-align:middle; color:#334155; font-weight: 500; }
  tbody tr:nth-child(even) { background:#fbfcfd; }
  tbody tr:last-child td { border-bottom:none; }
  tfoot td { padding:14px 16px; background:#f8fafc; font-weight:700; border-top:1px solid #e2e8f0; font-size:13px; color:#0f172a; }
  .footer { margin-top:32px; padding-top:16px; border-top:1px solid #e2e8f0; display:flex; justify-content:space-between; font-size:10px; color:#94a3b8; font-weight: 500; }
  .print-btn { position:fixed; bottom:24px; right:24px; background:linear-gradient(135deg,#3b82f6,#8b5cf6); color:#fff; border:none; padding:14px 28px; border-radius:12px; font-family:inherit; font-size:15px; font-weight:600; cursor:pointer; box-shadow:0 4px 20px rgba(59,130,246,0.35); z-index:100; transition:transform 0.15s; }
  .print-btn:hover { transform:translateY(-2px); box-shadow:0 6px 28px rgba(59,130,246,0.45); }
</style>
</head>
<body>
<div class="pdf-container">
  <div class="header">
    <div class="brand" style="display: flex; align-items: center; gap: 10px;">
      <img class="sidebar-logo" style="max-height: 40px;" src="${window.location.origin}/logo-dark.webp?v=8" alt="${escapeHtml(clinicName)}" onerror="this.style.display='none'" />
      <div style="font-family: 'Plus Jakarta Sans', sans-serif; display: flex; flex-direction: column; justify-content: center;">
        <span style="font-size: 8px; font-weight: 600; color: #64748b; text-transform: uppercase; letter-spacing: 1px;">Powered by</span>
        <span style="font-size: 11px; font-weight: 700; color: #0f172a; letter-spacing: 0.5px;">Orion Dentals</span>
      </div>
    </div>

    <div style="position: absolute; left: 50%; transform: translateX(-50%); text-align: center; font-family: 'Poppins', sans-serif;">
      <div style="font-size: 26px; font-weight: 700; letter-spacing: 5px; color: #0f172a; margin-bottom: 2px;">${escapeHtml(clinicName)}</div>
    </div>

    <div class="header-right">
      <div style="display: flex; align-items: center; gap: 12px; text-align: left; justify-content: flex-end;">
        <div style="width: 40px; height: 40px; border-radius: 50%; background: linear-gradient(135deg, #6366f1, #8b5cf6); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 13px; color: white;">${docAvatar}</div>
        <div style="display: flex; flex-direction: column;">
          <span style="font-size: 13px; font-weight: 600; color: #0f172a;">${docName}</span>
          <span style="font-size: 11px; color: #64748b;">Dental Surgeon</span>
          <span style="font-size: 10px; color: #94a3b8; margin-top: 2px;">${today}</span>
        </div>
      </div>
    </div>
  </div>

  <div class="content">
    <div class="title-section">
      <h1>${escapeHtml(reportTitle)}</h1>
      <div class="accent-line"></div>
    </div>

    <div class="summary-cards">
      <div class="summary-card sc-count">
        <div class="label">Total Patients</div>
        <div class="value">${patientList.length}</div>
      </div>
      <div class="summary-card sc-total">
        <div class="label">Total Billed</div>
        <div class="value">₹${totalBillSum.toLocaleString('en-IN')}</div>
      </div>
      <div class="summary-card sc-paid">
        <div class="label">Total Received</div>
        <div class="value">₹${totalPaidSum.toLocaleString('en-IN')}</div>
      </div>
      <div class="summary-card sc-balance">
        <div class="label">Outstanding</div>
        <div class="value">₹${totalBalance.toLocaleString('en-IN')}</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th style="width:30px;text-align:center;">#</th>
          <th>Patient Name</th>
          <th style="text-align:center;">Age</th>
          <th style="text-align:center;">Gender</th>
          <th>Phone</th>
          <th style="text-align:center;">Visit Date</th>
          <th>Present Treatment</th>
          <th style="text-align:right;">Total Bill</th>
          <th style="text-align:right;">Paid</th>
          <th style="text-align:right;">Balance</th>
          <th style="text-align:center;">Status</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
      <tfoot>
        <tr>
          <td></td>
          <td>TOTALS</td>
          <td></td><td></td><td></td><td></td><td></td>
          <td style="text-align:right;">₹${totalBillSum.toLocaleString('en-IN')}</td>
          <td style="text-align:right;color:#059669;">₹${totalPaidSum.toLocaleString('en-IN')}</td>
          <td style="text-align:right;color:${totalBalance > 0 ? '#dc2626' : '#059669'};">₹${totalBalance.toLocaleString('en-IN')}</td>
          <td></td>
        </tr>
      </tfoot>
    </table>

    <div class="footer">
      <span>${escapeHtml(clinicName)} — Confidential Patient Records</span>
      <span>Generated on ${new Date().toLocaleDateString()}</span>
    </div>
  </div>

  <button class="print-btn no-print" onclick="window.print()">📥 Save as PDF</button>

</body>
</html>`;

    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(html);
      printWindow.document.close();
    } else {
      showToast('Pop-up blocked! Please allow pop-ups for this site.', 'error');
    }
  }

  function generateBillPDF(p) {
    if (!p) return;
    
    const today = new Date().toLocaleDateString('en-IN', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    });
    const visitDateStr = p.visitDate ? new Date(p.visitDate + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

    const docName = document.getElementById('profileName') ? document.getElementById('profileName').textContent : 'Doctor';
    const docAvatar = document.getElementById('profileAvatar') ? document.getElementById('profileAvatar').textContent : 'Dr';

    const totalBill = parseFloat(p.totalBill) || 0;
    const amountPaid = parseFloat(p.amountPaid) || 0;
    const balance = totalBill - amountPaid;
    const status = balance <= 0 ? 'Paid' : balance >= totalBill ? 'Unpaid' : 'Partial';
    const statusColor = status === 'Paid' ? '#059669' : (status === 'Partial' ? '#d97706' : '#dc2626');
    const balanceColor = balance > 0 ? '#dc2626' : '#059669';

    const clinicName = document.getElementById('personalHospitalName') && document.getElementById('personalHospitalName').value ? document.getElementById('personalHospitalName').value : 'My Clinic';
    const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>${escapeHtml(clinicName)} — Invoice: ${escapeHtml(p.name)}</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Poppins:wght@600;700&display=swap');
  * { margin:0; padding:0; box-sizing:border-box; }
  body { font-family:'Plus Jakarta Sans',sans-serif; background:#f1f5f9; color:#1e293b; padding:20px; }
  @media print {
    body { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; background:#fff; padding:0; }
    @page { size: A4 portrait; margin: 8mm 10mm; }
    .no-print { display:none !important; }
    .pdf-container { box-shadow: none !important; border: none !important; padding: 0 !important; }
  }
  .pdf-container { max-width: 800px; margin: 0 auto; background: #fff; border-radius: 20px; box-shadow: 0 10px 30px rgba(0,0,0,0.05); overflow: hidden; border: 1px solid rgba(0,0,0,0.05); }
  .header { position:relative; background:#fff; border-bottom:1px solid #e2e8f0; padding:24px 32px; display:flex; justify-content:space-between; align-items:center; }
  .brand { display:flex; align-items:center; }
  .sidebar-logo { height: 58px; width: auto; object-fit: contain; }
  .header-right { text-align:right; }
  .content { padding:28px 32px; background:#fff; }
  .title-section { margin-bottom:24px; display: flex; justify-content: space-between; align-items: flex-start; }
  .title-section h1 { font-family:'Poppins', sans-serif; font-size:26px; font-weight:700; color:#0f172a; margin-bottom:4px; letter-spacing: -0.5px; }
  .title-section .subtitle { font-size:13px; color:#64748b; margin-top:2px; }
  .title-section .accent-line { width:60px; height:4px; background:linear-gradient(90deg,#9DD2FA,#1E3A8A); border-radius:3px; margin-top:8px; }
  .status-badge { background:${statusColor}15; color:${statusColor}; padding:6px 14px; border-radius:20px; font-size:12px; font-weight:700; letter-spacing:0.5px; text-transform:uppercase; border: 1px solid ${statusColor}30; }
  
  .details-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-bottom: 32px; background: #f8fafc; padding: 20px; border-radius: 12px; border: 1px solid #e2e8f0; }
  .detail-group { display: flex; flex-direction: column; gap: 4px; }
  .detail-label { font-size: 11px; color: #64748b; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; }
  .detail-value { font-size: 14px; color: #0f172a; font-weight: 600; }
  
  .invoice-table { width:100%; border-collapse:separate; border-spacing:0; font-size:14px; border:1px solid #e2e8f0; border-radius:12px; overflow:hidden; margin-bottom: 32px; }
  .invoice-table th { background:#f1f5f9; color:#475569; padding:14px 20px; text-align:left; font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:0.5px; border-bottom:1px solid #e2e8f0; }
  .invoice-table td { padding:16px 20px; border-bottom:1px solid #f1f5f9; vertical-align:top; color:#334155; font-weight: 500; }
  
  .totals-section { width: 320px; margin-left: auto; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; margin-bottom: 32px; }
  .total-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; font-size: 14px; color: #475569; font-weight: 500; }
  .total-row:last-child { margin-bottom: 0; padding-top: 12px; border-top: 1px dashed #cbd5e1; font-size: 16px; color: #0f172a; font-weight: 700; }
  .total-row .value { font-family: 'Poppins', sans-serif; font-weight: 600; color: #0f172a; }
  .total-row.balance .value { color: ${balanceColor}; font-weight: 700; }
  
  .footer { margin-top:32px; padding-top:16px; border-top:1px solid #e2e8f0; display:flex; justify-content:space-between; font-size:10px; color:#94a3b8; font-weight: 500; }
  .print-btn { position:fixed; bottom:24px; right:24px; background:linear-gradient(135deg,#9DD2FA,#1E3A8A); color:#fff; border:none; padding:14px 28px; border-radius:12px; font-family:inherit; font-size:15px; font-weight:600; cursor:pointer; box-shadow:0 4px 20px rgba(30,58,138,0.3); z-index:100; transition:transform 0.15s; }
  .print-btn:hover { transform:translateY(-2px); box-shadow:0 6px 28px rgba(30,58,138,0.4); }
</style>
</head>
<body>
<div class="pdf-container">
  <div class="header">
    <div class="brand" style="display: flex; align-items: center; gap: 10px;">
      <img class="sidebar-logo" style="max-height: 40px;" src="${window.location.origin}/logo-dark.webp?v=8" alt="${escapeHtml(clinicName)}" onerror="this.style.display='none'" />
      <div style="font-family: 'Plus Jakarta Sans', sans-serif; display: flex; flex-direction: column; justify-content: center;">
        <span style="font-size: 8px; font-weight: 600; color: #64748b; text-transform: uppercase; letter-spacing: 1px;">Powered by</span>
        <span style="font-size: 11px; font-weight: 700; color: #0f172a; letter-spacing: 0.5px;">Orion Dentals</span>
      </div>
    </div>

    <div style="position: absolute; left: 50%; transform: translateX(-50%); text-align: center;">
      <div class="hospital-name" style="font-family: 'Montserrat', sans-serif; font-size: 26px; font-weight: 700; text-transform: uppercase; letter-spacing: 2px; color: #0f172a; margin-bottom: 2px;">${escapeHtml(clinicName)}</div>
    </div>

    <div class="header-right">
      <div style="display: flex; align-items: center; gap: 12px; text-align: left; justify-content: flex-end;">
        <div style="width: 40px; height: 40px; border-radius: 50%; background: linear-gradient(135deg, #9DD2FA, #1E3A8A); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 13px; color: white; display: none;">${docAvatar}</div>
        <div style="display: flex; flex-direction: column;">
          <span style="font-size: 13px; font-weight: 600; color: #0f172a;">${docName}</span>
          <span style="font-size: 11px; color: #64748b;">Dental Surgeon</span>
          <span style="font-size: 10px; color: #94a3b8; margin-top: 2px; display: none;">${today}</span>
        </div>
      </div>
    </div>
  </div>

  <div class="content">
    <div class="title-section">
      <div>
        <h1>Invoice / Receipt</h1>
        
        <div class="accent-line"></div>
      </div>
      <div style="text-align: right;">
        <div class="subtitle" style="margin-top: 8px;">Invoice Date: <strong>${today}</strong></div>
      </div>
    </div>

    <div class="details-grid">
      <div class="detail-group">
        <span class="detail-label">Billed To</span>
        <span class="detail-value" style="font-size: 16px;">${escapeHtml(p.name)}</span>
        <span class="detail-value" style="font-weight: 500; color: #475569; margin-top: 2px;">Phone: ${escapeHtml(p.phone || '—')}</span>
        <span class="detail-value" style="font-weight: 500; color: #475569; margin-top: 2px;">Age/Gender: ${p.age || '—'} / ${escapeHtml(p.gender || '—')}</span>
        <span class="detail-value" style="font-weight: 500; color: #475569; margin-top: 2px;">Address: ${escapeHtml(p.address || '—')}</span>
      </div>
      <div class="detail-group" style="text-align: right;">
        <span class="detail-label">Service Information</span>
        <span class="detail-value" style="margin-top: 2px;">Visit Date: ${visitDateStr}</span>
        <div style="margin-top: 10px;">
          <span class="status-badge">${status}</span>
        </div>
        <span class="detail-value" style="margin-top: 2px; display: none;">Patient ID: #${(p.id || 'N/A').toString().padStart(4, '0')}</span>
      </div>
    </div>

    <table class="invoice-table">
      <thead>
        <tr>
          <th>Description of Service / Treatment</th>
          <th style="text-align: right; width: 150px;">Amount</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>
            <div style="font-weight: 600; color: #0f172a; margin-bottom: 4px;">Dental Treatment</div>
            <div style="font-size: 13px; color: #64748b; line-height: 1.5;">${escapeHtml(p.condition || p.presentTreatment || 'General Consultation / Treatment')}</div>
          </td>
          <td style="text-align: right; font-family: 'Poppins', sans-serif; font-weight: 600; color: #0f172a;">
            ₹${totalBill.toLocaleString('en-IN')}
          </td>
        </tr>
      </tbody>
    </table>

    <div class="totals-section">
      <div class="total-row">
        <span>Subtotal</span>
        <span class="value">₹${totalBill.toLocaleString('en-IN')}</span>
      </div>
      <div class="total-row" style="color: #059669;">
        <span>Amount Paid</span>
        <span class="value">- ₹${amountPaid.toLocaleString('en-IN')}</span>
      </div>
      <div class="total-row balance">
        <span>Balance Due</span>
        <span class="value">₹${balance.toLocaleString('en-IN')}</span>
      </div>
    </div>

    <div class="footer">
      <span>${escapeHtml(clinicName)} — Thank you for your business!</span>
      <span>Generated on ${today}</span>
    </div>
  </div>

  <button class="print-btn no-print" onclick="window.print()">📥 Print / Save Bill</button>

</body>
</html>`;

    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(html);
      printWindow.document.close();
    } else {
      showToast('Pop-up blocked! Please allow pop-ups for this site.', 'error');
    }
  }

  $('#closePatientModal').addEventListener('click', closePatientFormModal);
  $('#cancelPatient').addEventListener('click', closePatientFormModal);

  $('#patientForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const btn = $('#patientForm button[type="submit"]');
    if(btn) { btn.disabled = true; btn.innerText = 'Saving...'; }

    const id = $('#patientId').value;
    const data = {
      user_id: currentUser.id,
      name: $('#patientName').value.trim(),
      age: parseInt($('#patientAge').value) || null,
      phone: $('#patientPhone').value.trim(),
      gender: $('#patientGender').value,
      visitDate: $('#patientVisitDate').value,
      address: $('#patientAddress').value.trim(),
      condition: $('#patientCondition').value.trim(),
      presentTreatment: $('#patientPresentTreatment').value.trim(),
      totalBill: parseFloat($('#patientTotalBill').value) || 0,
      amountPaid: parseFloat($('#patientAmountPaid').value) || 0,
      notes: $('#patientNotes').value.trim(),
    };

    if (!data.name) {
      showToast('Please enter patient name', 'error');
      return;
    }

    const oldPatients = [...patients];

    if (id) {
      const idx = patients.findIndex(p => p.id === id);
      if (idx !== -1) {
        patients[idx] = { ...patients[idx], ...data, updatedAt: new Date().toISOString() };
      }
    } else {
      patients.push({ id: generateId(), ...data, createdAt: new Date().toISOString() });
    }

    // 1. Instantly update the UI
    closePatientFormModal();
    renderPatients($('#patientSearch').value);
    refreshDashboard();
    // showToast(id ? 'Updating patient...' : 'Adding patient...', 'info'); // removed to avoid double toast

    // 2. Fire off network request in background
    const dbData = { ...patients.find(p => p.id === (id || patients[patients.length-1].id)) };

    const savePromise = id
      ? sbFetch(`patients?id=eq.${id}`, 'PATCH', dbData)
      : sbFetch('patients', 'POST', dbData);

    savePromise.then((res) => {
      // Optional: if Supabase returns the new record, use its ID. Otherwise, use our local ID.
      const savedPatient = (res && Array.isArray(res) && res.length > 0) ? res[0] : dbData;
      
      if (data.totalBill > 0 || data.amountPaid > 0) {
        const paymentId = generateId();
        const paymentData = {
          id: paymentId,
          user_id: currentUser.id,
          patient_id: savedPatient.id,
          patient_name: savedPatient.name,
          total_bill: data.totalBill,
          amount_paid: data.amountPaid,
          payment_date: data.visitDate || new Date().toISOString().split('T')[0],
          notes: data.notes
        };
        
        payments.unshift({ ...paymentData, created_at: new Date().toISOString() });
        saveData(STORAGE_KEYS.PAYMENTS, payments);
        if ($('#page-payments').classList.contains('active')) renderPayments();
        
        sbFetch('payments', 'POST', paymentData).catch(err => console.error("Payment Save Error:", err));
      }

      saveData(STORAGE_KEYS.PATIENTS, patients);
      showToast(id ? `Patient '${data.name}' successfully updated` : `Patient '${data.name}' successfully added`, 'success');
    }).catch((err) => {
      console.error("Save Error:", err);
      showToast('⚠️ Network connection poor. Please check your internet.', 'error');
      // Rollback on failure
      patients = oldPatients;
      saveData(STORAGE_KEYS.PATIENTS, patients);
      renderPatients($('#patientSearch').value);
      refreshDashboard();
    });
  });

  // Patient Detail Modal
  function openPatientDetail(patientId) {
    const baseP = patients.find(x => x.id === patientId);
    if (!baseP) return;

    const key = (baseP.phone || baseP.name || '').toLowerCase().trim();
    const allVisits = patients.filter(x => {
      const k = (x.phone || x.name || '').toLowerCase().trim();
      return k === key;
    }).sort((a, b) => new Date(b.visitDate || 0) - new Date(a.visitDate || 0));

    let currentlyViewingPatient = baseP;

    let btnAddVisit = $('#btnAddVisit');
    if (btnAddVisit) {
      btnAddVisit.style.display = 'flex';
      const newBtn = btnAddVisit.cloneNode(true);
      btnAddVisit.parentNode.replaceChild(newBtn, btnAddVisit);
      newBtn.addEventListener('click', () => {
        closeDetailModal();
        openPatientForm(null, baseP);
      });
    }

    let btnGenerateBill = $('#btnGenerateBill');
    if (btnGenerateBill) {
      btnGenerateBill.style.display = 'flex';
      const newBillBtn = btnGenerateBill.cloneNode(true);
      btnGenerateBill.parentNode.replaceChild(newBillBtn, btnGenerateBill);
      newBillBtn.addEventListener('click', () => {
        generateBillPDF(currentlyViewingPatient);
      });
    }

    $('#detailPatientName').textContent = baseP.name;
    $('#patientDetailModal').classList.add('show');

    function renderVisit(p) {
      currentlyViewingPatient = p;
      const balance = (parseFloat(p.totalBill) || 0) - (parseFloat(p.amountPaid) || 0);
      const patientAppts = appointments.filter(a => a.patientId === p.id)
        .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));

      let visitSelector = '';
      if (allVisits.length > 1) {
        visitSelector = `
          <div class="detail-section" style="margin-bottom: 24px;">
            <div class="form-group" style="margin-bottom: 0;">
              <label style="display: flex; align-items: center; gap: 6px;">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="color: var(--primary)"><path d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                Select Visit Record
              </label>
              
              <div class="custom-select" id="visitHistorySelector">
                <div class="custom-select-trigger" id="visitHistoryTrigger">
                  <span id="visitHistoryDisplay">
                    ${p.visitDate ? formatDate(p.visitDate) : 'Unknown Date'} ${p.id === allVisits[0].id ? '(Latest)' : ''} — Bill: ₹${(parseFloat(p.totalBill) || 0).toLocaleString('en-IN')}
                  </span>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"></path></svg>
                </div>
                <div class="custom-select-options">
                  ${allVisits.map((v, i) => `
                    <div class="custom-option ${v.id === p.id ? 'selected' : ''}" data-value="${v.id}">
                      ${v.visitDate ? formatDate(v.visitDate) : 'Unknown Date'} ${i === 0 ? '(Latest)' : ''} — Bill: ₹${(parseFloat(v.totalBill) || 0).toLocaleString('en-IN')}
                    </div>
                  `).join('')}
                </div>
              </div>
              
            </div>
          </div>
        `;
      }

      $('#patientDetailBody').innerHTML = `
        ${visitSelector}
        <div class="detail-section">
          <h3>Personal Information</h3>
          <div class="detail-grid">
            <div class="detail-item">
              <div class="detail-label">Full Name</div>
              <div class="detail-value">${escapeHtml(p.name)}</div>
            </div>
            <div class="detail-item">
              <div class="detail-label">Age</div>
              <div class="detail-value">${p.age || '—'} ${p.gender ? `(${escapeHtml(p.gender)})` : ''}</div>
            </div>
            <div class="detail-item">
              <div class="detail-label">Phone</div>
              <div class="detail-value">${escapeHtml(p.phone || '—')}</div>
            </div>
            <div class="detail-item">
              <div class="detail-label">Visit Date</div>
              <div class="detail-value">${p.visitDate ? formatDate(p.visitDate) : '—'}</div>
            </div>
            <div class="detail-item full">
              <div class="detail-label">Address</div>
              <div class="detail-value">${escapeHtml(p.address || '—')}</div>
            </div>
          </div>
        </div>

        <div class="detail-section">
          <h3>Medical Information</h3>
          <div class="detail-grid">
            <div class="detail-item full">
              <div class="detail-label">Medical Condition</div>
              <div class="detail-value">${escapeHtml(p.condition || '—')}</div>
            </div>
            <div class="detail-item full">
              <div class="detail-label">Present Treatment</div>
              <div class="detail-value">${escapeHtml(p.presentTreatment || '—')}</div>
            </div>
            <div class="detail-item full">
              <div class="detail-label">Notes</div>
              <div class="detail-value">${escapeHtml(p.notes || '—')}</div>
            </div>
          </div>
        </div>

        <div class="detail-section">
          <h3>Payment Summary</h3>
          <div class="detail-grid">
            <div class="detail-item">
              <div class="detail-label">Total Bill</div>
              <div class="detail-value amount-total">₹${(parseFloat(p.totalBill) || 0).toLocaleString('en-IN')}</div>
            </div>
            <div class="detail-item">
              <div class="detail-label">Amount Paid</div>
              <div class="detail-value amount-paid">₹${(parseFloat(p.amountPaid) || 0).toLocaleString('en-IN')}</div>
            </div>
            <div class="detail-item full">
              <div class="detail-label">Outstanding Balance</div>
              <div class="detail-value ${balance > 0 ? 'amount-pending' : 'amount-paid'}">₹${balance.toLocaleString('en-IN')}</div>
            </div>
          </div>
        </div>

        ${patientAppts.length > 0 ? `
        <div class="detail-section">
          <h3>Appointment History</h3>
          ${patientAppts.map(a => `
            <div class="schedule-item">
              <span class="schedule-time">${formatDate(a.date)}</span>
              <div class="schedule-info">
                <div class="schedule-patient">${formatTime(a.time)} — ${escapeHtml(a.type || 'General')}</div>
                <div class="schedule-type">${escapeHtml(a.notes || '')}</div>
              </div>
              <span class="status-badge status-${a.status.toLowerCase().replace(' ', '')}">${escapeHtml(a.status)}</span>
            </div>
          `).join('')}
        </div>` : ''}

        <div class="detail-actions">
          <button class="btn btn-primary btn-sm" id="detailEditBtn">✎ Edit This Visit</button>
          <button class="btn btn-secondary btn-sm" id="detailApptBtn">+ Schedule Appointment</button>
        </div>`;

      // Wire up dynamic listeners
      setTimeout(() => {
        const selectContainer = $('#visitHistorySelector');
        const trigger = $('#visitHistoryTrigger');
        
        if (selectContainer && trigger) {
          trigger.addEventListener('click', (e) => {
            e.stopPropagation();
            selectContainer.classList.toggle('open');
          });

          // Close dropdown when clicking outside
          document.addEventListener('click', function closeDropdown(e) {
            if (selectContainer && !selectContainer.contains(e.target)) {
              selectContainer.classList.remove('open');
              // Remove listener when modal closes or unmounts
              if (!$('#patientDetailModal').classList.contains('show')) {
                document.removeEventListener('click', closeDropdown);
              }
            }
          });

          selectContainer.querySelectorAll('.custom-option').forEach(option => {
            option.addEventListener('click', (e) => {
              e.stopPropagation();
              const selectedVisitId = option.getAttribute('data-value');
              selectContainer.classList.remove('open');
              
              if (selectedVisitId !== p.id) {
                const selectedVisit = allVisits.find(x => x.id === selectedVisitId);
                if (selectedVisit) renderVisit(selectedVisit);
              }
            });
          });
        }

        const editBtn = $('#detailEditBtn');
        const apptBtn = $('#detailApptBtn');
        if (editBtn) {
          editBtn.addEventListener('click', () => {
            closeDetailModal();
            openPatientForm(p.id);
          });
        }
        if (apptBtn) {
          apptBtn.addEventListener('click', () => {
            closeDetailModal();
            openAppointmentForm(null, p.id);
          });
        }
      }, 50);
    }

    // Render the initial selected visit
    renderVisit(baseP);
  }

  function closeDetailModal() {
    $('#patientDetailModal').classList.remove('show');
  }

  $('#closeDetailModal').addEventListener('click', closeDetailModal);

  // ==================== APPOINTMENTS ====================
  const dateInput = $('#appointmentDate');
  dateInput.value = todayStr();

  function renderAppointments(filter = '') {
    const date = dateInput.value;
    if ($('#btnToday')) $('#btnToday').classList.toggle('btn-active', date === todayStr());
    const list = $('#appointmentsList');
    let dayAppts = appointments
      .filter(a => a.date === date && patients.some(p => p.id === a.patientId))
      .sort((a, b) => a.time.localeCompare(b.time));

    if (filter) {
      const q = filter.toLowerCase();
      dayAppts = dayAppts.filter(appt => {
        const patient = patients.find(p => p.id === appt.patientId);
        return patient && patient.name.toLowerCase().includes(q);
      });
    }

    if (dayAppts.length === 0) {
      list.innerHTML = `
        <div class="empty-state large">
          <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.3"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
          <h3>No Appointments</h3>
          <p>No appointments scheduled for ${formatDate(date)}.</p>
        </div>`;
      return;
    }

    list.innerHTML = dayAppts.map(appt => {
      const patient = patients.find(p => p.id === appt.patientId);
      const statusClass = appt.status.toLowerCase().replace(' ', '');
      return `
        <div class="appointment-card" data-id="${appt.id}">
          <span class="appt-time">${formatTime(appt.time)}</span>
          <div class="appt-info">
            <div class="appt-patient-name">${escapeHtml(patient?.name || 'Unknown Patient')}</div>
            <div class="appt-type">${escapeHtml(appt.type || 'General')}${appt.notes ? ' — ' + escapeHtml(appt.notes) : ''}</div>
          </div>
          <div class="appt-actions">
            <span class="status-badge status-${statusClass}">${escapeHtml(appt.status)}</span>
            ${appt.status !== 'Completed' ? `<button class="btn btn-success btn-sm btn-complete-appt" data-id="${appt.id}" title="Mark as Completed">✓</button>` : ''}
            <button class="btn btn-secondary btn-sm btn-edit-appt" data-id="${appt.id}" title="Edit">✎</button>
            <button class="btn btn-danger btn-sm btn-delete-appt" data-id="${appt.id}" title="Delete">✕</button>
          </div>
        </div>`;
    }).join('');

    list.querySelectorAll('.btn-edit-appt').forEach(btn => {
      btn.addEventListener('click', () => openAppointmentForm(btn.dataset.id));
    });

    list.querySelectorAll('.appointment-card').forEach(card => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('.appt-actions')) return;
        openAppointmentDetails(card.dataset.id);
      });
    });

    list.querySelectorAll('.btn-complete-appt').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.id;
        const index = appointments.findIndex(a => a.id === id);
        if (index > -1) {
          appointments[index].status = 'Completed';
          saveData(STORAGE_KEYS.APPOINTMENTS, appointments);
          renderAppointments($('#appointmentSearch')?.value.trim());
          refreshDashboard();
          showToast('Appointment completed', 'success');
          
          sbFetch(`appointments?id=eq.${id}`, 'PATCH', { status: 'Completed' })
            .catch(error => console.error("Complete Error:", error));
        }
      });
    });

    list.querySelectorAll('.btn-delete-appt').forEach(btn => {
      btn.addEventListener('click', () => {
        if (confirm('Delete this appointment?')) {
          const oldAppts = [...appointments];
          appointments = appointments.filter(a => a.id !== btn.dataset.id);
          saveData(STORAGE_KEYS.APPOINTMENTS, appointments);
          renderAppointments();
          refreshDashboard();
          showToast('Deleting appointment...', 'info');
          
          sbFetch(`appointments?id=eq.${btn.dataset.id}`, 'PATCH', { is_deleted: true }).then(() => {
            showToast('Appointment deleted');
          }).catch(error => {
            console.error("Delete Error:", error);
            showToast(`Failed to delete: ${error.message}`, 'error');
            appointments = oldAppts;
            saveData(STORAGE_KEYS.APPOINTMENTS, appointments);
            renderAppointments();
            refreshDashboard();
          });
        }
      });
    });
  }

  dateInput.addEventListener('change', () => renderAppointments($('#appointmentSearch')?.value.trim()));

  // Removed prev/next date listeners

  $('#btnToday').addEventListener('click', () => {
    dateInput.value = todayStr();
    renderAppointments($('#appointmentSearch')?.value.trim());
  });

  $('#appointmentSearch')?.addEventListener('input', (e) => {
    renderAppointments(e.target.value.trim());
  });

  function openAppointmentForm(editId = null, preselectedPatientId = null) {
    const modal = $('#appointmentModal');
    const form = $('#appointmentForm');
    form.reset();
    const btn = $('#appointmentForm button[type="submit"]');
    if(btn) { btn.disabled = false; btn.innerText = 'Save Appointment'; }
    $('#appointmentId').value = '';
    
    // Reset all custom selects to defaults
    window.setCustomSelectValue('apptTime', '', 'Select Time');
    window.setCustomSelectValue('apptType', '', 'Select type...');
    window.setCustomSelectValue('apptPatient', '', 'Select a patient...');

    // Populate patient custom dropdown
    const patientOptionsList = $('#apptPatientOptionsList');
    if (patientOptionsList) {
      patientOptionsList.innerHTML = patients.map(p => 
        `<div class="custom-option appt-patient-option" data-value="${p.id}">${escapeHtml(p.name)} (${escapeHtml(p.phone || 'No phone')})</div>`
      ).join('');
    }
    const searchInput = $('#apptPatientSearchInput');
    if (searchInput) searchInput.value = '';

    if (editId) {
      const appt = appointments.find(a => a.id === editId);
      if (!appt) return;
      $('#appointmentModalTitle').textContent = 'Edit Appointment';
      $('#appointmentId').value = appt.id;
      window.setCustomSelectValue('apptPatient', appt.patientId, 'Select a patient...');
      $('#apptDate').value = appt.date;
      window.setCustomSelectValue('apptTime', appt.time || '', 'Select Time');
      window.setCustomSelectValue('apptType', appt.type || '', 'Select type...');
      $('#apptNotes').value = appt.notes || '';
    } else {
      $('#appointmentModalTitle').textContent = 'Schedule Appointment';
      $('#apptDate').value = dateInput.value || todayStr();
      if (preselectedPatientId) {
        window.setCustomSelectValue('apptPatient', preselectedPatientId, 'Select a patient...');
      }
    }

    modal.classList.add('show');
    setTimeout(() => {
      if (!preselectedPatientId && !editId) $('#apptPatient').focus();
    }, 100);
  }

  function closeAppointmentModal() {
    $('#appointmentModal').classList.remove('show');
  }

  function openAppointmentDetails(id) {
    const appt = appointments.find(a => a.id === id);
    if (!appt) return;
    const patient = patients.find(p => p.id === appt.patientId);
    
    $('#detailsApptId').value = appt.id;
    $('#detailsPatientName').textContent = patient ? patient.name : 'Unknown Patient';
    $('#detailsDateTime').textContent = `${appt.date} at ${formatTime(appt.time)}`;
    $('#detailsType').textContent = appt.type || 'General Checkup';
    
    if (appt.notes) {
      $('#detailsNotes').textContent = appt.notes;
      $('#detailsNotesContainer').style.display = 'block';
    } else {
      $('#detailsNotesContainer').style.display = 'none';
    }
    
    window.setCustomSelectValue('detailsStatus', appt.status || 'Scheduled', appt.status || 'Scheduled');
    
    $('#appointmentDetailsModal').classList.add('show');
  }

  function closeAppointmentDetailsModal() {
    $('#appointmentDetailsModal').classList.remove('show');
  }

  $('#closeAppointmentDetailsModal').addEventListener('click', closeAppointmentDetailsModal);

  $('#detailsRescheduleBtn').addEventListener('click', () => {
    const id = $('#detailsApptId').value;
    closeAppointmentDetailsModal();
    openAppointmentForm(id);
  });

  $('#detailsSaveStatusBtn').addEventListener('click', () => {
    const id = $('#detailsApptId').value;
    const newStatus = $('#detailsStatus').value;
    const index = appointments.findIndex(a => a.id === id);
    
    if (index > -1) {
      appointments[index].status = newStatus;
      saveData(STORAGE_KEYS.APPOINTMENTS, appointments);
      renderAppointments($('#appointmentSearch')?.value.trim());
      refreshDashboard();
      showToast('Status updated', 'success');
      
      sbFetch(`appointments?id=eq.${id}`, 'PATCH', { status: newStatus })
        .catch(error => console.error("Status Update Error:", error));
    }
    closeAppointmentDetailsModal();
  });

  $('#btnAddAppointment').addEventListener('click', () => {
    if (patients.length === 0) {
      showToast('Please add a patient first before scheduling an appointment.', 'error');
      return;
    }
    openAppointmentForm();
  });
  $('#closeAppointmentModal').addEventListener('click', closeAppointmentModal);
  $('#cancelAppointment').addEventListener('click', closeAppointmentModal);

  $('#appointmentForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const btn = $('#appointmentForm button[type="submit"]');
    if(btn) { btn.disabled = true; btn.innerText = 'Saving...'; }
    const resetBtn = () => { if(btn) { btn.disabled = false; btn.innerText = 'Save Appointment'; } };

    const id = $('#appointmentId').value;
    const existingAppt = id ? appointments.find(a => a.id === id) : null;
    const data = {
      user_id: currentUser.id,
      patientId: $('#apptPatient').value,
      date: $('#apptDate').value,
      time: $('#apptTime').value,
      type: $('#apptType').value,
      status: existingAppt ? existingAppt.status : 'Scheduled',
      notes: $('#apptNotes').value.trim(),
    };

    if (!data.patientId || !data.date || !data.time) {
      showToast('Please fill in patient, date, and time', 'error');
      resetBtn();
      return;
    }

    // Check for past dates
    const today = todayStr();
    if (data.date < today) {
      showToast('You cannot schedule an appointment in the past.', 'error');
      resetBtn();
      return;
    }

    // Check for overlap (strict block to match database constraint)
    const hasOverlap = appointments.some(a => a.date === data.date && a.time === data.time && a.id !== id && a.status !== 'Cancelled' && !a.is_deleted);
    if (hasOverlap) {
      showToast('This time slot is already booked! Please select another time.', 'error');
      resetBtn();
      return;
    }

    const oldAppts = [...appointments];

    if (id) {
      const idx = appointments.findIndex(a => a.id === id);
      if (idx !== -1) {
        appointments[idx] = { ...appointments[idx], ...data };
      }
    } else {
      appointments.push({ id: generateId(), ...data });
    }

    // 1. Instantly update UI
    closeAppointmentModal();
    renderAppointments();
    refreshDashboard();
    showToast(id ? 'Updating appointment...' : 'Scheduling appointment...', 'info');

    // 2. Fire off network request in background
    const dbData = { ...appointments.find(a => a.id === (id || appointments[appointments.length-1].id)) };
    delete dbData.type; // Missing in SQL script
    delete dbData.notes; // Missing in SQL script
    
    const savePromise = id 
      ? sbFetch(`appointments?id=eq.${id}`, 'PATCH', dbData)
      : sbFetch('appointments', 'POST', dbData);

    savePromise.then(() => {
      saveData(STORAGE_KEYS.APPOINTMENTS, appointments);
      showToast(id ? 'Appointment updated!' : 'Appointment saved to cloud!');
    }).catch(error => {
      console.error("Supabase Error:", error);
      showToast('⚠️ Network connection poor. Please check your internet.', 'error');
      // Rollback on failure
      appointments = oldAppts;
      saveData(STORAGE_KEYS.APPOINTMENTS, appointments);
      renderAppointments();
      refreshDashboard();
    });
  });

  // ==================== PAYMENTS ====================
  let paymentDateMode = 'all';

  function renderPayments(filter = '') {
    const wrap = $('#paymentsTableWrap');
    let paymentRecords = payments.filter(payment => patients.some(p => p.id === payment.patient_id));

    if (paymentDateMode === 'date') {
      const selectedDate = $('#paymentDateFilter').value;
      paymentRecords = paymentRecords.filter(p => p.payment_date === selectedDate);
    }
    
    if ($('#btnPaymentToday')) {
      $('#btnPaymentToday').classList.toggle('btn-active', paymentDateMode === 'date' && $('#paymentDateFilter').value === todayStr());
    }

    if (filter) {
      const q = filter.toLowerCase();
      paymentRecords = paymentRecords.filter(p => (p.patient_name || '').toLowerCase().includes(q));
    }

    if (paymentRecords.length === 0) {
      wrap.innerHTML = `
        <div class="empty-state large">
          <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.3"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
          <h3>No Payment Records</h3>
          <p>${filter ? 'No matching records found.' : 'Payment history will appear here when patients have billing records.'}</p>
        </div>`;
      return;
    }

    let totalBillSum = 0, totalPaidSum = 0;
    paymentRecords.forEach(p => {
      totalBillSum += parseFloat(p.total_bill) || 0;
      totalPaidSum += parseFloat(p.amount_paid) || 0;
    });

    wrap.innerHTML = `
      <table class="payments-table">
        <thead>
          <tr>
            <th>Patient</th>
            <th>Date</th>
            <th>Total Bill</th>
            <th>Paid</th>
            <th>Balance</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          ${paymentRecords.map(p => {
            const total = parseFloat(p.total_bill) || 0;
            const paid = parseFloat(p.amount_paid) || 0;
            const balance = total - paid;
            const statusText = balance <= 0 ? 'Paid' : balance >= total ? 'Unpaid' : 'Incomplete';
            const statusClass = balance <= 0 ? 'status-completed' : 'status-cancelled';
            return `
              <tr>
                <td><strong>${escapeHtml(p.patient_name || 'Unknown')}</strong></td>
                <td>${escapeHtml(p.payment_date ? formatDate(p.payment_date) : '—')}</td>
                <td class="amount-total">₹${total.toLocaleString('en-IN')}</td>
                <td class="amount-paid">₹${paid.toLocaleString('en-IN')}</td>
                <td class="amount-pending">₹${balance.toLocaleString('en-IN')}</td>
                <td><span class="status-badge ${statusClass}">${statusText}</span></td>
              </tr>`;
          }).join('')}
        </tbody>
        <tfoot>
          <tr style="border-top:2px solid var(--border)">
            <td colspan="2"><strong>Totals</strong></td>
            <td class="amount-total">₹${totalBillSum.toLocaleString('en-IN')}</td>
            <td class="amount-paid">₹${totalPaidSum.toLocaleString('en-IN')}</td>
            <td class="amount-pending">₹${(totalBillSum - totalPaidSum).toLocaleString('en-IN')}</td>
            <td></td>
          </tr>
        </tfoot>
      </table>`;
  }

  const paymentDateInput = $('#paymentDateFilter');
  if (paymentDateInput) paymentDateInput.value = todayStr();

  // Removed prev/next payment date listeners

  paymentDateInput?.addEventListener('change', () => {
    paymentDateMode = 'date';
    renderPayments($('#paymentSearch').value.trim());
  });

  $('#btnPaymentToday')?.addEventListener('click', () => {
    paymentDateInput.value = todayStr();
    paymentDateMode = 'date';
    renderPayments($('#paymentSearch').value.trim());
  });

  $('#btnPaymentAllDates')?.addEventListener('click', () => {
    paymentDateMode = 'all';
    renderPayments($('#paymentSearch').value.trim());
  });

  $('#paymentSearch')?.addEventListener('input', (e) => {
    renderPayments(e.target.value.trim());
  });

  // ==================== WISHLIST ====================
  const WISHLIST_CATEGORIES = ['Endo', 'Oral Surgery', 'Pedo', 'Perio', 'Ortho', 'Prostho', 'Dental Implants'];
  let activeCategory = 'Endo';

  // Category to CSS class helper
  function catClass(category) {
    return 'cat-' + (category || 'endo').toLowerCase().replace(/\s+/g, '-');
  }

  // Tab click handlers
  function initWishlistTabs() {
    const tabs = $$('.wishlist-tab');
    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        activeCategory = tab.dataset.category;
        tabs.forEach(t => t.classList.toggle('active', t.dataset.category === activeCategory));
        $('#wishlistSearch').value = '';
        renderWishlist();
      });
    });
  }
  initWishlistTabs();

  // Update tab counts
  function updateWishlistCounts() {
    WISHLIST_CATEGORIES.forEach(cat => {
      const count = wishlist.filter(w => w.category === cat && patients.some(p => p.id === w.patientId)).length;
      const el = document.getElementById(`count-${cat}`);
      if (el) el.textContent = count;
    });
  }

  function renderWishlist(filter = '') {
    const list = $('#wishlistList');
    let filtered = wishlist.filter(w => w.category === activeCategory && patients.some(p => p.id === w.patientId));

    if (filter) {
      const q = filter.toLowerCase();
      filtered = filtered.filter(w => {
        const patient = patients.find(p => p.id === w.patientId);
        return (patient && patient.name.toLowerCase().includes(q)) ||
               (w.reason && w.reason.toLowerCase().includes(q));
      });
    }

    // Update all tab counts
    updateWishlistCounts();

    if (filtered.length === 0) {
      list.innerHTML = `
        <div class="empty-state large">
          <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.3"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
          <h3>${filter ? 'No Matching Results' : 'Wishlist Vacant'}</h3>
          <p>${filter ? 'Try a different search term.' : `No patients found in ${escapeHtml(activeCategory)}.`}</p>
        </div>`;
      return;
    }

    list.innerHTML = filtered.map(w => {
      const patient = patients.find(p => p.id === w.patientId);
      const patientName = patient ? patient.name : 'Unknown Patient';
      const patientPhone = patient ? patient.phone : '';
      const patientAge = patient ? patient.age : '';
      const cssClass = catClass(w.category);
      const addedDate = w.addedAt ? new Date(w.addedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
      return `
        <div class="wishlist-card ${cssClass}">
          <div class="wishlist-avatar">${escapeHtml(patient ? getInitials(patient.name) : '??')}</div>
          <div class="wishlist-details">
            <div class="wishlist-patient-name">${escapeHtml(patientName)}</div>
            <div class="wishlist-meta">
              ${patientAge ? `<span>Age: ${escapeHtml(String(patientAge))}</span>` : ''}
              ${patientPhone ? `<span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="opacity: 0.7;"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg> ${escapeHtml(patientPhone)}</span>` : ''}
              ${addedDate ? `<span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="opacity: 0.7;"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg> ${addedDate}</span>` : ''}
            </div>
            ${w.reason ? `<div class="wishlist-note">${escapeHtml(w.reason)}</div>` : ''}
          </div>
          <div class="wishlist-actions">
            <button class="btn btn-secondary btn-sm btn-edit-wishlist" data-id="${w.id}" title="Edit">✎</button>
            <button class="btn btn-danger btn-sm btn-remove-wishlist" data-id="${w.id}" title="Remove">✕</button>
          </div>
        </div>`;
    }).join('');

    // Edit buttons
    list.querySelectorAll('.btn-edit-wishlist').forEach(btn => {
      btn.addEventListener('click', () => openWishlistForm(btn.dataset.id));
    });

    // Remove buttons
    list.querySelectorAll('.btn-remove-wishlist').forEach(btn => {
      btn.addEventListener('click', () => {
        if (confirm('Remove this patient from the wishlist?')) {
          const oldWishlist = [...wishlist];
          wishlist = wishlist.filter(w => w.id !== btn.dataset.id);
          saveData(STORAGE_KEYS.WISHLIST, wishlist);
          renderWishlist($('#wishlistSearch').value);
          showToast('Removing patient...', 'info');
          
          sbFetch(`wishlist?id=eq.${btn.dataset.id}`, 'DELETE').then(() => {
            showToast('Patient removed from wishlist');
          }).catch(error => {
            console.error("Delete Error:", error);
            showToast(`Failed to delete: ${error.message}`, 'error');
            wishlist = oldWishlist;
            saveData(STORAGE_KEYS.WISHLIST, wishlist);
            renderWishlist($('#wishlistSearch').value);
          });
        }
      });
    });
  }

  // Wishlist search
  $('#wishlistSearch').addEventListener('input', (e) => {
    renderWishlist(e.target.value.trim());
  });

  // Wishlist Form Modal
  function openWishlistForm(editId = null) {
    const modal = $('#wishlistModal');
    const form = $('#wishlistForm');
    form.reset();
    const btn = $('#wishlistForm button[type="submit"]');
    if(btn) { btn.disabled = false; btn.innerText = 'Save to Wishlist'; }
    $('#wishlistItemId').value = '';
    
    // Reset custom selects
    window.setCustomSelectValue('wishlistCategory', activeCategory || 'Endo', activeCategory || 'Endo');
    window.setCustomSelectValue('wishlistPatient', '', 'Select a patient...');

    // Populate patient custom dropdown
    const patientOptions = $('#wishlistPatientOptions');
    if (patientOptions) {
      patientOptions.innerHTML = patients.map(p => 
        `<div class="custom-option" data-value="${p.id}">${escapeHtml(p.name)} (${escapeHtml(p.phone || 'No phone')})</div>`
      ).join('');
    }

    if (editId) {
      const w = wishlist.find(x => x.id === editId);
      if (!w) return;
      $('#wishlistModalTitle').textContent = 'Edit Wishlist Entry';
      $('#wishlistItemId').value = w.id;
      window.setCustomSelectValue('wishlistCategory', w.category || 'Endo', w.category || 'Endo');
      window.setCustomSelectValue('wishlistPatient', w.patientId, 'Select a patient...');
      $('#wishlistReason').value = w.reason || '';
      $('#saveWishlist').textContent = 'Update';
    } else {
      $('#wishlistModalTitle').textContent = `Add Patient — ${activeCategory}`;
      $('#saveWishlist').textContent = 'Add Patient';
    }

    modal.classList.add('show');
    setTimeout(() => {
      if (!editId) $('#wishlistPatient').focus();
    }, 100);
  }

  function closeWishlistModal() {
    $('#wishlistModal').classList.remove('show');
  }

  $('#btnAddToWishlist').addEventListener('click', () => {
    if (patients.length === 0) {
      showToast('Please add a patient first.', 'error');
      return;
    }
    openWishlistForm();
  });
  $('#closeWishlistModal').addEventListener('click', closeWishlistModal);
  $('#cancelWishlist').addEventListener('click', closeWishlistModal);

  // Wishlist PDF logic
  const wishlistDownloadToggle = $('#btnWishlistDownloadToggle');
  const wishlistDownloadPanel = $('#wishlistDownloadPanel');
  const wishlistDownloadChevron = $('#wishlistDownloadChevron');
  if (wishlistDownloadToggle && wishlistDownloadPanel) {
    wishlistDownloadToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = wishlistDownloadPanel.classList.toggle('open');
      if (wishlistDownloadChevron) {
        wishlistDownloadChevron.style.transform = isOpen ? 'rotate(180deg)' : 'rotate(0deg)';
        wishlistDownloadChevron.style.transition = 'transform 0.2s ease';
      }
    });
    document.addEventListener('click', (e) => {
      if (!$('#wishlistDownloadDropdown').contains(e.target)) {
        wishlistDownloadPanel.classList.remove('open');
        if (wishlistDownloadChevron) wishlistDownloadChevron.style.transform = 'rotate(0deg)';
      }
    });
  }

  const wishlistCatAll = $('#wishlistCatAll');
  const wishlistCatCbs = document.querySelectorAll('.wishlist-cat-cb');

  if (wishlistCatAll && wishlistCatCbs.length > 0) {
    wishlistCatAll.addEventListener('change', (e) => {
      if (e.target.checked) {
        wishlistCatCbs.forEach(cb => cb.checked = false);
      } else {
        e.target.checked = true; // Prevent unchecking "All" if nothing else is checked
      }
    });

    wishlistCatCbs.forEach(cb => {
      cb.addEventListener('change', () => {
        const anyChecked = Array.from(wishlistCatCbs).some(c => c.checked);
        if (anyChecked) {
          wishlistCatAll.checked = false;
        } else {
          wishlistCatAll.checked = true;
        }
      });
    });
  }

  if ($('#btnDownloadWishlistPDF')) {
    $('#btnDownloadWishlistPDF').addEventListener('click', () => {
      let selectedCats = [];
      if (wishlistCatAll && wishlistCatAll.checked) {
        selectedCats = ['All'];
      } else {
        selectedCats = Array.from(wishlistCatCbs)
          .filter(cb => cb.checked)
          .map(cb => cb.value);
      }
      
      generateWishlistPDF(selectedCats);
      if (wishlistDownloadPanel) wishlistDownloadPanel.classList.remove('open');
      if (wishlistDownloadChevron) wishlistDownloadChevron.style.transform = 'rotate(0deg)';
    });
  }

  function generateWishlistPDF(categories) {
    let listToPrint = wishlist;
    let reportTitle = 'Patient Wishlist — All Categories';
    
    if (!categories.includes('All')) {
      listToPrint = wishlist.filter(w => categories.includes(w.category));
      reportTitle = `Patient Wishlist — ${categories.join(', ')}`;
    }

    if (listToPrint.length === 0) {
      showToast('No patients found in the selected categories to export.', 'error');
      return;
    }

    const today = new Date().toLocaleDateString('en-IN', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    });
    
    const docName = document.getElementById('profileName') ? document.getElementById('profileName').textContent : 'Doctor';
    const docAvatar = document.getElementById('profileAvatar') ? document.getElementById('profileAvatar').textContent : 'Dr';

    const rows = listToPrint.map((w, idx) => {
      const patient = patients.find(p => p.id === w.patientId) || {};
      const dateStr = w.addedAt ? new Date(w.addedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
      return `<tr>
        <td style="text-align:center;color:#64748b;">${idx + 1}</td>
        <td><strong>${escapeHtml(patient.name || 'Unknown Patient')}</strong></td>
        <td>${escapeHtml(patient.phone || '—')}</td>
        <td><span style="background:rgba(59, 130, 246, 0.1);color:#3b82f6;padding:3px 10px;border-radius:12px;font-size:11px;font-weight:600;">${escapeHtml(w.category)}</span></td>
        <td>${escapeHtml(w.reason || '—')}</td>
        <td style="text-align:right;font-size:12px;color:#64748b;">${dateStr}</td>
      </tr>`;
    }).join('');

    const clinicName = document.getElementById('personalHospitalName') && document.getElementById('personalHospitalName').value ? document.getElementById('personalHospitalName').value : 'My Clinic';
    const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>${escapeHtml(clinicName)} — ${escapeHtml(reportTitle)}</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Poppins:wght@600;700&display=swap');
  * { margin:0; padding:0; box-sizing:border-box; }
  body { font-family:'Plus Jakarta Sans',sans-serif; background:#f1f5f9; color:#1e293b; padding:20px; }
  @media print {
    body { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; background:#fff; padding:0; }
    @page { size: A4 portrait; margin: 8mm 10mm; }
    .no-print { display:none !important; }
    .pdf-container { box-shadow: none !important; border: none !important; padding: 0 !important; }
  }
  .pdf-container { max-width: 900px; margin: 0 auto; background: #fff; border-radius: 20px; box-shadow: 0 10px 30px rgba(0,0,0,0.05); overflow: hidden; border: 1px solid rgba(0,0,0,0.05); }
  .header { position:relative; background:#fff; border-bottom:1px solid #e2e8f0; padding:24px 32px; display:flex; justify-content:space-between; align-items:center; }
  .brand { display:flex; align-items:center; }
  .sidebar-logo { height: 58px; width: auto; object-fit: contain; }
  .header-right { text-align:right; }
  .content { padding:28px 32px; background:#fff; }
  .title-section { margin-bottom:24px; }
  .title-section h1 { font-family:'Poppins', sans-serif; font-size:22px; font-weight:700; color:#0f172a; margin-bottom:4px; letter-spacing: -0.5px; }
  .title-section .subtitle { font-size:13px; color:#64748b; margin-top:2px; }
  .title-section .accent-line { width:60px; height:3px; background:linear-gradient(90deg,#9DD2FA,#1E3A8A); border-radius:3px; margin-top:8px; }
  table { width:100%; border-collapse:separate; border-spacing:0; font-size:13px; border:1px solid #e2e8f0; border-radius:12px; overflow:hidden; }
  thead th { background:#f8fafc; color:#475569; padding:12px 16px; text-align:left; font-size:11px; font-weight:600; text-transform:uppercase; letter-spacing:0.5px; border-bottom:1px solid #e2e8f0; }
  tbody td { padding:12px 16px; border-bottom:1px solid #f1f5f9; vertical-align:middle; color:#334155; font-weight: 500; }
  tbody tr:nth-child(even) { background:#fbfcfd; }
  tbody tr:last-child td { border-bottom:none; }
  .footer { margin-top:32px; padding-top:16px; border-top:1px solid #e2e8f0; display:flex; justify-content:space-between; font-size:10px; color:#94a3b8; font-weight: 500; }
  .print-btn { position:fixed; bottom:24px; right:24px; background:linear-gradient(135deg,#9DD2FA,#1E3A8A); color:#fff; border:none; padding:14px 28px; border-radius:12px; font-family:inherit; font-size:15px; font-weight:600; cursor:pointer; box-shadow:0 4px 20px rgba(30,58,138,0.3); z-index:100; transition:transform 0.15s; }
  .print-btn:hover { transform:translateY(-2px); box-shadow:0 6px 28px rgba(30,58,138,0.4); }
</style>
</head>
<body>
<div class="pdf-container">
  <div class="header">
    <div class="brand" style="display: flex; align-items: center; gap: 10px;">
      <img class="sidebar-logo" style="max-height: 40px;" src="${window.location.origin}/logo-dark.webp?v=8" alt="${escapeHtml(clinicName)}" onerror="this.style.display='none'" />
      <div style="font-family: 'Plus Jakarta Sans', sans-serif; display: flex; flex-direction: column; justify-content: center;">
        <span style="font-size: 8px; font-weight: 600; color: #64748b; text-transform: uppercase; letter-spacing: 1px;">Powered by</span>
        <span style="font-size: 11px; font-weight: 700; color: #0f172a; letter-spacing: 0.5px;">Orion Dentals</span>
      </div>
    </div>

    <div style="position: absolute; left: 50%; transform: translateX(-50%); text-align: center; font-family: 'Poppins', sans-serif;">
      <div style="font-size: 26px; font-weight: 700; letter-spacing: 5px; color: #0f172a; margin-bottom: 2px;">${escapeHtml(clinicName)}</div>
    </div>

    <div class="header-right">
      <div style="display: flex; align-items: center; gap: 12px; text-align: left; justify-content: flex-end;">
        <div style="width: 40px; height: 40px; border-radius: 50%; background: linear-gradient(135deg, #9DD2FA, #1E3A8A); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 13px; color: white;">${docAvatar}</div>
        <div style="display: flex; flex-direction: column;">
          <span style="font-size: 13px; font-weight: 600; color: #0f172a;">${docName}</span>
          <span style="font-size: 11px; color: #64748b;">Dental Surgeon</span>
          <span style="font-size: 10px; color: #94a3b8; margin-top: 2px;">${today}</span>
        </div>
      </div>
    </div>
  </div>

  <div class="content">
    <div class="title-section">
      <h1>${escapeHtml(reportTitle)}</h1>
      <div class="subtitle">Total Patients: <strong>${listToPrint.length}</strong></div>
      <div class="accent-line" style="background:linear-gradient(90deg,#9DD2FA,#1E3A8A);"></div>
    </div>

    <table>
      <thead>
        <tr>
          <th style="width:40px;text-align:center;">#</th>
          <th>Patient Name</th>
          <th>Phone</th>
          <th>Category</th>
          <th>Treatment Note</th>
          <th style="text-align:right;">Date Added</th>
        </tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
    </table>

    <div class="footer">
      <span>${escapeHtml(clinicName)} — Confidential Patient Records</span>
      <span>Generated on ${today}</span>
    </div>
  </div>

  <button class="print-btn no-print" onclick="window.print()">📥 Print / Save PDF</button>

</body>
</html>`;

    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(html);
      printWindow.document.close();
    } else {
      showToast('Pop-up blocked! Please allow pop-ups for this site.', 'error');
    }
  }

  $('#wishlistForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const btn = $('#wishlistForm button[type="submit"]');
    if(btn) { btn.disabled = true; btn.innerText = 'Saving...'; }

    const id = $('#wishlistItemId').value;
    const data = {
      user_id: currentUser.id,
      patientId: $('#wishlistPatient').value,
      category: $('#wishlistCategory').value || 'Endo',
      reason: $('#wishlistReason').value.trim(),
    };

    if (!data.patientId) {
      showToast('Please select a patient', 'error');
      return;
    }

    const oldWishlist = [...wishlist];

    if (id) {
      const idx = wishlist.findIndex(w => w.id === id);
      if (idx !== -1) {
        wishlist[idx] = { ...wishlist[idx], ...data, updatedAt: new Date().toISOString() };
      }
    } else {
      // Check if patient is already in this category
      const existing = wishlist.find(w => w.patientId === data.patientId && w.category === data.category);
      if (existing) {
        showToast(`This patient is already in ${data.category}`, 'error');
        return;
      }
      wishlist.push({ id: generateId(), ...data, addedAt: new Date().toISOString() });
    }

    // 1. Instantly update UI
    closeWishlistModal();
    activeCategory = data.category;
    $$('.wishlist-tab').forEach(t => t.classList.toggle('active', t.dataset.category === activeCategory));
    renderWishlist($('#wishlistSearch').value);
    showToast(id ? 'Updating wishlist...' : 'Adding to wishlist...', 'info');

    // 2. Fire off network request in background
    const dbData = { ...wishlist.find(w => w.id === (id || wishlist[wishlist.length-1].id)) };

    const savePromise = id
      ? sbFetch(`wishlist?id=eq.${id}`, 'PATCH', dbData)
      : sbFetch('wishlist', 'POST', dbData);
      
    savePromise.then(() => {
      saveData(STORAGE_KEYS.WISHLIST, wishlist);
      showToast(id ? 'Wishlist updated!' : 'Patient saved to wishlist!');
    }).catch(error => {
      console.error("Supabase Error:", error);
      showToast('⚠️ Network connection poor. Please check your internet.', 'error');
      wishlist = oldWishlist;
      saveData(STORAGE_KEYS.WISHLIST, wishlist);
      renderWishlist($('#wishlistSearch').value);
    });
  });



  // ==================== MODAL OVERLAY CLOSE ====================
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        overlay.classList.remove('show');
      }
    });
  });

  // ESC key to close modals
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      $$('.modal-overlay.show').forEach(m => m.classList.remove('show'));
      closeMobileSidebar();
    }
  });

  // ==================== THEME ====================
  const themeToggles = $$('.themeToggleBtn');
  if (localStorage.getItem('dc_theme') === 'dark') {
    document.body.classList.add('dark-mode');
  }
  themeToggles.forEach(toggle => {
    toggle.addEventListener('click', () => {
      document.body.classList.toggle('dark-mode');
      const isDark = document.body.classList.contains('dark-mode');
      localStorage.setItem('dc_theme', isDark ? 'dark' : 'light');
    });
  });

  // ==================== SETTINGS DROPDOWN ====================
  const btnSettingsToggle = $('#profileAvatar');
  const settingsDropdownPanel = $('#settingsDropdownPanel');
  if (btnSettingsToggle && settingsDropdownPanel) {
    btnSettingsToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      settingsDropdownPanel.classList.toggle('open');
    });
    
    document.addEventListener('click', (e) => {
      if (!btnSettingsToggle.contains(e.target) && !settingsDropdownPanel.contains(e.target)) {
        settingsDropdownPanel.classList.remove('open');
      }
    });

    ['Bill', 'Subscription'].forEach(item => {
      const btn = $(`#btnSettings${item}`);
      if (btn) {
        btn.addEventListener('click', () => {
          settingsDropdownPanel.classList.remove('open');
          showToast(`${item} Information - Coming Soon!`, 'info');
        });
      }
    });

    const btnPersonal = $('#btnSettingsPersonal');
    if (btnPersonal) {
      btnPersonal.addEventListener('click', () => {
        settingsDropdownPanel.classList.remove('open');
        $('#settingsPersonalModal').classList.add('show');
      });
    }
  }
  
  const closePersonalModal = () => $('#settingsPersonalModal').classList.remove('show');
  if ($('#closeSettingsPersonalModal')) $('#closeSettingsPersonalModal').addEventListener('click', closePersonalModal);
  if ($('#cancelSettingsPersonal')) $('#cancelSettingsPersonal').addEventListener('click', closePersonalModal);
  
  const personalForm = $('#settingsPersonalForm');
  
  // Initialize from LocalStorage is removed (now loaded from Cloud on login)

  if (personalForm) {
    personalForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const submitBtn = personalForm.querySelector('button[type="submit"]');
      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Saving...'; }

      const newInfo = {
        user_id: currentUser.id,
        full_name: $('#personalFullName').value,
        hospital_name: $('#personalHospitalName').value,
        phone: $('#personalPhoneNumber').value,
        hospital_phone: $('#personalHospitalPhone').value,
        hospital_email: $('#personalHospitalEmail').value,
        hospital_address: $('#personalHospitalAddress').value,
        updated_at: new Date().toISOString()
      };
      
      try {
        await sbFetch('personal_info', 'POST', newInfo, 'on_conflict=user_id', { 'Prefer': 'return=minimal, resolution=merge-duplicates' });
        
        if (newInfo.full_name) {
          if ($('#profileName')) $('#profileName').textContent = newInfo.full_name;
          if ($('#profileAvatar')) $('#profileAvatar').textContent = newInfo.full_name.replace('Dr.','').trim().charAt(0).toUpperCase();
        }
        
        closePersonalModal();
        showToast('Personal Information Saved to Cloud!', 'success');
      } catch (err) {
        console.error('Error saving personal info:', err);
        showToast('Failed to save to cloud.', 'error');
      } finally {
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Save Changes'; }
      }
    });
  }

  // ==================== REFER A FRIEND ====================
  const formRefer = $('#formRefer');
  if (formRefer) {
    formRefer.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = $('#referEmail').value;
      if (email) {
        showToast('Invitation sent to ' + email, 'success');
        formRefer.reset();
      }
    });
  }

  const btnRedeem = $('#btnRedeemPoints');
  if (btnRedeem) {
    btnRedeem.addEventListener('click', () => {
      const myPoints = ReferralManager.getPoints(currentUser.id);
      if (myPoints > 0) {
        showToast('Redemption store coming soon! You have ' + myPoints + ' points to spend.', 'info');
      } else {
        showToast('You need more points to redeem rewards.', 'error');
      }
    });
  }

  const btnCopyReferral = $('#btnCopyReferral');
  if (btnCopyReferral) {
    btnCopyReferral.addEventListener('click', () => {
      const codeElement = $('#personalReferralCodeDisplay');
      if (codeElement && codeElement.textContent && codeElement.textContent !== 'LOADING...') {
        navigator.clipboard.writeText(codeElement.textContent)
          .then(() => {
            showToast('Referral code copied to clipboard!', 'success');
          })
          .catch(err => {
            console.error('Could not copy text: ', err);
            showToast('Failed to copy code.', 'error');
          });
      }
    });
  }
  // ==================== ANALYTICS ====================
  let analyticsDateMode = 'date'; // 'date' or 'all'

  function renderAnalytics() {
    const monthFilter = $('#analyticsMonthFilter');
    if (!monthFilter.value) {
      monthFilter.value = todayStr();
    }

    const selectedMonth = monthFilter.value.substring(0, 7); 
    
    // Update active state of button
    if ($('#btnAnalyticsAllDates')) {
      $('#btnAnalyticsAllDates').classList.toggle('btn-active', analyticsDateMode === 'all');
    }
    if ($('#btnAnalyticsToday')) {
      $('#btnAnalyticsToday').classList.toggle('btn-active', analyticsDateMode === 'date' && monthFilter.value === todayStr());
    }
    if ($('#btnAnalyticsThisMonth')) {
      $('#btnAnalyticsThisMonth').classList.toggle('btn-active', analyticsDateMode === 'month' && selectedMonth === todayMonthStr());
    }

    let stats = {
      rc: { count: 0, money: 0, label: 'RC / Cap' },
      extraction: { count: 0, money: 0, label: 'Extraction' },
      denture: { count: 0, money: 0, label: 'Denture' },
      bridge: { count: 0, money: 0, label: 'Bridge' },
      scaling: { count: 0, money: 0, label: 'Scaling' },
      filling: { count: 0, money: 0, label: 'Filling' }
    };

    let newVisits = 0;
    let returningVisits = 0;

    // Build first visit map to determine if a patient is New or Returning
    const firstVisitMap = {};
    patients.forEach(p => {
      if (!p.visitDate) return;
      const key = (p.phone || p.name || '').toLowerCase().trim();
      if (!key) return;
      if (!firstVisitMap[key] || new Date(p.visitDate) < new Date(firstVisitMap[key])) {
        firstVisitMap[key] = p.visitDate;
      }
    });

    patients.forEach(p => {
      let include = false;
      if (analyticsDateMode === 'all') {
        include = true;
      } else if (analyticsDateMode === 'month' && p.visitDate && p.visitDate.substring(0, 7) === selectedMonth) {
        include = true;
      } else if (analyticsDateMode === 'date' && p.visitDate === monthFilter.value) {
        include = true;
      }

      if (include) {
        // Demographics Logic
        const key = (p.phone || p.name || '').toLowerCase().trim();
        if (key && p.visitDate) {
          if (firstVisitMap[key] === p.visitDate) {
            newVisits++;
          } else {
            returningVisits++;
          }
        }

        // Procedures Logic
        const condition = (p.presentTreatment || '').toLowerCase();
        const money = parseFloat(p.totalBill) || 0; 
        
        const rcCount = window.parseProcedureCount(condition, ['rct', 'rc', 'cap']);
        const extCount = window.parseProcedureCount(condition, ['extract']);
        const dentureCount = window.parseProcedureCount(condition, ['denture']);
        const bridgeCount = window.parseProcedureCount(condition, ['bridge']);
        const scalingCount = window.parseProcedureCount(condition, ['scaling', 'cleaning']);
        const fillingCount = window.parseProcedureCount(condition, ['filling', 'fill', 'gic', 'composite']);

        const totalProcedures = rcCount + extCount + dentureCount + bridgeCount + scalingCount + fillingCount;

        if (totalProcedures > 0) {
          const moneyPerProcedure = money / totalProcedures;
          if (rcCount > 0) { stats.rc.count += rcCount; stats.rc.money += moneyPerProcedure * rcCount; }
          if (extCount > 0) { stats.extraction.count += extCount; stats.extraction.money += moneyPerProcedure * extCount; }
          if (dentureCount > 0) { stats.denture.count += dentureCount; stats.denture.money += moneyPerProcedure * dentureCount; }
          if (bridgeCount > 0) { stats.bridge.count += bridgeCount; stats.bridge.money += moneyPerProcedure * bridgeCount; }
          if (scalingCount > 0) { stats.scaling.count += scalingCount; stats.scaling.money += moneyPerProcedure * scalingCount; }
          if (fillingCount > 0) { stats.filling.count += fillingCount; stats.filling.money += moneyPerProcedure * fillingCount; }
        }
      }
    });

    const maxMoney = Math.max(stats.rc.money, stats.extraction.money, stats.denture.money, stats.bridge.money, stats.scaling.money, stats.filling.money, 100);

    const yAxis = $('#analyticsYAxis');
    if (yAxis) {
      yAxis.innerHTML = `
        <span>₹ ${(maxMoney).toLocaleString('en-IN')}</span>
        <span>₹ ${(maxMoney / 2).toLocaleString('en-IN')}</span>
        <span>₹ 0</span>
      `;
    }

    const chartArea = $('#analyticsChartArea');
    if (chartArea) {
      chartArea.innerHTML = Object.values(stats).map(stat => {
        const heightPercent = Math.max((stat.money / maxMoney) * 100, 5);
        return `
          <div class="bar-group">
            <div class="bar" style="height: ${heightPercent}%;" title="Earnings: ₹${stat.money.toLocaleString('en-IN')}">
              <span class="bar-label">${stat.count}</span>
            </div>
            <span class="x-label">${stat.label}</span>
          </div>
        `;
      }).join('');
    }

    // Render Pie Chart
    const pieChart = $('#patientPieChart');
    const pieLegend = $('#patientPieLegend');
    
    if (pieChart && pieLegend) {
      const totalDemographics = newVisits + returningVisits;
      if (totalDemographics === 0) {
        pieChart.style.background = '#f1f5f9';
        pieLegend.innerHTML = '<div style="text-align:center; color:#94a3b8; font-size:13px;">No patient data</div>';
      } else {
        const newPct = (newVisits / totalDemographics) * 100;
        pieChart.style.background = `conic-gradient(var(--accent-2) 0% ${newPct}%, #1E3A8A ${newPct}% 100%)`;
        
        pieLegend.innerHTML = `
          <div style="display: flex; align-items: center; justify-content: space-between;">
            <div style="display: flex; align-items: center; gap: 8px;">
              <div style="width: 12px; height: 12px; border-radius: 3px; background: var(--accent-2);"></div>
              <span style="font-size: 13px; font-weight: 600; color: var(--text-secondary);">New Patients</span>
            </div>
            <span style="font-size: 14px; font-weight: 700; color: var(--text-primary);">${newVisits}</span>
          </div>
          <div style="display: flex; align-items: center; justify-content: space-between;">
            <div style="display: flex; align-items: center; gap: 8px;">
              <div style="width: 12px; height: 12px; border-radius: 3px; background: #1E3A8A;"></div>
              <span style="font-size: 13px; font-weight: 600; color: var(--text-secondary);">Returning Patients</span>
            </div>
            <span style="font-size: 14px; font-weight: 700; color: var(--text-primary);">${returningVisits}</span>
          </div>
        `;
      }
    }
  }

  // Analytics Listeners
  if ($('#analyticsMonthFilter')) $('#analyticsMonthFilter').addEventListener('change', () => { analyticsDateMode = 'date'; renderAnalytics(); });
  if ($('#btnAnalyticsToday')) $('#btnAnalyticsToday').addEventListener('click', () => { analyticsDateMode = 'date'; $('#analyticsMonthFilter').value = todayStr(); renderAnalytics(); });
  if ($('#btnAnalyticsThisMonth')) $('#btnAnalyticsThisMonth').addEventListener('click', () => { analyticsDateMode = 'month'; $('#analyticsMonthFilter').value = todayStr(); renderAnalytics(); });
  if ($('#btnAnalyticsAllDates')) $('#btnAnalyticsAllDates').addEventListener('click', () => { analyticsDateMode = 'all'; renderAnalytics(); });
  
  // Removed prev/next analytics date listeners

  // Set default month for PDF picker
  if ($('#pdfMonthPicker')) {
    $('#pdfMonthPicker').value = todayMonthStr();
  }

  // Dropdown toggle
  const downloadToggle = $('#btnDownloadReportToggle');
  const downloadPanel = $('#downloadReportPanel');
  const downloadChevron = $('#downloadChevron');
  if (downloadToggle && downloadPanel) {
    downloadToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = downloadPanel.classList.toggle('open');
      if (downloadChevron) {
        downloadChevron.style.transform = isOpen ? 'rotate(180deg)' : 'rotate(0deg)';
        downloadChevron.style.transition = 'transform 0.2s ease';
      }
    });
    document.addEventListener('click', (e) => {
      if (!$('#downloadReportDropdown').contains(e.target)) {
        downloadPanel.classList.remove('open');
        if (downloadChevron) downloadChevron.style.transform = 'rotate(0deg)';
      }
    });
  }

  // PDF Download listeners
  if ($('#btnDownloadMonthPDF')) {
    $('#btnDownloadMonthPDF').addEventListener('click', () => {
      const month = $('#pdfMonthPicker').value || todayMonthStr();
      if (!month) { showToast('Please select a month first.', 'error'); return; }
      generateAnalyticsPDF(month, false);
    });
  }
  if ($('#btnDownloadAllPDF')) {
    $('#btnDownloadAllPDF').addEventListener('click', () => {
      generateAnalyticsPDF(null, true);
    });
  }

  function computeAnalyticsStats(filterMode, selectedMonth) {
    const stats = {
      rc: { count: 0, money: 0, label: 'RC / Cap' },
      extraction: { count: 0, money: 0, label: 'Extraction' },
      denture: { count: 0, money: 0, label: 'Denture' },
      bridge: { count: 0, money: 0, label: 'Bridge' },
      scaling: { count: 0, money: 0, label: 'Scaling' },
      filling: { count: 0, money: 0, label: 'Filling' }
    };
    let newVisits = 0, returningVisits = 0, other = 0, totalBill = 0;
    const firstVisitMap = {};
    patients.forEach(p => {
      if (!p.visitDate) return;
      const key = (p.phone || p.name || '').toLowerCase().trim();
      if (!key) return;
      if (!firstVisitMap[key] || new Date(p.visitDate) < new Date(firstVisitMap[key])) {
        firstVisitMap[key] = p.visitDate;
      }
    });
    patients.forEach(p => {
      let include = false;
      if (filterMode === 'all') include = true;
      else if (filterMode === 'month' && p.visitDate && p.visitDate.substring(0, 7) === selectedMonth) include = true;
      if (!include) return;

      const key = (p.phone || p.name || '').toLowerCase().trim();
      if (key && p.visitDate) {
        if (firstVisitMap[key] === p.visitDate) newVisits++; else returningVisits++;
      }
      const condition = (p.presentTreatment || '').toLowerCase();
      const money = parseFloat(p.totalBill) || 0;
      totalBill += money;
      
      const rcCount = window.parseProcedureCount(condition, ['rct', 'rc', 'cap']);
      const extCount = window.parseProcedureCount(condition, ['extract']);
      const dentureCount = window.parseProcedureCount(condition, ['denture']);
      const bridgeCount = window.parseProcedureCount(condition, ['bridge']);
      const scalingCount = window.parseProcedureCount(condition, ['scaling', 'cleaning']);
      const fillingCount = window.parseProcedureCount(condition, ['filling', 'fill', 'gic', 'composite']);

      const totalProcedures = rcCount + extCount + dentureCount + bridgeCount + scalingCount + fillingCount;

      if (totalProcedures > 0) {
        const moneyPerProcedure = money / totalProcedures;
        if (rcCount > 0) { stats.rc.count += rcCount; stats.rc.money += moneyPerProcedure * rcCount; }
        if (extCount > 0) { stats.extraction.count += extCount; stats.extraction.money += moneyPerProcedure * extCount; }
        if (dentureCount > 0) { stats.denture.count += dentureCount; stats.denture.money += moneyPerProcedure * dentureCount; }
        if (bridgeCount > 0) { stats.bridge.count += bridgeCount; stats.bridge.money += moneyPerProcedure * bridgeCount; }
        if (scalingCount > 0) { stats.scaling.count += scalingCount; stats.scaling.money += moneyPerProcedure * scalingCount; }
        if (fillingCount > 0) { stats.filling.count += fillingCount; stats.filling.money += moneyPerProcedure * fillingCount; }
      } else {
        other++;
      }
    });
    return { stats, newVisits, returningVisits, other, totalBill };
  }

  function generateAnalyticsPDF(month, isAllTime) {
    const docName = document.getElementById('profileName') ? document.getElementById('profileName').textContent : 'Doctor';
    const docAvatar = document.getElementById('profileAvatar') ? document.getElementById('profileAvatar').textContent : 'Dr';
    const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

    const { stats, newVisits, returningVisits, other, totalBill } = computeAnalyticsStats(isAllTime ? 'all' : 'month', month);
    const totalPatients = newVisits + returningVisits;
    const totalProcedures = Object.values(stats).reduce((s, v) => s + v.count, 0) + other;

    const periodLabel = isAllTime ? 'All Time Report' : (() => {
      const [yyyy, mm] = month.split('-');
      return new Date(yyyy, parseInt(mm) - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    })();

    const procedureRows = Object.values(stats).map((s, i) => {
      const colors = ['#9DD2FA', '#1E3A8A', '#10B981', '#f59e0b'];
      return `<tr>
        <td><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${colors[i]};margin-right:8px;"></span>${s.label}</td>
        <td style="text-align:center;">${s.count}</td>
        <td style="text-align:right;">₹${s.money.toLocaleString('en-IN')}</td>
        <td style="text-align:right;">${totalBill > 0 ? ((s.money / totalBill) * 100).toFixed(1) : 0}%</td>
      </tr>`;
    }).join('');

    const clinicName = document.getElementById('personalHospitalName') && document.getElementById('personalHospitalName').value ? document.getElementById('personalHospitalName').value : 'My Clinic';
    const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>${escapeHtml(clinicName)} — Analytics Report (${periodLabel})</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Poppins:wght@600;700&display=swap');
  * { margin:0; padding:0; box-sizing:border-box; }
  body { font-family:'Plus Jakarta Sans',sans-serif; background:#f1f5f9; color:#1e293b; padding:20px; }
  @media print {
    body { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; background:#fff; padding:0; }
    @page { size: A4 portrait; margin: 8mm 10mm; }
    .no-print { display:none !important; }
    .pdf-container { box-shadow: none !important; border: none !important; }
  }
  .pdf-container { max-width: 800px; margin: 0 auto; background: #fff; border-radius: 20px; box-shadow: 0 10px 30px rgba(0,0,0,0.06); overflow: hidden; border: 1px solid rgba(0,0,0,0.05); }
  .header { background:#fff; border-bottom:1px solid #e2e8f0; padding:24px 32px; display:flex; justify-content:space-between; align-items:center; position:relative; }
  .content { padding:28px 32px; background:#fff; }
  .title-section { margin-bottom:24px; }
  .title-section h1 { font-family:'Poppins',sans-serif; font-size:22px; font-weight:700; color:#0f172a; letter-spacing:-0.5px; }
  .title-section .subtitle { font-size:13px; color:#64748b; margin-top:4px; }
  .accent-line { width:60px; height:3px; background:linear-gradient(90deg,#9DD2FA,#1E3A8A); border-radius:3px; margin-top:10px; }
  .summary-cards { display:flex; gap:16px; margin-bottom:28px; flex-wrap:wrap; }
  .summary-card { flex:1; min-width:150px; padding:16px 20px; border-radius:14px; border:1px solid #e2e8f0; background:#fff; box-shadow:0 2px 10px rgba(0,0,0,0.02); position:relative; overflow:hidden; }
  .summary-card::before { content:''; position:absolute; top:0; left:0; right:0; height:3px; }
  .sc-patients::before { background:linear-gradient(90deg,#9DD2FA,#1E3A8A); }
  .sc-revenue::before { background:linear-gradient(90deg,#10B981,#059669); }
  .sc-new::before { background:linear-gradient(90deg,#f59e0b,#d97706); }
  .sc-procedures::before { background:linear-gradient(90deg,#8b5cf6,#6d28d9); }
  .summary-card .label { font-size:11px; color:#64748b; font-weight:600; letter-spacing:0.5px; text-transform:uppercase; }
  .summary-card .value { font-family:'Poppins',sans-serif; font-size:26px; font-weight:700; margin-top:6px; color:#0f172a; letter-spacing:-0.5px; }
  .summary-card .sub { font-size:11px; color:#94a3b8; margin-top:4px; }
  .section-title { font-family:'Poppins',sans-serif; font-size:16px; font-weight:700; color:#0f172a; margin-bottom:16px; }
  table { width:100%; border-collapse:separate; border-spacing:0; font-size:13px; border:1px solid #e2e8f0; border-radius:12px; overflow:hidden; margin-bottom:24px; }
  thead th { background:#f8fafc; color:#475569; padding:12px 16px; text-align:left; font-size:11px; font-weight:600; text-transform:uppercase; letter-spacing:0.5px; border-bottom:1px solid #e2e8f0; }
  tbody td { padding:12px 16px; border-bottom:1px solid #f1f5f9; vertical-align:middle; color:#334155; font-weight:500; }
  tbody tr:nth-child(even) { background:#fbfcfd; }
  .footer { margin-top:32px; padding-top:16px; border-top:1px solid #e2e8f0; display:flex; justify-content:space-between; font-size:10px; color:#94a3b8; font-weight:500; }
  .footer-text { color:#94a3b8; }
  .print-btn { position:fixed; bottom:24px; right:24px; background:linear-gradient(135deg,#9DD2FA,#1E3A8A); color:#fff; border:none; padding:14px 28px; border-radius:12px; font-family:inherit; font-size:15px; font-weight:600; cursor:pointer; box-shadow:0 4px 20px rgba(30,58,138,0.3); z-index:100; transition:transform 0.15s; }
  .print-btn:hover { transform:translateY(-2px); }
</style>
</head>
<body>
<div class="pdf-container">
  <div class="header">
    <div class="brand" style="display: flex; align-items: center; gap: 10px;">
      <img class="sidebar-logo" style="max-height: 40px;" src="${window.location.origin}/logo-dark.webp?v=8" alt="${escapeHtml(clinicName)}" onerror="this.style.display='none'" />
      <div style="font-family: 'Plus Jakarta Sans', sans-serif; display: flex; flex-direction: column; justify-content: center;">
        <span style="font-size: 8px; font-weight: 600; color: #64748b; text-transform: uppercase; letter-spacing: 1px;">Powered by</span>
        <span style="font-size: 11px; font-weight: 700; color: #0f172a; letter-spacing: 0.5px;">Orion Dentals</span>
      </div>
    </div>

    <div style="position: absolute; left: 50%; transform: translateX(-50%); text-align: center; font-family: 'Poppins', sans-serif;">
      <div style="font-size: 26px; font-weight: 700; letter-spacing: 5px; color: #0f172a; margin-bottom: 2px;">${escapeHtml(clinicName)}</div>
    </div>

    <div class="header-right">
      <div style="display: flex; align-items: center; gap: 12px; text-align: left; justify-content: flex-end;">
        <div style="width: 40px; height: 40px; border-radius: 50%; background: linear-gradient(135deg, #9DD2FA, #1E3A8A); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 13px; color: white;">${docAvatar}</div>
        <div style="display: flex; flex-direction: column;">
          <span style="font-size: 13px; font-weight: 600; color: #0f172a;">${docName}</span>
          <span style="font-size: 11px; color: #64748b;">Dental Surgeon</span>
          <span style="font-size: 10px; color: #94a3b8; margin-top: 2px;">${today}</span>
        </div>
      </div>
    </div>
  </div>

  <div class="content">
    <div class="title-section">
      <h1>Analytics Report</h1>
      <div class="subtitle">Period: <strong>${periodLabel}</strong></div>
      <div class="accent-line"></div>
    </div>

    <div class="summary-cards">
      <div class="summary-card sc-patients">
        <div class="label">Total Patients</div>
        <div class="value">${totalPatients}</div>
        <div class="sub">Visits in period</div>
      </div>
      <div class="summary-card sc-revenue">
        <div class="label">Total Revenue</div>
        <div class="value">₹${totalBill.toLocaleString('en-IN')}</div>
        <div class="sub">All procedures</div>
      </div>
      <div class="summary-card sc-new">
        <div class="label">New Patients</div>
        <div class="value">${newVisits}</div>
        <div class="sub">${totalPatients > 0 ? ((newVisits/totalPatients)*100).toFixed(0) : 0}% of total</div>
      </div>
      <div class="summary-card sc-procedures">
        <div class="label">Procedures</div>
        <div class="value">${totalProcedures}</div>
        <div class="sub">Total done</div>
      </div>
    </div>

    <div class="section-title">Earnings by Procedure</div>
    <table>
      <thead>
        <tr>
          <th>Procedure</th>
          <th style="text-align:center;">Count</th>
          <th style="text-align:right;">Revenue</th>
          <th style="text-align:right;">Share</th>
        </tr>
      </thead>
      <tbody>${procedureRows}</tbody>
      <tfoot>
        <tr>
          <td>Total</td>
          <td style="text-align:center;">${totalProcedures}</td>
          <td style="text-align:right;">₹${totalBill.toLocaleString('en-IN')}</td>
          <td style="text-align:right;">100%</td>
        </tr>
      </tfoot>
    </table>

    <div class="section-title">Patient Demographics</div>
    <div class="demo-row">
      <div class="demo-card">
        <div class="d-val" style="color:#1E3A8A;">${newVisits}</div>
        <div class="d-label">🆕 New Patients</div>
      </div>
      <div class="demo-card">
        <div class="d-val" style="color:#9DD2FA;">${returningVisits}</div>
        <div class="d-label">🔁 Returning Patients</div>
      </div>
      <div class="demo-card">
        <div class="d-val" style="color:#10B981;">${totalPatients}</div>
        <div class="d-label">👥 Total Visits</div>
      </div>
    </div>
  </div>

  <div class="footer">
    <span class="footer-text">Generated by DentaCare Pro • ${today}</span>
    <span class="footer-text">${escapeHtml(clinicName)} — Confidential</span>
  </div>
</div>
<button class="print-btn no-print" onclick="window.print()">🖨️ Print / Save as PDF</button>
</body>
</html>`;

    const win = window.open('', '_blank');
    win.document.write(html);
    win.document.close();

    // Save snapshot to reports table
    const reportId = generateId();
    const reportData = {
      id: reportId,
      user_id: currentUser.id,
      report_type: isAllTime ? 'All Time' : 'Monthly',
      report_month: isAllTime ? null : month,
      report_data: { stats, newVisits, returningVisits, totalBill }
    };
    
    reports.unshift({ ...reportData, created_at: new Date().toISOString() });
    saveData(STORAGE_KEYS.REPORTS, reports);

    sbFetch('reports', 'POST', reportData).catch(err => console.error("Report Save Error:", err));
  }

  // Inventory Listeners
  // Removed prev/next inventory date listeners
  
  if ($('#inventoryMonthFilter')) {
    $('#inventoryMonthFilter').addEventListener('change', renderInventory);
  }

  // ==================== INVENTORY ====================
  if ($('#btnAddDentalMaterial')) {
    $('#btnAddDentalMaterial').addEventListener('click', () => {
      addDentalMaterialRow('', '');
    });
  }

  if ($('#btnDownloadExpenses')) {
    $('#btnDownloadExpenses').addEventListener('click', () => {
      generateInventoryPDF();
    });
  }

  function getInventoryMonth() {
    const val = $('#inventoryMonthFilter').value || todayMonthStr();
    return val.substring(0, 7); // e.g. "2026-07"
  }

  function saveCurrentInventory() {
    const month = getInventoryMonth();
    let invData = loadData(STORAGE_KEYS.INVENTORY);
    if (!invData || Array.isArray(invData)) invData = {}; // ensure object
    if (!invData[month]) invData[month] = {};
    
    const rent = $('#invStableRent').value || '';
    const staff = $('#invStableStaff').value || '';
    const electricity = $('#invStableElectricity').value || '';
    const lab = $('#invLabExpense').value || '';
    
    invData[month].rent = rent;
    invData[month].staff = staff;
    invData[month].electricity = electricity;
    invData[month].lab = lab;
    
    const materials = [];
    $('#dentalMaterialsList').querySelectorAll('.inventory-item').forEach(row => {
      const name = row.querySelector('input[type="text"]').value;
      const cost = row.querySelector('.inventory-input').value;
      if (name || cost) materials.push({name, cost});
    });
    invData[month].materials = materials;
    
    saveData(STORAGE_KEYS.INVENTORY, invData);
    
    // Save to Supabase Cloud
    if (currentUser) {
      const dbData = {
        id: currentUser.id + '_' + month,
        user_id: currentUser.id,
        month: month,
        rent: parseFloat(rent) || 0,
        staff: parseFloat(staff) || 0,
        electricity: parseFloat(electricity) || 0,
        lab: parseFloat(lab) || 0,
        materials: materials
      };
      
      sbFetch(`inventory?id=eq.${dbData.id}`, 'GET').then(data => {
        const promise = (data && data.length > 0)
          ? sbFetch(`inventory?id=eq.${dbData.id}`, 'PATCH', dbData)
          : sbFetch('inventory', 'POST', dbData);
          
        promise.catch(error => {
                 console.error("Inventory Sync Error:", error);
                 showToast('⚠️ Network connection poor. Please check your internet.', 'error');
               });
      }).catch(e => console.warn('Inventory fetch failed', e));
    }
  }
  
  function renderInventory() {
    const month = getInventoryMonth();
    // Removed external Current Month button highlighting
    let invData = loadData(STORAGE_KEYS.INVENTORY) || {};
    const data = invData[month] || { materials: [] };
    
    $('#invStableRent').value = data.rent || '';
    $('#invStableStaff').value = data.staff || '';
    $('#invStableElectricity').value = data.electricity || '';
    $('#invLabExpense').value = data.lab || '';
    
    const list = $('#dentalMaterialsList');
    list.innerHTML = '';
    
    if (data.materials && data.materials.length > 0) {
      data.materials.forEach(mat => {
        // We re-use the add button logic but pass values
        addDentalMaterialRow(mat.name, mat.cost);
      });
    } else {
      list.innerHTML = `
        <div class="empty-state large" style="margin-top: 24px;">
          <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.3"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>
          <h3>No Materials Added</h3>
          <p>Click "+ Add Material" to track your dental supplies for this month.</p>
        </div>`;
    }
    
    updateTotalExpenseDisplay();
  }
  
  function updateTotalExpenseDisplay() {
    if (!$('#invTotalExpenseDisplay')) return;
    
    const rent = parseFloat($('#invStableRent').value) || 0;
    const staff = parseFloat($('#invStableStaff').value) || 0;
    const electricity = parseFloat($('#invStableElectricity').value) || 0;
    const lab = parseFloat($('#invLabExpense').value) || 0;
    
    let materialsTotal = 0;
    $('#dentalMaterialsList').querySelectorAll('.inventory-input').forEach(input => {
      materialsTotal += parseFloat(input.value) || 0;
    });
    
    const total = rent + staff + electricity + lab + materialsTotal;
    $('#invTotalExpenseDisplay').textContent = `₹${total.toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
  }

  function addDentalMaterialRow(name = '', cost = '') {
    const list = $('#dentalMaterialsList');
    const emptyState = list.querySelector('.empty-state');
    if (emptyState) emptyState.remove();

    const row = document.createElement('div');
    row.className = 'inventory-item';
    row.style.animation = 'fadeInUp 0.3s ease';
    row.innerHTML = `
      <div class="inventory-icon" style="background: rgba(236,72,153,0.1); color: #ec4899;">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>
      </div>
      <input type="text" placeholder="Material name..." value="${escapeHtml(name)}" style="flex: 1; margin-right: 16px; border: none; background: transparent; font-weight: 500; font-size: 15px; padding: 0; outline: none; box-shadow: none; color: var(--text-primary);">
      <div class="input-group" style="width: 140px; margin-right: 12px;">
        <span class="currency-symbol">₹</span>
        <input type="number" class="input inventory-input" placeholder="0.00" value="${escapeHtml(cost)}">
      </div>
      <button class="btn-icon-only" aria-label="Remove item">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
      </button>
    `;

    row.querySelector('.btn-icon-only').addEventListener('click', () => {
      row.remove();
      if (list.children.length === 0) {
        list.innerHTML = `
          <div class="empty-state large" style="margin-top: 24px;">
            <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.3"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>
            <h3>No Materials Added</h3>
            <p>Click "+ Add Material" to track your dental supplies for this month.</p>
          </div>`;
      }
      updateTotalExpenseDisplay();
      saveCurrentInventory();
    });

    row.querySelectorAll('input').forEach(input => {
      input.addEventListener('input', () => {
        updateTotalExpenseDisplay();
        saveCurrentInventory();
      });
    });

    list.appendChild(row);
  }

  // Bind inventory inputs
  ['invStableRent', 'invStableStaff', 'invStableElectricity', 'invLabExpense'].forEach(id => {
    if ($('#' + id)) {
      $('#' + id).addEventListener('input', () => {
        updateTotalExpenseDisplay();
        saveCurrentInventory();
      });
    }
  });

  function generateInventoryPDF() {
    const month = getInventoryMonth();
    let invData = loadData(STORAGE_KEYS.INVENTORY) || {};
    const data = invData[month] || { rent: 0, staff: 0, electricity: 0, lab: 0, materials: [] };
    
    const rent = parseFloat(data.rent) || 0;
    const staff = parseFloat(data.staff) || 0;
    const electricity = parseFloat(data.electricity) || 0;
    const lab = parseFloat(data.lab) || 0;

    const docName = document.getElementById('profileName') ? document.getElementById('profileName').textContent : 'Doctor';
    const docAvatar = document.getElementById('profileAvatar') ? document.getElementById('profileAvatar').textContent : 'Dr';
    
    let materialsTotal = 0;
    let materialRows = '';
    
    if (data.materials && data.materials.length > 0) {
      materialRows = data.materials.map((m, idx) => {
        const cost = parseFloat(m.cost) || 0;
        materialsTotal += cost;
        return `<tr>
          <td style="text-align:center;color:#64748b;">${idx + 1}</td>
          <td>${escapeHtml(m.name || 'Unnamed Material')}</td>
          <td style="text-align:right;">₹${cost.toLocaleString('en-IN')}</td>
        </tr>`;
      }).join('');
    } else {
      materialRows = `<tr><td colspan="3" style="text-align:center;color:#64748b;">No materials added</td></tr>`;
    }
    
    const totalStable = rent + staff + electricity;
    const totalExpense = totalStable + lab + materialsTotal;

    const [yyyy, mm] = month.split('-');
    const dateObj = new Date(yyyy, parseInt(mm) - 1, 1);
    const monthLabel = dateObj.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    
    const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    
    const clinicName = document.getElementById('personalHospitalName') && document.getElementById('personalHospitalName').value ? document.getElementById('personalHospitalName').value : 'My Clinic';
    const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>${escapeHtml(clinicName)} — Expenses for ${monthLabel}</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Poppins:wght@600;700&display=swap');
  * { margin:0; padding:0; box-sizing:border-box; }
  body { font-family:'Plus Jakarta Sans',sans-serif; background:#f1f5f9; color:#1e293b; padding:20px; }
  @media print {
    body { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; background:#fff; padding:0; }
    @page { size: A4 portrait; margin: 8mm 10mm; }
    .no-print { display:none !important; }
    .pdf-container { box-shadow: none !important; border: none !important; padding: 0 !important; }
  }
  .pdf-container { max-width: 800px; margin: 0 auto; background: #fff; border-radius: 20px; box-shadow: 0 10px 30px rgba(0,0,0,0.05); overflow: hidden; border: 1px solid rgba(0,0,0,0.05); }
  .header { position:relative; background:#fff; border-bottom:1px solid #e2e8f0; padding:24px 32px; display:flex; justify-content:space-between; align-items:center; }
  .brand { display:flex; align-items:center; }
  .sidebar-logo { height: 58px; width: auto; object-fit: contain; }
  .header-right { text-align:right; }
  .content { padding:28px 32px; background:#fff; }
  .title-section { margin-bottom:24px; }
  .title-section h1 { font-family:'Poppins', sans-serif; font-size:22px; font-weight:700; color:#0f172a; margin-bottom:4px; letter-spacing: -0.5px; }
  .title-section .subtitle { font-size:13px; color:#64748b; margin-top:2px; }
  .title-section .accent-line { width:60px; height:3px; background:linear-gradient(90deg,#3b82f6,#8b5cf6); border-radius:3px; margin-top:8px; }
  .summary-cards { display:flex; gap:16px; margin-bottom:28px; flex-wrap:wrap; }
  .summary-card { flex:1; min-width: 150px; padding:16px 20px; border-radius:14px; position:relative; overflow:hidden; border: 1px solid #e2e8f0; background: #fff; box-shadow: 0 2px 10px rgba(0,0,0,0.02); }
  .summary-card::before { content:''; position:absolute; top:0; left:0; right:0; height:3px; }
  .sc-total::before { background:linear-gradient(90deg,#8b5cf6,#a78bfa); }
  .sc-expense::before { background:linear-gradient(90deg,#ef4444,#f87171); }
  .summary-card .label { font-size:11px; color:#64748b; font-weight:600; letter-spacing:0.5px; }
  .summary-card .value { font-family:'Poppins', sans-serif; font-size:24px; font-weight:700; margin-top:6px; color:#0f172a; letter-spacing: -0.5px; }
  table { width:100%; border-collapse:separate; border-spacing:0; font-size:13px; border:1px solid #e2e8f0; border-radius:12px; overflow:hidden; margin-bottom: 24px; }
  thead th { background:#f8fafc; color:#475569; padding:12px 16px; text-align:left; font-size:11px; font-weight:600; text-transform:uppercase; letter-spacing:0.5px; border-bottom:1px solid #e2e8f0; }
  tbody td { padding:12px 16px; border-bottom:1px solid #f1f5f9; vertical-align:middle; color:#334155; font-weight: 500; }
  tbody tr:nth-child(even) { background:#fbfcfd; }
  tbody tr:last-child td { border-bottom:none; }
  tfoot td { padding:14px 16px; background:#f8fafc; font-weight:700; border-top:1px solid #e2e8f0; font-size:13px; color:#0f172a; }
  .print-btn { position:fixed; bottom:24px; right:24px; background:linear-gradient(135deg,#3b82f6,#8b5cf6); color:#fff; border:none; padding:14px 28px; border-radius:12px; font-family:inherit; font-size:15px; font-weight:600; cursor:pointer; box-shadow:0 4px 20px rgba(59,130,246,0.35); z-index:100; transition:transform 0.15s; }
</style>
</head>
<body>
<div class="pdf-container">
  <div class="header">
    <div class="brand" style="display: flex; align-items: center; gap: 10px;">
      <img class="sidebar-logo" style="max-height: 40px;" src="${window.location.origin}/logo-dark.webp?v=8" alt="${escapeHtml(clinicName)}" onerror="this.style.display='none'" />
      <div style="font-family: 'Plus Jakarta Sans', sans-serif; display: flex; flex-direction: column; justify-content: center;">
        <span style="font-size: 8px; font-weight: 600; color: #64748b; text-transform: uppercase; letter-spacing: 1px;">Powered by</span>
        <span style="font-size: 11px; font-weight: 700; color: #0f172a; letter-spacing: 0.5px;">Orion Dentals</span>
      </div>
    </div>

    <div style="position: absolute; left: 50%; transform: translateX(-50%); text-align: center; font-family: 'Poppins', sans-serif;">
      <div style="font-size: 26px; font-weight: 700; letter-spacing: 5px; color: #0f172a; margin-bottom: 2px;">${escapeHtml(clinicName)}</div>
    </div>

    <div class="header-right">
      <div style="display: flex; align-items: center; gap: 12px; text-align: left;">
        <div style="width: 40px; height: 40px; border-radius: 50%; background: linear-gradient(135deg, #6366f1, #8b5cf6); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 13px; color: white;">${docAvatar}</div>
        <div style="display: flex; flex-direction: column;">
          <span style="font-size: 13px; font-weight: 600; color: #0f172a;">${docName}</span>
          <span style="font-size: 11px; color: #64748b;">Dental Surgeon</span>
          <span style="font-size: 10px; color: #94a3b8; margin-top: 2px;">${today}</span>
        </div>
      </div>
    </div>
  </div>

  <div class="content">
    <div class="title-section">
      <h1>Inventory Expenses</h1>
      <div class="subtitle">For the month of ${monthLabel}</div>
      <div class="accent-line"></div>
    </div>

    <div class="summary-cards">
      <div class="summary-card sc-total">
        <div class="label">Stable Expenses</div>
        <div class="value">₹${totalStable.toLocaleString('en-IN')}</div>
      </div>
      <div class="summary-card sc-total">
        <div class="label">Lab Expenses</div>
        <div class="value">₹${lab.toLocaleString('en-IN')}</div>
      </div>
      <div class="summary-card sc-total">
        <div class="label">Dental Materials</div>
        <div class="value">₹${materialsTotal.toLocaleString('en-IN')}</div>
      </div>
      <div class="summary-card sc-expense">
        <div class="label">Total Monthly Expense</div>
        <div class="value">₹${totalExpense.toLocaleString('en-IN')}</div>
      </div>
    </div>

    <h2 style="font-size:14px; margin-bottom: 10px; color: #334155;">Stable Expenses Breakdown</h2>
    <table>
      <thead>
        <tr>
          <th>Category</th>
          <th style="text-align:right;">Amount</th>
        </tr>
      </thead>
      <tbody>
        <tr><td>Rent</td><td style="text-align:right;">₹${rent.toLocaleString('en-IN')}</td></tr>
        <tr><td>Staff Salary</td><td style="text-align:right;">₹${staff.toLocaleString('en-IN')}</td></tr>
        <tr><td>Electricity / Utility</td><td style="text-align:right;">₹${electricity.toLocaleString('en-IN')}</td></tr>
      </tbody>
      <tfoot>
        <tr>
          <td>Total Stable Expenses</td>
          <td style="text-align:right;">₹${totalStable.toLocaleString('en-IN')}</td>
        </tr>
      </tfoot>
    </table>

    <h2 style="font-size:14px; margin-bottom: 10px; color: #334155;">Dental Materials List</h2>
    <table>
      <thead>
        <tr>
          <th style="width:40px;text-align:center;">#</th>
          <th>Material Name</th>
          <th style="text-align:right;">Cost</th>
        </tr>
      </thead>
      <tbody>${materialRows}</tbody>
      <tfoot>
        <tr>
          <td colspan="2">Total Materials Cost</td>
          <td style="text-align:right;">₹${materialsTotal.toLocaleString('en-IN')}</td>
        </tr>
      </tfoot>
    </table>

  </div>
</div>
  <button class="print-btn no-print" onclick="window.print()">Print / Save PDF</button>
</body>
</html>`;

    const printWin = window.open('', '_blank');
    if (!printWin) {
      showToast('Popup blocker prevented PDF generation. Please allow popups.', 'error');
      return;
    }
    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
  }

  // ==================== GLOBAL DATE SYNC ====================
  function syncGlobalDate(newDate) {
    if (!newDate) return;
    let fullDate = newDate;
    let monthDate = newDate;

    // Handle incoming YYYY-MM or YYYY-MM-DD
    if (newDate.length === 7) {
      fullDate = newDate + '-01';
      monthDate = newDate;
    } else if (newDate.length >= 10) {
      fullDate = newDate;
      monthDate = newDate.substring(0, 7);
    }

    const dateFilters = [
      $('#patientDateFilter'),
      $('#appointmentDate'), 
      $('#paymentDateFilter'), 
      $('#analyticsMonthFilter')
    ];
    
    dateFilters.forEach(filter => {
      if (filter && filter.value !== fullDate) {
        filter.value = fullDate;
        if (filter._flatpickr) filter._flatpickr.setDate(fullDate);
      }
    });

    const monthFilters = [
      $('#inventoryMonthFilter'),
      $('#downloadMonthFilter')
    ];

    monthFilters.forEach(filter => {
      if (filter && filter.value !== monthDate) {
        filter.value = monthDate;
        if (filter._flatpickr) filter._flatpickr.setDate(monthDate);
      }
    });
  }

  const allDateFilters = [
      $('#patientDateFilter'),
      $('#appointmentDate'), 
      $('#paymentDateFilter'), 
      $('#analyticsMonthFilter'), 
      $('#inventoryMonthFilter'),
      $('#downloadMonthFilter')
  ];
  
  allDateFilters.forEach(filter => {
    if (filter) {
      filter.addEventListener('change', (e) => {
        syncGlobalDate(e.target.value);
        refreshDashboard(); // Refresh UI when global date changes
        if (filter.id === 'inventoryMonthFilter') renderInventory();
      });
    }
  });

  // ==================== INIT ====================
  // Ensure all calendars default to today's date universally on startup (setTimeout prevents browser autofill override)
  setTimeout(() => {
    if (currentUser) {
      syncGlobalDate(todayStr());
      refreshDashboard();
    }
    
    // Helper to convert Flatpickr's year input into an aesthetic dropdown
    function setupYearDropdown(instance) {
      const numInputWrapper = instance.calendarContainer.querySelector('.numInputWrapper');
      if (numInputWrapper) {
        const yearSelect = document.createElement('select');
        yearSelect.className = 'flatpickr-monthDropdown-months flatpickr-yearDropdown-years'; // reuse month classes for identical styling
        
        const currentYear = new Date().getFullYear();
        for (let i = currentYear - 10; i <= currentYear + 10; i++) {
          const option = document.createElement('option');
          option.value = i;
          option.text = i;
          yearSelect.appendChild(option);
        }
        yearSelect.value = instance.currentYear;
        yearSelect.addEventListener('change', function(e) {
          instance.changeYear(parseInt(e.target.value));
        });
        
        numInputWrapper.replaceWith(yearSelect);
        
        // Sync custom dropdown when flatpickr changes year internally
        if (!instance.config.onYearChange) instance.config.onYearChange = [];
        instance.config.onYearChange.push(function() {
          yearSelect.value = instance.currentYear;
        });
      }
    }

    // Initialize custom aesthetically pleasing date pickers
    if (window.flatpickr) {
      flatpickr("input[type=date]", {
        dateFormat: "Y-m-d",
        altInput: true,
        altInputClass: "custom-date-picker-input",
        altFormat: "d-m-Y",
        disableMobile: "true", // Forces the custom UI everywhere
        onReady: function(selectedDates, dateStr, instance) {
          setupYearDropdown(instance);
        }
      });
      
      // Flatpickr month plugin
      if (window.monthSelectPlugin) {
        flatpickr("input[type=month]", {
          plugins: [
            new monthSelectPlugin({
              shorthand: true,
              dateFormat: "Y-m",
              altFormat: "M, Y"
            })
          ],
          altInput: true,
          altInputClass: "custom-date-picker-input",
          disableMobile: "true",
          onReady: function(selectedDates, dateStr, instance) {
            setupYearDropdown(instance);
            
            if (instance.element.id === 'inventoryMonthFilter') {
              const btn = document.createElement('button');
              btn.className = 'btn btn-secondary';
              btn.style.width = 'calc(100% - 16px)';
              btn.style.margin = '8px';
              btn.style.marginTop = '4px';
              btn.style.display = 'block';
              btn.textContent = 'Current Month';
              btn.addEventListener('click', (e) => {
                e.stopPropagation();
                e.preventDefault();
                instance.setDate(new Date());
                instance.close();
                // Ensure the change event fires so renderInventory() triggers
                instance.element.dispatchEvent(new Event('change', { bubbles: true }));
              });
              instance.calendarContainer.appendChild(btn);
            }
          }
        });
      }
    }
  }, 50);
})();


// Global function for filtering appointment patients
window.filterApptPatients = function(query) {
  query = query.toLowerCase();
  const options = document.querySelectorAll('#apptPatientOptionsList .appt-patient-option');
  options.forEach(opt => {
    if (opt.textContent.toLowerCase().includes(query)) {
      opt.style.display = 'block';
    } else {
      opt.style.display = 'none';
    }
  });
};
window.parseProcedureCount = function(text, keywords) {
  let count = 0;
  let workText = ' ' + (text || '').toLowerCase() + ' ';
  keywords.forEach(kw => {
    const numRegex = new RegExp(`(\\d+)\\s*(?:x\\s*)?${kw}`, 'g');
    workText = workText.replace(numRegex, (match, p1) => { count += parseInt(p1, 10); return ' '; });
    const wordRegex = new RegExp(`${kw}`, 'g');
    const matches = workText.match(wordRegex);
    if (matches) { count += matches.length; workText = workText.replace(wordRegex, ' '); }
  });
  return count;
};
window.addEventListener('DOMContentLoaded', async () => {
    const urlParams = new URLSearchParams(window.location.search);
    const view = urlParams.get('view');
    const payment = urlParams.get('payment');

    // Auto-Login Hand-off
    if (window.location.hash.includes('handshake=')) {
        const token = window.location.hash.split('handshake=')[1];
        if (window.supabase) {
            await window.supabase.auth.setSession({ refresh_token: token });
        }
        window.location.hash = ""; // Clean the address bar instantly
    }

    if (payment === 'success') {
        showToast("Payment received! Workspace fully unlocked.", "success");
        window.history.replaceState({}, document.title, window.location.pathname);
    }

    if (view === 'signup' && window.supabase) {
        // Force break the current session so the signup screen displays cleanly
        await window.supabase.auth.signOut();
    }
});
