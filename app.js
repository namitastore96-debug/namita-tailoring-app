    const PERMISSION_LABELS = {
      'new-order': 'নতুন অর্ডার ও মাপ',
      'orders-list': 'অর্ডার স্ট্যাটাস ও WhatsApp',
      'customer-photo-measurements': 'মাপ ছবি সহ',
      'shop-delivery': 'দোকান ডেলিভারি ও OTP',
      'dues-ledger': 'বকেয়া পেমেন্ট খাতা',
      'karigar-ledger': 'কারিগর খাতা',
      'supplier-ledger': 'সাপ্লায়ার খাতা',
      'home-delivery': 'হোম ডেলিভারি',
      'emergency-orders': 'এমার্জেন্সি অর্ডার'
    };

    const PAGE_TITLES = {
      'dashboard': '📊 বিজনেস ড্যাশবোর্ড ও লাইভ সামারি',
      'new-order': '✂️ নতুন অর্ডার ও মাপ',
      'orders-list': '📋 অর্ডার, মেমো, স্ট্যাটাস ও WhatsApp',
      'customer-directory': '👤 কাস্টমার তালিকা ও ম্যানেজমেন্ট',
      'customer-photo-measurements': '📏🖼️ কাস্টমার মাপ ছবি সহ',
      'shop-delivery': '🛍️ দোকান ডেলিভারি ও OTP',
      'dues-ledger': '💰 বকেয়া পেমেন্ট খাতা',
      'karigar-ledger': '🧵 কারিগর খাতা',
      'supplier-ledger': '📦 সাপ্লায়ার খাতা ও কাঁচামাল',
      'home-delivery': '🛵 হোম ডেলিভারি ম্যানেজমেন্ট',
      'emergency-orders': '🚨 এমার্জেন্সি অর্ডার (পুজো / বিয়ে)',
      'reports': '📈 নেট প্রফিট রিপোর্ট ও তারিখ অনুযায়ী হিস্টরি',
      'staff-control': '👥 স্টাফ ও পারমিশন কন্ট্রোল',
      'portal-links': '🔗 আলাদা পোর্টাল লিংক',
      'settings': '⚙️ সেটিংস, শর্তাবলী ও WhatsApp API'
    };

    const DEFAULT_TERMS = '১. ডেলিভারির তারিখের ১৫ দিনের মধ্যে মাল সংগ্রহ করতে হবে। ২. মেমো বা OTP ছাড়া মাল দেওয়া হবে না। ৩. কাপড় বা ডিজাইন সংক্রান্ত কোনো অভিযোগ ডেলিভারির সময় জানাতে হবে।';
    const STATUS_LINK_GUIDE = 'লিংকে ক্লিক করে রেজিস্টার্ড ফোন নম্বর ও OTP দিয়ে লগইন করে বাড়িতে বসেই নিজের অর্ডারের স্ট্যাটাস দেখুন এবং হোম ডেলিভারি পেতে রিকোয়েস্ট পাঠান।';

    let orderCart = [];
    let editingCartIndex = -1;
    let uploadedSampleBase64 = "";
    let uploadedCatalogBase64List = [];
    let currentPmPhotosBase64 = [];
    let editPmSampleBase64 = "";
    let editPmCatalogBase64List = [];
    let latestMemoObject = null;
    let tabHistoryStack = ['dashboard'];
    let activeTabId = 'dashboard';
    let filterNext7DaysActive = false;

    let erpConfig = JSON.parse(localStorage.getItem('nlt_erp_cfg_v7') || localStorage.getItem('nlt_erp_cfg_v6') || 'null') || {
      shopName: 'নিউ নমিতা লেডিস টেলার',
      shopPhone: '',
      shopAddress: 'বাগডহর মোড়, জিয়াগঞ্জ, মুর্শিদাবাদ',
      homeDeliveryCharge: 50,
      shopTerms: DEFAULT_TERMS,
      waAutoEnabled: false
    };
    delete erpConfig.ownerPass;
    try { localStorage.setItem('nlt_erp_cfg_v7', JSON.stringify(erpConfig)); } catch (_) {}
    // Cross-device settings are loaded from Firebase before owner login is accepted.
    window.__erpConfigReady = false;
    window.__applyRemoteErpConfig = function(remoteConfig) {
      if (!remoteConfig || typeof remoteConfig !== 'object') return;
      erpConfig = { ...erpConfig, ...remoteConfig };
      delete erpConfig.ownerPass;
      if (!erpConfig.shopTerms) erpConfig.shopTerms = DEFAULT_TERMS;
      localStorage.setItem('nlt_erp_cfg_v7', JSON.stringify(erpConfig));
      const hint = document.getElementById('hintDefaultPass');
      if (hint) hint.innerText = 'নিরাপত্তার জন্য গোপন';
      waRenderToggle();
      const portalInfo = document.getElementById('portal-shop-info');
      if (portalInfo) portalInfo.innerText = `${erpConfig.shopName} • ${erpConfig.shopAddress}`;
      if (document.getElementById('owner-erp-app') && !document.getElementById('owner-erp-app').classList.contains('hidden')) {
        applyShopConfigUI();
      }
      // Refresh an already-open customer portal so the latest delivery charge is shown.
      const phoneInput = document.getElementById('custPortalPhone');
      const otpInput = document.getElementById('custPortalOtp');
      if (getPortalMode() === 'customer' && phoneInput?.value && otpInput?.value &&
          typeof checkCustomerOrderByOtp === 'function') {
        checkCustomerOrderByOtp();
      }
    };
    if (!erpConfig.shopTerms) erpConfig.shopTerms = DEFAULT_TERMS;

    let portalMembers = JSON.parse(localStorage.getItem('nlt_portal_members_v7') || localStorage.getItem('nlt_portal_members_v6') || '[]').map(m => ({
      ...m,
      permissions: Array.isArray(m.permissions) ? m.permissions : (m.role === 'ডেলিভারি বয়' ? ['home-delivery', 'shop-delivery'] : ['new-order', 'orders-list', 'customer-photo-measurements'])
    }));

    const todayIso = new Date().toISOString().slice(0, 10);

    let karigarRecords = JSON.parse(localStorage.getItem('nlt_karigar_records_v7') || localStorage.getItem('nlt_karigar_records_v6') || '[]').map(k => ({
      ...k,
      paid: Number(k.paid) || 0,
      due: Number(k.due) || 0,
      date: k.date || todayIso,
      dueHistory: Array.isArray(k.dueHistory) ? k.dueHistory : [{ date: k.date || todayIso, dueAdded: Number(k.due) || 0, paidAdded: Number(k.paid) || 0, note: k.work || 'প্রারম্ভিক এন্ট্রি' }]
    }));

    let supplierRecords = JSON.parse(localStorage.getItem('nlt_supplier_records_v7') || localStorage.getItem('nlt_supplier_records_v6') || '[]').map(s => ({
      ...s,
      paid: Number(s.paid) || 0,
      due: Number(s.due) || 0,
      date: s.date || todayIso,
      dueHistory: Array.isArray(s.dueHistory) ? s.dueHistory : [{ date: s.date || todayIso, dueAdded: Number(s.due) || 0, paidAdded: Number(s.paid) || 0, note: s.items || 'প্রারম্ভিক এন্ট্রি' }]
    }));

    let customerDueLogs = JSON.parse(localStorage.getItem('nlt_cust_due_logs_v7') || '{}');

    let photoMeasurements = JSON.parse(localStorage.getItem('nlt_photo_meas_v7') || localStorage.getItem('nlt_photo_meas_v6') || '[]').map(pm => ({
      ...pm,
      photos: Array.isArray(pm.photos) ? pm.photos : (pm.photo ? [pm.photo] : [])
    }));

    let homeDeliveries = JSON.parse(localStorage.getItem('nlt_home_del_v7') || localStorage.getItem('nlt_home_del_v6') || '[]');
    let customerDirectory = JSON.parse(localStorage.getItem('nlt_cust_dir_v7') || localStorage.getItem('nlt_cust_dir_v6') || '[]');

    function normalizePhoneKey(p) {
      const digits = String(p || '').replace(/\D/g, '');
      return digits.length >= 10 ? digits.slice(-10) : digits;
    }

    // Merge legacy duplicate ledger rows by phone (or name when phone is absent).
    karigarRecords = consolidateLedgerRecords(karigarRecords, 'karigar');
    supplierRecords = consolidateLedgerRecords(supplierRecords, 'supplier');
    localStorage.setItem('nlt_karigar_records_v7', JSON.stringify(karigarRecords));
    localStorage.setItem('nlt_supplier_records_v7', JSON.stringify(supplierRecords));

    // কারিগর/সাপ্লায়ার খাতার ক্লাউড-সিঙ্ক অবস্থা (বিস্তারিত ফাইলের শেষে)
    var nltLedgerSync = {
      karigar:  { state: 'loading', dirty: false, timer: null, localOnly: [], firstApplied: false, lastSyncAt: null, error: '' },
      supplier: { state: 'loading', dirty: false, timer: null, localOnly: [], firstApplied: false, lastSyncAt: null, error: '' },
      refreshing: false
    };
    var NLT_LEDGER_KEYS = { karigar: 'nlt_karigar_records_v7', supplier: 'nlt_supplier_records_v7' };

    function consolidateLedgerRecords(records, kind) {
      const groups = new Map();
      (records || []).forEach(rec => {
        const phone = normalizePhoneKey(rec.phone || '');
        const name = String(rec.name || '').trim().toLowerCase();
        const key = phone ? `phone:${phone}` : `name:${name}`;
        if (!key || key === 'name:') return;
        if (!groups.has(key)) {
          groups.set(key, { ...rec, paid: 0, due: 0, dueHistory: [], _ids: [] });
        }
        const target = groups.get(key);
        target.paid += Number(rec.paid) || 0;
        target.due += Number(rec.due) || 0;
        target.dueHistory.push(...(Array.isArray(rec.dueHistory) ? rec.dueHistory : []));
        target._ids.push(rec.id);
        if (!target.name && rec.name) target.name = rec.name;
        if (!target.phone && rec.phone) target.phone = rec.phone;
        if (rec.work || rec.items) {
          const field = kind === 'karigar' ? 'work' : 'items';
          target[field] = [target[field], rec[field]].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join(' • ');
        }
      });
      return Array.from(groups.values()).map(r => {
        delete r._ids;
        r.dueHistory.sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
        return r;
      });
    }
    function openPhotoZoom(src, caption = 'ছবি জুম ভিউ') {
      if (!src) return;
      document.getElementById('zoom-photo-img').src = src;
      document.getElementById('zoom-photo-caption').innerText = caption;
      document.getElementById('photo-zoom-modal').classList.remove('hidden');
    }

    function closePhotoZoom() {
      document.getElementById('photo-zoom-modal').classList.add('hidden');
      document.getElementById('zoom-photo-img').src = '';
    }

    function syncCustomerDirectory(name, phone, address = '') {
      const cleanName = (name || '').trim();
      const cleanPhone = (phone || '').trim();
      const cleanAddr = (address || '').trim();
      if (!cleanName && !cleanPhone) return;
      const pKey = normalizePhoneKey(cleanPhone);
      const idx = customerDirectory.findIndex(c =>
        (pKey && normalizePhoneKey(c.phone) === pKey) ||
        (cleanName && (c.name || '').toLowerCase() === cleanName.toLowerCase())
      );
      if (idx >= 0) {
        customerDirectory[idx] = {
          name: cleanName || customerDirectory[idx].name,
          phone: cleanPhone || customerDirectory[idx].phone,
          address: cleanAddr || customerDirectory[idx].address || ''
        };
      } else {
        customerDirectory.unshift({ name: cleanName, phone: cleanPhone, address: cleanAddr });
      }
      localStorage.setItem('nlt_cust_dir_v7', JSON.stringify(customerDirectory));
      // Keep the customer directory shared across desktop and mobile devices.
      if (typeof window.__syncCustomerDirectoryToFirebase === 'function') {
        window.__syncCustomerDirectoryToFirebase({ name: cleanName, phone: cleanPhone, address: cleanAddr });
      }
      if (typeof filterCustomerSuggestions === 'function') filterCustomerSuggestions();
    }

    function filterCustomerSuggestions() {
      const q = (document.getElementById('customer-directory-search').value || '').trim().toLowerCase();
      const dropdown = document.getElementById('customer-suggestion-dropdown');
      const matches = customerDirectory.filter(c =>
        !q || (c.name || '').toLowerCase().includes(q) || (c.phone || '').toLowerCase().includes(q) || (c.address || '').toLowerCase().includes(q)
      ).slice(0, 8);

      if (!matches.length) {
        dropdown.innerHTML = `<div class="p-3 text-xs text-slate-400">কোনো সেভ করা কাস্টমার পাওয়া যায়নি।</div>`;
        dropdown.classList.remove('hidden');
        return;
      }

      dropdown.innerHTML = matches.map((c, i) => `
        <button type="button" onclick="selectDirectoryCustomer(${i})" class="w-full text-left px-3 py-2 hover:bg-indigo-50 flex justify-between items-center gap-2">
          <div>
            <span class="font-bold text-slate-800">${c.name || 'নাম নেই'}</span>
            ${c.address ? `<span class="block text-xs text-slate-500">📍 ${c.address}</span>` : ''}
          </div>
          <span class="text-xs font-semibold text-indigo-700 shrink-0">📞 ${c.phone || '-'}</span>
        </button>
      `).join('');
      window.__filteredCustMatches = matches;
      dropdown.classList.remove('hidden');
    }

    function selectDirectoryCustomer(index) {
      const matches = window.__filteredCustMatches || [];
      const c = matches[index];
      if (!c) return;
      if (typeof hideLatestMemoCard === 'function') hideLatestMemoCard();
      document.getElementById('cust-name').value = c.name || '';
      document.getElementById('cust-phone').value = c.phone || '';
      const addrInp = document.getElementById('cust-address');
      if (addrInp) addrInp.value = c.address || '';
      document.getElementById('customer-directory-search').value = `${c.name} (${c.phone})`;
      document.getElementById('customer-suggestion-dropdown').classList.add('hidden');
    }

    function customerTextSafe(value) {
      return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
    }

    function renderCustomerDirectoryManager() {
      const totalEl = document.getElementById('customer-directory-total');
      const listEl = document.getElementById('customer-directory-manager-list');
      if (!totalEl || !listEl) return;
      const unique = new Map();
      (customerDirectory || []).forEach(c => {
        const key = normalizePhoneKey(c.phone) || String(c.name || '').trim().toLowerCase();
        if (key) unique.set(key, { ...unique.get(key), ...c });
      });
      const rows = Array.from(unique.values()).sort((a,b)=>String(a.name||'').localeCompare(String(b.name||'')));
      totalEl.textContent = String(rows.length);
      const q = (document.getElementById('customer-directory-manage-search')?.value || '').trim().toLowerCase();
      const filtered = rows.filter(c => !q || String(c.name||'').toLowerCase().includes(q) || String(c.phone||'').toLowerCase().includes(q));
      if (!filtered.length) {
        listEl.innerHTML = '<div class="p-5 text-center text-sm text-slate-400">কোনো কাস্টমার পাওয়া যায়নি।</div>';
        return;
      }
      listEl.innerHTML = filtered.map((c) => {
        const key = normalizePhoneKey(c.phone) || String(c.name||'').toLowerCase();
        const idx = rows.findIndex(x => (normalizePhoneKey(x.phone) || String(x.name||'').toLowerCase()) === key);
        return `<div class="border rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="min-w-0"><div class="font-bold text-slate-800">${customerTextSafe(c.name || 'নাম নেই')}</div><div class="text-sm text-indigo-700">📞 ${customerTextSafe(c.phone || '-')}</div><div class="text-xs text-slate-500">${customerTextSafe(c.address || '')}</div></div>
          <div class="flex gap-2 shrink-0"><button type="button" onclick="editDirectoryCustomer(${idx})" class="bg-amber-100 hover:bg-amber-200 text-amber-900 px-3 py-2 rounded-lg text-xs font-bold">✏️ এডিট</button><button type="button" onclick="deleteDirectoryCustomer(${idx})" class="bg-rose-100 hover:bg-rose-200 text-rose-800 px-3 py-2 rounded-lg text-xs font-bold">🗑️ ডিলিট</button></div>
        </div>`;
      }).join('');
      window.__customerDirectoryManagerRows = rows;
    }

    async function editDirectoryCustomer(index) {
      const c = (window.__customerDirectoryManagerRows || [])[index];
      if (!c) return;
      const name = prompt('কাস্টমারের নাম:', c.name || '');
      if (name === null) return;
      const phone = prompt('কাস্টমারের মোবাইল নম্বর:', c.phone || '');
      if (phone === null) return;
      const address = prompt('কাস্টমারের ঠিকানা:', c.address || '');
      if (address === null) return;
      if (!String(name).trim() || !normalizePhoneKey(phone)) return alert('সঠিক কাস্টমারের নাম ও ফোন নম্বর দিন।');
      try {
        if (typeof window.__updateCustomerDirectoryInFirebase === 'function') await window.__updateCustomerDirectoryInFirebase(c, { name: String(name).trim(), phone: String(phone).trim(), address: String(address).trim() });
        const oldKey = normalizePhoneKey(c.phone);
        customerDirectory = customerDirectory.filter(x => normalizePhoneKey(x.phone) !== oldKey);
        customerDirectory.unshift({ name: String(name).trim(), phone: String(phone).trim(), address: String(address).trim() });
        localStorage.setItem('nlt_cust_dir_v7', JSON.stringify(customerDirectory));
        renderCustomerDirectoryManager();
        alert('✅ কাস্টমারের তথ্য আপডেট হয়েছে। পুরোনো অর্ডারের তথ্য অপরিবর্তিত থাকবে।');
      } catch (e) { console.error(e); alert('কাস্টমার আপডেট হয়নি। Firebase Rules/নেটওয়ার্ক পরীক্ষা করুন।'); }
    }

    async function deleteDirectoryCustomer(index) {
      const c = (window.__customerDirectoryManagerRows || [])[index];
      if (!c) return;
      if (!confirm(`${c.name || 'এই কাস্টমার'}-কে কাস্টমার তালিকা থেকে মুছবেন? পুরোনো অর্ডার ও হিসাব মুছবে না।`)) return;
      try {
        if (typeof window.__deleteCustomerDirectoryFromFirebase === 'function') await window.__deleteCustomerDirectoryFromFirebase(c);
        const key = normalizePhoneKey(c.phone);
        customerDirectory = customerDirectory.filter(x => normalizePhoneKey(x.phone) !== key);
        localStorage.setItem('nlt_cust_dir_v7', JSON.stringify(customerDirectory));
        renderCustomerDirectoryManager();
        alert('✅ কাস্টমার তালিকা থেকে মুছে দেওয়া হয়েছে। পুরোনো অর্ডার সংরক্ষিত আছে।');
      } catch (e) { console.error(e); alert('কাস্টমার ডিলিট হয়নি। Firebase Rules/নেটওয়ার্ক পরীক্ষা করুন।'); }
    }

    function getPortalMode() {
      const params = new URLSearchParams(window.location.search);
      return params.get('portal');
    }

    function initScreens() {
      if (window.__nltStaff) return;
      const mode = getPortalMode();
      document.getElementById('login-shop-title').innerText = erpConfig.shopName;
      document.getElementById('login-shop-sub').innerText = `${erpConfig.shopAddress}${erpConfig.shopPhone ? ' • 📞 ' + erpConfig.shopPhone : ''}`;
      document.getElementById('hintDefaultPass').innerText = 'নিরাপত্তার জন্য গোপন';

      if (mode === 'customer' || mode === 'delivery' || mode === 'staff') {
        document.getElementById('owner-login-screen').classList.add('hidden');
        document.getElementById('owner-erp-app').classList.add('hidden');
        document.getElementById('external-portal-screen').classList.remove('hidden');
        document.getElementById('portal-shop-info').innerText = `${erpConfig.shopName} • ${erpConfig.shopAddress}`;

        if (mode === 'customer') {
          document.getElementById('portal-heading').innerText = '🔍 কাস্টমার অর্ডার স্ট্যাটাস ও হোম ডেলিভারি রিকোয়েস্ট';
          document.getElementById('portal-customer-box').classList.remove('hidden');
          document.getElementById('portal-member-box').classList.add('hidden');
          const p = new URLSearchParams(window.location.search);
          if (p.get('phone')) document.getElementById('custPortalPhone').value = p.get('phone');
          if (p.get('otp')) document.getElementById('custPortalOtp').value = p.get('otp');
          if (p.get('phone') && p.get('otp') && (window.__erpSavedOrders || []).length) {
            checkCustomerOrderByOtp();
          }
        } else {
          document.getElementById('portal-heading').innerText = mode === 'delivery' ? '🛵 ডেলিভারি বয় লগইন পোর্টাল' : '👥 দোকানের স্টাফ লগইন পোর্টাল';
          document.getElementById('portal-member-box').classList.remove('hidden');
          document.getElementById('portal-customer-box').classList.add('hidden');
        }
        return;
      }

      const loggedIn = nltOwnerLoggedIn();
      if (loggedIn) {
        document.getElementById('owner-login-screen').classList.add('hidden');
        document.getElementById('external-portal-screen').classList.add('hidden');
        document.getElementById('owner-erp-app').classList.remove('hidden');
        applyShopConfigUI();
        updateHomeDeliveryNotifications();
        updateUpcoming7DaysBadge();
        recalculateAllReports();
      } else {
        document.getElementById('owner-login-screen').classList.remove('hidden');
        document.getElementById('owner-erp-app').classList.add('hidden');
        document.getElementById('external-portal-screen').classList.add('hidden');
      }
    }

    function toggleOwnerPasswordVisibility() {
      const input = document.getElementById('loginOwnerPass');
      if (input) input.type = input.type === 'password' ? 'text' : 'password';
    }
    function showAdminForgotPanel() {
      document.getElementById('admin-forgot-panel')?.classList.toggle('hidden');
      const label = document.getElementById('admin-reset-phone-label');
      if (label) label.innerText = erpConfig.adminPhone ? `OTP যাবে: ${erpConfig.adminPhone}` : 'প্রথমে Settings-এ Admin ফোন নম্বর সংরক্ষণ করুন।';
    }
    const NLT_RESET_MSG = 'নিরাপত্তার কারণে এই পদ্ধতি বন্ধ (এটা পাসওয়ার্ড ডেটাবেসে লিখত)।\n\nপাসওয়ার্ড ভুলে গেলে: Firebase Console → Authentication → Users → owner@nlt-erp.local মুছে নতুন করে Add user করুন (নতুন পাসওয়ার্ডসহ)। তারপর আমাকে জানান — নিরাপদ রিসেটের ধাপ বলে দেব।';
    async function sendAdminResetOtp() { alert(NLT_RESET_MSG); }
    async function confirmAdminPasswordReset() { alert(NLT_RESET_MSG); }

    document.getElementById('ownerLoginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const A = window.__nltAuth;
      if (!A) { alert('⚠️ Firebase লগইন ব্যবস্থা এখনো প্রস্তুত হয়নি। ইন্টারনেট পরীক্ষা করে কয়েক সেকেন্ড পরে আবার চেষ্টা করুন।'); return; }
      const pass = document.getElementById('loginOwnerPass').value;
      window.__nltLoggingIn = true;
      try {
        const u = await A.signIn(A.ownerEmail, pass);
        let rd = await A.loadRole(u.uid);
        if (!rd) {   // প্রথমবার: মালিকের ভূমিকা-ডক তৈরি (Rules কড়া হওয়ার আগের ধাপে কাজ করে)
          try { await A.setRole(u.uid, { role: 'owner', active: true, permissions: [], name: 'মালিক' }); rd = await A.loadRole(u.uid); }
          catch (err) { console.error(err); await A.signOut(); alert('❌ মালিকের ভূমিকা (erp_roles) তৈরি করা যায়নি। গাইড অনুযায়ী Firebase Console-এ erp_roles/<UID> ডক বানান।'); return; }
        }
        if (!rd || rd.role !== 'owner' || rd.active !== true) { await A.signOut(); alert('❌ এই অ্যাকাউন্টে মালিকের অনুমতি নেই।'); return; }
        window.__nltSession = { uid: u.uid, role: 'owner' };
        localStorage.setItem('nlt_owner_until', String(Date.now() + 12 * 3600 * 1000));
        document.getElementById('loginOwnerPass').value = '';
        initScreens();
        A.purgeSecrets().catch(() => {});   // Firestore-এ পড়ে থাকা পুরনো ownerPass মুছে ফেলা
      } catch (err) { console.error(err); alert(nltAuthErrorText(err, true)); }
      finally { window.__nltLoggingIn = false; }
    });

    function ownerLogout() {
      if (window.__nltStaff) return staffLogout();
      localStorage.removeItem('nlt_owner_until');
      window.__nltSession = null;
      Promise.resolve(window.__nltAuth && window.__nltAuth.signOut()).catch(() => {}).finally(() => initScreens());
    }

    function extractOrderPhotosAndDetails(order) {
      const items = Array.isArray(order?.items) ? order.items : [];
      const photos = [];
      const itemSummaries = [];
      items.forEach((it, idx) => {
        const garment = it.garment || it.name || 'আইটেম';
        const sample = it.samplePhoto || it.sampleImage || it.photo || '';
        if (sample) photos.push({ src: sample, label: `${garment} - কাস্টমার স্যাম্পল ছবি #${idx + 1}`, type: 'sample' });

        const catalogs = Array.isArray(it.catalogPhotos) ? it.catalogPhotos :
          (Array.isArray(it.catalogImages) ? it.catalogImages : []);
        catalogs.forEach((src, cIdx) => {
          const imageSrc = typeof src === 'string' ? src : (src?.src || src?.url || src?.dataUrl || '');
          if (imageSrc) photos.push({ src: imageSrc, label: `${garment} - ক্যাটালগ ছবি ${cIdx + 1}`, type: 'catalog' });
        });

        itemSummaries.push(
          `${idx + 1}. ${garment}${it.designNo ? ' (' + it.designNo + ')' : ''} — ₹${it.price || 0}` +
          `${it.picoChecked ? ' [পিকো ₹' + (it.picoPrice || 0) + ']' : ''}` +
          `${it.interlockChecked ? ' [ইন্টারলক ₹' + (it.interlockPrice || 0) + ']' : ''}`
        );
      });
      return { photos, itemsText: itemSummaries.join(', ') || 'আইটেম তথ্য নেই' };
    }

    function checkCustomerOrderByOtp() {
      const phoneKey = normalizePhoneKey(document.getElementById('custPortalPhone').value || '');
      const otp = (document.getElementById('custPortalOtp').value || '').trim();
      const box = document.getElementById('custPortalResult');

      if (!phoneKey || !otp) {
        box.innerHTML = `<span class="text-rose-600 font-bold">⚠️ অনুগ্রহ করে ফোন নম্বর এবং ৪ সংখ্যার মেমো OTP দিন।</span>`;
        return;
      }

      const orders = window.__erpSavedOrders || [];
      if (!orders.length && window.__erpOrdersLoading) {
        box.innerHTML = `<span class="text-indigo-700 font-bold">⏳ ডাটাবেস থেকে তথ্য লোড হচ্ছে, ২ সেকেন্ড পর আবার ক্লিক করুন...</span>`;
        return;
      }

      const found = orders.find(o => {
        const orderPhoneKey = normalizePhoneKey(o.custPhone || '');
        return orderPhoneKey && orderPhoneKey === phoneKey && String(o.memoOtp || '').trim() === otp;
      });

      if (!found) {
        box.innerHTML = `<span class="text-rose-600 font-bold">❌ ফোন নম্বর বা মেমো OTP মেলেনি। সঠিক তথ্য দিয়ে আবার চেষ্টা করুন।</span>`;
        return;
      }

      const defaultCharge = Number.isFinite(Number(erpConfig.homeDeliveryCharge)) ? Number(erpConfig.homeDeliveryCharge) : 50;
      const existingReq = homeDeliveries.find(d =>
        (found.id && d.orderId === found.id) ||
        (normalizePhoneKey(d.phone) === phoneKey && String(d.memoNo || '') === String(found.memoNo || ''))
      );

      const statusLabel = found.delivered
        ? 'ডেলিভারি সম্পন্ন ✅'
        : (found.workStatus || 'কাজ চলছে (Processing)');

      const statusBadgeColor = statusLabel.includes('রেডি') || statusLabel.includes('সম্পন্ন') || statusLabel.includes('Accepted')
        ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
        : (statusLabel.includes('Cancelled') ? 'bg-rose-100 text-rose-800 border-rose-300' : 'bg-amber-100 text-amber-800 border-amber-300');

      const prefillAddr = existingReq?.address || found.custAddress || '';

      let hdStatusBlock = '';
      if (existingReq) {
        const isAccepted = existingReq.status === 'Accepted';
        const isDispatched = isAccepted && existingReq.dispatchStatus === 'Out for Delivery';
        const isCancelled = existingReq.status === 'Cancelled';
        const reqBadgeClass = isAccepted
          ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
          : (isCancelled ? 'bg-rose-100 text-rose-800 border-rose-300' : 'bg-amber-100 text-amber-900 border-amber-300');

        const reqStatusText = existingReq.status === 'Return Pending'
          ? 'ডেলিভারি সম্পন্ন হয়নি — পণ্য দোকানে ফেরত আসছে। পুনরায় ডেলিভারির ব্যবস্থা করা হবে।'
          : (existingReq.status === 'Returned to Shop'
            ? 'পণ্য দোকানে ফেরত এসেছে — পুনরায় ডেলিভারির প্রস্তুতি চলছে।'
            : (isDispatched
              ? 'আপনার অর্ডারটি ডেলিভারির জন্য পাঠানো হয়েছে — Out for Delivery 🛵'
              : (isAccepted
                ? 'আপনার হোম ডেলিভারি রিকোয়েস্ট Accept হয়েছে ✅'
                : (isCancelled ? 'হোম ডেলিভারি রিকোয়েস্ট Cancel হয়েছে ❌' : 'হোম ডেলিভারি রিকোয়েস্ট পেন্ডিং (Pending Request) ⏳'))));

        hdStatusBlock = `
          <div class="p-3 rounded-lg bg-white border space-y-1.5 text-xs">
            <div class="flex flex-wrap justify-between items-center gap-2">
              <span class="font-bold text-indigo-950">🛵 হোম ডেলিভারি স্ট্যাটাস:</span>
              <span class="px-2.5 py-0.5 rounded-full font-bold border ${reqBadgeClass}">${reqStatusText}</span>
            </div>
            <p class="text-slate-700">ঠিকানা: <b>${existingReq.address}</b> • চার্জ: <b>₹${existingReq.charge}</b></p>
            ${isDispatched && existingReq.deliveryBoy ? `<p class="text-emerald-800 font-bold">🛵 ডেলিভারি বয়: ${existingReq.deliveryBoy}</p><p class="text-emerald-700 font-semibold">আপনার অর্ডারটি এখন ডেলিভারির পথে।</p>` : ''}
            ${isCancelled ? `
              <button type="button" onclick="resubmitCustomerHomeDeliveryRequest('${existingReq.id}', '${found.id}', '${String(found.memoNo || '').replace(/'/g, '')}', '${String(found.custName || '').replace(/'/g, '')}', '${String(found.custPhone || '').replace(/'/g, '')}', '${prefillAddr.replace(/'/g, '')}', ${defaultCharge})" class="mt-1 bg-indigo-700 hover:bg-indigo-800 text-white font-bold px-3 py-1.5 rounded-lg text-xs">
                পুনরায় রিকোয়েস্ট পাঠান
              </button>
            ` : ''}
          </div>
        `;
      } else {
        hdStatusBlock = `
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input type="text" id="custHdAddressInput" value="${prefillAddr.replace(/"/g, '&quot;')}" placeholder="আপনার সম্পূর্ণ ঠিকানা লিখুন *" class="sm:col-span-2 border rounded-lg px-3 py-2 text-xs sm:text-sm bg-white">
            <button type="button" onclick="submitCustomerHomeDeliveryRequest('${found.id}', '${String(found.memoNo || '').replace(/'/g, '')}', '${String(found.custName || '').replace(/'/g, '')}', '${String(found.custPhone || '').replace(/'/g, '')}', ${defaultCharge})" class="bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg px-3 py-2 text-xs sm:text-sm">
              রিকোয়েস্ট পাঠান (₹${defaultCharge})
            </button>
          </div>
        `;
      }

      box.innerHTML = `
        <div class="space-y-3">
          <div class="flex flex-wrap justify-between items-center gap-2">
            <div>
              <span class="text-xs font-bold bg-indigo-100 text-indigo-800 px-2.5 py-0.5 rounded-full">মেমো #${found.memoNo || '-'}</span>
              <p class="font-bold text-indigo-950 text-base mt-1">${found.custName} (${found.custPhone})</p>
              ${found.custAddress ? `<p class="text-xs text-slate-600">📍 ${found.custAddress}</p>` : ''}
            </div>
            <span class="px-3 py-1 rounded-full text-xs font-bold border ${statusBadgeColor}">${statusLabel}</span>
          </div>
          <p>ডেলিভারি তারিখ: <b>${found.deliveryDate}</b></p>
          <p>মোট বিল: <b>₹${found.totalBill}</b> • জমা: <b>₹${found.advance}</b> • অর্ডার বাকি: <b>₹${found.dueAmount}</b></p>
          ${existingReq ? `<p class="text-rose-700">ডেলিভারি চার্জ: <b>₹${Number(existingReq.charge)||0}</b> • হোম ডেলিভারিসহ মোট বাকি: <b>₹${Math.max(0, Number(existingReq.dueAmount)||0)}</b></p>` : ''}

          <div class="pt-3 border-t space-y-2.5 bg-indigo-50/70 p-3.5 rounded-xl border border-indigo-100">
            <p class="font-bold text-indigo-950 text-xs sm:text-sm">🛵 হোম ডেলিভারি রিকোয়েস্ট ও স্ট্যাটাস</p>
            <p class="text-xs text-slate-700">নির্ধারিত হোম ডেলিভারি চার্জ: <b class="text-emerald-700 text-sm">₹${defaultCharge}</b></p>
            ${hdStatusBlock}
          </div>
        </div>
      `;
    }

    function buildHomeDeliveryRecordPayload(orderId, memoNo, custName, custPhone, address, charge, existingId = null) {
      const orders = window.__erpSavedOrders || [];
      const matchedOrder = orders.find(o =>
        (orderId && o.id === orderId) ||
        (normalizePhoneKey(o.custPhone) === normalizePhoneKey(custPhone) && String(o.memoNo || '') === String(memoNo || ''))
      ) || {};

      const extracted = extractOrderPhotosAndDetails(matchedOrder);

      return {
        id: existingId || ('hd_' + Date.now()),
        orderId: matchedOrder.id || orderId || '',
        memoNo: matchedOrder.memoNo || memoNo || '',
        memoOtp: matchedOrder.memoOtp || '',
        name: matchedOrder.custName || custName || '',
        phone: matchedOrder.custPhone || custPhone || '',
        address,
        charge: Number(charge) || 0,
        totalBill: Number(matchedOrder.totalBill) || 0,
        advance: Number(matchedOrder.advance) || 0,
        orderDueAmount: Number(matchedOrder.dueAmount) || 0,
        dueAmount: Math.max(0, (Number(matchedOrder.dueAmount) || 0) + (Number(charge) || 0)),
        totalDueAmount: Math.max(0, (Number(matchedOrder.dueAmount) || 0) + (Number(charge) || 0)),
        deliveryDate: matchedOrder.deliveryDate || '',
        workStatus: matchedOrder.delivered ? 'ডেলিভারি সম্পন্ন' : (matchedOrder.workStatus || 'কাজ চলছে (Processing)'),
        itemsText: extracted.itemsText,
        memoPhotos: extracted.photos,
        deliveryBoy: '',
        status: 'Pending Request',
        requestedByCustomer: true,
        updatedAtIso: new Date().toISOString()
      };
    }

    async function submitCustomerHomeDeliveryRequest(orderId, memoNo, custName, custPhone, charge) {
      const addrInput = document.getElementById('custHdAddressInput');
      const address = (addrInput ? addrInput.value : '').trim();
      if (!address) {
        alert('⚠️ অনুগ্রহ করে আপনার ডেলিভারি ঠিকানা লিখুন।');
        return;
      }

      const payload = buildHomeDeliveryRecordPayload(orderId, memoNo, custName, custPhone, address, charge);
      homeDeliveries.unshift(payload);
      saveHomeDelLocal();
      try {
        if (typeof window.__syncHomeDeliveryToFirebase !== 'function') throw new Error('Firebase sync function unavailable');
        await window.__syncHomeDeliveryToFirebase(payload);
        const wa = await waAutoSendDelivery(payload);
        updateHomeDeliveryNotifications();
        renderHomeDeliveries();
        waShowDeliveryResult(`✅ আপনার হোম ডেলিভারি রিকোয়েস্ট (চার্জ ₹${charge}) জমা হয়েছে!`, wa);
      } catch (err) {
        console.error(err);
        homeDeliveries = homeDeliveries.filter(d => d.id !== payload.id);
        saveHomeDelLocal();
        updateHomeDeliveryNotifications();
        alert('❌ রিকোয়েস্ট ডাটাবেসে জমা হয়নি। ইন্টারনেট/Firebase Rules পরীক্ষা করে আবার চেষ্টা করুন।');
        return;
      }
      checkCustomerOrderByOtp();
    }

    async function resubmitCustomerHomeDeliveryRequest(existingId, orderId, memoNo, custName, custPhone, address, charge) {
      const payload = buildHomeDeliveryRecordPayload(orderId, memoNo, custName, custPhone, address, charge, existingId);
      homeDeliveries = homeDeliveries.map(d => d.id === existingId ? payload : d);
      saveHomeDelLocal();
      try {
        if (typeof window.__syncHomeDeliveryToFirebase !== 'function') throw new Error('Firebase sync function unavailable');
        await window.__syncHomeDeliveryToFirebase(payload);
        const wa = await waAutoSendDelivery(payload);
        updateHomeDeliveryNotifications();
        renderHomeDeliveries();
        waShowDeliveryResult('✅ হোম ডেলিভারি রিকোয়েস্ট আবার জমা হয়েছে!', wa);
      } catch (err) {
        console.error(err);
        saveHomeDelLocal();
        updateHomeDeliveryNotifications();
        alert('❌ রিকোয়েস্ট জমা হয়নি। Firebase Rules/ইন্টারনেট পরীক্ষা করুন।');
        return;
      }
      checkCustomerOrderByOtp();
    }

    document.getElementById('memberPortalLoginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const A = window.__nltAuth;
      if (!A) return alert('⚠️ Firebase লগইন ব্যবস্থা এখনো প্রস্তুত হয়নি। কয়েক সেকেন্ড পরে আবার চেষ্টা করুন।');
      const mode = getPortalMode();
      const loginValue = (document.getElementById('memberLoginPhone').value || '').trim();
      const pass = (document.getElementById('memberLoginPass').value || '').trim();
      const expected = mode === 'delivery' ? 'delivery' : 'staff';
      window.__nltLoggingIn = true;
      try {
        const u = await A.signIn(nltAuthEmail(loginValue), pass);
        const rd = await A.loadRole(u.uid);
        if (!rd || rd.role !== expected || rd.tenantId !== 'nlt') { await A.signOut(); alert('❌ ইউজার আইডি/ফোন নম্বর, পাসওয়ার্ড বা পোর্টাল সঠিক নয়।'); return; }
        if (rd.active !== true) { await A.signOut(); alert('⚠️ আপনার অ্যাকাউন্টটি বর্তমানে Inactive রয়েছে। মালিকের সাথে যোগাযোগ করুন।'); return; }
        window.__nltSession = { uid: u.uid, role: rd.role, memberId: rd.memberId };
        document.getElementById('memberLoginPass').value = '';
        nltProceedMemberLogin(nltMemberFromRole(u.uid, rd), mode);
      } catch (err) { console.error(err); alert(nltAuthErrorText(err, false)); }
      finally { window.__nltLoggingIn = false; }
    });

    function nltProceedMemberLogin(member, mode) {
      document.getElementById('memberPortalDashboard').classList.remove('hidden');
      document.getElementById('memberWelcomeText').innerText = `স্বাগতম, ${member.name} (${member.role})`;
      const perms = member.permissions || [];
      if (mode === 'staff' && perms.length) { enterStaffMode(member); return; }
      document.getElementById('memberPermissionsBadge').innerText = perms.length
        ? 'অনুমোদিত পারমিশন: ' + perms.map(p => PERMISSION_LABELS[p] || p).join(', ')
        : 'এখনো কোনো পারমিশন দেওয়া হয়নি।';

      const workArea = document.getElementById('memberPermissionWorkArea');
      const orders = window.__erpSavedOrders || [];
      let html = '';

      if (perms.includes('orders-list') || perms.includes('shop-delivery') || member.role === 'ডেলিভারি বয়') {
        html += `<div class="space-y-2"><h4 class="font-bold text-slate-800">অর্ডার তালিকা:</h4>` +
          (orders.length
            ? orders.map(o => `<div class="p-2.5 bg-white rounded-lg border flex justify-between gap-2"><span><b>মেমো #${o.memoNo || '-'} • ${o.custName || '-'}</b> — ${o.workStatus || 'Processing'} (${o.deliveryDate || '-'})</span><span>বাকি: ₹${Number(o.dueAmount) || 0}</span></div>`).join('')
            : `<p class="text-slate-500">কোনো অর্ডার ডেটা পাওয়া যায়নি।</p>`) +
          `</div>`;
      }

      if (perms.includes('home-delivery') || member.role === 'ডেলিভারি বয়') {
        renderDeliveryBoyPortal(member);
        if (member.role === 'ডেলিভারি বয়') return;
      }

      if (!html) {
        html = `<p class="text-slate-500">আপনার অ্যাকাউন্টে বাড়তি কোনো ট্যাবের পারমিশন সক্রিয় নেই। মালিকের সাথে যোগাযোগ করুন।</p>`;
      }
      workArea.innerHTML = html;
    }

    let activeDeliveryPortalMember = null;

    function renderDeliveryBoyPortal(member) {
      activeDeliveryPortalMember = member;
      const workArea = document.getElementById('memberPermissionWorkArea');
      if (!workArea) return;
      const phoneKey = normalizePhoneKey(member.phone);
      const nameKey = String(member.name || '').trim().toLowerCase();
      const isMine = d => {
        const assigned = [d.deliveryBoy, d.completedBy, d.deliveryBoyPhone, d.completedByPhone].filter(Boolean).join(' ').toLowerCase();
        const digits = assigned.replace(/\D/g, '');
        return !!((phoneKey && (digits.includes(phoneKey) || digits.slice(-10) === phoneKey)) || (nameKey && assigned.includes(nameKey)));
      };
      const allRows = (Array.isArray(homeDeliveries) ? homeDeliveries : []).filter(isMine);
      const activeAssignedRows = allRows.filter(d => !['cancelled','canceled','রিকোয়েস্ট বাতিল'].includes(String(d.status || '').trim().toLowerCase()));
      const pending = allRows.filter(d => ['Accepted','Dispatched','Out for Delivery','Return Pending'].includes(String(d.status || '')));
      const returnPending = allRows.filter(d => String(d.status || '') === 'Return Pending');
      const completed = allRows.filter(d => String(d.status || '').toLowerCase() === 'completed');
      // Total product/piece quantity assigned to this delivery boy (pending + completed).
      const totalAssignedProducts = activeAssignedRows.reduce((sum, d) => {
        const qty = Number(d.deliveryPieceCount ?? d.pieceCount);
        return sum + (Number.isFinite(qty) && qty > 0 ? qty : 1);
      }, 0);
      const totalAssignedDeliveries = activeAssignedRows.length;
      const cashCollected = completed.reduce((sum,d) => sum + Math.max(0, Number(d.cashCollected) || 0), 0);
      const cashDeposited = completed.reduce((sum,d) => sum + Math.max(0, Number(d.cashDepositedAmount ?? (d.settlementId ? d.cashCollected : 0)) || 0), 0);
      const cashToDeposit = Math.max(0, cashCollected - cashDeposited);
      const rate = Math.max(0, Number(member.deliveryRatePerPiece) || 0);
      const earned = completed.reduce((sum,d) => sum + Math.max(1, Number(d.deliveryPieceCount ?? d.pieceCount) || 1) * Math.max(0, Number(d.deliveryRatePerPiece ?? rate) || 0), 0);
      const payments = JSON.parse(localStorage.getItem('nlt_delivery_boy_payments_v1') || '[]')
        .filter(p => p.boyKey === (phoneKey || member.id) || normalizePhoneKey(p.phone) === phoneKey);
      const totalPaid = payments.reduce((sum,p) => sum + Math.max(0, Number(p.amount) || 0), 0);
      const wageDue = Math.max(0, earned - totalPaid);
      const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
      const pendingCards = pending.map(d => `
        <div class="p-3 bg-white rounded-xl border space-y-2">
          <div class="flex flex-wrap justify-between gap-2">
            <div><b>${esc(d.name || '-')}</b> • ${esc(d.phone || '-')}<p class="text-xs text-indigo-800 font-bold">মেমো #${esc(d.memoNo || '-')} • ${esc(d.address || '')}</p></div>
            <span class="text-xs font-bold text-rose-700">আদায় ₹${Number(d.dueAmount)||0}</span>
          </div>
          <p class="text-xs text-slate-700">ডেলিভারি চার্জ ₹${Number(d.charge)||0} • স্ট্যাটাস: ${esc(d.status)}</p>
          ${d.status === 'Return Pending' ? `
            <div class="rounded-lg bg-amber-50 border border-amber-300 p-2 text-sm text-amber-900">
              <b>⚠️ কাস্টমার মাল নেননি — দোকানে ফেরত দিন।</b>
              <p class="text-xs mt-1">কারণ: ${esc(d.deliveryAttemptReason || 'কারণ উল্লেখ নেই')} • ${esc(String(d.deliveryAttemptAtIso || '').replace('T',' ').slice(0,16))}</p>
              <button type="button" onclick="confirmDeliveryReturnToShop('${esc(d.id)}')" class="w-full mt-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg py-2">📦 মাল দোকানে ফেরত দিলাম</button>
            </div>` : `
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input id="boyOtp-${esc(d.id)}" inputmode="numeric" class="border rounded-lg px-2 py-2 text-sm" placeholder="কাস্টমারের OTP">
              <input id="boyCash-${esc(d.id)}" type="number" min="0" step="0.01" class="border rounded-lg px-2 py-2 text-sm" placeholder="Collected Amount ₹" value="${Number(d.dueAmount)||0}">
            </div>
            <button type="button" onclick="completeDeliveryBoyDelivery('${esc(d.id)}')" class="w-full bg-emerald-600 text-white font-bold rounded-lg py-2">OTP ও টাকা যাচাই করে ডেলিভারি সফল করুন</button>
            <button type="button" onclick="reportDeliveryNotReceived('${esc(d.id)}')" class="w-full bg-rose-50 border border-rose-300 text-rose-700 font-bold rounded-lg py-2">কাস্টমার মাল রিসিভ করেননি</button>`}
        </div>`).join('');
      const historyCards = completed.slice().sort((a,b) => String(b.deliveryCompletedAtIso || b.collectedAtIso || '').localeCompare(String(a.deliveryCompletedAtIso || a.collectedAtIso || ''))).map(d => {
        const pieces = Math.max(1, Number(d.deliveryPieceCount ?? d.pieceCount) || 1);
        const rowEarned = pieces * Math.max(0, Number(d.deliveryRatePerPiece ?? rate) || 0);
        return `<div class="p-2.5 bg-white border rounded-lg flex flex-wrap justify-between gap-2 text-xs"><span>মেমো #${esc(d.memoNo || '-')} • ${esc(d.name || '-')} • ${pieces} পিস • ${esc(String(d.deliveryCompletedAtIso || d.collectedAtIso || '').slice(0,10))}</span><b>আদায় ₹${Number(d.cashCollected)||0} • পারিশ্রমিক ₹${rowEarned.toFixed(2)}</b></div>`;
      }).join('');
      workArea.innerHTML = `
        <div class="grid grid-cols-2 lg:grid-cols-3 gap-2">
          <div class="bg-cyan-50 border border-cyan-200 rounded-xl p-3"><p class="text-xs font-semibold text-cyan-900">📦 মোট বরাদ্দ প্রোডাক্ট / পিস</p><b class="text-2xl text-cyan-900">${totalAssignedProducts}টি</b><p class="text-[11px] text-cyan-800 mt-1">মোট ${totalAssignedDeliveries}টি ডেলিভারি অর্ডার</p></div>
          <div class="bg-indigo-50 border rounded-xl p-3"><p class="text-xs">ডেলিভারি বাকি</p><b class="text-xl">${pending.length}টি</b></div>
          <div class="bg-amber-50 border rounded-xl p-3"><p class="text-xs">মালিককে জমা বাকি</p><b class="text-xl">₹${cashToDeposit.toFixed(2)}</b></div>
          <div class="bg-emerald-50 border rounded-xl p-3"><p class="text-xs">মোট ডেলিভারি সম্পন্ন</p><b class="text-xl">${completed.length}টি</b></div>
          <div class="bg-sky-50 border rounded-xl p-3"><p class="text-xs">মোট আদায়</p><b class="text-xl">₹${cashCollected.toFixed(2)}</b></div>
          <div class="bg-purple-50 border rounded-xl p-3"><p class="text-xs">মোট পারিশ্রমিক (আগে+এখন)</p><b class="text-xl">₹${earned.toFixed(2)}</b></div>
          <div class="bg-rose-50 border rounded-xl p-3"><p class="text-xs">আগে পেয়েছেন / এখন পাওনা</p><b class="text-lg">₹${totalPaid.toFixed(2)} / ₹${wageDue.toFixed(2)}</b></div>
        </div>
        <div class="rounded-xl bg-white border p-3 space-y-2">
          <h4 class="font-bold">📦 আপনার নির্ধারিত বাকি ডেলিভারি (${pending.length})</h4>
          ${pendingCards || '<p class="text-slate-500 text-sm">আপনার নামে কোনো পেন্ডিং ডেলিভারি নেই।</p>'}
        </div>
        <div class="rounded-xl bg-slate-50 border p-3 space-y-2">
          <h4 class="font-bold">📚 সম্পন্ন ডেলিভারি ও পারিশ্রমিক হিস্ট্রি (${completed.length})</h4>
          ${historyCards || '<p class="text-slate-500 text-sm">এখনও কোনো ডেলিভারি সম্পন্ন হয়নি।</p>'}
          <div class="border-t pt-2 text-xs">মোট সংগ্রহ ₹${cashCollected.toFixed(2)} − দোকানে জমা ₹${cashDeposited.toFixed(2)} = জমা বাকি ₹${cashToDeposit.toFixed(2)}</div>
          <div class="text-xs">মোট পারিশ্রমিক ₹${earned.toFixed(2)} − আগে পাওয়া ₹${totalPaid.toFixed(2)} = এখন পাওনা ₹${wageDue.toFixed(2)}</div>
          ${payments.length ? `<div class="border-t pt-2 text-xs"><b>পেমেন্টের তারিখভিত্তিক হিস্ট্রি:</b>${payments.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))).map(p=>`<div class="flex justify-between gap-2 py-1"><span>${esc(String(p.date || '').slice(0,10))}</span><b>₹${Number(p.amount||0).toFixed(2)}</b></div>`).join('')}</div>` : ''}
        </div>`;
    }

    window.reportDeliveryNotReceived = async function(id) {
      const delivery = homeDeliveries.find(d => d.id === id);
      if (!delivery || !activeDeliveryPortalMember) return alert('ডেলিভারি রেকর্ড পাওয়া যায়নি।');
      if (!['Accepted','Dispatched','Out for Delivery'].includes(String(delivery.status || ''))) return alert('এই অর্ডারের বর্তমান স্ট্যাটাসে ব্যর্থ ডেলিভারি রিপোর্ট করা যাবে না।');
      const reason = prompt('কাস্টমার কেন মাল রিসিভ করেননি? কারণ লিখুন।\nউদাহরণ: কাস্টমার বাড়িতে ছিলেন না / নিতে রাজি নন / ফোনে যোগাযোগ হয়নি।', 'কাস্টমার মাল রিসিভ করেননি');
      if (reason === null) return;
      if (!reason.trim()) return alert('অনুগ্রহ করে কারণ লিখুন।');
      if (!confirm('এই অর্ডারটি কি দোকানে ফেরত আনার জন্য Return Pending করবেন? দোকানে ফেরত না আসা পর্যন্ত অন্য কাউকে দেওয়া যাবে না।')) return;
      const now = new Date().toISOString();
      const updated = { ...delivery, status: 'Return Pending', dispatchStatus: 'Return Pending', deliveryAttemptReason: reason.trim(), deliveryAttemptAtIso: now, deliveryAttemptBy: activeDeliveryPortalMember.name || '', deliveryAttemptByPhone: activeDeliveryPortalMember.phone || '', deliveryAttempts: [...(Array.isArray(delivery.deliveryAttempts) ? delivery.deliveryAttempts : []), { atIso: now, reason: reason.trim(), by: activeDeliveryPortalMember.name || '', byPhone: activeDeliveryPortalMember.phone || '', status: 'Return Pending' }], updatedAtIso: now };
      try {
        await window.__syncHomeDeliveryToFirebase(updated);
        homeDeliveries = homeDeliveries.map(d => d.id === id ? updated : d);
        saveHomeDelLocal();
        renderDeliveryBoyPortal(activeDeliveryPortalMember);
        if (typeof renderHomeDeliveries === 'function') renderHomeDeliveries();
        alert('ব্যর্থ ডেলিভারি নথিভুক্ত হয়েছে। মাল দোকানে ফেরত দিয়ে “মাল দোকানে ফেরত দিলাম” চাপুন।');
      } catch (err) { console.error(err); alert('স্ট্যাটাস Firebase-এ সেভ হয়নি। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।'); }
    };

    window.confirmDeliveryReturnToShop = async function(id) {
      const delivery = homeDeliveries.find(d => d.id === id);
      if (!delivery || !activeDeliveryPortalMember || delivery.status !== 'Return Pending') return alert('ফেরত আনার অপেক্ষায় থাকা রেকর্ড পাওয়া যায়নি।');
      if (!confirm('আপনি কি নিশ্চিত যে পণ্যটি সত্যিই দোকানে ফেরত জমা দিয়েছেন?')) return;
      const now = new Date().toISOString();
      const updated = { ...delivery, status: 'Returned to Shop', dispatchStatus: 'Returned to Shop', returnedToShopAtIso: now, returnedToShopBy: activeDeliveryPortalMember.name || '', returnedToShopByPhone: activeDeliveryPortalMember.phone || '', updatedAtIso: now };
      try {
        await window.__syncHomeDeliveryToFirebase(updated);
        homeDeliveries = homeDeliveries.map(d => d.id === id ? updated : d);
        saveHomeDelLocal();
        renderDeliveryBoyPortal(activeDeliveryPortalMember);
        if (typeof renderHomeDeliveries === 'function') renderHomeDeliveries();
        alert('দোকানে পণ্য ফেরতের তথ্য সেভ হয়েছে। এখন মালিক চাইলে আবার ডেলিভারি দিতে পারবেন।');
      } catch (err) { console.error(err); alert('ফেরতের তথ্য সেভ হয়নি। আবার চেষ্টা করুন।'); }
    };

    window.redispatchReturnedHomeDelivery = async function(id) {
      const delivery = homeDeliveries.find(d => d.id === id);
      if (!delivery || delivery.status !== 'Returned to Shop') return alert('পণ্য দোকানে ফেরত এসেছে বলে নিশ্চিত না হলে পুনরায় পাঠানো যাবে না।');
      if (!confirm('পণ্য দোকানে ফেরত এসেছে। এই অর্ডারটি কি আবার ডেলিভারির জন্য Accept করবেন?')) return;
      const now = new Date().toISOString();
      const updated = { ...delivery, status: 'Accepted', dispatchStatus: 'Accepted', deliveryBoy: '', deliveryBoyPhone: '', dispatchedAtIso: '', reacceptedAtIso: now, updatedAtIso: now };
      try {
        await window.__syncHomeDeliveryToFirebase(updated);
        homeDeliveries = homeDeliveries.map(d => d.id === id ? updated : d);
        saveHomeDelLocal();
        updateHomeDeliveryNotifications();
        renderHomeDeliveries();
        alert('অর্ডারটি আবার ডেলিভারির জন্য প্রস্তুত। এবার নতুন ডেলিভারি বয় নির্বাচন করে পাঠান।');
      } catch (err) { console.error(err); alert('পুনরায় ডেলিভারির স্ট্যাটাস সেভ হয়নি।'); }
    };

    window.completeDeliveryBoyDelivery = async function(id) {
      const otpEl = document.getElementById(`boyOtp-${id}`);
      const cashEl = document.getElementById(`boyCash-${id}`);
      const delivery = homeDeliveries.find(d => d.id === id);
      if (!delivery || !activeDeliveryPortalMember) return alert('ডেলিভারি রেকর্ড পাওয়া যায়নি।');
      if (!['Accepted','Dispatched','Out for Delivery'].includes(String(delivery.status || ''))) return alert('এই অর্ডারটি এখন ডেলিভারি সম্পন্ন করার অবস্থায় নেই।');
      const otp = (otpEl?.value || '').trim();
      const collected = Number(cashEl?.value);
      if (!otp || otp !== String(delivery.memoOtp || '')) return alert('কাস্টমারের OTP সঠিক নয়।');
      if (!Number.isFinite(collected) || collected < 0) return alert('সংগৃহীত টাকার পরিমাণ সঠিকভাবে লিখুন।');
      if (collected > (Number(delivery.totalDueAmount ?? delivery.dueAmount) || 0)) return alert('সংগৃহীত টাকা হোম ডেলিভারিসহ মোট বকেয়ার চেয়ে বেশি।');
      if (typeof window.__completeDeliveryBoyFirebase !== 'function') return alert('ডাটাবেস সংযোগ তৈরি হয়নি। পরে আবার চেষ্টা করুন।');
      try {
        await window.__completeDeliveryBoyFirebase(id, otp, collected, activeDeliveryPortalMember);
        alert('ডেলিভারি সফলভাবে আপডেট হয়েছে।');
        renderDeliveryBoyPortal(activeDeliveryPortalMember);
      } catch (err) {
        console.error(err);
        alert('ডেলিভারি আপডেট হয়নি: ' + (err?.message || 'Firebase error'));
      }
    };

    function logoutPortalMember() {
      activeDeliveryPortalMember = null;
      document.getElementById('memberPortalDashboard').classList.add('hidden');
      document.getElementById('memberLoginPhone').value = '';
      document.getElementById('memberLoginPass').value = '';
    }

    function switchTab(tabId, pushHistory = true) {
      if (pushHistory && activeTabId && activeTabId !== tabId) {
        tabHistoryStack.push(activeTabId);
      }
      activeTabId = tabId;

      document.querySelectorAll('.erp-tab').forEach(sec => sec.classList.add('hidden'));
      const target = document.getElementById('tab-' + tabId);
      if (target) target.classList.remove('hidden');

      document.querySelectorAll('.nav-tab-btn').forEach(btn => btn.classList.remove('bg-indigo-800', 'font-semibold'));
      const activeBtn = document.getElementById('nav-' + tabId);
      if (activeBtn) activeBtn.classList.add('bg-indigo-800', 'font-semibold');

      document.getElementById('current-page-title').innerText = PAGE_TITLES[tabId] || '📊 বিজনেস ড্যাশবোর্ড';
      if (tabId === 'new-order') {
        lockOrderTimestamp();
        if (typeof updateNextMemoPreview === 'function') updateNextMemoPreview();
      }
      if (tabId === 'portal-links') renderPortalLinks();
      if (tabId === 'shop-delivery' && typeof renderShopDelivery === 'function') renderShopDelivery();
      if (tabId === 'orders-list' && typeof renderOrdersList === 'function') renderOrdersList();
      if (tabId === 'customer-directory') renderCustomerDirectoryManager();
      if (tabId !== 'new-order' && typeof hideLatestMemoCard === 'function') hideLatestMemoCard();
      if (tabId === 'customer-photo-measurements') renderPhotoMeasurements();
      if (tabId === 'emergency-orders' && typeof renderEmergencyOrders === 'function') renderEmergencyOrders();
      if (tabId === 'home-delivery') { renderHomeDeliveries(); if (typeof renderDeliveryBoyPayments === 'function') renderDeliveryBoyPayments(); }
      if (tabId === 'dues-ledger' && typeof populateDueSelect === 'function') {
        populateDueSelect();
        renderCustomerDueHistory();
      }
      if (tabId === 'reports') {
        recalculateAllReports();
        renderDateWiseHistory();
      }
    }

    function goBackTab() {
      while (tabHistoryStack.length) {
        const prev = tabHistoryStack.pop();
        if (prev && prev !== activeTabId) {
          switchTab(prev, false);
          return;
        }
      }
      switchTab('dashboard', false);
    }

    function openNext7DaysDeliveries() {
      filterNext7DaysActive = true;
      document.getElementById('order-delivery-date-filter').value = '';
      switchTab('orders-list');
      renderOrdersList();
    }

    function toggleNext7DaysFilter() {
      filterNext7DaysActive = !filterNext7DaysActive;
      if (filterNext7DaysActive) {
        document.getElementById('order-delivery-date-filter').value = '';
      }
      renderOrdersList();
    }

    function clearOrderDateFilters() {
      filterNext7DaysActive = false;
      document.getElementById('order-delivery-date-filter').value = '';
      renderOrdersList();
    }

    function isWithinNext7Days(dateStr) {
      if (!dateStr) return false;
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setDate(start.getDate() + 7);
      end.setHours(23, 59, 59, 999);
      const target = new Date(dateStr + 'T12:00:00');
      if (isNaN(target.getTime())) return false;
      return target >= start && target <= end;
    }

    function updateUpcoming7DaysBadge() {
      const orders = window.__erpSavedOrders || [];
      const count = orders.filter(o => !o.delivered && isWithinNext7Days(o.deliveryDate)).length;
      const b1 = document.getElementById('sidebar-7d-badge');
      const b2 = document.getElementById('count-7days-inline');
      if (b1) b1.innerText = count;
      if (b2) b2.innerText = count;
    }

    function getShareableBaseUrl() {
      const loc = window.location;
      if (loc.protocol === 'file:') {
        return 'https://namita-tailoring-app.netlify.app/';
      }
      return loc.origin + loc.pathname;
    }

    function renderPortalLinks() {
      const baseUrl = getShareableBaseUrl();
      const links = [
        { title: 'কাস্টমার অর্ডার, OTP ও হোম ডেলিভারি স্ট্যাটাস লিংক', url: `${baseUrl}?portal=customer`, desc: STATUS_LINK_GUIDE },
        { title: 'ডেলিভারি বয় আলাদা লগইন লিংক', url: `${baseUrl}?portal=delivery`, desc: 'ডেলিভারি বয় নিজের ফোন নম্বর, পাসওয়ার্ড ও অনুমোদিত পারমিশন অনুযায়ী লগইন করবে।' },
        { title: 'দোকানের স্টাফ আলাদা লগইন লিংক', url: `${baseUrl}?portal=staff`, desc: 'দোকানের স্টাফ নিজের ফোন নম্বর, পাসওয়ার্ড ও অনুমোদিত পারমিশন অনুযায়ী লগইন করবে।' }
      ];
      document.getElementById('portalLinksContainer').innerHTML = links.map(l => `
        <div class="p-4 rounded-xl border bg-slate-50 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div class="min-w-0">
            <p class="font-bold text-slate-800">${l.title}</p>
            <p class="text-xs text-slate-500">${l.desc}</p>
            <p class="text-xs text-indigo-700 font-semibold mt-1 break-all">${l.url}</p>
          </div>
          <div class="flex gap-2 shrink-0">
            <button type="button" onclick="navigator.clipboard.writeText('${l.url}'); alert('লিংক কপি হয়েছে!')" class="bg-slate-800 text-white text-xs font-bold px-3 py-1.5 rounded-lg">কপি</button>
            <a href="${l.url}" target="_blank" class="bg-indigo-600 text-white text-xs font-bold px-3 py-1.5 rounded-lg">খুলুন</a>
          </div>
        </div>
      `).join('');
    }

    function lockOrderTimestamp() {
      const el = document.getElementById('order-timestamp');
      if (el) el.value = new Date().toLocaleString('bn-IN');
    }

    function updateClock() {
      const el = document.getElementById('live-clock');
      if (el) el.innerText = new Date().toLocaleString('bn-IN');
    }

    function addNewGarmentType() {
      const name = prompt('নতুন পোশাকের ধরন লিখুন:');
      if (!name || !name.trim()) return;
      const sel = document.getElementById('garment-type');
      const opt = document.createElement('option');
      opt.value = name.trim();
      opt.text = name.trim();
      sel.add(opt);
      sel.value = name.trim();
    }

    // বড় ক্যামেরা ছবি base64 না করে সরাসরি ছোট করা হয় (মেমরি বাঁচে)
    let nltImageQueue = Promise.resolve();
    function readFileAsDataURL(file) {
      const job = () => new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          const r = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.naturalWidth * r));
          canvas.height = Math.max(1, Math.round(img.naturalHeight * r));
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const out = canvas.toDataURL('image/jpeg', 0.85);
          canvas.width = canvas.height = 0;
          URL.revokeObjectURL(url);
          resolve(out);
        };
        img.onerror = () => { URL.revokeObjectURL(url); alert('এই ছবিটি পড়া যায়নি। JPG/PNG ছবি দিন।'); reject(new Error('image')); };
        img.src = url;
      });
      const result = nltImageQueue.then(job);
      nltImageQueue = result.catch(() => {});
      return result;
    }

    function compressDataUrlAsync(dataUrl, maxDim = 560, quality = 0.52) {
      return new Promise((resolve) => {
        if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
          return resolve(dataUrl || '');
        }
        const img = new Image();
        img.onload = () => {
          try {
            let w = img.naturalWidth || img.width || maxDim;
            let h = img.naturalHeight || img.height || maxDim;
            if (w > maxDim || h > maxDim) {
              if (w >= h) {
                h = Math.round((h * maxDim) / w);
                w = maxDim;
              } else {
                w = Math.round((w * maxDim) / h);
                h = maxDim;
              }
            }
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, w);
            canvas.height = Math.max(1, h);
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const out = canvas.toDataURL('image/jpeg', quality);
            resolve(out && out.length < dataUrl.length ? out : dataUrl);
          } catch (e) {
            resolve(dataUrl);
          }
        };
        img.onerror = () => resolve(dataUrl);
        img.src = dataUrl;
      });
    }

    // সবচেয়ে ভালো কোয়ালিটি থেকে শুরু; Firestore-এর 1MB সীমায় যে ধাপটি ধরে সেটিই রাখা হয়।
    // প্রতিবার মূল ছবি থেকে কমপ্রেস হয়, তাই বারবার কমপ্রেসে ছবি নষ্ট হয় না।
    async function optimizeOrderItemsForFirestore(items) {
      const list = Array.isArray(items) ? items : [];
      const MAX_BYTES = 900000;
      const getBytes = (arr) => new TextEncoder().encode(JSON.stringify(arr)).length;
      if (getBytes(list) <= MAX_BYTES) return list;
      const tiers = [[1280, 0.80], [1080, 0.76], [900, 0.72], [760, 0.66], [640, 0.58], [480, 0.50], [360, 0.40], [240, 0.30]];
      let result = list;
      for (const [dim, q] of tiers) {
        result = [];
        for (const item of list) {
          const copy = { ...item };
          if (copy.samplePhoto) copy.samplePhoto = await compressDataUrlAsync(copy.samplePhoto, dim, q);
          if (Array.isArray(copy.catalogPhotos)) {
            copy.catalogPhotos = [];
            for (const src of item.catalogPhotos.slice(0, 3)) copy.catalogPhotos.push(await compressDataUrlAsync(src, dim, q));
          }
          result.push(copy);
        }
        if (getBytes(result) <= MAX_BYTES) break;
      }
      return result;
    }

    // মাপ ছবি ব্রাউজারে রাখার জায়গা সীমিত (প্রায় 5MB); ভরে এলে সবচেয়ে পুরনো ছবিগুলো আগে ছোট করা হয়।
    let pmSaveChain = Promise.resolve();
    function savePmSafe() {
      pmSaveChain = pmSaveChain.then(async () => {
        for (const [dim, q] of [[900, 0.70], [600, 0.60]]) {
          for (let i = photoMeasurements.length - 1; i >= 0 && JSON.stringify(photoMeasurements).length > 3500000; i--) {
            const row = photoMeasurements[i];
            if (Array.isArray(row.photos)) row.photos = await Promise.all(row.photos.map(p => compressDataUrlAsync(p, dim, q)));
            if (row.photo) row.photo = (row.photos && row.photos[0]) || await compressDataUrlAsync(row.photo, dim, q);
          }
        }
        try { localStorage.setItem('nlt_photo_meas_v7', JSON.stringify(photoMeasurements)); }
        catch (e) { console.warn(e); waToast('⚠️ এই ফোনে জায়গা ভরে গেছে, মাপ ছবি স্থায়ীভাবে সেভ হয়নি', false); }
      });
      return pmSaveChain;
    }
    window.__optimizeOrderItemsForFirestore = optimizeOrderItemsForFirestore;

    async function handleImageUpload(event, type) {
      const files = Array.from(event.target.files || []);
      if (!files.length) return;
      if (type === 'sample') {
        uploadedSampleBase64 = await readFileAsDataURL(files[0]);
        const img = document.getElementById('preview-sample-photo');
        img.src = uploadedSampleBase64;
        img.classList.remove('hidden');
      } else if (type === 'catalog') {
        const newImgs = await Promise.all(files.map(readFileAsDataURL));
        const combined = [...uploadedCatalogBase64List, ...newImgs];
        uploadedCatalogBase64List = combined.slice(-3);
        renderNewOrderCatalogPreviews();
      }
      event.target.value = '';
      nltSaveDraft();
    }

    function renderNewOrderCatalogPreviews() {
      const box = document.getElementById('preview-catalog-photos');
      if (!box) return;
      box.innerHTML = uploadedCatalogBase64List.map((src, idx) => `
        <div class="relative inline-block">
          <img loading="lazy" decoding="async" src="${src}" onclick="openPhotoZoom(this.src, 'ক্যাটলগ ছবি #${idx + 1}')" class="h-12 w-12 object-cover rounded border cursor-zoom-in">
          <button type="button" onclick="removeNewOrderCatalogImg(${idx})" class="absolute -top-1.5 -right-1.5 bg-rose-600 text-white rounded-full w-4 h-4 text-[10px] leading-none font-bold">×</button>
        </div>
      `).join('');
    }

    function removeNewOrderCatalogImg(idx) {
      uploadedCatalogBase64List.splice(idx, 1);
      renderNewOrderCatalogPreviews();
    }

    function toggleMeasurementSections() {
      // Category checkboxes only decide which labels are saved; the same fixed 10 inputs stay visible.
      const fixedSection = document.getElementById('fixed-measurements-section');
      if (fixedSection) fixedSection.classList.remove('hidden');
    }

    function resetItemFormInputs() {
      editingCartIndex = -1;
      document.getElementById('cart-edit-indicator').classList.add('hidden');
      document.getElementById('add-to-cart-btn').innerText = '➕ কার্টে আইটেম যুক্ত করুন';
      document.getElementById('item-price').value = '';
      document.getElementById('catalog-design-no').value = '';
      document.getElementById('extra-notes').value = '';
      document.getElementById('chk-pico').checked = false;
      document.getElementById('chk-interlock').checked = false;
      document.getElementById('pico-price').value = '';
      document.getElementById('interlock-price').value = '';
      const ocr = document.getElementById('item-other-charge'); if (ocr) ocr.value = '';
      document.querySelectorAll('#sample-photo, #sample-photo-camera, #catalog-photos-camera').forEach(i => i.value = '');
      document.getElementById('preview-sample-photo').removeAttribute('src');
      document.getElementById('catalog-photos').value = '';
      document.getElementById('preview-sample-photo').classList.add('hidden');
      document.getElementById('preview-catalog-photos').innerHTML = '';
      uploadedSampleBase64 = '';
      uploadedCatalogBase64List = [];
      document.querySelectorAll('.m-field, .body-m-field, .blouse-m-field, .churidar-m-field, .fixed-m-field').forEach(inp => inp.value = '');
      ['body','blouse','churidar'].forEach(cat => { document.getElementById(`use-${cat}-measurements`).checked = false; });
      toggleMeasurementSections();
    }

    function addToCart() {
      if (typeof hideLatestMemoCard === 'function') hideLatestMemoCard();
      const garment = document.getElementById('garment-type').value;
      const tailor = document.getElementById('tailor-name').value;
      const basePrice = Number(document.getElementById('item-price').value) || 0;
      const designNo = document.getElementById('catalog-design-no').value.trim();
      const extraNotes = document.getElementById('extra-notes').value.trim();

      const picoChecked = document.getElementById('chk-pico').checked;
      const interlockChecked = document.getElementById('chk-interlock').checked;
      const picoPrice = picoChecked ? (Number(document.getElementById('pico-price').value) || 0) : 0;
      const interlockPrice = interlockChecked ? (Number(document.getElementById('interlock-price').value) || 0) : 0;

      const otherCharge = Math.max(0, Number(document.getElementById('item-other-charge')?.value) || 0);
      const totalItemPrice = basePrice + picoPrice + interlockPrice + otherCharge;
      if (totalItemPrice <= 0) {
        alert('অনুগ্রহ করে মজুরি বা পিকো/ইন্টারলকের টাকা লিখুন।');
        return;
      }

      const useBodyMeasurements = !!document.getElementById('use-body-measurements').checked;
      const useBlouseMeasurements = !!document.getElementById('use-blouse-measurements').checked;
      const useChuridarMeasurements = !!document.getElementById('use-churidar-measurements').checked;
      if (!useBodyMeasurements && !useBlouseMeasurements && !useChuridarMeasurements) {
        alert('বডি মাপ, ব্লাউজ মাপ অথবা চুরিদার মাপ—অন্তত একটি নির্বাচন করুন।');
        return;
      }
      const readFixedMeasurementFields = () => {
        const values = {};
        document.querySelectorAll('.fixed-m-field').forEach(inp => {
          const v = inp.value.trim();
          if (v) values[inp.dataset.name] = v;
        });
        return values;
      };
      const fixedMeasurements = readFixedMeasurementFields();
      // Same fixed inputs are recorded under each checked category with its own category label.
      const bodyMeasurements = useBodyMeasurements ? {...fixedMeasurements} : {};
      const blouseMeasurements = useBlouseMeasurements ? {...fixedMeasurements} : {};
      const churidarMeasurements = useChuridarMeasurements ? {...fixedMeasurements} : {};
      const measurementCategories = {};
      if (useBodyMeasurements) measurementCategories.body = bodyMeasurements;
      if (useBlouseMeasurements) measurementCategories.blouse = blouseMeasurements;
      if (useChuridarMeasurements) measurementCategories.churidar = churidarMeasurements;
      // Keep the legacy measurements property for compatibility with older screens/data.
      const measurements = blouseMeasurements;

      const cartItemObj = {
        garment,
        tailor,
        basePrice,
        picoChecked,
        picoPrice,
        interlockChecked,
        interlockPrice,
        otherCharge,
        price: totalItemPrice,
        designNo,
        extraNotes,
        measurements,
        bodyMeasurements,
        blouseMeasurements,
        churidarMeasurements,
        measurementCategories,
        useBodyMeasurements,
        useBlouseMeasurements,
        useChuridarMeasurements,
        samplePhoto: uploadedSampleBase64 || '',
        catalogPhotos: [...uploadedCatalogBase64List]
      };

      if (editingCartIndex >= 0 && editingCartIndex < orderCart.length) {
        orderCart[editingCartIndex] = cartItemObj;
      } else {
        orderCart.push(cartItemObj);
      }

      resetItemFormInputs();
      renderCart();
    }

    function editCartItem(index) {
      const item = orderCart[index];
      if (!item) return;
      editingCartIndex = index;
      document.getElementById('cart-edit-indicator').classList.remove('hidden');
      document.getElementById('add-to-cart-btn').innerText = '💾 কার্ট আইটেম আপডেট করুন';

      const sel = document.getElementById('garment-type');
      if (!Array.from(sel.options).some(o => o.value === item.garment)) {
        const opt = document.createElement('option');
        opt.value = item.garment;
        opt.text = item.garment;
        sel.add(opt);
      }
      sel.value = item.garment;
      document.getElementById('tailor-name').value = item.tailor || 'মাস্টার কারিগর ১';
      document.getElementById('item-price').value = item.basePrice ?? item.price ?? 0;
      document.getElementById('catalog-design-no').value = item.designNo || '';
      document.getElementById('extra-notes').value = item.extraNotes || '';
      document.getElementById('chk-pico').checked = !!item.picoChecked;
      document.getElementById('chk-interlock').checked = !!item.interlockChecked;
      document.getElementById('pico-price').value = item.picoPrice || '';
      document.getElementById('interlock-price').value = item.interlockPrice || '';
      const oc = document.getElementById('item-other-charge'); if (oc) oc.value = item.otherCharge || '';

      const savedCats = item.measurementCategories || {
        ...(item.bodyMeasurements && Object.keys(item.bodyMeasurements).length ? {body:item.bodyMeasurements} : {}),
        ...(item.measurements && Object.keys(item.measurements).length ? {blouse:item.measurements} : {}),
        ...(item.churidarMeasurements && Object.keys(item.churidarMeasurements).length ? {churidar:item.churidarMeasurements} : {})
      };
      ['body','blouse','churidar'].forEach(cat => {
        const cb = document.getElementById(`use-${cat}-measurements`);
        cb.checked = Object.prototype.hasOwnProperty.call(savedCats, cat);
      });
      const firstSavedCategory = savedCats.body || savedCats.blouse || savedCats.churidar || item.measurements || {};
      document.querySelectorAll('.fixed-m-field').forEach(inp => {
        inp.value = firstSavedCategory[inp.dataset.name] || '';
      });
      toggleMeasurementSections();

      uploadedSampleBase64 = item.samplePhoto || '';
      const sampImg = document.getElementById('preview-sample-photo');
      if (uploadedSampleBase64) {
        sampImg.src = uploadedSampleBase64;
        sampImg.classList.remove('hidden');
      } else {
        sampImg.classList.add('hidden');
      }

      uploadedCatalogBase64List = Array.isArray(item.catalogPhotos) ? [...item.catalogPhotos] : [];
      renderNewOrderCatalogPreviews();
    }

    function removeCartItem(index) {
      if (editingCartIndex === index) resetItemFormInputs();
      orderCart.splice(index, 1);
      renderCart();
    }

    function renderCart() {
      const tbody = document.getElementById('cart-table-body');
      const breakdownEl = document.getElementById('cart-itemized-breakdown');

      if (!orderCart.length) {
        tbody.innerHTML = `<tr><td colspan="5" class="p-4 text-center text-slate-400">কোনো আইটেম কার্টে যোগ করা হয়নি।</td></tr>`;
        if (breakdownEl) breakdownEl.innerHTML = 'কার্টে আইটেম যোগ করলে প্রতিটি পোশাকের মজুরি, পিকো, ইন্টারলক ও মোট বিল এখানে আলাদাভাবে দেখানো হবে।';
        document.getElementById('cart-total').innerText = '₹ ০';
        calculateDue();
        return;
      }

      tbody.innerHTML = orderCart.map((item, idx) => {
        const thumbs = [];
        if (item.samplePhoto) thumbs.push(`<img loading="lazy" decoding="async" src="${item.samplePhoto}" onclick="openPhotoZoom(this.src, '${item.garment} - স্যাম্পল')" class="w-10 h-10 object-cover rounded border cursor-zoom-in">`);
        if (Array.isArray(item.catalogPhotos)) {
          item.catalogPhotos.forEach((cp, cIdx) => thumbs.push(`<img loading="lazy" decoding="async" src="${cp}" onclick="openPhotoZoom(this.src, '${item.garment} - ক্যাটলগ #${cIdx + 1}')" class="w-10 h-10 object-cover rounded border cursor-zoom-in">`));
        }
        return `
          <tr class="border-b">
            <td class="p-2.5 font-semibold">
              <div class="flex items-center gap-2">
                <div class="flex gap-1 shrink-0">${thumbs.join('')}</div>
                <div>
                  <p>${idx + 1}. ${item.garment}</p>
                  <p class="text-[11px] text-slate-500">মজুরি: ₹${item.basePrice ?? item.price}${item.picoChecked ? ` • পিকো: ₹${item.picoPrice}` : ''}${item.interlockChecked ? ` • ইন্টারলক: ₹${item.interlockPrice}` : ''}${Number(item.otherCharge) > 0 ? ` • আদার্স: ₹${item.otherCharge}` : ''}</p>
                </div>
              </div>
            </td>
            <td class="p-2.5">${item.tailor}</td>
            <td class="p-2.5">${item.designNo || '-'}</td>
            <td class="p-2.5 font-bold text-indigo-800">₹ ${item.price}</td>
            <td class="p-2.5 space-x-2 whitespace-nowrap">
              <button type="button" onclick="editCartItem(${idx})" class="text-indigo-700 text-xs font-bold hover:underline">এডিট</button>
              <button type="button" onclick="removeCartItem(${idx})" class="text-rose-600 text-xs font-bold hover:underline">ডিলিট</button>
            </td>
          </tr>
        `;
      }).join('');

      if (breakdownEl) {
        const sumWages = orderCart.reduce((s, i) => s + (Number(i.basePrice ?? i.price) || 0), 0);
        const sumPico = orderCart.reduce((s, i) => s + (i.picoChecked ? (Number(i.picoPrice) || 0) : 0), 0);
        const sumInterlock = orderCart.reduce((s, i) => s + (i.interlockChecked ? (Number(i.interlockPrice) || 0) : 0), 0);
        const sumOther = orderCart.reduce((s, i) => s + (Number(i.otherCharge) || 0), 0);
        const lines = orderCart.map((i, idx) =>
          `${idx + 1}) ${i.garment}: মজুরি ₹${i.basePrice ?? i.price}${i.picoChecked ? ` + পিকো ₹${i.picoPrice}` : ''}${i.interlockChecked ? ` + ইন্টারলক ₹${i.interlockPrice}` : ''}${Number(i.otherCharge) > 0 ? ` + আদার্স ₹${i.otherCharge}` : ''} = <b>₹${i.price}</b>`
        ).join(' • ');
        breakdownEl.innerHTML = `
          <p class="font-bold text-indigo-950">আলাদা হিসাব: ${lines}</p>
          <p>মোট মজুরি: <b>₹${sumWages}</b> • মোট পিকো: <b>₹${sumPico}</b> • মোট ইন্টারলক: <b>₹${sumInterlock}</b>${sumOther > 0 ? ` • মোট আদার্স চার্জ: <b>₹${sumOther}</b>` : ''}</p>
        `;
      }

      refreshCartTotals();
    }

    // সব আইটেমের আদার্স চার্জের যোগফল (প্রতিটি আইটেমের মজুরির সাথে আগেই যুক্ত)
    function getOtherCharge() {
      return orderCart.reduce((sum, i) => sum + (Number(i.otherCharge) || 0), 0);
    }

    function getCartGrandTotal() {
      return orderCart.reduce((sum, i) => sum + (Number(i.price) || 0), 0);
    }

    function refreshCartTotals() {
      const total = getCartGrandTotal();
      const totalEl = document.getElementById('cart-total');
      if (totalEl) totalEl.innerText = total ? `₹ ${total}` : '₹ ০';
      calculateDue();
    }

    function calculateDue() {
      const total = getCartGrandTotal();
      const adv = Number(document.getElementById('advance-paid').value) || 0;
      document.getElementById('cart-due').innerText = `₹ ${Math.max(0, total - adv)}`;
    }

    function autoAppendOrderToPhotoMeasurements(order) {
      if (!order || !order.id) return;
      const items = Array.isArray(order.items) ? order.items : [];
      items.forEach((item, idx) => {
        const categories = item.measurementCategories || {
          ...(item.bodyMeasurements && Object.keys(item.bodyMeasurements).length ? {body:item.bodyMeasurements} : {}),
          ...(item.measurements && Object.keys(item.measurements).length ? {blouse:item.measurements} : {}),
          ...(item.churidarMeasurements && Object.keys(item.churidarMeasurements).length ? {churidar:item.churidarMeasurements} : {})
        };
        const categoryNames = { body: 'বডি মাপ', blouse: 'ব্লাউজ মাপ', churidar: 'চুরিদার মাপ' };
        const measurementsText = Object.entries(categories || {}).map(([cat, values]) => {
          const details = Object.entries(values || {}).filter(([, value]) => value !== undefined && value !== null && String(value).trim() !== '').map(([key, value]) => `${key}: ${value}`).join(', ');
          return details ? `${categoryNames[cat] || cat}: ${details}` : '';
        }).filter(Boolean).join('\n');
        const recordId = `pm_${order.id}_${idx}`;
        const samplePhoto = item.samplePhoto || item.sampleImage || item.photo || '';
        const catalogPhotos = Array.isArray(item.catalogPhotos) ? item.catalogPhotos : (Array.isArray(item.catalogImages) ? item.catalogImages : []);
        const record = {
          id: recordId,
          orderId: order.id,
          memoNo: order.memoNo || '',
          itemIndex: idx + 1,
          garment: item.garment || item.name || 'পোশাক',
          name: order.custName || order.customerName || '',
          phone: order.custPhone || order.customerPhone || '',
          address: order.custAddress || order.customerAddress || '',
          tailor: item.tailor || 'কারিগর',
          measText: item.measTextOverride || measurementsText || item.extraNotes || 'মাপ উল্লেখ করা হয়নি',
          measurementCategories: categories || {},
          samplePhoto,
          catalogPhotos,
          photos: samplePhoto ? [samplePhoto] : [],
          photo: samplePhoto,
          extraNotes: item.extraNotes || '',
          designNo: item.designNo || '',
          updatedAtMs: Number(order.updatedAtMs) || 0,
          emergency: order.emergency === true,
          emergencyType: emgLabel(order),
          deliveryDate: order.deliveryDate || '',
          orderCreatedAt: order.createdAt?.toDate ? order.createdAt.toDate().toISOString() : (order.createdAt || order.createdAtIso || '')
        };
        const existingIndex = photoMeasurements.findIndex(pm => pm.id === recordId);
        if (existingIndex >= 0) photoMeasurements[existingIndex] = { ...photoMeasurements[existingIndex], ...record };
        else photoMeasurements.unshift(record);
      });
      try { savePmSafe(); }
      catch (storageErr) { console.warn('Measurement photo cache is full; cloud orders will rebuild this history on reload.', storageErr); }
      if (typeof renderPhotoMeasurements === 'function') renderPhotoMeasurements();
    }

    function syncSavedOrdersToPhotoMeasurements(orders) {
      (Array.isArray(orders) ? orders : []).forEach(order => {
        try { autoAppendOrderToPhotoMeasurements(order); }
        catch (err) { console.warn('Customer measurement history sync skipped:', err); }
      });
    }

    // মোবাইলে বড় ছবি/ক্যানভাস থেকে File বানানোর নিরাপদ পদ্ধতি।
    // canvas.toBlob() থেকে পাওয়া Blob সরাসরি ব্যবহার হয় (কোনো fetch(dataURL) নয়,
    // কারণ বড় base64 স্ট্রিং fetch করলে মোবাইল WebView-তে মেমরি ওভারফ্লো/ক্র্যাশ হতে পারে)।
    // শুধু পুরনো ব্রাউজার যেখানে canvas.toBlob নেই, সেখানেই data URL ফলব্যাক হিসেবে fetch হয়।
    async function toFileFromImageResult(result, filename, fallbackType) {
      if (!result) return null;
      try {
        if (result instanceof Blob) {
          return new File([result], filename, { type: result.type || fallbackType || 'image/jpeg' });
        }
        if (typeof result === 'string' && result.startsWith('data:')) {
          const response = await fetch(result);
          const blob = await response.blob();
          return new File([blob], filename, { type: blob.type || fallbackType || 'image/jpeg' });
        }
      } catch (e) {
        console.warn('toFileFromImageResult failed:', e);
      }
      return null;
    }

    function loadImageElement(src) {
      return new Promise((resolve) => {
        if (!src) return resolve(null);
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
      });
    }

    function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight) {
      const words = String(text || '').split(' ');
      let line = '';
      let curY = y;
      for (let n = 0; n < words.length; n++) {
        const testLine = line + words[n] + ' ';
        const metrics = ctx.measureText(testLine);
        if (metrics.width > maxWidth && n > 0) {
          ctx.fillText(line.trim(), x, curY);
          line = words[n] + ' ';
          curY += lineHeight;
        } else {
          line = testLine;
        }
      }
      ctx.fillText(line.trim(), x, curY);
      return curY + lineHeight;
    }

    async function generateCustomerMemoCanvasDataUrl(order) {
      const canvas = document.createElement('canvas');
      const W = 780;
      const items = order.items || [];
      const rowHeights = items.map(it => collectAllItemPhotos(it).length ? 290 : 84);
      const H = Math.min(540 + rowHeights.reduce((s, r) => s + r + 12, 0), 9000);
      const scale = Math.min(2.5, Math.sqrt(12000000 / (W * H)));
      canvas.width = Math.floor(W * scale);
      canvas.height = Math.floor(H * scale);
      const ctx = canvas.getContext('2d', { alpha: false });
      ctx.scale(scale, scale);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      const outerGrad = ctx.createLinearGradient(0, 0, W, H);
      outerGrad.addColorStop(0, '#ff007f');
      outerGrad.addColorStop(0.5, '#7928ca');
      outerGrad.addColorStop(1, '#00c6ff');
      ctx.fillStyle = outerGrad;
      ctx.fillRect(0, 0, W, H);

      const cardGrad = ctx.createLinearGradient(24, 24, W - 24, H - 24);
      cardGrad.addColorStop(0, '#fffbeb');
      cardGrad.addColorStop(0.5, '#fdf2f8');
      cardGrad.addColorStop(1, '#eef2ff');
      ctx.fillStyle = cardGrad;
      ctx.beginPath();
      ctx.roundRect(24, 24, W - 48, H - 48, 24);
      ctx.fill();

      const headGrad = ctx.createLinearGradient(40, 40, W - 40, 140);
      headGrad.addColorStop(0, '#312e81');
      headGrad.addColorStop(0.6, '#86198f');
      headGrad.addColorStop(1, '#be123c');
      ctx.fillStyle = headGrad;
      ctx.beginPath();
      ctx.roundRect(40, 40, W - 80, 102, 18);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 26px "Hind Siliguri", sans-serif';
      ctx.fillText(erpConfig.shopName || 'নিউ নমিতা লেডিস টেলার', 60, 72);

      const shopAddrText = erpConfig.shopAddress || 'বাগডহর মোড়, জিয়াগঞ্জ, মুর্শিদাবাদ';
      const shopPhoneText = erpConfig.shopPhone ? ` | 📞 ${erpConfig.shopPhone}` : '';
      ctx.fillStyle = '#e0e7ff';
      ctx.font = '600 14px "Hind Siliguri", sans-serif';
      ctx.fillText(`📍 ${shopAddrText}${shopPhoneText}`, 60, 98);

      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 17px "Hind Siliguri", sans-serif';
      ctx.fillText(`মেমো নং: #${order.memoNo || '-'}   |   মেমো OTP: ${order.memoOtp || '-'}`, 60, 126);

      ctx.fillStyle = '#e0e7ff';
      ctx.beginPath();
      ctx.roundRect(48, 156, W - 96, 68, 14);
      ctx.fill();

      ctx.fillStyle = '#1e1b4b';
      ctx.font = 'bold 18px "Hind Siliguri", sans-serif';
      ctx.fillText(`কাস্টমার: ${order.custName} (${order.custPhone})`, 64, 184);
      ctx.font = '600 16px "Hind Siliguri", sans-serif';
      ctx.fillStyle = '#4338ca';
      ctx.fillText(`ডেলিভারি তারিখ: ${order.deliveryDate}${order.custAddress ? ' • ঠিকানা: ' + order.custAddress : ''}`, 64, 210);

      let y = 238;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#fef9c3';
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(48, y, W - 96, rowHeights[i], 14);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 19px "Hind Siliguri", sans-serif';
        ctx.fillText(`${i + 1}. ${it.garment} — মোট মজুরি ₹${it.price}`, 64, y + 32);

        const photoTags = [
          it.designNo ? `ডিজাইন: ${it.designNo}` : '',
          it.picoChecked ? `পিকো: ₹${it.picoPrice}` : '',
          it.interlockChecked ? `ইন্টারলক: ₹${it.interlockPrice}` : ''
        ].filter(Boolean).join(' • ');
        ctx.fillStyle = '#6d28d9';
        ctx.font = '600 15px "Hind Siliguri", sans-serif';
        ctx.fillText((collectAllItemPhotos(it).length ? '' : 'ছবি নেই • ') + (photoTags || 'স্ট্যান্ডার্ড সেলাই'), 64, y + 58);

        const photos = collectAllItemPhotos(it).slice(0, 4);
        const slotW = photos.length ? Math.min(320, (652 - (photos.length - 1) * 10) / photos.length) : 0;
        for (let p = 0; p < photos.length; p++) {
          const img = await loadImageElement(photos[p].src);
          const px = 64 + p * (slotW + 10);
          if (!img || !img.naturalWidth) {
            ctx.fillStyle = '#e2e8f0';
            ctx.fillRect(px, y + 72, slotW, 190);
            ctx.fillStyle = '#475569';
            ctx.font = 'bold 13px "Hind Siliguri", sans-serif';
            ctx.fillText('ছবি লোড হয়নি', px + 8, y + 170);
            continue;
          }
          const r = Math.min(slotW / img.naturalWidth, 190 / img.naturalHeight);
          const w = img.naturalWidth * r, h = img.naturalHeight * r;
          ctx.drawImage(img, px + (slotW - w) / 2, y + 72 + (190 - h) / 2, w, h);
          ctx.fillStyle = '#1e1b4b';
          ctx.font = 'bold 12px "Hind Siliguri", sans-serif';
          ctx.fillText(photos[p].label, px, y + 280);
        }

        y += rowHeights[i] + 12;
      }

      const billGrad = ctx.createLinearGradient(48, y + 4, W - 48, y + 92);
      billGrad.addColorStop(0, '#059669');
      billGrad.addColorStop(1, '#0d9488');
      ctx.fillStyle = billGrad;
      ctx.beginPath();
      ctx.roundRect(48, y + 4, W - 96, 88, 16);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 19px "Hind Siliguri", sans-serif';
      ctx.fillText(`সাব টোটাল (মোট মজুরি): ₹${order.totalBill}   |   অ্যাডভান্স জমা: ₹${order.advance}`, 66, y + 38);

      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 21px "Hind Siliguri", sans-serif';
      ctx.fillText(`বকেয়া টাকা: ₹${order.dueAmount}`, 66, y + 72);

      const linkText = typeof window.__getCustomerStatusLink === 'function' ? window.__getCustomerStatusLink(order) : getShareableBaseUrl();
      ctx.fillStyle = '#1e1b4b';
      ctx.font = 'bold 13px "Hind Siliguri", sans-serif';
      let nextY = wrapCanvasText(ctx, STATUS_LINK_GUIDE, 48, y + 114, W - 96, 17);
      ctx.fillStyle = '#4338ca';
      nextY = wrapCanvasText(ctx, `লিংক: ${linkText}`, 48, nextY, W - 96, 17);

      ctx.fillStyle = '#fff1f2';
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(48, nextY + 4, W - 96, 76, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#9f1239';
      ctx.font = 'bold 14px "Hind Siliguri", sans-serif';
      ctx.fillText('দোকানের শর্তাবলী:', 60, nextY + 24);
      ctx.fillStyle = '#334155';
      ctx.font = '13px "Hind Siliguri", sans-serif';
      wrapCanvasText(ctx, erpConfig.shopTerms || DEFAULT_TERMS, 60, nextY + 44, W - 120, 17);

      // আগে এখানে canvas.toDataURL('image/png') রিটার্ন হতো, আর কল করার জায়গায়
      // সেই বিশাল base64 স্ট্রিংকে আবার fetch() দিয়ে Blob-এ রূপান্তর করা হতো।
      // মোবাইল WebView-তে এই fetch(dataURL) ধাপটিই মূলত মেমরি ওভারফ্লো করিয়ে
      // অ্যাপ ক্র্যাশ করাচ্ছিল (ইনভয়েস/মেমো ছবিসহ পাঠানোর সময়)। এখন canvas.toBlob()
      // দিয়ে সরাসরি (ও হালকা JPEG ফরম্যাটে) Blob বানানো হচ্ছে, কোনো দ্বিতীয় বড় কপি ছাড়াই।
      // কোয়ালিটি বাড়ানো হলো (0.85 → 0.95) যাতে মেমোর লেখা/সংখ্যা স্পষ্ট ও পড়ার মতো থাকে।
      if (canvas.toBlob) {
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.95));
        canvas.width = canvas.height = 0;
        if (blob) return blob;
      }
      // শুধু পুরনো ব্রাউজারের জন্য ফলব্যাক (canvas.toBlob না থাকলে)
      return canvas.toDataURL('image/jpeg', 0.95);
    }

    function collectAllItemPhotos(item) {
      const all = [];
      const addUnique = (src, label) => {
        if (src && typeof src === 'string' && !all.some(x => x.src === src)) {
          all.push({ src, label });
        }
      };
      const sample = item.samplePhoto || (Array.isArray(item.photos) && item.photos[0]) || item.photo || '';
      if (sample) addUnique(sample, 'স্যাম্পল ছবি');
      if (Array.isArray(item.catalogPhotos)) {
        item.catalogPhotos.forEach((cp, idx) => addUnique(cp, `ক্যাটালগ #${idx + 1}`));
      }
      if (Array.isArray(item.photos)) {
        item.photos.forEach((p, idx) => addUnique(p, idx === 0 ? 'স্যাম্পল ছবি' : `ছবি #${idx + 1}`));
      }
      return all;
    }

    function getKarigarMeasurementLines(item) {
      const labels = { body: 'বডি মাপ', blouse: 'ব্লাউজ মাপ', churidar: 'চুরিদার মাপ' };
      const cats = item.measurementCategories && typeof item.measurementCategories === 'object' ? item.measurementCategories : {};
      const lines = Object.entries(cats).map(([cat, values]) => {
        const entries = Object.entries(values || {}).filter(([,v]) => v !== undefined && v !== null && String(v).trim() !== '');
        return entries.length ? `${labels[cat] || cat}: ${entries.map(([k,v]) => `${k}: ${v}`).join('  •  ')}` : '';
      }).filter(Boolean);
      if (lines.length) return lines;
      const legacy = String(item.measText || '').trim();
      return legacy && legacy !== 'মাপ উল্লেখ করা হয়নি' ? legacy.split(/\n+/).filter(Boolean) : ['মাপ উল্লেখ করা হয়নি'];
    }

    function getKarigarMeasurementTitle(item) {
      const cats = item.measurementCategories && typeof item.measurementCategories === 'object' ? item.measurementCategories : {};
      const names = { body: 'বডি মাপ', blouse: 'ব্লাউজ মাপ', churidar: 'চুরিদার মাপ' };
      const active = Object.keys(cats).filter(key => cats[key] && Object.keys(cats[key]).length).map(key => names[key] || key);
      if (!active.length) return 'বডি মাপ';
      return active.join(' / ');
    }

    async function generateKarigarBatchImageDataUrl(itemsList) {
      const items = Array.isArray(itemsList) && itemsList.length ? itemsList : [];
      if (!items.length) return '';
      const first = items[0];
      // Desktop keeps 2x output. Mobile uses a memory-safe 1x canvas so
      // Android browsers/WebViews do not get killed while creating large cards.
      const logicalWidth = 1200;
      const rowHeight = 520;
      const isMobileDevice = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') ||
        (window.matchMedia && window.matchMedia('(max-width: 768px)').matches);
      const requestedScale = 2;
      const maxCanvasPixels = isMobileDevice ? 10000000 : 14000000;
      const logicalHeight = 190 + items.length * rowHeight;
      const scale = Math.min(requestedScale, Math.sqrt(maxCanvasPixels / (logicalWidth * logicalHeight)));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(logicalWidth * scale));
      canvas.height = Math.max(1, Math.floor(logicalHeight * scale));
      const ctx = canvas.getContext('2d', { alpha: false });
      ctx.scale(scale, scale);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      ctx.fillStyle = '#1e1b4b'; ctx.fillRect(0, 0, logicalWidth, canvas.height / scale);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.roundRect(20, 20, logicalWidth - 40, canvas.height / scale - 40, 22); ctx.fill();
      ctx.fillStyle = '#4338ca'; ctx.beginPath(); ctx.roundRect(36, 36, logicalWidth - 72, 76, 14); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 22px "Hind Siliguri", sans-serif';
      const batchBadge = items.length > 1 ? ` • মোট ${items.length}টি পোশাক একসাথে` : '';
      ctx.fillText(`কারিগর কার্ড ভিউ ${first.memoNo ? '(মেমো #' + first.memoNo + ')' : ''}${batchBadge}`, 52, 70);
      ctx.font = '600 14px "Hind Siliguri", sans-serif'; ctx.fillStyle = '#e0e7ff';
      ctx.fillText(`কাস্টমার: ${first.name || '-'} (${first.phone || '-'}) | কারিগর: ${first.tailor || '-'}`, 52, 98);

      let y = 128;
      for (let idx = 0; idx < items.length; idx++) {
        const it = items[idx];
        ctx.fillStyle = idx % 2 === 0 ? '#f8fafc' : '#eef2ff'; ctx.strokeStyle = '#c7d2fe'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(36, y, logicalWidth - 72, rowHeight - 14, 16); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#312e81'; ctx.font = 'bold 20px "Hind Siliguri", sans-serif';
        ctx.fillText(`${idx + 1}. ${it.garment || 'পোশাক'}${it.designNo ? ' • ডিজাইন: ' + it.designNo : ''}`, 52, y + 30);

        const photos = collectAllItemPhotos(it).slice(0, 3);
        const slotW = (688 - (Math.max(1, photos.length) - 1) * 14) / Math.max(1, photos.length);
        if (photos.length) {
          for (let pIdx = 0; pIdx < photos.length; pIdx++) {
            const imgEl = await loadImageElement(photos[pIdx].src);
            const px = 52 + pIdx * (slotW + 14);
            if (imgEl && imgEl.naturalWidth > 0 && imgEl.naturalHeight > 0) {
              // Larger catalog/sample previews; fit without cropping or stretching.
              const maxW = slotW, maxH = 396;
              const ratio = Math.min(maxW / imgEl.naturalWidth, maxH / imgEl.naturalHeight);
              const w = imgEl.naturalWidth * ratio, h = imgEl.naturalHeight * ratio;
              ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1;
              ctx.beginPath(); ctx.roundRect(px - 5, y + 48 - 5, maxW + 10, maxH + 10, 8); ctx.fill(); ctx.stroke();
              ctx.drawImage(imgEl, px + (maxW - w) / 2, y + 48 + (maxH - h) / 2, w, h);
              ctx.fillStyle = '#1e1b4b'; ctx.font = 'bold 12px "Hind Siliguri", sans-serif';
              ctx.fillText(photos[pIdx].label, px, y + 470);
            }
          }
        } else {
          ctx.fillStyle = '#e2e8f0'; ctx.fillRect(52, y + 48, 214, 232);
          ctx.fillStyle = '#475569'; ctx.font = 'bold 12px "Hind Siliguri", sans-serif'; ctx.fillText('ছবি নেই', 125, y + 170);
        }

        // Measurement box is slightly shorter; description box gets more writing space.
        const panelX = 760, panelW = 390;
        ctx.fillStyle = '#eef2ff'; ctx.strokeStyle = '#818cf8'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.roundRect(panelX, y + 46, panelW, 205, 12); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#312e81'; ctx.font = 'bold 25px "Hind Siliguri", sans-serif';
        ctx.fillText(getKarigarMeasurementTitle(it), panelX + 14, y + 80);
        ctx.fillStyle = '#0f172a'; ctx.font = 'bold 13px "Hind Siliguri", sans-serif';
        let my = y + 108;
        for (const line of getKarigarMeasurementLines(it)) {
          my = wrapCanvasText(ctx, line, panelX + 14, my, panelW - 28, 19);
          if (my > y + 238) break;
        }

        ctx.fillStyle = '#fff7ed'; ctx.strokeStyle = '#fdba74';
        ctx.beginPath(); ctx.roundRect(panelX, y + 264, panelW, 180, 12); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#9a3412'; ctx.font = 'bold 17px "Hind Siliguri", sans-serif'; ctx.fillText('📝 বিবরণ / বিশেষ নির্দেশনা', panelX + 14, y + 294);
        ctx.fillStyle = '#1f2937'; ctx.font = '14px "Hind Siliguri", sans-serif';
        wrapCanvasText(ctx, it.extraNotes || it.description || 'বিশেষ কোনো বিবরণ নেই', panelX + 14, y + 324, panelW - 28, 21);
        y += rowHeight;
      }

      ctx.fillStyle = '#334155'; ctx.font = '13px "Hind Siliguri", sans-serif';
      const shopFooter = `${erpConfig.shopName || 'নিউ নমিতা লেডিস টেলার'} • ${erpConfig.shopAddress || ''}${erpConfig.shopPhone ? ' • 📞 ' + erpConfig.shopPhone : ''}`;
      ctx.fillText(shopFooter, 40, canvas.height / scale - 34);
      // Prefer Blob output to avoid creating an additional huge base64 string
      // in mobile memory. Keep a data-URL fallback for older browsers.
      // কোয়ালিটি বাড়ানো হলো (0.9 → 0.93) যাতে মাপ ও ক্যাটালগ ছবি কারিগরের কাছে স্পষ্ট দেখায়।
      if (canvas.toBlob) {
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.95));
        if (blob) { canvas.width = canvas.height = 0; return blob; }
      }
      return canvas.toDataURL('image/jpeg', 0.95);
    }

    async function generateKarigarImageDataUrl(item) {
      return generateKarigarBatchImageDataUrl([item]);
    }

    async function downloadGeneratedImageResult(result, filename) {
      const file = await toFileFromImageResult(result, filename, 'image/jpeg');
      if (file) saveOrDownloadFiles([file]);
      else alert('ছবি তৈরি করা যায়নি।');
    }

    async function downloadMemoImageByOrderId(orderId) {
      const orders = window.__erpSavedOrders || [];
      const order = orders.find(o => o.id === orderId) || latestMemoObject;
      if (!order) return alert('মেমো পাওয়া যায়নি।');
      const result = await generateCustomerMemoCanvasDataUrl(order);
      await downloadGeneratedImageResult(result, `Memo-${order.memoNo || order.custName}.jpg`);
    }

    async function downloadLatestMemoImage() {
      if (!latestMemoObject) return alert('কোনো সাম্প্রতিক মেমো নেই।');
      const result = await generateCustomerMemoCanvasDataUrl(latestMemoObject);
      await downloadGeneratedImageResult(result, `Memo-${latestMemoObject.memoNo || latestMemoObject.custName}.jpg`);
    }

    function sendLatestMemoWhatsApp() {
      if (!latestMemoObject || typeof window.__sendOrderMemoNow !== 'function') return;
      window.__sendOrderMemoNow(latestMemoObject.id);
    }

    // অর্ডারের স্যাম্পল ও ক্যাটালগ ছবি (দোকান ডেলিভারি, মেমো ও অর্ডার তালিকা)
    const photoAttr = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

    function photoLoadFailed(img) {
      const box = document.createElement('div');
      box.className = 'w-full h-32 flex items-center justify-center text-center text-xs text-slate-500 bg-slate-100';
      box.textContent = 'ছবি লোড হয়নি';
      img.replaceWith(box);
    }

    function itemPhotosHtml(item) {
      const photos = collectAllItemPhotos(item || {});
      if (!photos.length) return '<div class="rounded-lg border border-dashed border-slate-300 bg-white text-slate-500 text-xs text-center py-3">এই আইটেমে কোনো ছবি নেই</div>';
      return `<div class="grid grid-cols-2 sm:grid-cols-3 gap-2">${photos.map(p => `
        <figure class="rounded-lg overflow-hidden border border-slate-200 bg-white">
          <img loading="lazy" decoding="async" src="${photoAttr(p.src)}" alt="${photoAttr((item.garment || '') + ' - ' + p.label)}" onclick="openPhotoZoom(this.src, this.alt)" onerror="photoLoadFailed(this)" class="w-full h-32 object-contain cursor-zoom-in">
          <figcaption class="text-[11px] font-bold text-center text-slate-700 bg-slate-100 py-0.5">${photoAttr(p.label)}</figcaption>
        </figure>`).join('')}</div>`;
    }

    function orderPhotosHtml(order) {
      return (order.items || []).map((it, i) => `
        <div class="space-y-1">
          <p class="text-xs font-bold text-indigo-900">${i + 1}. ${photoAttr(it.garment || 'পোশাক')}${it.designNo ? ' • ডিজাইন: ' + photoAttr(it.designNo) : ''}</p>
          ${itemPhotosHtml(it)}
        </div>`).join('');
    }

    function renderLatestMemoCard(order) {
      latestMemoObject = order;
      const card = document.getElementById('latest-memo-preview-card');
      const title = document.getElementById('memo-card-title');
      const body = document.getElementById('memo-card-body');
      const termsBox = document.getElementById('memo-card-terms');
      card.classList.remove('hidden');
      const cardShopMeta = `${erpConfig.shopName || 'নিউ নমিতা লেডিস টেলার'} • 📍 ${erpConfig.shopAddress || 'বাগডহর মোড়, জিয়াগঞ্জ, মুর্শিদাবাদ'}${erpConfig.shopPhone ? ' • 📞 ' + erpConfig.shopPhone : ''}`;
      title.innerHTML = `<span class="block text-xs sm:text-sm font-semibold text-amber-200 mb-0.5">${cardShopMeta}</span>মেমো #${order.memoNo || '-'} — ${order.custName} <span class="inline-block bg-amber-400 text-slate-950 text-xs sm:text-sm px-2.5 py-0.5 rounded-lg ml-1">OTP: ${order.memoOtp || '-'}</span>`;

      const itemsHtml = (order.items || []).map((it, idx) => {
        return `
          <div class="space-y-2 bg-white/15 p-2.5 rounded-xl border border-white/15">
            <div class="min-w-0">
              <p class="font-bold">${idx + 1}. ${it.garment} — মোট মজুরি ₹${it.price}</p>
              <p class="text-xs text-amber-100">${it.designNo ? 'ডিজাইন: ' + it.designNo : ''} ${it.picoChecked ? '• পিকো ₹' + it.picoPrice : ''} ${it.interlockChecked ? '• ইন্টারলক ₹' + it.interlockPrice : ''}</p>
            </div>
            ${itemPhotosHtml(it)}
          </div>
        `;
      }).join('');

      const statusLink = typeof window.__getCustomerStatusLink === 'function' ? window.__getCustomerStatusLink(order) : getShareableBaseUrl();
      body.innerHTML = `
        <div class="space-y-2">${itemsHtml}</div>
        <div class="bg-white/15 p-3.5 rounded-xl border border-white/15 space-y-1.5">
          <p>কাস্টমার: <b>${order.custName}</b> (${order.custPhone})</p>
          ${order.custAddress ? `<p>ঠিকানা: <b>${order.custAddress}</b></p>` : ''}
          <p>ডেলিভারি তারিখ: <b>${order.deliveryDate}</b></p>
          ${emgLabel(order) ? `<p class="text-rose-200 font-extrabold">🚨 এমার্জেন্সি ডেলিভারি: ${emgLabel(order)}</p>` : ''}
          <p>সাব টোটাল (মোট মজুরি): <b>₹${order.totalBill}</b> • অ্যাডভান্স জমা: <b>₹${order.advance}</b></p>
          <p class="text-amber-300 font-bold text-base">বকেয়া টাকা: ₹${order.dueAmount}</p>
          <p class="text-xs text-amber-100 pt-1 font-semibold">${STATUS_LINK_GUIDE}</p>
          <p class="text-xs break-all text-cyan-200">স্ট্যাটাস লিংক: ${statusLink}</p>
        </div>
      `;
      if (termsBox) {
        termsBox.innerHTML = `<b>দোকানের শর্তাবলী:</b> ${erpConfig.shopTerms || DEFAULT_TERMS}`;
      }
    }

    // Staff & Permissions CRUD (Local + Firebase Sync)
    document.getElementById('staffAccountForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const A = window.__nltAuth;
      if (!A || !nltOwnerLoggedIn()) return alert('মালিক হিসেবে লগইন করে অ্যাকাউন্ট খুলুন।');
      const editId = document.getElementById('editMemberId').value;
      const name = document.getElementById('staff-name').value.trim();
      const phone = document.getElementById('staff-phone').value.trim();
      const username = (document.getElementById('staff-username')?.value || '').trim() || phone;
      const password = document.getElementById('staff-password').value.trim();
      const role = document.getElementById('staff-role').value;
      const deliveryRatePerPiece = role === 'ডেলিভারি বয়' ? Math.max(0, Number(document.getElementById('staff-delivery-rate').value) || 0) : 0;
      const permissions = Array.from(document.querySelectorAll('.perm-chk:checked')).map(c => c.value);
      const existing = editId ? (portalMembers.find(m => m.id === editId) || {}) : null;
      const needsAccount = !existing || !existing.authUid;
      if (needsAccount && password.length < 6) return alert('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন।');
      if (!needsAccount && password) return alert('🔒 খোলা অ্যাকাউন্টের পাসওয়ার্ড এখানে বদলানো যায় না। ব্যবহারকারী লগইন করে ঘরে থাকা "🔑 পাসওয়ার্ড বদলান" বোতাম ব্যবহার করবেন। ভুলে গেলে অ্যাকাউন্টটি ডিলিট করে নতুন আইডিতে আবার খুলুন।');
      const btn = document.getElementById('saveMemberBtn');
      const btnText = btn.innerText; btn.disabled = true;
      try {
        let savedObj;
        if (existing) {
          savedObj = { ...existing, id: editId, name, username, phone, role, permissions, deliveryRatePerPiece };
        } else {
          savedObj = { id: 'mem_' + Date.now(), name, username, phone, role, permissions, deliveryRatePerPiece, active: true };
        }
        delete savedObj.password;
        if (needsAccount) {
          savedObj.loginId = username;
          const uid = await A.createAccount(nltAuthEmail(username), password);
          savedObj.authUid = uid;
          try { await A.setRole(uid, nltRoleDoc(savedObj)); }
          catch (err) { alert('⚠️ অ্যাকাউন্ট খোলা হয়েছে কিন্তু ভূমিকা সেভ হয়নি। আইডি "' + username + '" ব্যবহার হয়ে গেছে — অন্য ইউজার আইডি দিয়ে আবার চেষ্টা করুন।\n' + (err.message || '')); throw err; }
        }
        portalMembers = existing ? portalMembers.map(m => m.id === editId ? savedObj : m) : [savedObj, ...portalMembers];
        localStorage.setItem('nlt_portal_members_v7', JSON.stringify(portalMembers));
        await window.__syncMemberToFirebase(savedObj);   // প্রোফাইল + ভূমিকা-ডক (পাসওয়ার্ড ছাড়া)
        if (existing) { document.getElementById('editMemberId').value = ''; btn.innerText = 'অ্যাকাউন্ট ও পারমিশন সেভ করুন'; }
        e.target.reset();
        document.getElementById('staff-delivery-rate').value = '0';
        renderPortalMembers();
        renderHomeDeliveries();
        alert('✅ অ্যাকাউন্ট ও পারমিশন সেভ হয়েছে!' + (needsAccount ? `\nলগইন আইডি: ${savedObj.loginId}\n(পাসওয়ার্ড কোথাও সেভ থাকে না — সরাসরি জানিয়ে দিন।)` : ''));
      } catch (err) { console.error(err); if (!/ভূমিকা সেভ/.test(String(err && err.message))) alert('❌ ' + nltAuthErrorText(err, true)); }
      finally { btn.disabled = false; if (!document.getElementById('editMemberId').value) btn.innerText = 'অ্যাকাউন্ট ও পারমিশন সেভ করুন'; else btn.innerText = btnText; }
    });

    function editPortalMember(id) {
      const m = portalMembers.find(x => x.id === id);
      if (!m) return;
      document.getElementById('editMemberId').value = m.id;
      document.getElementById('staff-name').value = m.name;
      document.getElementById('staff-username').value = m.username || m.phone || '';
      document.getElementById('staff-phone').value = m.phone;
      document.getElementById('staff-password').value = '';
      document.getElementById('staff-role').value = m.role;
      document.getElementById('staff-delivery-rate').value = Number(m.deliveryRatePerPiece || 0);
      const perms = m.permissions || [];
      document.querySelectorAll('.perm-chk').forEach(chk => {
        chk.checked = perms.includes(chk.value);
      });
      document.getElementById('saveMemberBtn').innerText = 'আপডেট করুন';
    }

    function togglePortalMemberActive(id) {
      let updatedObj = null;
      portalMembers = portalMembers.map(m => {
        if (m.id !== id) return m;
        updatedObj = { ...m, active: !m.active };
        return updatedObj;
      });
      localStorage.setItem('nlt_portal_members_v7', JSON.stringify(portalMembers));
      if (updatedObj && typeof window.__syncMemberToFirebase === 'function') {
        window.__syncMemberToFirebase(updatedObj);
      }
      renderPortalMembers();
    }

    function deletePortalMember(id) {
      if (!confirm('এই অ্যাকাউন্টটি ডিলিট করতে চান?')) return;
      const delAuthUid = (portalMembers.find(m => m.id === id) || {}).authUid;
      portalMembers = portalMembers.filter(m => m.id !== id);
      localStorage.setItem('nlt_portal_members_v7', JSON.stringify(portalMembers));
      if (typeof window.__deleteMemberFromFirebase === 'function') {
        window.__deleteMemberFromFirebase(id, delAuthUid);
      }
      renderPortalMembers();
    }

    function shareMemberInfoWhatsApp(id) {
      const m = portalMembers.find(x => x.id === id);
      if (!m || typeof window.__openWhatsAppDirect !== 'function') return;
      const baseUrl = getShareableBaseUrl();
      const portalUrl = `${baseUrl}?portal=${m.role === 'ডেলিভারি বয়' ? 'delivery' : 'staff'}`;
      const permText = (m.permissions || []).map(p => PERMISSION_LABELS[p] || p).join(', ') || 'নির্ধারিত নয়';
      const msg = `*${erpConfig.shopName}*\n` +
        `আপনার পোর্টাল লগইন তথ্য:\n` +
        `নাম: *${m.name}* (${m.role})\n` +
        `ফোন: *${m.phone}*\n` +
        `লগইন আইডি: *${m.loginId || m.username || m.phone}*\n` +
        `পাসওয়ার্ড: (মালিকের কাছ থেকে জেনে নিন)\n` +
        `পারমিশন: ${permText}\n` +
        `লিংক: ${portalUrl}`;
      window.__openWhatsAppDirect(m.phone, msg);
    }

    function renderPortalMembers() {
      const box = document.getElementById('staff-list-box');
      if (!portalMembers.length) {
        box.innerHTML = `<p class="text-slate-400 col-span-full text-center py-4">কোনো স্টাফ বা ডেলিভারি বয় অ্যাকাউন্ট নেই।</p>`;
        return;
      }
      box.innerHTML = portalMembers.map(m => {
        const perms = (m.permissions || []).map(p => `<span class="bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded text-[11px] font-semibold">${PERMISSION_LABELS[p] || p}</span>`).join(' ');
        return `
          <div class="p-4 rounded-xl border bg-slate-50 space-y-2.5">
            <div class="flex justify-between items-start">
              <div>
                <h4 class="font-bold text-slate-800">${m.name}</h4>
                <p class="text-xs text-slate-500">আইডি: ${m.username || m.phone} • 📞 ${m.phone} • ${m.role}</p>
                ${m.role === 'ডেলিভারি বয়' ? `<p class="text-sm font-bold text-indigo-800 mt-1">প্রতি পিস পারিশ্রমিক: ₹${Number(m.deliveryRatePerPiece || 0).toFixed(2)}</p>` : ''}
                <p class="text-xs text-indigo-800 mt-0.5">লগইন আইডি: <b>${nltEsc(m.loginId || m.username || m.phone)}</b> ${m.authUid ? '🔒' : '<span class="text-rose-700 font-bold">⚠️ মাইগ্রেট করা হয়নি</span>'}</p>
              </div>
              <span class="text-xs font-bold px-2.5 py-0.5 rounded-full ${m.active ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}">
                ${m.active ? 'Active' : 'Inactive'}
              </span>
            </div>
            <div class="flex flex-wrap gap-1 pt-1">${perms || '<span class="text-xs text-slate-400">কোনো পারমিশন নেই</span>'}</div>
            <div class="flex flex-wrap gap-2 pt-2 border-t text-xs font-bold">
              <button type="button" onclick="editPortalMember('${m.id}')" class="bg-indigo-100 text-indigo-800 px-2.5 py-1 rounded">এডিট</button>
              <button type="button" onclick="togglePortalMemberActive('${m.id}')" class="bg-amber-100 text-amber-900 px-2.5 py-1 rounded">${m.active ? 'ডিএক্টিভ' : 'এক্টিভ'}</button>
              <button type="button" onclick="shareMemberInfoWhatsApp('${m.id}')" class="bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded">WhatsApp</button>
              <button type="button" onclick="deletePortalMember('${m.id}')" class="bg-rose-100 text-rose-800 px-2.5 py-1 rounded">ডিলিট</button>
            </div>
          </div>
        `;
      }).join('');
    }

    // Karigar Ledger
    function mergeOrAddKarigarRecord(name, phone, work, paidAdd, dueAdd, dateStr = todayIso) {
      const cleanName = (name || '').trim();
      const cleanPhone = (phone || '').trim();
      const pKey = normalizePhoneKey(cleanPhone);
      const existingIdx = karigarRecords.findIndex(k =>
        (pKey && normalizePhoneKey(k.phone) === pKey) ||
        (cleanName && (k.name || '').toLowerCase() === cleanName.toLowerCase())
      );

      if (existingIdx >= 0) {
        const rec = karigarRecords[existingIdx];
        rec.paid = (Number(rec.paid) || 0) + (Number(paidAdd) || 0);
        rec.due = (Number(rec.due) || 0) + (Number(dueAdd) || 0);
        rec.date = dateStr;
        if (work) rec.work = work;
        rec.dueHistory = Array.isArray(rec.dueHistory) ? rec.dueHistory : [];
        rec.dueHistory.unshift({
          date: dateStr,
          dueAdded: Number(dueAdd) || 0,
          paidAdded: Number(paidAdd) || 0,
          note: work || 'নতুন বকেয়া/হিসাব যুক্ত'
        });
      } else {
        karigarRecords.unshift({
          id: 'k_' + Date.now() + '_' + Math.floor(Math.random() * 100),
          name: cleanName,
          phone: cleanPhone,
          work: work || '',
          paid: Number(paidAdd) || 0,
          due: Number(dueAdd) || 0,
          date: dateStr,
          dueHistory: [{
            date: dateStr,
            dueAdded: Number(dueAdd) || 0,
            paidAdded: Number(paidAdd) || 0,
            note: work || 'প্রথম এন্ট্রি'
          }]
        });
      }
      nltPersistLedger('karigar');
    }

    function previewKarigarLedgerDue() {
      const total = Number(document.getElementById('kLedgerDue').value) || 0;
      const paid = Number(document.getElementById('kLedgerPaid').value) || 0;
      const due = Math.max(0, total - paid);
      const el = document.getElementById('kLedgerDuePreview');
      if (el) el.textContent = `হিসাব: মোট কাজ ₹${total} − জমা ₹${paid} = বাকি ₹${due}`;
    }
    document.getElementById('kLedgerPaid').addEventListener('input', previewKarigarLedgerDue);

    document.getElementById('karigarLedgerForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const totalWork = Number(document.getElementById('kLedgerDue').value) || 0;
      const paidNow = Number(document.getElementById('kLedgerPaid').value) || 0;
      if (paidNow > totalWork) return alert('জমা টাকা মোট কাজের টাকার চেয়ে বেশি হতে পারে না।');
      mergeOrAddKarigarRecord(
        document.getElementById('kLedgerName').value.trim(),
        document.getElementById('kLedgerPhone').value.trim(),
        document.getElementById('kLedgerWork').value.trim(),
        paidNow,
        Math.max(0, totalWork - paidNow),
        new Date().toISOString().slice(0, 10)
      );
      const kName = document.getElementById('kLedgerName').value.trim();
      const kPhone = document.getElementById('kLedgerPhone').value.trim();
      const kWork = document.getElementById('kLedgerWork').value.trim();
      const kDue = Math.max(0, totalWork - paidNow);
      e.target.reset();
      renderKarigarLedger();
      recalculateAllReports();
      renderDateWiseHistory();
      if (typeof window.__openWhatsAppDirect === 'function' && kPhone) {
        window.__openWhatsAppDirect(kPhone, `*${erpConfig.shopName}*\nকারিগর: *${kName}*\nকাজ: ${kWork || '-'}\nমোট কাজের টাকা: ₹${totalWork}\nএখন জমা: ₹${paidNow}\nআগেরসহ বাকি হিসাব: ₹${kDue}\nহিসাবটি দেখে নেবেন।`);
      }
    });

    function previewKarigarMatDue() {
      const outAmt = Number(document.getElementById('kMatTotalOut').value) || 0;
      const paidAmt = Number(document.getElementById('kMatPaidNow').value) || 0;
      const remDue = Math.max(0, outAmt - paidAmt);
      document.getElementById('kMatPreviewText').innerText = `হিসাব: মোট বের হওয়া ₹${outAmt} − জমা ₹${paidAmt} = বাকি ডিউ ₹${remDue}`;
    }

    function saveKarigarRawMaterial() {
      const id = document.getElementById('kMatKarigarSelect').value;
      const k = karigarRecords.find(x => x.id === id);
      if (!k) return alert('প্রথমে কারিগর খাতায় একজন কারিগর যুক্ত করুন ও সিলেক্ট করুন।');
      const desc = document.getElementById('kMatDesc').value.trim() || 'কাঁচামাল কেনা';
      const outAmt = Number(document.getElementById('kMatTotalOut').value) || 0;
      const paidAmt = Number(document.getElementById('kMatPaidNow').value) || 0;
      if (outAmt <= 0 && paidAmt <= 0) return alert('মোট বের হওয়া টাকা বা জমা দিন।');
      const remDue = Math.max(0, outAmt - paidAmt);
      const dNow = new Date().toISOString().slice(0, 10);

      mergeOrAddKarigarRecord(k.name, k.phone, `${desc} (মোট ₹${outAmt}, জমা ₹${paidAmt}, বাকি ডিউ ₹${remDue})`, paidAmt, remDue, dNow);
      document.getElementById('kMatDesc').value = '';
      document.getElementById('kMatTotalOut').value = '';
      document.getElementById('kMatPaidNow').value = '';
      previewKarigarMatDue();
      renderKarigarLedger();
      recalculateAllReports();
      renderDateWiseHistory();
      alert(`✅ সেভ হয়েছে! মোট বের হয়েছে: ₹${outAmt}, জমা দিয়েছেন: ₹${paidAmt}, বাকি ডিউ: ₹${remDue}`);
    }

    function settleKarigarBySelect() {
      const id = document.getElementById('payKarigarSelect').value;
      const amt = Number(document.getElementById('payKarigarAmt').value) || 0;
      if (!id || amt <= 0) return alert('কারিগর ও পরিশোধের টাকা দিন।');
      const dNow = new Date().toISOString().slice(0, 10);
      const paidKarigar = karigarRecords.find(k => k.id === id);
      const karigarPaidNow = Math.min(Number(paidKarigar?.due || 0), amt);
      karigarRecords = karigarRecords.map(k => {
        if (k.id !== id) return k;
        const actualPay = Math.min(Number(k.due || 0), amt);
        const hist = Array.isArray(k.dueHistory) ? k.dueHistory : [];
        hist.unshift({ date: dNow, dueAdded: 0, paidAdded: actualPay, note: 'বকেয়া পরিশোধ' });
        return { ...k, paid: (Number(k.paid || 0) + actualPay), due: Math.max(0, Number(k.due || 0) - amt), date: dNow, dueHistory: hist };
      });
      nltPersistLedger('karigar');
      document.getElementById('payKarigarAmt').value = '';
      if (paidKarigar && typeof window.__openWhatsAppDirect === 'function') window.__openWhatsAppDirect(paidKarigar.phone, `*${erpConfig.shopName}*\nকারিগর: *${paidKarigar.name}*\nআজ কাজ/পুরনো বকেয়া বাবদ পরিশোধ: ₹${karigarPaidNow}\nপরিশোধের পর বাকি: ₹${Math.max(0,(Number(paidKarigar.due)||0)-karigarPaidNow)}\nধন্যবাদ।`);
      renderKarigarLedger();
      recalculateAllReports();
      renderDateWiseHistory();
      alert('✅ কারিগরের বকেয়া পরিশোধ আপডেট হয়েছে!');
    }

    function editKarigarRecord(id) {
      const k = karigarRecords.find(x => x.id === id);
      if (!k) return;
      const newName = prompt('কারিগরের নাম:', k.name);
      if (newName === null) return;
      const newDue = prompt('মোট বকেয়া মজুরি/ডিউ (₹):', k.due);
      if (newDue === null) return;
      const newPaid = prompt('মোট পরিশোধিত/জমা টাকা (₹):', k.paid || 0);
      if (newPaid === null) return;
      k.name = newName.trim() || k.name;
      k.due = Math.max(0, Number(newDue) || 0);
      k.paid = Math.max(0, Number(newPaid) || 0);
      nltPersistLedger('karigar');
      renderKarigarLedger();
      recalculateAllReports();
      renderDateWiseHistory();
    }

    function shareKarigarWhatsApp(id) {
      const k = karigarRecords.find(x => x.id === id);
      if (!k || typeof window.__openWhatsAppDirect !== 'function') return;
      const msg = `*${erpConfig.shopName}*\nকারিগর হিসাব: *${k.name}*\nবিবরণ: ${k.work || '-'}\nমোট জমা/পরিশোধিত: ₹${k.paid || 0}\nমোট বকেয়া/ডিউ: *₹${k.due}*`;
      window.__openWhatsAppDirect(k.phone, msg);
    }

    function deleteKarigarRecord(id) {
      if (!confirm('এই কারিগরের রেকর্ডটি ডিলিট করতে চান?')) return;
      karigarRecords = karigarRecords.filter(k => k.id !== id);
      nltPersistLedger('karigar');
      renderKarigarLedger();
      recalculateAllReports();
      renderDateWiseHistory();
    }

    function renderKarigarLedger() { nltRenderLedger('karigar'); }

    // Supplier Ledger
    function mergeOrAddSupplierRecord(name, phone, itemsDesc, paidAdd, dueAdd, dateStr = todayIso) {
      const cleanName = (name || '').trim();
      const cleanPhone = (phone || '').trim();
      const pKey = normalizePhoneKey(cleanPhone);
      const existingIdx = supplierRecords.findIndex(s =>
        (pKey && normalizePhoneKey(s.phone) === pKey) ||
        (cleanName && (s.name || '').toLowerCase() === cleanName.toLowerCase())
      );

      if (existingIdx >= 0) {
        const rec = supplierRecords[existingIdx];
        rec.paid = (Number(rec.paid) || 0) + (Number(paidAdd) || 0);
        rec.due = (Number(rec.due) || 0) + (Number(dueAdd) || 0);
        rec.date = dateStr;
        if (itemsDesc) rec.items = itemsDesc;
        rec.dueHistory = Array.isArray(rec.dueHistory) ? rec.dueHistory : [];
        rec.dueHistory.unshift({
          date: dateStr,
          dueAdded: Number(dueAdd) || 0,
          paidAdded: Number(paidAdd) || 0,
          note: itemsDesc || 'নতুন বকেয়া/হিসাব যুক্ত'
        });
      } else {
        supplierRecords.unshift({
          id: 's_' + Date.now() + '_' + Math.floor(Math.random() * 100),
          name: cleanName,
          phone: cleanPhone,
          items: itemsDesc || '',
          paid: Number(paidAdd) || 0,
          due: Number(dueAdd) || 0,
          date: dateStr,
          dueHistory: [{
            date: dateStr,
            dueAdded: Number(dueAdd) || 0,
            paidAdded: Number(paidAdd) || 0,
            note: itemsDesc || 'প্রথম এন্ট্রি'
          }]
        });
      }
      nltPersistLedger('supplier');
    }

    function previewSupplierLedgerDue() {
      const total = Number(document.getElementById('sLedgerDue').value) || 0;
      const paid = Number(document.getElementById('sLedgerPaid').value) || 0;
      const due = Math.max(0, total - paid);
      const el = document.getElementById('sLedgerDuePreview');
      if (el) el.textContent = `হিসাব: মোট বিল ₹${total} − জমা ₹${paid} = বাকি ₹${due}`;
    }
    document.getElementById('sLedgerPaid').addEventListener('input', previewSupplierLedgerDue);

    document.getElementById('supplierLedgerForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const totalBill = Number(document.getElementById('sLedgerDue').value) || 0;
      const paidNow = Number(document.getElementById('sLedgerPaid').value) || 0;
      if (paidNow > totalBill) return alert('জমা টাকা মোট বিলের চেয়ে বেশি হতে পারে না।');
      const supplierName = document.getElementById('sLedgerName').value.trim();
      const supplierPhone = document.getElementById('sLedgerPhone').value.trim();
      const supplierItems = document.getElementById('sLedgerItems').value.trim();
      mergeOrAddSupplierRecord(supplierName, supplierPhone, supplierItems, paidNow, Math.max(0, totalBill - paidNow), new Date().toISOString().slice(0, 10));
      const sendSupplierMsg = document.getElementById('sLedgerWhatsApp')?.checked;
      if (sendSupplierMsg && supplierPhone && typeof window.__openWhatsAppDirect === 'function') window.__openWhatsAppDirect(supplierPhone, `*${erpConfig.shopName}*\nসাপ্লায়ার: *${supplierName}*\nমাল/বিবরণ: ${supplierItems || '-'}\nমোট বিল: ₹${totalBill}\nএখন জমা: ₹${paidNow}\nবাকি: ₹${Math.max(0,totalBill-paidNow)}\nধন্যবাদ।`);
      e.target.reset();
      renderSupplierLedger();
      recalculateAllReports();
      renderDateWiseHistory();
    });

    function previewSupplierMatDue() {
      const outAmt = Number(document.getElementById('sMatTotalOut').value) || 0;
      const paidAmt = Number(document.getElementById('sMatPaidNow').value) || 0;
      const remDue = Math.max(0, outAmt - paidAmt);
      document.getElementById('sMatPreviewText').innerText = `হিসাব: মোট বের হওয়া ₹${outAmt} − জমা ₹${paidAmt} = বাকি ডিউ ₹${remDue}`;
    }

    function saveSupplierRawMaterial() {
      const id = document.getElementById('sMatSupplierSelect').value;
      const s = supplierRecords.find(x => x.id === id);
      if (!s) return alert('প্রথমে সাপ্লায়ার খাতায় একজন সাপ্লায়ার যুক্ত করুন ও সিলেক্ট করুন।');
      const desc = document.getElementById('sMatDesc').value.trim() || 'কাঁচামাল কেনা';
      const outAmt = Number(document.getElementById('sMatTotalOut').value) || 0;
      const paidAmt = Number(document.getElementById('sMatPaidNow').value) || 0;
      if (outAmt <= 0 && paidAmt <= 0) return alert('মোট বের হওয়া টাকা বা জমা দিন।');
      const remDue = Math.max(0, outAmt - paidAmt);
      const dNow = new Date().toISOString().slice(0, 10);

      mergeOrAddSupplierRecord(s.name, s.phone, `${desc} (মোট ₹${outAmt}, জমা ₹${paidAmt}, বাকি ডিউ ₹${remDue})`, paidAmt, remDue, dNow);
      if (document.getElementById('sMatWhatsApp')?.checked && typeof window.__openWhatsAppDirect === 'function') window.__openWhatsAppDirect(s.phone, `*${erpConfig.shopName}*\nসাপ্লায়ার: *${s.name}*\nমাল কেনা: ${desc}\nমোট: ₹${outAmt}\nজমা: ₹${paidAmt}\nবাকি: ₹${remDue}`);
      document.getElementById('sMatDesc').value = '';
      document.getElementById('sMatTotalOut').value = '';
      document.getElementById('sMatPaidNow').value = '';
      previewSupplierMatDue();
      renderSupplierLedger();
      recalculateAllReports();
      renderDateWiseHistory();
      alert(`✅ সেভ হয়েছে! মোট বের হয়েছে: ₹${outAmt}, জমা দিয়েছেন: ₹${paidAmt}, বাকি ডিউ: ₹${remDue}`);
    }

    function settleSupplierBySelect() {
      const id = document.getElementById('paySupplierSelect').value;
      const amt = Number(document.getElementById('paySupplierAmt').value) || 0;
      if (!id || amt <= 0) return alert('সাপ্লায়ার ও পরিশোধের টাকা দিন।');
      const dNow = new Date().toISOString().slice(0, 10);
      const paidSupplier = supplierRecords.find(s => s.id === id);
      supplierRecords = supplierRecords.map(s => {
        if (s.id !== id) return s;
        const actualPay = Math.min(Number(s.due || 0), amt);
        const hist = Array.isArray(s.dueHistory) ? s.dueHistory : [];
        hist.unshift({ date: dNow, dueAdded: 0, paidAdded: actualPay, note: 'বকেয়া পরিশোধ' });
        return { ...s, paid: (Number(s.paid || 0) + actualPay), due: Math.max(0, Number(s.due || 0) - amt), date: dNow, dueHistory: hist };
      });
      nltPersistLedger('supplier');
      document.getElementById('paySupplierAmt').value = '';
      if (document.getElementById('paySupplierWhatsApp')?.checked && paidSupplier && typeof window.__openWhatsAppDirect === 'function') window.__openWhatsAppDirect(paidSupplier.phone, `*${erpConfig.shopName}*\nসাপ্লায়ার: *${paidSupplier.name}*\nআজ জমা/পরিশোধ: ₹${Math.min(Number(paidSupplier.due)||0,amt)}\nপরিশোধের পর বাকি: ₹${Math.max(0,(Number(paidSupplier.due)||0)-amt)}\nধন্যবাদ।`);
      renderSupplierLedger();
      recalculateAllReports();
      renderDateWiseHistory();
      alert('✅ সাপ্লায়ারের বকেয়া পরিশোধ আপডেট হয়েছে!');
    }

    function editSupplierRecord(id) {
      const s = supplierRecords.find(x => x.id === id);
      if (!s) return;
      const newName = prompt('সাপ্লায়ারের নাম:', s.name);
      if (newName === null) return;
      const newDue = prompt('মোট বকেয়া বিল/ডিউ (₹):', s.due);
      if (newDue === null) return;
      const newPaid = prompt('মোট পরিশোধিত/জমা টাকা (₹):', s.paid || 0);
      if (newPaid === null) return;
      s.name = newName.trim() || s.name;
      s.due = Math.max(0, Number(newDue) || 0);
      s.paid = Math.max(0, Number(newPaid) || 0);
      nltPersistLedger('supplier');
      renderSupplierLedger();
      recalculateAllReports();
      renderDateWiseHistory();
    }

    function shareSupplierWhatsApp(id) {
      const s = supplierRecords.find(x => x.id === id);
      if (!s || typeof window.__openWhatsAppDirect !== 'function') return;
      const msg = `*${erpConfig.shopName}*\nসাপ্লায়ার হিসাব: *${s.name}*\nমালপত্র: ${s.items || '-'}\nমোট জমা/পরিশোধিত: ₹${s.paid || 0}\nমোট বকেয়া/ডিউ: *₹${s.due}*`;
      window.__openWhatsAppDirect(s.phone, msg);
    }

    function deleteSupplierRecord(id) {
      if (!confirm('এই সাপ্লায়ারের রেকর্ডটি ডিলিট করতে চান?')) return;
      supplierRecords = supplierRecords.filter(s => s.id !== id);
      nltPersistLedger('supplier');
      renderSupplierLedger();
      recalculateAllReports();
      renderDateWiseHistory();
    }

    function renderSupplierLedger() { nltRenderLedger('supplier'); }

    // Photo Measurements
    async function handlePhotoMeasFile(event) {
      const files = Array.from(event.target.files || []);
      if (!files.length) return;
      const newImgs = await Promise.all(files.map(readFileAsDataURL));
      currentPmPhotosBase64 = [...currentPmPhotosBase64, ...newImgs].slice(-3);
      const box = document.getElementById('pm-photo-preview-box');
      box.innerHTML = currentPmPhotosBase64.map((src, idx) =>
        `<img loading="lazy" decoding="async" src="${src}" onclick="openPhotoZoom(this.src, 'নতুন মাপ ছবি #${idx + 1}')" class="h-14 w-14 object-cover rounded-lg border cursor-zoom-in">`
      ).join('');
    }

    function savePhotoMeasurement() {
      const name = document.getElementById('pm-name').value.trim();
      const phone = document.getElementById('pm-phone').value.trim();
      const address = document.getElementById('pm-address').value.trim();
      const tailor = document.getElementById('pm-tailor').value.trim();
      const measText = document.getElementById('pm-meas-text').value.trim();
      if (!name || !phone) return alert('কাস্টমারের নাম ও মোবাইল নম্বর দিন।');
      syncCustomerDirectory(name, phone, address);
      photoMeasurements.unshift({
        id: 'pm_' + Date.now(),
        memoNo: '',
        name,
        phone,
        address,
        tailor: tailor || 'কারিগর',
        measText: measText || 'মাপ উল্লেখ করা হয়নি',
        photos: currentPmPhotosBase64.slice(0, 3),
        photo: currentPmPhotosBase64[0] || ''
      });
      savePmSafe();
      try { nltPmPush(photoMeasurements[0]); } catch (e) { nltFail('স্যাম্পল মাপ সেভ', e); }
      document.getElementById('pm-name').value = '';
      document.getElementById('pm-phone').value = '';
      document.getElementById('pm-address').value = '';
      document.getElementById('pm-tailor').value = '';
      document.getElementById('pm-meas-text').value = '';
      document.getElementById('pm-photo-file').value = '';
      document.getElementById('pm-photo-preview-box').innerHTML = '';
      currentPmPhotosBase64 = [];
      renderPhotoMeasurements();
    }

    function editPhotoMeasurement(id) {
      const item = photoMeasurements.find(x => x.id === id);
      if (!item) return;
      if (item.orderId && typeof nltOpenOrderEdit === 'function' && (window.__erpSavedOrders || []).some(o => o.id === item.orderId)) {
        return nltOpenOrderEdit(item.orderId, (Number(item.itemIndex) || 1) - 1);
      }
      document.getElementById('edit-pm-notes').value = item.extraNotes || '';
      document.getElementById('edit-pm-design').value = item.designNo || '';
      document.getElementById('edit-pm-id').value = item.id;
      document.getElementById('edit-pm-name').value = item.name || '';
      document.getElementById('edit-pm-phone').value = item.phone || '';
      document.getElementById('edit-pm-address').value = item.address || '';
      document.getElementById('edit-pm-tailor').value = item.tailor || '';
      document.getElementById('edit-pm-meas').value = item.measText || '';

      const allPhotos = Array.isArray(item.photos) && item.photos.length ? [...item.photos] : (item.photo ? [item.photo] : []);
      editPmSampleBase64 = allPhotos[0] || '';
      editPmCatalogBase64List = allPhotos.slice(1, 4);
      document.getElementById('edit-pm-sample-file').value = '';
      document.getElementById('edit-pm-catalog-files').value = '';
      renderEditPmPhotoPreviews();

      document.getElementById('pm-edit-modal').classList.remove('hidden');
    }

    function closePmEditModal() {
      document.getElementById('pm-edit-modal').classList.add('hidden');
    }

    async function handleEditPmSample(event) {
      const f = (event.target.files || [])[0];
      if (!f) return;
      editPmSampleBase64 = await readFileAsDataURL(f);
      renderEditPmPhotoPreviews();
    }

    async function handleEditPmCatalog(event) {
      const files = Array.from(event.target.files || []);
      if (!files.length) return;
      const imgs = await Promise.all(files.map(readFileAsDataURL));
      editPmCatalogBase64List = [...editPmCatalogBase64List, ...imgs].slice(-3);
      renderEditPmPhotoPreviews();
    }

    function renderEditPmPhotoPreviews() {
      const sBox = document.getElementById('edit-pm-sample-preview');
      const cBox = document.getElementById('edit-pm-catalog-preview');
      sBox.innerHTML = editPmSampleBase64
        ? `<img loading="lazy" decoding="async" src="${editPmSampleBase64}" onclick="openPhotoZoom(this.src, 'স্যাম্পল ছবি')" class="h-14 w-14 object-cover rounded-lg border cursor-zoom-in"><button type="button" onclick="editPmSampleBase64=''; renderEditPmPhotoPreviews();" class="text-xs text-rose-600 font-bold">মুছুন</button>`
        : `<span class="text-xs text-slate-400">স্যাম্পল ছবি নেই</span>`;

      cBox.innerHTML = editPmCatalogBase64List.map((src, i) => `
        <div class="relative inline-block">
          <img loading="lazy" decoding="async" src="${src}" onclick="openPhotoZoom(this.src, 'ক্যাটলগ ছবি #${i + 1}')" class="h-14 w-14 object-cover rounded-lg border cursor-zoom-in">
          <button type="button" onclick="editPmCatalogBase64List.splice(${i},1); renderEditPmPhotoPreviews();" class="absolute -top-1.5 -right-1.5 bg-rose-600 text-white rounded-full w-4 h-4 text-[10px] leading-none font-bold">×</button>
        </div>
      `).join('');
    }

    function saveEditedPhotoMeasurement() {
      const id = document.getElementById('edit-pm-id').value;
      const idx = photoMeasurements.findIndex(x => x.id === id);
      if (idx < 0) return;

      const combinedPhotos = [];
      if (editPmSampleBase64) combinedPhotos.push(editPmSampleBase64);
      editPmCatalogBase64List.forEach(cp => {
        if (cp && !combinedPhotos.includes(cp)) combinedPhotos.push(cp);
      });

      photoMeasurements[idx] = {
        ...photoMeasurements[idx],
        name: document.getElementById('edit-pm-name').value.trim() || photoMeasurements[idx].name,
        phone: document.getElementById('edit-pm-phone').value.trim() || photoMeasurements[idx].phone,
        address: document.getElementById('edit-pm-address').value.trim(),
        tailor: document.getElementById('edit-pm-tailor').value.trim() || photoMeasurements[idx].tailor,
        measText: document.getElementById('edit-pm-meas').value.trim() || photoMeasurements[idx].measText,
        photos: combinedPhotos.slice(0, 4),
        photo: combinedPhotos[0] || '',
        extraNotes: document.getElementById('edit-pm-notes').value.trim(),
        designNo: document.getElementById('edit-pm-design').value.trim()
      };
      savePmSafe();
      try { nltPmPush(photoMeasurements[idx]); } catch (e) { nltFail('স্যাম্পল মাপ আপডেট', e); }
      closePmEditModal();
      renderPhotoMeasurements();
    }

    function deletePhotoMeasurement(id) {
      if (!confirm('এই রেকর্ডটি ডিলিট করতে চান?')) return;
      const __gone = photoMeasurements.find(x => x.id === id);
      photoMeasurements = photoMeasurements.filter(x => x.id !== id);
      savePmSafe();
      if (__gone && !__gone.orderId) { try { nltPmRemove(id); } catch (e) { nltFail('স্যাম্পল মাপ মোছা', e); } }
      renderPhotoMeasurements();
    }

    function findMatchingKarigarPhone(tailorName) {
      const tClean = (tailorName || '').trim().toLowerCase();
      if (!tClean) return '';
      const matched = karigarRecords.find(k =>
        (k.name || '').toLowerCase().includes(tClean) || tClean.includes((k.name || '').toLowerCase())
      );
      if (matched && matched.phone) return matched.phone;
      const memberMatch = portalMembers.find(m =>
        (m.name || '').toLowerCase().includes(tClean) || tClean.includes((m.name || '').toLowerCase())
      );
      return memberMatch?.phone || '';
    }

    function getRelatedKarigarItems(baseItem) {
      if (!baseItem) return [];
      const related = photoMeasurements.filter(x => {
        if (baseItem.orderId && x.orderId) {
          return String(x.orderId) === String(baseItem.orderId);
        }
        if (baseItem.memoNo && x.memoNo) {
          return String(x.memoNo) === String(baseItem.memoNo);
        }
        const samePhone = normalizePhoneKey(baseItem.phone) && normalizePhoneKey(x.phone) === normalizePhoneKey(baseItem.phone);
        const sameName = (baseItem.name || '').trim().toLowerCase() === (x.name || '').trim().toLowerCase();
        return samePhone && sameName;
      });
      return related.length ? related : [baseItem];
    }

    // Cached files allow the second tap to invoke the native share sheet
    // directly inside the user's click gesture (before any await).
    window.__karigarShareCache = window.__karigarShareCache || {};

    function isKarigarMobileDevice() {
      return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') ||
        (navigator.userAgentData && navigator.userAgentData.mobile === true);
    }
    // পুরনো পদ্ধতি: Blob URL + <a download> ক্লিক। ব্রাউজারে ঠিকঠাক কাজ করে, কিন্তু
    // APK/WebView-র মতো র‍্যাপড অ্যাপে এই "ডাউনলোড Intent" হ্যান্ডল করার মতো কিছু না
    // থাকলে পুরো অ্যাপ ক্র্যাশ ("keeps stopping") করে বেরিয়ে যায়। তাই এটি এখন শুধু
    // ডেস্কটপ ব্রাউজারে ব্যবহার হয় — মোবাইলে showImagesForSave() ব্যবহার হয়।
    function downloadKarigarCardFiles(files) {
      files.forEach((file, index) => {
        const url = URL.createObjectURL(file); const a = document.createElement('a');
        a.href = url; a.download = file.name || `Karigar-Card-${index + 1}.png`;
        a.style.display = 'none'; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      });
    }

    // মোবাইল/APK-র জন্য নিরাপদ পদ্ধতি: কোনো ডাউনলোড Intent ট্রিগার করা হয় না, শুধু
    // ছবিটা পেজের ভেতরেই <img> হিসেবে দেখানো হয় — ব্যবহারকারী ছবিতে আঙুল চেপে ধরে
    // ("Long Press") নিজের ফোনের নিজস্ব "Save image" / "ছবি সংরক্ষণ করুন" অপশনে
    // ট্যাপ করে গ্যালারিতে সেভ করবেন। এটি WhatsApp-এও শেয়ার করা যায় একইভাবে।
    function nltCloseImagePreview() { document.getElementById('nlt-image-preview')?.remove(); }

    // কিছু WebView/APK-তে ছবিতে Long Press করলে "Save image" অপশন আসে না (কারণ এটা
    // data: URL, কোনো আসল সার্ভার URL না)। তাই এখন প্রধান উপায় হলো Clipboard-এ কপি
    // করা — এটা একটা JavaScript Clipboard API কল মাত্র, কোনো নেটিভ ডাউনলোড/Intent
    // দরকার হয় না, তাই এটি WebView-তেও কাজ করার কথা। কপি হয়ে গেলে WhatsApp খুলে
    // চ্যাটের টাইপিং বক্সে আঙুল চেপে ধরে Paste করলেই ছবি চলে যাবে।
    async function copyImageFileToClipboard(file) {
      try {
        if (!navigator.clipboard || !navigator.clipboard.write || typeof ClipboardItem === 'undefined') return false;
        const item = new ClipboardItem({ [file.type || 'image/jpeg']: file });
        await navigator.clipboard.write([item]);
        return true;
      } catch (e) {
        console.warn('copyImageFileToClipboard failed:', e);
        return false;
      }
    }

    async function showImagesForSave(files, captionText) {
      nltCloseImagePreview();
      const items = await Promise.all((files || []).map(file => new Promise(resolve => {
        try {
          const reader = new FileReader();
          reader.onload = () => resolve({ file, dataUrl: reader.result || '' });
          reader.onerror = () => resolve({ file, dataUrl: '' });
          reader.readAsDataURL(file);
        } catch (e) { resolve({ file, dataUrl: '' }); }
      })));
      const validItems = items.filter(it => it.dataUrl);

      const wrap = document.createElement('div');
      wrap.id = 'nlt-image-preview';
      wrap.style.cssText = 'position:fixed;inset:0;z-index:10000;background:#0f172a;overflow:auto;padding:16px;display:flex;flex-direction:column;gap:14px;align-items:center';

      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.textContent = '✕ বন্ধ করুন';
      closeBtn.style.cssText = 'align-self:flex-end;background:#334155;color:#fff;padding:10px 16px;border-radius:10px;font-weight:700;border:none';
      closeBtn.onclick = nltCloseImagePreview;
      wrap.appendChild(closeBtn);

      const hint = document.createElement('p');
      hint.textContent = validItems.length
        ? (captionText
            ? '📌 প্রথমে "ছবি কপি করুন" চাপুন ও WhatsApp চ্যাটে Paste করুন, তারপর নিচের "ক্যাপশন/লিংক কপি করুন" চেপে সেটাও একই মেসেজ বক্সে Paste করে পাঠান। (কপি কাজ না করলে ছবিতে নিজে আঙুল চেপে ধরে Save/Download চেষ্টা করুন।)'
            : '📌 নিচের "ছবি কপি করুন" বাটনে চাপুন, তারপর WhatsApp খুলে চ্যাটের লেখার বক্সে আঙুল চেপে ধরে Paste চাপুন — ছবি চলে যাবে। (কপি কাজ না করলে ছবিতে নিজে আঙুল চেপে ধরে Save/Download চেষ্টা করুন।)')
        : 'ছবি দেখানো যায়নি।';
      hint.style.cssText = `color:${validItems.length ? '#fef08a' : '#fecaca'};font-weight:700;text-align:center;font-size:14px;max-width:480px`;
      wrap.appendChild(hint);

      validItems.forEach(({ file, dataUrl }) => {
        const card = document.createElement('div');
        card.style.cssText = 'width:100%;max-width:480px;display:flex;flex-direction:column;gap:8px;align-items:center';

        const img = document.createElement('img');
        img.src = dataUrl;
        img.style.cssText = 'max-width:100%;width:100%;border-radius:10px;border:2px solid #334155;background:#fff';
        card.appendChild(img);

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.textContent = '📋 ছবি কপি করুন (WhatsApp-এ পেস্ট করতে)';
        copyBtn.style.cssText = 'width:100%;background:#059669;color:#fff;padding:12px;border-radius:10px;font-weight:700;border:none';
        copyBtn.onclick = async () => {
          const ok = await copyImageFileToClipboard(file);
          if (ok) alert('✅ ছবি কপি হয়েছে! এখন WhatsApp খুলে চ্যাটে গিয়ে লেখার বক্সে আঙুল চেপে ধরে "Paste" চাপুন।');
          else alert('❌ এই ফোনে ছবি কপি করা গেল না। ছবিতে নিজে আঙুল চেপে ধরে (Long Press) "Save image" / "ছবি ডাউনলোড করুন" অপশন খুঁজে দেখুন।');
        };
        card.appendChild(copyBtn);

        wrap.appendChild(card);
      });

      // কাস্টমারের ক্ষেত্রে স্ট্যাটাস লিংক-ক্যাপশনটা আলাদাভাবে কপি করার বোতাম; কারিগরের
      // ক্ষেত্রে captionText খালি/null থাকায় এই বোতামটা দেখাবেই না।
      if (captionText) {
        const captionBtn = document.createElement('button');
        captionBtn.type = 'button';
        captionBtn.textContent = '📋 ক্যাপশন/লিংক কপি করুন';
        captionBtn.style.cssText = 'width:100%;max-width:480px;background:#0ea5e9;color:#fff;padding:12px;border-radius:10px;font-weight:700;border:none';
        captionBtn.onclick = async () => {
          try {
            await navigator.clipboard.writeText(captionText);
            alert('✅ ক্যাপশন/লিংক কপি হয়েছে! WhatsApp চ্যাটে ছবির নিচে একই মেসেজ বক্সে Paste করে পাঠান।');
          } catch (e) {
            alert('❌ ক্যাপশন কপি করা যায়নি।');
          }
        };
        wrap.appendChild(captionBtn);
      }

      document.body.appendChild(wrap);
    }

    // ডিভাইস অনুযায়ী ঠিক পদ্ধতিটা বেছে নেয়: মোবাইল/অ্যাপে নিরাপদ প্রিভিউ (+ ক্যাপশন কপি
    // অপশন, যদি দেওয়া থাকে), ডেস্কটপে আগের মতোই সরাসরি ডাউনলোড।
    function saveOrDownloadFiles(files, captionText) {
      if (isKarigarMobileDevice()) return showImagesForSave(files, captionText);
      return downloadKarigarCardFiles(files);
    }

    async function shareMeasurementToKarigarWhatsApp(id) {
      const item = photoMeasurements.find(x => x.id === id);
      if (!item) return;

      const batchItems = getRelatedKarigarItems(item);
      const first = batchItems[0] || item;
      const autoPhone = findMatchingKarigarPhone(first.tailor || item.tailor);
      const karigarPhone = autoPhone || prompt('কারিগরের WhatsApp নম্বর দিন:', '');
      if (karigarPhone === null) return;

      const itemBlocks = batchItems.map((it, idx) => {
        const allPhotos = collectAllItemPhotos(it);
        return `${it.emergency ? `🚨 *এমার্জেন্সি${it.emergencyType ? ' (' + it.emergencyType + ')' : ''} — ডেলিভারি: ${it.deliveryDate || '-'}*\n` : ''}*${idx + 1}. ${it.garment || 'পোশাক'}*${it.designNo ? ` (ডিজাইন নং: ${it.designNo})` : ''}\n` +
          `কারিগর: ${it.tailor || '-'}\n*📏 মাপ:*\n${getKarigarMeasurementLines(it).map(line => '• ' + line).join('\n')}\n` +
          `*📝 বিবরণ / বিশেষ নির্দেশনা:* ${it.extraNotes || it.description || 'নেই'}\nছবি যুক্ত: ${allPhotos.length}`;
      }).join('\n----------------------\n');

      const text = `*${erpConfig.shopName || 'নিউ নমিতা লেডিস টেলার'} — কারিগর কার্ড ভিউ*\n` +
        `${first.memoNo ? `মেমো নং: *#${first.memoNo}*\n` : ''}` +
        `কাস্টমার: *${first.name}* (${first.phone || '-'})\n` +
        `${first.address ? `ঠিকানা: ${first.address}\n` : ''}মোট পোশাক: *${batchItems.length}টি*\n` +
        `======================\n${itemBlocks}\n======================\nমাপ ও ছবি কার্ড সংযুক্ত।`;

      // ৩টি আইটেম একসাথে বড় ছবিতে বানাতে গেলে মোবাইলে মেমরি চাপ পড়তে পারে।
      // তাই প্রতিটি চাঙ্ক আলাদাভাবে চেষ্টা হয়; কোনো একটি চাঙ্ক ব্যর্থ হলে সেটি একবার
      // ছোট আকারে (একটি করে পোশাক) আবার চেষ্টা করা হয়, ব্যর্থ হলেও বাকি চাঙ্কগুলো
      // চলতে থাকে — একটি ছবি তৈরি না হলেই পুরো WhatsApp পাঠানো আটকে যাবে না।
      const chunks = [];
      for (let i = 0; i < batchItems.length; i += 3) {
        chunks.push(batchItems.slice(i, i + 3));
      }

      const files = [];
      for (let i = 0; i < chunks.length; i++) {
        let generatedImage = null;
        try {
          generatedImage = await generateKarigarBatchImageDataUrl(chunks[i]);
        } catch (chunkErr) {
          console.warn(`Karigar card chunk ${i + 1} failed, retrying smaller:`, chunkErr);
          for (const singleItem of chunks[i]) {
            try {
              const singleImage = await generateKarigarBatchImageDataUrl([singleItem]);
              const singleFile = await toFileFromImageResult(
                singleImage, `Karigar-Card-${first.memoNo || 'Memo'}-${i + 1}-${files.length + 1}.jpg`, 'image/jpeg'
              );
              if (singleFile) files.push(singleFile);
            } catch (singleErr) {
              console.warn('Karigar single-item card also failed, skipping that one:', singleErr);
            }
          }
          continue;
        }
        const file = await toFileFromImageResult(
          generatedImage, `Karigar-Card-${first.memoNo || 'Memo'}-${i + 1}.jpg`, 'image/jpeg'
        );
        if (file) files.push(file);
      }

      if (!files.length) {
        // ছবি একদমই তৈরি করা না গেলেও কারিগরের কাছে মাপ ও ক্যাটালগের লেখা তথ্য
        // (text) ঠিকই WhatsApp-এ পাঠানো যাবে — অ্যাপ ক্র্যাশ বা পুরোপুরি ব্যর্থ হবে না।
        alert('⚠️ কার্ডের ছবি তৈরি করা যায়নি (মোবাইলে মেমরি কম থাকতে পারে), কিন্তু মাপ ও বিবরণ লেখা আকারে WhatsApp-এ পাঠানো হচ্ছে। আপনার অর্ডারের ডেটা অক্ষত আছে।');
      }

      // ছবির সাথে কোনো ক্যাপশন/টেক্সট যাবে না (imageCaptionText: '') — শুধু ছবিই যাবে।
      // বিস্তারিত মাপ/ক্যাটালগের লেখা টেক্সট আলাদাভাবে "💬 WhatsApp-এ লেখা পাঠান"
      // বাটনে চাইলে পাঠানো যাবে, সেটা এখনও পুরোপুরি কাজ করবে।
      nltShowShareSheet({ title: 'কারিগরকে পাঠান', text, imageCaptionText: '', phone: karigarPhone, files });
    }

    function renderPhotoMeasurements() {
      const q = (document.getElementById('photo-meas-search')?.value || '').toLowerCase();
      const list = photoMeasurements.filter(item =>
        (item.name || '').toLowerCase().includes(q) ||
        (item.phone || '').includes(q) ||
        String(item.memoNo || '').includes(q) ||
        String(item.garment || '').toLowerCase().includes(q)
      );
      const box = document.getElementById('photo-measurements-grid');
      if (!box) return;
      box.innerHTML = list.length ? list.map(item => {
        const sample = item.samplePhoto || (item.photos && item.photos[0]) || item.photo || '';
        const catalogs = Array.isArray(item.catalogPhotos) ? item.catalogPhotos : [];
        const matchedPhone = findMatchingKarigarPhone(item.tailor);
        const categoryLabels = { body: 'বডি মাপ', blouse: 'ব্লাউজ মাপ', churidar: 'চুরিদার মাপ' };
        const safeText = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
          '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[ch]));
        const savedCategories = item.measurementCategories && typeof item.measurementCategories === 'object'
          ? item.measurementCategories : {};
        const categoryBlocks = Object.entries(savedCategories).filter(([, values]) =>
          values && typeof values === 'object' && Object.keys(values).length
        ).map(([cat, values]) => `
          <section class="rounded-lg border border-indigo-200 bg-indigo-50/60 p-2.5 space-y-1">
            <h5 class="text-base sm:text-lg font-extrabold text-indigo-950">[${safeText(categoryLabels[cat] || cat)}]</h5>
            <p class="text-sm text-slate-800 whitespace-pre-wrap">${Object.entries(values).map(([key, value]) =>
              `<span class="inline-block mr-2">${safeText(key)}: <b>${safeText(value)}</b></span>`
            ).join('')}</p>
          </section>
        `).join('');
        return `
          <div class="border rounded-xl p-4 bg-slate-50 space-y-3">
            <div class="flex flex-wrap justify-between gap-2">
              <div>
                ${item.memoNo ? `<span class="text-[11px] font-bold bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded">মেমো #${item.memoNo}</span>` : ''}
                ${item.emergency ? `<span class="text-[11px] font-extrabold bg-rose-600 text-white px-2 py-0.5 rounded ml-1 animate-pulse">🚨 এমার্জেন্সি${item.emergencyType ? ' — ' + safeText(item.emergencyType) : ''}</span>` : ''}
                ${item.emergency && item.deliveryDate ? `<span class="text-[11px] font-bold bg-rose-100 text-rose-800 px-2 py-0.5 rounded ml-1">ডেলিভারি: ${safeText(item.deliveryDate)}</span>` : ''}
                <h4 class="font-bold text-slate-800 mt-1">${item.name} — ${item.garment || 'পোশাক'} ${item.itemIndex ? '(আইটেম '+item.itemIndex+')' : ''}</h4>
                <p class="text-xs text-slate-500">📞 ${item.phone || '-'} • কারিগর: ${item.tailor || '-'}</p>
                ${item.address ? `<p class="text-xs text-slate-600">📍 ${item.address}</p>` : ''}
                ${matchedPhone ? `<p class="text-[11px] text-emerald-700 font-bold">কারিগরের WhatsApp: ${matchedPhone}</p>` : ''}
              </div>
            </div>
            <div class="rounded-lg border bg-white p-3 space-y-2">
              <div class="flex flex-wrap items-center gap-2">${nltDetailsBtn('pm', item.id)}</div>
              <p class="text-xs font-bold text-slate-700">এই পোশাকের নিজস্ব মাপ</p>
              <div class="rounded-lg border-2 border-indigo-200 bg-indigo-50 p-3 space-y-2">
                <p class="text-xl font-extrabold text-indigo-950">📏 ${safeText(getKarigarMeasurementTitle(item))}</p>
                ${categoryBlocks || `<p class="text-sm text-slate-800 whitespace-pre-wrap">${safeText(item.measText || 'মাপ উল্লেখ করা হয়নি')}</p>`}
              </div>
              <div class="rounded-lg border-2 border-orange-200 bg-orange-50 p-3 space-y-1">
                <p class="text-sm font-extrabold text-orange-900">📝 বিবরণ / বিশেষ নির্দেশনা</p>
                <p class="text-sm text-slate-800 whitespace-pre-wrap">${safeText(item.extraNotes || 'বিশেষ কোনো বিবরণ নেই')}</p>
              </div>
              ${item.designNo ? `<p class="text-xs">ডিজাইন নম্বর: <b>${safeText(item.designNo)}</b></p>` : ''}
            </div>
            <div class="flex flex-wrap justify-between items-center gap-2 pt-2 border-t text-xs font-bold">
              <button type="button" onclick="shareMeasurementToKarigarWhatsApp('${item.id}')" class="bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 rounded-lg">${getRelatedKarigarItems(item).length > 1 ? `📦 সব (${getRelatedKarigarItems(item).length}টি) কার্ড + WhatsApp` : '🖼️ কারিগরকে ইমেজ + WhatsApp'}</button>
              <div class="flex gap-2">
                <button type="button" onclick="editPhotoMeasurement('${item.id}')" class="text-indigo-700 hover:underline">এডিট</button>
                <button type="button" onclick="deletePhotoMeasurement('${item.id}')" class="text-rose-600 hover:underline">ডিলিট</button>
              </div>
            </div>
          </div>`;
      }).join('') : `<p class="text-slate-400 col-span-full text-center py-6">কোনো রেকর্ড পাওয়া যায়নি।</p>`;
    }

    // Home Delivery Management (Full Memo Details + Sample & Catalog Photos + Boy Dispatch + Accept/Cancel)
    function updateHomeDeliveryNotifications() {
      const pendingCount = homeDeliveries.filter(d => d.status === 'Pending Request' || d.status === 'Pending').length;
      const sideBadge = document.getElementById('sidebar-hd-badge');
      const mobBadge = document.getElementById('mobile-hd-badge');
      const botBadge = document.getElementById('bottom-hd-badge');
      const headBtn = document.getElementById('header-hd-notif-btn');
      const headCount = document.getElementById('header-hd-count');
      const sumEl = document.getElementById('hd-pending-summary');
      const reqBadge = document.getElementById('hd-request-badge-count');

      if (sumEl) sumEl.innerText = `পেন্ডিং রিকোয়েস্ট: ${pendingCount}`;
      if (headCount) headCount.innerText = pendingCount;
      if (reqBadge) reqBadge.innerText = `মোট রিকোয়েস্ট: ${homeDeliveries.length} (পেন্ডিং: ${pendingCount})`;

      [sideBadge, mobBadge, botBadge].forEach(b => {
        if (!b) return;
        if (pendingCount > 0) {
          b.innerText = pendingCount;
          b.classList.remove('hidden');
        } else {
          b.classList.add('hidden');
        }
      });

      if (headBtn) {
        if (pendingCount > 0) headBtn.classList.remove('hidden');
        else headBtn.classList.add('hidden');
      }
    }

    function getOrderPieceCount(order, delivery = {}) {
      const items = Array.isArray(order?.items) ? order.items : null;
      if (items && items.length) return items.reduce((sum, item) => {
        const qty = Number(item?.quantity ?? item?.qty ?? item?.pieces ?? item?.pieceCount ?? 1);
        return sum + (Number.isFinite(qty) && qty > 0 ? qty : 1);
      }, 0);
      const stored = Number(delivery?.pieceCount ?? delivery?.deliveryPieceCount);
      return Number.isFinite(stored) && stored > 0 ? stored : 1;
    }

    function enrichHomeDeliveryWithOrder(d) {
      const orders = window.__erpSavedOrders || [];
      const matched = orders.find(o =>
        (d.orderId && String(o.id) === String(d.orderId)) ||
        (normalizePhoneKey(o.custPhone) === normalizePhoneKey(d.phone) &&
          String(o.memoNo || '') === String(d.memoNo || ''))
      );
      const extracted = matched ? extractOrderPhotosAndDetails(matched) : { photos: [], itemsText: '' };
      const storedPhotos = Array.isArray(d.memoPhotos) ? d.memoPhotos : [];
      const normalizedStoredPhotos = storedPhotos.map((p, i) => {
        if (typeof p === 'string') return { src: p, label: `মেমো ছবি ${i + 1}` };
        return { ...p, src: p?.src || p?.url || p?.dataUrl || '' };
      }).filter(p => p.src);
      return {
        ...d,
        name: d.name || matched?.custName || '',
        phone: d.phone || matched?.custPhone || '',
        address: d.address || matched?.custAddress || '',
        memoNo: d.memoNo || matched?.memoNo || '',
        memoOtp: d.memoOtp || matched?.memoOtp || '',
        totalBill: d.totalBill ?? matched?.totalBill ?? 0,
        advance: d.advance ?? matched?.advance ?? 0,
        orderDueAmount: d.orderDueAmount ?? matched?.dueAmount ?? 0,
        dueAmount: d.dueAmount ?? matched?.dueAmount ?? 0,
        totalDueAmount: d.totalDueAmount ?? (Number(matched?.dueAmount || d.dueAmount) + Number(d.charge || 0)),
        deliveryDate: d.deliveryDate || matched?.deliveryDate || '',
        workStatus: matched ? (matched.delivered ? 'ডেলিভারি সম্পন্ন' : (matched.workStatus || 'কাজ চলছে (Processing)')) : (d.workStatus || ''),
        itemsText: d.itemsText || extracted.itemsText,
        deliveryPieceCount: d.deliveryPieceCount || (matched ? getOrderPieceCount(matched, d) : (Number(d.pieceCount) || 1)),
        memoPhotos: normalizedStoredPhotos.length ? normalizedStoredPhotos : extracted.photos
      };
    }

    function buildOutForDeliveryMessage(delivery) {
      const amount = Number(delivery.totalDueAmount ?? delivery.dueAmount) || 0;
      return `*${erpConfig.shopName || 'নিউ নমিতা লেডিস টেলার'}*\n` +
        `প্রিয় ${delivery.name || 'কাস্টমার'}, আপনার অর্ডারটি *Out for Delivery*।\n` +
        `মেমো/অর্ডার আইডি: *#${delivery.memoNo || delivery.orderId || '-'}*\n` +
        `ডেলিভারি বয়: *${delivery.deliveryBoy || '-'}*\n` +
        `${delivery.memoOtp ? `ডেলিভারি OTP: *${delivery.memoOtp}*\n` : ''}` +
        `ঠিকানা: ${delivery.address || '-'}\n` +
        `পণ্যের বকেয়া: ₹${Number(delivery.orderDueAmount) || 0}\n` +
        `ডেলিভারি চার্জ: ₹${Number(delivery.charge) || 0}\n` +
        `মোট সংগ্রহযোগ্য: *₹${amount.toFixed(2)}*\n` +
        `ধন্যবাদ।`;
    }

    function makeWhatsAppUrl(phoneRaw, message) {
      const phone = waRecipient(phoneRaw);
      return phone
        ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
        : `https://wa.me/?text=${encodeURIComponent(message)}`;
    }

    function buildDeliveryAcceptedMessage(delivery) {
      return `*${erpConfig.shopName || 'নিউ নমিতা লেডিস টেলার'}*\n` +
        `প্রিয় ${delivery.name || 'কাস্টমার'}, আপনার হোম ডেলিভারি রিকোয়েস্টটি *Accept* করা হয়েছে। ✅\n` +
        `মেমো/অর্ডার আইডি: *#${delivery.memoNo || delivery.orderId || '-'}*\n` +
        `আপনার অর্ডার প্রস্তুত হলে ডেলিভারি বয় ও Out for Delivery-এর তথ্য আলাদা মেসেজে জানানো হবে।\n` +
        `ধন্যবাদ।`;
    }

    async function acceptHomeDeliveryRequest(id) {
      const originalRec = homeDeliveries.find(d => d.id === id);
      if (!originalRec) return alert('হোম ডেলিভারি রেকর্ড পাওয়া যায়নি।');
      if (originalRec.status === 'Accepted') return alert('এই রিকোয়েস্টটি আগেই Accept করা হয়েছে। এখন ডেলিভারি বয় সিলেক্ট করে পাঠান।');

      const waWindow = waIsOn() ? null : window.open('about:blank', '_blank');
      const updatedRec = {
        ...originalRec,
        status: 'Accepted',
        dispatchStatus: 'Accepted',
        deliveryBoy: '',
        dispatchedAtIso: '',
        acceptedAtIso: new Date().toISOString(),
        updatedAtIso: new Date().toISOString()
      };

      homeDeliveries = homeDeliveries.map(d => d.id === id ? updatedRec : d);
      saveHomeDelLocal();
      try {
        if (typeof window.__syncHomeDeliveryToFirebase !== 'function') throw new Error('Firebase sync function unavailable');
        await window.__syncHomeDeliveryToFirebase(updatedRec);
        updateHomeDeliveryNotifications();
        renderHomeDeliveries();
        const message = buildDeliveryAcceptedMessage(updatedRec);
        if (waWindow && !waWindow.closed) waWindow.location.href = makeWhatsAppUrl(updatedRec.phone, message);
        else openWhatsAppDirect(updatedRec.phone, message);
        alert('✅ কাস্টমারের রিকোয়েস্ট Accept হয়েছে। এখন ডেলিভারি বয় সিলেক্ট করে “ডেলিভারি বয় পাঠান” চাপুন।');
      } catch (err) {
        if (waWindow && !waWindow.closed) waWindow.close();
        console.error(err);
        homeDeliveries = homeDeliveries.map(d => d.id === id ? originalRec : d);
        saveHomeDelLocal();
        updateHomeDeliveryNotifications();
        renderHomeDeliveries();
        alert('❌ Accept/ডাটাবেস আপডেট হয়নি। Firebase Rules ও ইন্টারনেট পরীক্ষা করুন।');
      }
    }

    async function dispatchHomeDeliveryRequest(id) {
      const boySel = document.getElementById(`hd-boy-${id}`);
      const deliveryBoy = boySel ? boySel.value : '';
      if (!deliveryBoy) return alert('⚠️ অনুগ্রহ করে ডেলিভারি বয় সিলেক্ট করুন।');
      const originalRec = homeDeliveries.find(d => d.id === id);
      if (!originalRec || originalRec.status !== 'Accepted') return alert('আগে হোম ডেলিভারি রিকোয়েস্ট Accept করুন।');
      if (originalRec.dispatchStatus === 'Out for Delivery') return alert('এই অর্ডারটি আগেই ডেলিভারির জন্য পাঠানো হয়েছে।');

      const waWindow = waIsOn() ? null : window.open('about:blank', '_blank');
      const updatedRec = {
        ...originalRec,
        deliveryBoy,
        status: 'Accepted',
        dispatchStatus: 'Out for Delivery',
        dispatchedAtIso: new Date().toISOString(),
        updatedAtIso: new Date().toISOString()
      };
      homeDeliveries = homeDeliveries.map(d => d.id === id ? updatedRec : d);
      saveHomeDelLocal();
      try {
        if (typeof window.__syncHomeDeliveryToFirebase !== 'function') throw new Error('Firebase sync function unavailable');
        await window.__syncHomeDeliveryToFirebase(updatedRec);
        updateHomeDeliveryNotifications();
        renderHomeDeliveries();
        const message = buildOutForDeliveryMessage(updatedRec);
        if (waWindow && !waWindow.closed) waWindow.location.href = makeWhatsAppUrl(updatedRec.phone, message);
        else openWhatsAppDirect(updatedRec.phone, message);
        alert(`🛵 ${deliveryBoy}-কে ডেলিভারি দেওয়া হয়েছে। ` + (waIsOn() ? 'কাস্টমারকে ব্যাকগ্রাউন্ডে মেসেজ পাঠানো হচ্ছে।' : 'মেসেজ প্রস্তুত—WhatsApp-এ Send চাপুন।'));
      } catch (err) {
        if (waWindow && !waWindow.closed) waWindow.close();
        console.error(err);
        homeDeliveries = homeDeliveries.map(d => d.id === id ? originalRec : d);
        saveHomeDelLocal();
        updateHomeDeliveryNotifications();
        renderHomeDeliveries();
        alert('❌ ডেলিভারি Dispatch/ডাটাবেস আপডেট হয়নি। Firebase Rules ও ইন্টারনেট পরীক্ষা করুন।');
      }
    }

    function cancelHomeDeliveryRequest(id) {
      if (!confirm('এই হোম ডেলিভারি রিকোয়েস্টটি ক্যানসেল করতে চান?')) return;
      let updatedRec = null;
      homeDeliveries = homeDeliveries.map(d => {
        if (d.id !== id) return d;
        updatedRec = { ...d, status: 'Cancelled', updatedAtIso: new Date().toISOString() };
        return updatedRec;
      });
      saveHomeDelLocal();
      if (updatedRec && typeof window.__syncHomeDeliveryToFirebase === 'function') {
        window.__syncHomeDeliveryToFirebase(updatedRec);
      }
      updateHomeDeliveryNotifications();
      renderHomeDeliveries();
      alert('❌ হোম ডেলিভারি রিকোয়েস্ট Cancel করা হয়েছে এবং কাস্টমার স্ট্যাটাসে আপডেট হয়েছে।');
    }

    async function deleteHomeDeliveryRecord(id) {
      if (!confirm('এই হোম ডেলিভারি রেকর্ডটি ডিলিট করতে চান?')) return;
      const previousRows = homeDeliveries.slice();
      try {
        if (typeof window.__deleteHomeDeliveryFromFirebase !== 'function') {
          throw new Error('Firebase delete function unavailable');
        }
        // Remove from Firestore first. Do not show a false successful delete.
        await window.__deleteHomeDeliveryFromFirebase(id);
        homeDeliveries = homeDeliveries.filter(d => d.id !== id);
        saveHomeDelLocal();
        updateHomeDeliveryNotifications();
        renderHomeDeliveries();
      } catch (err) {
        console.error('Home delivery delete failed:', err);
        homeDeliveries = previousRows;
        saveHomeDelLocal();
        updateHomeDeliveryNotifications();
        renderHomeDeliveries();
        alert('❌ Firebase থেকে রেকর্ড ডিলিট হয়নি। ইন্টারনেট ও Firestore Rules পরীক্ষা করুন।');
      }
    }

    function shareHomeDeliveryWhatsApp(id) {
      const raw = homeDeliveries.find(x => x.id === id);
      if (!raw || typeof window.__openWhatsAppDirect !== 'function') return;
      const d = enrichHomeDeliveryWithOrder(raw);
      const msg = `*${erpConfig.shopName} — হোম ডেলিভারি*\n` +
        `${d.memoNo ? `মেমো নং: *#${d.memoNo}*${d.memoOtp ? ' (OTP: ' + d.memoOtp + ')' : ''}\n` : ''}` +
        `কাস্টমার: *${d.name}* (${d.phone || '-'})\n` +
        `ঠিকানা: ${d.address}\n` +
        `${d.itemsText ? `আইটেম: ${d.itemsText}\n` : ''}` +
        `বকেয়া: ₹${d.dueAmount || 0} • ডেলিভারি চার্জ: ₹${d.charge}\n` +
        `স্ট্যাটাস: *${d.status}*${d.deliveryBoy ? '\nডেলিভারি বয়: *' + d.deliveryBoy + '*' : ''}`;
      window.__openWhatsAppDirect(d.phone || '', msg);
    }

    function renderHomeDeliveries() {
      const box = document.getElementById('home-delivery-list');
      if (!box) return;

      try {
        if (typeof window.renderDeliveryCashSettlement === 'function') window.renderDeliveryCashSettlement();
      } catch (err) {
        console.error('Delivery cash settlement render failed:', err);
      }

      const safe = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
      }[ch]));

      const trackingBox = document.getElementById('delivery-boy-tracking');
      if (trackingBox) {
        try {
          const allMembers = [...(portalMembers || []), ...(window.__erpFirebaseMembers || [])];
          const uniqueBoys = new Map();
          allMembers.filter(m => m && m.role === 'ডেলিভারি বয়' && m.active !== false)
            .forEach(m => uniqueBoys.set(normalizePhoneKey(m.phone) || m.id, m));
          trackingBox.innerHTML = Array.from(uniqueBoys.values()).map(b => {
            const matchesBoy = d => {
              const assignedText = [d.deliveryBoy, d.completedBy, d.deliveryBoyPhone, d.completedByPhone].filter(Boolean).join(' ').toLowerCase();
              const digits = assignedText.replace(/\D/g, '');
              const phone = String(b.phone || '').replace(/\D/g, '').slice(-10);
              const name = String(b.name || '').trim().toLowerCase();
              return !!((phone && (digits.includes(phone) || digits.slice(-10) === phone)) || (name && assignedText.includes(name)));
            };
            const boyRows = homeDeliveries.filter(d => d && matchesBoy(d) && !['cancelled','canceled','রিকোয়েস্ট বাতিল'].includes(String(d.status || '').toLowerCase()));
            const assignedTotal = boyRows.length;
            const assigned = boyRows.filter(d => !['Completed','completed'].includes(String(d.status || '')));
            const completed = boyRows.filter(d => ['Completed','completed'].includes(String(d.status || '')));
            const cash = completed.reduce((sum, d) => sum + (Number(d.cashCollected) || 0), 0);
            const pendingCash = assigned.reduce((sum, d) => sum + (Number(d.totalDueAmount ?? d.dueAmount) || 0), 0);
            return `<div class="p-3 rounded-xl border bg-indigo-50"><b>${safe(b.name)}</b><p class="text-xs text-slate-600">${safe(b.phone)}</p><p class="text-sm mt-1">মোট বরাদ্দ ডেলিভারি: <b class="text-indigo-800">${assignedTotal}টি</b></p><p class="text-sm">চলমান অর্ডার: <b>${assigned.length}</b> • সম্পন্ন: <b>${completed.length}</b></p><p class="text-sm">জমা নেওয়া ক্যাশ: <b>₹${cash}</b></p><p class="text-sm text-rose-700">এখনও সংগ্রহযোগ্য: <b>₹${pendingCash}</b></p></div>`;
          }).join('') || '<p class="text-xs text-slate-500">ডেলিভারি বয় অ্যাকাউন্ট তৈরি করলে ট্র্যাকিং এখানে দেখা যাবে।</p>';
        } catch (err) {
          console.error('Delivery boy tracking render failed:', err);
          trackingBox.innerHTML = '<p class="text-xs text-rose-600">ডেলিভারি বয় ট্র্যাকিং লোড করা যায়নি। কনসোল পরীক্ষা করুন।</p>';
        }
      }

      try { renderDeliveryBoyPayments(); } catch (err) { console.error('Delivery boy payment render failed:', err); }
      const allMembers = [...(portalMembers || [])];
      (window.__erpFirebaseMembers || []).forEach(fm => {
        if (!allMembers.some(m => m.id === fm.id || normalizePhoneKey(m.phone) === normalizePhoneKey(fm.phone))) allMembers.push(fm);
      });
      const boys = allMembers.filter(m => m && m.role === 'ডেলিভারি বয়' && m.active !== false);
      const boyOptionsHtml = boys.length
        ? boys.map(b => `<option value="${safe(b.name)} (${safe(b.phone)})">${safe(b.name)} (${safe(b.phone)})</option>`).join('')
        : `<option value="">আগে স্টাফ কন্ট্রোল থেকে ডেলিভারি বয় তৈরি করুন</option>`;

      const allRows = Array.isArray(homeDeliveries) ? homeDeliveries : [];
      const selectedHistoryDate = document.getElementById('hd-history-date')?.value || '';
      const rows = selectedHistoryDate ? allRows.filter(d => {
        const rawDate = d.createdAtIso || d.requestedAt || d.createdDate || d.date || d.createdAt || d.deliveryDate || '';
        const dateValue = rawDate && typeof rawDate === 'object' && typeof rawDate.toDate === 'function'
          ? rawDate.toDate().toISOString().slice(0, 10)
          : String(rawDate).slice(0, 10);
        return dateValue === selectedHistoryDate || String(d.deliveryDate || '').slice(0, 10) === selectedHistoryDate;
      }) : allRows;
      if (!rows.length) {
        box.innerHTML = `<p class="text-slate-400 text-center py-6 border rounded-xl bg-slate-50">এই তারিখে কোনো হোম ডেলিভারি রেকর্ড পাওয়া যায়নি। তারিখ পরিবর্তন করুন অথবা “সব তারিখ দেখুন” চাপুন।</p>`;
        return;
      }

      try {
        box.innerHTML = rows.map(raw => {
          const d = enrichHomeDeliveryWithOrder(raw || {});
          const id = safe(d.id);
          const isPending = d.status === 'Pending Request' || d.status === 'Pending';
          const badgeStyle = (d.status === 'Accepted' || d.status === 'Completed' || d.status === 'Returned to Shop')
            ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
            : (d.status === 'Cancelled' || d.status === 'Return Pending' ? 'bg-rose-100 text-rose-800 border-rose-300' : 'bg-amber-100 text-amber-900 border-amber-300');

          const photos = Array.isArray(d.memoPhotos) ? d.memoPhotos.filter(p => p && p.src) : [];
          const photosHtml = photos.length
            ? `<div class="flex flex-wrap gap-2 pt-2">${photos.map((p, pIdx) => {
                const src = safe(p.src);
                const label = safe(p.label || `মেমো ছবি ${pIdx + 1}`);
                return `<figure class="space-y-1"><img loading="lazy" decoding="async" src="${src}" loading="lazy" onclick="openPhotoZoom(this.src, '${label.replace(/'/g, '&#39;')}')" alt="${label}" title="${label}" class="w-20 h-20 object-cover rounded-lg border-2 border-indigo-200 cursor-zoom-in"><figcaption class="text-[10px] text-slate-500">${label}</figcaption></figure>`;
              }).join('')}</div>`
            : `<p class="text-[11px] text-slate-400 pt-1">এই অর্ডারের সঙ্গে কোনো স্যাম্পল বা ক্যাটালগ ছবি পাওয়া যায়নি।</p>`;

          return `
            <div class="p-4 border rounded-xl bg-slate-50 space-y-3 ${isPending ? 'border-rose-300 bg-rose-50/40' : ''}">
              <div class="flex flex-wrap justify-between items-start gap-2">
                <div class="space-y-1 min-w-0">
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="font-bold text-slate-900 text-base">${safe(d.name || 'নাম পাওয়া যায়নি')}</span>
                    ${d.phone ? `<span class="text-xs font-semibold text-indigo-800">📞 ${safe(d.phone)}</span>` : ''}
                    ${d.memoNo ? `<span class="text-xs bg-indigo-900 text-white px-2 py-0.5 rounded font-bold">মেমো #${safe(d.memoNo)}</span>` : ''}
                    ${d.memoOtp ? `<span class="text-xs bg-amber-200 text-amber-950 px-2 py-0.5 rounded font-bold">OTP: ${safe(d.memoOtp)}</span>` : ''}
                    ${d.requestedByCustomer ? `<span class="text-xs bg-purple-100 text-purple-800 px-2 py-0.5 rounded font-bold">কাস্টমার রিকোয়েস্ট</span>` : ''}
                  </div>
                  <p class="text-xs text-slate-700">📍 ঠিকানা: <b>${safe(d.address || 'ঠিকানা দেওয়া হয়নি')}</b> • ডেলিভারি চার্জ: <b class="text-indigo-700">₹${Number(d.charge) || 0}</b></p>
                  <p class="text-xs text-slate-600">
                    বিল: <b>₹${Number(d.totalBill) || 0}</b> • অগ্রিম: <b>₹${Number(d.advance) || 0}</b> • পণ্যের বকেয়া: <b class="text-rose-600">₹${Number(d.orderDueAmount ?? d.dueAmount) || 0}</b> • ডেলিভারি চার্জ: <b class="text-indigo-700">₹${Number(d.charge) || 0}</b> • <span class="text-rose-800">মোট সংগ্রহযোগ্য: <b>₹${Number(d.totalDueAmount ?? d.dueAmount) || 0}</b></span>
                    ${d.deliveryDate ? ` • ডেলিভারি তারিখ: <b>${safe(d.deliveryDate)}</b>` : ''}
                  </p>
                  ${d.itemsText ? `<p class="text-xs text-indigo-950 font-semibold">👗 আইটেম: ${safe(d.itemsText)}</p>` : ''}
                  ${d.deliveryBoy ? `<p class="text-xs text-emerald-800 font-bold">🛵 নির্ধারিত ডেলিভারি বয়: ${safe(d.deliveryBoy)}</p>` : ''}
                  ${d.status === 'Completed' ? `<p class="text-xs text-emerald-800 font-bold">✅ ডেলিভারি সম্পন্ন • বয়ের সংগ্রহ: ₹${Number(d.cashCollected) || 0} • দোকানে জমা: ₹${Number(d.cashDepositedAmount) || 0} • জমা বাকি: ₹${Math.max(0,(Number(d.cashCollected)||0)-(d.cashDepositedAmount != null ? (Number(d.cashDepositedAmount)||0) : (d.settlementId ? (Number(d.cashCollected)||0) : 0)))} • ক্যাশ স্ট্যাটাস: ${Math.max(0,(Number(d.cashCollected)||0)-(d.cashDepositedAmount != null ? (Number(d.cashDepositedAmount)||0) : (d.settlementId ? (Number(d.cashCollected)||0) : 0))) <= 0.009 ? 'COMPLETED' : 'PENDING'} • ${safe(d.completedBy || '')}</p>` : ''}
                  ${photosHtml}
                </div>
                <span class="text-xs font-bold px-3 py-1 rounded-full border ${badgeStyle}">${safe(d.status || 'Pending')}</span>
              </div>
              <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t text-xs font-bold">
                <div class="flex flex-wrap items-center gap-2">
                  ${d.status !== 'Completed' && d.status !== 'Cancelled' ? `
                    ${d.status === 'Return Pending' ? `
                      <div class="w-full rounded-lg border border-rose-300 bg-rose-50 p-2 text-rose-800">⚠️ মাল দোকানে ফেরত আসার অপেক্ষায়। অন্য ডেলিভারি বয়কে দেওয়া যাবে না।<br><span class="text-xs">কারণ: ${safe(d.deliveryAttemptReason || 'উল্লেখ নেই')} • ${safe(d.deliveryAttemptBy || '')}</span></div>
                    ` : (d.status === 'Returned to Shop' ? `
                      <div class="text-emerald-800 text-xs font-bold">📦 দোকানে ফেরত: ${safe(String(d.returnedToShopAtIso || '').replace('T',' ').slice(0,16))} • ${safe(d.returnedToShopBy || '')}</div>
                      <button type="button" onclick="redispatchReturnedHomeDelivery('${id}')" class="bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-lg">🔁 আবার ডেলিভারি দিন</button>
                    ` : (d.status !== 'Accepted' ? `
                      <button type="button" onclick="acceptHomeDeliveryRequest('${id}')" class="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg">✅ শুধু রিকোয়েস্ট Accept করুন</button>
                    ` : (d.dispatchStatus === 'Out for Delivery' ? `
                      <span class="text-emerald-700 font-bold">🛵 Out for Delivery • ${safe(d.deliveryBoy || '')}</span>
                    ` : `
                      <select id="hd-boy-${id}" class="border rounded-lg px-2.5 py-1.5 text-xs bg-white">
                        ${d.deliveryBoy ? `<option value="${safe(d.deliveryBoy)}" selected>${safe(d.deliveryBoy)}</option>` : ''}
                        ${boyOptionsHtml}
                      </select>
                      <button type="button" onclick="dispatchHomeDeliveryRequest('${id}')" class="bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-lg">🛵 ডেলিভারি বয় পাঠান</button>
                    `)))}
                    <button type="button" onclick="cancelHomeDeliveryRequest('${id}')" class="bg-rose-600 hover:bg-rose-700 text-white px-3 py-1.5 rounded-lg">✖ Cancel</button>
                  ` : `<span class="text-emerald-700 font-bold">${d.status === 'Completed' ? 'ডেলিভারি সম্পন্ন' : 'রিকোয়েস্ট বাতিল'}</span>`}
                </div>
                <div class="flex gap-2">
                  <button type="button" onclick="shareHomeDeliveryWhatsApp('${id}')" class="text-emerald-700 hover:underline">WhatsApp</button>
                  <button type="button" onclick="deleteHomeDeliveryRecord('${id}')" class="text-rose-600 hover:underline">ডিলিট</button>
                </div>
              </div>
            </div>`;
        }).join('');
      } catch (err) {
        console.error('Home delivery card rendering failed:', err);
        box.innerHTML = `<div class="p-4 rounded-xl border border-rose-300 bg-rose-50 text-rose-800"><b>হোম ডেলিভারি কার্ড রেন্ডার করা যায়নি।</b><p class="text-xs mt-1">${safe(err?.message || err)}</p><button type="button" onclick="renderHomeDeliveries()" class="mt-2 bg-rose-700 text-white px-3 py-1.5 rounded-lg">আবার লোড করুন</button></div>`;
      }
    }

    // Customer Date-wise Due Log
    function recordCustomerDuePaymentLog(orderId, custName, paidAmt, remainingDue) {
      const dNow = new Date().toISOString().slice(0, 10);
      if (!customerDueLogs[orderId]) customerDueLogs[orderId] = [];
      customerDueLogs[orderId].unshift({
        date: dNow,
        custName,
        paidAmt: Number(paidAmt) || 0,
        remainingDue: Number(remainingDue) || 0
      });
      localStorage.setItem('nlt_cust_due_logs_v7', JSON.stringify(customerDueLogs));
    }

    function renderCustomerDueHistory() {
      const box = document.getElementById('customer-due-date-log');
      if (!box) return;
      const selectedKey = document.getElementById('due-customer-select')?.value || '';
      const orders = (window.__erpSavedOrders || []).filter(o => (normalizePhoneKey(o.custPhone) || `name:${String(o.custName||'').toLowerCase()}`) === selectedKey);
      if (!orders.length) {
        box.innerHTML = '<p class="text-slate-400">এই কাস্টমারের কোনো বকেয়া অর্ডার নেই।</p>';
        return;
      }
      const totalDue = orders.reduce((sum,o)=>sum+(Number(o.dueAmount)||0),0);
      const orderRows = orders.map(o => `<div class="p-2 rounded-lg bg-white border flex flex-wrap justify-between gap-2"><span>মেমো #${o.memoNo || '-'} • ${o.deliveryDate || ''}</span><b>বাকি ₹${Number(o.dueAmount)||0}</b></div>`).join('');
      const logs = orders.flatMap(o => (customerDueLogs[o.id] || []).map(l => ({...l, memoNo:o.memoNo})));
      const logRows = logs.sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))).map(l =>
        `<div class="p-2 rounded-lg bg-white border flex justify-between"><span>📅 ${l.date} • মেমো #${l.memoNo || '-'} • জমা ₹${l.paidAmt}</span><b>বাকি ₹${l.remainingDue}</b></div>`
      ).join('');
      box.innerHTML = `<div class="p-3 rounded-lg bg-amber-100 border border-amber-200 font-bold">এই কাস্টমারের সর্বমোট বকেয়া: ₹${totalDue}</div><div class="space-y-1">${orderRows}</div><h5 class="font-bold pt-2">পেমেন্ট হিস্টরি</h5>${logRows || '<p class="text-slate-400">পেমেন্ট হিস্টরি নেই।</p>'}`;
    }

    // Reports & Net Profit Calculation — ডেস্কটপ ও মোবাইল দুটোই এই একটিই ফাংশন ও nltComputeNetProfit() ব্যবহার করে
    function recalculateAllReports() {
      const r = nltComputeNetProfit(window.__erpSavedOrders, karigarRecords, supplierRecords);
      const ls = nltLedgerSync;
      const ordersLoading = window.__erpOrdersLoading !== false && !ls.timedOut;
      const ledgerLoading = ls.karigar.state === 'loading' || ls.supplier.state === 'loading';
      const PEND = '⏳ লোড হচ্ছে…';
      const setText = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
      };
      const money = (v, pending) => pending ? PEND : `₹ ${v}`;

      setText('rep-total-bill', money(r.totalBill, ordersLoading));
      setText('rep-total-collected', money(r.collection, ordersLoading));
      setText('rep-customer-due', money(r.customerDue, ordersLoading));
      setText('rep-karigar-cost', money(r.tailorExpense, ledgerLoading));
      setText('rep-supplier-cost', money(r.rawMaterialExpense, ledgerLoading));
      setText('rep-net-profit', money(r.netProfit, ordersLoading || ledgerLoading));
      setText('rep-formula-col', ordersLoading ? '…' : r.collection);
      setText('rep-formula-kar', ledgerLoading ? '…' : r.tailorExpense);
      setText('rep-formula-sup', ledgerLoading ? '…' : r.rawMaterialExpense);
      try { nltUpdateSyncBar(); } catch (_) {}
    }

    function getOrderDateIso(order) {
      if (order.createdAt && typeof order.createdAt.toDate === 'function') {
        return order.createdAt.toDate().toISOString().slice(0, 10);
      }
      if (order.deliveryDate) return String(order.deliveryDate).slice(0, 10);
      return todayIso;
    }

    function renderDateWiseHistory() {
      const listBox = document.getElementById('rep-history-list');
      if (!listBox) return;

      const fromDate = document.getElementById('rep-date-from')?.value || '';
      const toDate = document.getElementById('rep-date-to')?.value || '';
      const typeFilter = document.getElementById('rep-type-filter')?.value || 'all';
      const keyword = (document.getElementById('rep-keyword-search')?.value || '').trim().toLowerCase();

      const entries = [];
      const orders = window.__erpSavedOrders || [];

      if (typeFilter === 'all' || typeFilter === 'order') {
        orders.forEach(o => {
          entries.push({
            id: o.id,
            kind: 'order',
            kindLabel: 'অর্ডার',
            date: getOrderDateIso(o),
            title: `মেমো #${o.memoNo || '-'} • ${o.custName} (${o.custPhone || ''})`,
            detail: `বিল: ₹${o.totalBill} | জমা: ₹${o.advance} | বাকি: ₹${o.dueAmount} | ডেলিভারি: ${o.deliveryDate || '-'}`
          });
        });
      }

      if (typeFilter === 'all' || typeFilter === 'karigar') {
        karigarRecords.forEach(k => {
          entries.push({
            id: k.id,
            kind: 'karigar',
            kindLabel: 'কারিগর',
            date: k.date || todayIso,
            title: `কারিগর: ${k.name} (${k.phone || ''})`,
            detail: `বিবরণ: ${k.work || '-'} | মোট জমা: ₹${k.paid || 0} | মোট বকেয়া: ₹${k.due || 0}`
          });
        });
      }

      if (typeFilter === 'all' || typeFilter === 'supplier') {
        supplierRecords.forEach(s => {
          entries.push({
            id: s.id,
            kind: 'supplier',
            kindLabel: 'সাপ্লায়ার',
            date: s.date || todayIso,
            title: `সাপ্লায়ার: ${s.name} (${s.phone || ''})`,
            detail: `কাঁচামাল: ${s.items || '-'} | মোট জমা: ₹${s.paid || 0} | মোট বকেয়া: ₹${s.due || 0}`
          });
        });
      }

      const filtered = entries.filter(item => {
        if (fromDate && item.date < fromDate) return false;
        if (toDate && item.date > toDate) return false;
        if (keyword && !(item.title + ' ' + item.detail + ' ' + item.date).toLowerCase().includes(keyword)) return false;
        return true;
      }).sort((a, b) => (b.date || '').localeCompare(a.date || ''));

      const countEl = document.getElementById('rep-history-count');
      if (countEl) countEl.innerText = `${filtered.length} টি রেকর্ড`;

      if (!filtered.length) {
        listBox.innerHTML = `<p class="text-slate-400 text-center py-6 border rounded-xl">এই তারিখ বা ফিল্টারে কোনো হিস্টরি পাওয়া যায়নি।</p>`;
        return;
      }

      listBox.innerHTML = filtered.map(item => {
        const badgeColor = item.kind === 'order'
          ? 'bg-indigo-100 text-indigo-800'
          : (item.kind === 'karigar' ? 'bg-amber-100 text-amber-900' : 'bg-purple-100 text-purple-800');

        const editCall = item.kind === 'order'
          ? `window.editOrderCustomer && window.editOrderCustomer('${item.id}')`
          : (item.kind === 'karigar' ? `editKarigarRecord('${item.id}')` : `editSupplierRecord('${item.id}')`);

        const delCall = item.kind === 'order'
          ? `window.deleteOrderDoc && window.deleteOrderDoc('${item.id}')`
          : (item.kind === 'karigar' ? `deleteKarigarRecord('${item.id}')` : `deleteSupplierRecord('${item.id}')`);

        return `
          <div class="p-3.5 rounded-xl border bg-slate-50 flex flex-wrap justify-between items-center gap-3">
            <div class="min-w-0">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="text-xs font-bold px-2 py-0.5 rounded ${badgeColor}">${item.kindLabel}</span>
                <span class="text-xs font-bold text-slate-500">📅 ${item.date}</span>
                <span class="font-bold text-slate-900">${item.title}</span>
              </div>
              <p class="text-xs text-slate-600 mt-1">${item.detail}</p>
            </div>
            <div class="flex gap-3 text-xs font-bold shrink-0">
              <button type="button" onclick="${editCall}" class="bg-indigo-100 text-indigo-800 px-3 py-1.5 rounded-lg">এডিট</button>
              <button type="button" onclick="${delCall}" class="bg-rose-100 text-rose-800 px-3 py-1.5 rounded-lg">ডিলিট</button>
            </div>
          </div>
        `;
      }).join('');
    }

    function resetReportFilters() {
      document.getElementById('rep-date-from').value = '';
      document.getElementById('rep-date-to').value = '';
      document.getElementById('rep-type-filter').value = 'all';
      document.getElementById('rep-keyword-search').value = '';
      renderDateWiseHistory();
    }

    function applyShopConfigUI() {
      document.getElementById('sidebar-shop-name').innerText = erpConfig.shopName;
      document.getElementById('sidebar-shop-phone').innerText = `📞 ফোন: ${erpConfig.shopPhone || 'নির্ধারিত নয়'}`;
      document.getElementById('sidebar-shop-addr').innerText = erpConfig.shopAddress;
      document.getElementById('header-shop-meta').innerText = `${erpConfig.shopName} • 📞 ${erpConfig.shopPhone || 'নির্ধারিত নয়'}`;

      document.getElementById('cfg-shop-name').value = erpConfig.shopName;
      document.getElementById('cfg-shop-phone').value = erpConfig.shopPhone || '';
      document.getElementById('cfg-shop-address').value = erpConfig.shopAddress;
      document.getElementById('cfg-home-delivery-charge').value = erpConfig.homeDeliveryCharge ?? 50;
      document.getElementById('cfg-shop-terms').value = erpConfig.shopTerms || DEFAULT_TERMS;
      document.getElementById('cfg-admin-phone').value = erpConfig.adminPhone || '';
      const resetPhoneLabel = document.getElementById('admin-reset-phone-label');
      if (resetPhoneLabel) resetPhoneLabel.innerText = erpConfig.adminPhone ? `OTP যাবে: ${erpConfig.adminPhone}` : 'প্রথমে Settings-এ Admin ফোন নম্বর সংরক্ষণ করুন।';
      waFillSettingsForm();
    }

    async function saveErpSettings() {
      const updatedConfig = {
        shopName: document.getElementById('cfg-shop-name').value.trim() || 'নিউ নমিতা লেডিস টেলার',
        shopPhone: document.getElementById('cfg-shop-phone').value.trim(),
        shopAddress: document.getElementById('cfg-shop-address').value.trim() || 'বাগডহর মোড়, জিয়াগঞ্জ, মুর্শিদাবাদ',
        homeDeliveryCharge: Number(document.getElementById('cfg-home-delivery-charge').value) || 0,
        shopTerms: document.getElementById('cfg-shop-terms').value.trim() || DEFAULT_TERMS,
        adminPhone: document.getElementById('cfg-admin-phone').value.trim()
      };

      try {
        if (window.__erpConfigReady !== true || typeof window.__saveErpConfigToFirebase !== 'function') {
          throw new Error('Firebase সেটিংস সংযোগ এখনও প্রস্তুত হয়নি। ইন্টারনেট পরীক্ষা করে আবার চেষ্টা করুন।');
        }
        // Save to the shared Firestore document first; only then confirm success.
        await window.__saveErpConfigToFirebase(updatedConfig);
        erpConfig = { ...erpConfig, ...updatedConfig };
        localStorage.setItem('nlt_erp_cfg_v7', JSON.stringify(erpConfig));
        applyShopConfigUI();
        alert('✅ পাসওয়ার্ড ও হোম ডেলিভারি চার্জসহ সব সেটিংস Firebase-এ সেভ হয়েছে। এখন সব ডিভাইসে একই সেটিংস কার্যকর হবে।');
      } catch (err) {
        console.error('ERP settings cloud save failed:', err);
        alert('❌ সেটিংস Firebase-এ সেভ হয়নি: ' + (err?.message || 'অজানা সমস্যা') + '\nFirestore Rules ও ইন্টারনেট সংযোগ পরীক্ষা করুন।');
      }
    }

    document.addEventListener('DOMContentLoaded', () => {
      initScreens();
      lockOrderTimestamp();
      updateClock();
      setInterval(updateClock, 1000);
      renderPortalMembers();
      renderKarigarLedger();
      renderSupplierLedger();
      renderPhotoMeasurements();
      renderHomeDeliveries();
      updateHomeDeliveryNotifications();
      updateUpcoming7DaysBadge();
      recalculateAllReports();
      renderDateWiseHistory();
    });

/* =====================================================================
   WhatsApp অটোমেশন (QR-ভিত্তিক গেটওয়ে: Green-API / UltraMsg) — Meta API নয়
   সেটিংস বদলান: অ্যাপে ⚙️ সেটিংস → "WhatsApp অটোমেশন"
   টেমপ্লেট বদলান: নিচের দুটি লেখা, অথবা সেটিংসের টেমপ্লেট বক্স
   ===================================================================== */
const WA_DEFAULT_MEMO_TEMPLATE = `🧾 *মেমো / বিল কপি*
দোকান/প্রতিষ্ঠান: {SHOP_NAME}
দোকানের ঠিকানা: {SHOP_ADDRESS}
দোকানের ফোন: {SHOP_PHONE}
মেমো নং: {MEMO_NO}
মেমো OTP: {MEMO_OTP}
তারিখ: {DATE}
কাস্টমার: {CUSTOMER_NAME} ({PHONE})
কাস্টমারের ঠিকানা: {ADDRESS}
ডেলিভারি তারিখ: {DELIVERY_DATE}
স্ট্যাটাস: {STATUS}

বিবরণ / আইটেম:
{ITEMS_LIST}

মোট টাকা: ₹{TOTAL_AMOUNT}
অগ্রিম / জমা: ₹{PAID_AMOUNT}
বাকি টাকা: ₹{DUE_AMOUNT}

🔗 স্ট্যাটাস ও হোম ডেলিভারি লিংক: {STATUS_LINK}

শর্তাবলী: {TERMS}

ধন্যবাদান্তে,
{SHOP_NAME}`;

const WA_DEFAULT_DELIVERY_TEMPLATE = `🛵 *নতুন হোম ডেলিভারি রিকোয়েস্ট*
কাস্টমার: {CUSTOMER_NAME} ({PHONE})
ঠিকানা: {ADDRESS}
মেমো নং: {MEMO_NO} | OTP: {MEMO_OTP}
ডেলিভারি তারিখ: {DELIVERY_DATE}

বিবরণ / আইটেম:
{ITEMS_LIST}

মোট বিল: ₹{TOTAL_AMOUNT}
অগ্রিম / জমা: ₹{PAID_AMOUNT}
অর্ডারের বাকি: ₹{ORDER_DUE}
ডেলিভারি চার্জ: ₹{DELIVERY_CHARGE}
আদায় করতে হবে: ₹{DUE_AMOUNT}

রিকোয়েস্টের সময়: {DATE}`;

// ভারতের ১০ সংখ্যার নম্বরের আগে 91 যোগ হয়
function waRecipient(raw) {
  return waNormalizePhone(String(raw || '').split(/[,\/|;&]/)[0]);
}

function waNormalizePhone(raw) {
  let d = String(raw || '').replace(/[০-৯]/g, c => '০১২৩৪৫৬৭৮৯'.indexOf(c)).replace(/\D/g, '').replace(/^0+/, '');
  if (d.length === 10) d = '91' + d;
  return d.length >= 11 ? d : '';
}

function waFillTemplate(template, values) {
  return String(template).replace(/\{([A-Z_]+)\}/g, (m, key) =>
    Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : m);
}

function waBuildMemoMessage(order) {
  const items = (order.items || []).map((i, n) =>
    `${n + 1}. ${i.garment}${i.designNo ? ` (${i.designNo})` : ''}${i.picoChecked ? ` [পিকো ₹${i.picoPrice}]` : ''}${i.interlockChecked ? ` [ইন্টারলক ₹${i.interlockPrice}]` : ''} — ₹${i.price}${i.samplePhoto ? ' [স্যাম্পল ছবি যুক্ত]' : ''}`).join('\n');
  return waFillTemplate(erpConfig.waMemoTemplate || WA_DEFAULT_MEMO_TEMPLATE, {
    SHOP_NAME: erpConfig.shopName || '', SHOP_ADDRESS: erpConfig.shopAddress || '—',
    SHOP_PHONE: erpConfig.shopPhone || '—', TERMS: erpConfig.shopTerms || DEFAULT_TERMS,
    MEMO_NO: order.memoNo || '-', MEMO_OTP: order.memoOtp || '-',
    DATE: new Date().toLocaleDateString('en-IN'),
    CUSTOMER_NAME: order.custName || '', PHONE: order.custPhone || '',
    ADDRESS: order.custAddress || '—', DELIVERY_DATE: order.deliveryDate || '—',
    STATUS: order.workStatus || 'কাজ চলছে', ITEMS_LIST: items,
    TOTAL_AMOUNT: order.totalBill || 0, PAID_AMOUNT: order.advance || 0, DUE_AMOUNT: order.dueAmount || 0,
    STATUS_LINK: typeof window.__getCustomerStatusLink === 'function' ? window.__getCustomerStatusLink(order) : ''
  });
}

function waBuildDeliveryMessage(d) {
  const items = Array.isArray(d.itemsText) ? d.itemsText.join('\n') : (d.itemsText || '—');
  return waFillTemplate(erpConfig.waDeliveryTemplate || WA_DEFAULT_DELIVERY_TEMPLATE, {
    SHOP_NAME: erpConfig.shopName || '', CUSTOMER_NAME: d.name || '', PHONE: d.phone || '',
    ADDRESS: d.address || '—', MEMO_NO: d.memoNo || '-', MEMO_OTP: d.memoOtp || '-',
    DELIVERY_DATE: d.deliveryDate || '—', ITEMS_LIST: items,
    TOTAL_AMOUNT: d.totalBill || 0, PAID_AMOUNT: d.advance || 0, ORDER_DUE: d.orderDueAmount || 0,
    DELIVERY_CHARGE: d.charge || 0, DUE_AMOUNT: d.totalDueAmount || 0,
    DATE: new Date().toLocaleString('en-IN')
  });
}

function waGatewayUrl(cfg, action) {
  const id = encodeURIComponent(cfg.waInstanceId || ''), token = encodeURIComponent(cfg.waApiToken || '');
  if (cfg.waGateway === 'ultramsg') {
    const inst = id.startsWith('instance') ? id : 'instance' + id;
    const path = { send: 'messages/chat', status: 'instance/status', qr: 'instance/qr' }[action];
    return `https://api.ultramsg.com/${inst}/${path}${action === 'send' ? '' : `?token=${token}`}`;
  }
  const base = (cfg.waApiUrl || 'https://api.green-api.com').replace(/\/+$/, '');
  const method = { send: 'sendMessage', status: 'getStateInstance', qr: 'qr' }[action];
  return `${base}/waInstance${id}/${method}/${token}`;
}

// ব্যাকগ্রাউন্ডে মেসেজ পাঠায়; কোনো ট্যাব বা WhatsApp পেজ খোলে না
async function waGatewaySend(phoneRaw, text, cfg = erpConfig, ctx = null) {
  const phone = waNormalizePhone(phoneRaw);
  if (!phone) throw new Error('সঠিক মোবাইল নম্বর নেই');
  if (nltWaGateway(cfg) === 'meta') return nltMetaSend(phone, text, cfg, ctx);   // Meta: Instance ID/Token কখনোই লাগে না
  if (!cfg.waInstanceId || !cfg.waApiToken) throw new Error('Instance ID / Token সেট করা নেই');
  const options = cfg.waGateway === 'ultramsg'
    ? { method: 'POST', body: new URLSearchParams({ token: cfg.waApiToken, to: '+' + phone, body: text }) }
    : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chatId: phone + '@c.us', message: text }) };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(waGatewayUrl(cfg, 'send'), { ...options, keepalive: true, signal: ctrl.signal });
    const data = await res.json().catch(() => ({}));
    const ok = res.ok && !data.error && (cfg.waGateway === 'ultramsg' ? String(data.sent) === 'true' : !!data.idMessage);
    if (!ok) throw new Error(data.error ? JSON.stringify(data.error) : (data.message || `গেটওয়ে ত্রুটি (${res.status})`));
    return data;
  } finally { clearTimeout(timer); }
}

function waToast(message, ok = true) {
  const el = document.createElement('div');
  el.setAttribute('role', 'status');
  el.className = `fixed left-3 right-3 bottom-20 md:left-auto md:max-w-sm z-[9999] px-4 py-3 rounded-xl text-sm font-bold text-white shadow-lg ${ok ? 'bg-emerald-700' : 'bg-rose-700'}`;
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 6000);
}

async function waAutoSendMemo(order) {
  if (erpConfig.waAutoEnabled !== true) return;
  try {
    await waGatewaySend(order.custPhone, waBuildMemoMessage(order), erpConfig, nltMetaCtxFromOrder(order));
    waToast(`✅ মেমো #${order.memoNo} কাস্টমারের WhatsApp-এ পাঠানোর জন্য জমা হয়েছে`);
  } catch (err) {
    console.error('WhatsApp memo send failed:', err);
    waToast(`❌ মেমো #${order.memoNo} সেভ হয়েছে, কিন্তু WhatsApp যায়নি: ${err.message}`, false);
  }
}

// কাস্টমারের ডিভাইস থেকেই দোকানের নম্বরে যায়; ব্যর্থ হলেও রিকোয়েস্ট সেভ থাকে
async function waAutoSendDelivery(payload) {
  const shop = String(erpConfig.waShopNumber || erpConfig.shopPhone || '').split(/[,\/|;&]/)[0];
  const phone = waNormalizePhone(shop);
  const text = waBuildDeliveryMessage(payload);
  if (erpConfig.waAutoEnabled === true && phone) {
    try {
      await waGatewaySend(phone, text, erpConfig, { name: payload.name, memo: payload.memoNo, total: payload.totalBill, advance: payload.advance,
        due: payload.totalDueAmount, delivery_date: payload.deliveryDate, phone: payload.phone });
      return { sent: true };
    }
    catch (err) { console.error('WhatsApp delivery alert failed:', err); }
  }
  // গেটওয়ে বন্ধ/ব্যর্থ হলে কাস্টমারের WhatsApp থেকে দোকানে পাঠানোর লিংক
  return { sent: false, url: phone ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}` : '' };
}

function waShowDeliveryResult(title, result) {
  document.getElementById('nlt-hd-result')?.remove();
  const box = document.createElement('div');
  box.id = 'nlt-hd-result';
  box.className = 'fixed inset-0 z-[9999] bg-black/60 flex items-center justify-center p-4';
  const info = result.sent ? 'দোকানের WhatsApp-এ খবর পাঠানো হয়েছে।'
    : result.url ? 'শেষ ধাপ: নিচের বোতাম চেপে WhatsApp খুলুন, তারপর Send চাপুন।'
    : 'দোকানের WhatsApp নম্বর সেট করা নেই। অনুগ্রহ করে দোকানে ফোন করুন।';
  box.innerHTML = `<div class="bg-white rounded-2xl p-5 w-full max-w-sm space-y-3 text-center">
    <p class="font-bold text-slate-900">${title}</p><p class="text-sm text-slate-700">${info}</p>
    ${result.url ? `<a href="${result.url}" target="_blank" rel="noopener" class="block bg-emerald-600 text-white font-bold rounded-lg py-3">📲 দোকানে WhatsApp পাঠান</a>` : ''}
    <button type="button" class="w-full border rounded-lg py-2 text-sm font-bold">বন্ধ করুন</button></div>`;
  box.querySelector('button').onclick = () => box.remove();
  document.body.appendChild(box);
  // মোবাইলে WhatsApp নিজে থেকেই খোলার চেষ্টা
  if (result.url && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) setTimeout(() => { if (box.isConnected) location.href = result.url; }, 1200);
}

/* ---- সব WhatsApp বোতাম ও স্বয়ংক্রিয় মেসেজের কেন্দ্রীয় ব্যবস্থা ----
   অটোমেশন ON: গেটওয়ে দিয়ে ব্যাকগ্রাউন্ডে যায়। OFF: আগের মতো WhatsApp খোলে */
function waIsOn() { return erpConfig.waAutoEnabled === true; }

async function waSendFile(phoneRaw, file) {
  if (nltWaGateway(erpConfig) === 'meta') throw new Error('Meta মোডে ছবি/ফাইল পাঠানো সমর্থিত নয়');
  const phone = waNormalizePhone(phoneRaw), cfg = erpConfig;
  let url, body;
  if (cfg.waGateway === 'ultramsg') {
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    url = waGatewayUrl(cfg, 'send').replace('messages/chat', 'messages/image');
    body = new URLSearchParams({ token: cfg.waApiToken, to: '+' + phone, image: String(dataUrl).split(',')[1] });
  } else {
    // Green-API ফাইল আপলোডের জন্য আলাদা media হোস্ট ব্যবহার করে
    url = waGatewayUrl(cfg, 'send').replace(/(\/\/(?:\d+\.)?)api\./, '$1media.').replace('/sendMessage/', '/sendFileByUpload/');
    body = new FormData();
    body.append('chatId', phone + '@c.us');
    body.append('file', file, file.name);
    body.append('fileName', file.name);
  }
  const res = await fetch(url, { method: 'POST', body });
  const data = await res.json().catch(() => ({}));
  const ok = res.ok && !data.error && (cfg.waGateway === 'ultramsg' ? String(data.sent) === 'true' : !!data.idMessage);
  if (!ok) throw new Error(`ছবি পাঠানো যায়নি (${res.status})`);
}

const waRecent = new Map(); // ভুল করে দু'বার চাপলে একই মেসেজ দু'বার যাবে না
async function waDeliver(phoneRaw, text, files = [], ctx = null) {
  const phone = waNormalizePhone(phoneRaw);
  if (!phone) { waToast('❌ সঠিক মোবাইল নম্বর নেই, তাই মেসেজ যায়নি', false); return; }
  const key = `${phone}|${text}`;
  if (Date.now() - (waRecent.get(key) || 0) < 5000) return;
  waRecent.set(key, Date.now());
  try {
    const isMeta = nltWaGateway(erpConfig) === 'meta';
    if (text) await waGatewaySend(phone, text, erpConfig, ctx);
    if (!isMeta) for (const file of files) await waSendFile(phone, file);
    waToast(`✅ ${phone} নম্বরে WhatsApp মেসেজ পাঠানোর জন্য জমা হয়েছে` + (isMeta && files.length ? ' (Meta মোডে ছবি যায় না)' : ''));
  } catch (err) {
    waRecent.delete(key);
    console.error('WhatsApp background send failed:', err);
    waToast(`❌ ${phone} নম্বরে WhatsApp যায়নি: ${err.message}`, false);
  }
}

// wa.me লিংক থেকে নম্বর ও লেখা বের করে ব্যাকগ্রাউন্ডে পাঠায়
function waDeliverUrl(url, files) {
  const u = new URL(url);
  return waDeliver(u.pathname.replace(/\D/g, ''), u.searchParams.get('text') || '', files);
}

/* ---- সেটিংস স্ক্রিন ---- */
const WA_FIELDS = { waGateway: 'wa-gateway', waApiUrl: 'wa-api-url', waInstanceId: 'wa-instance-id', waApiToken: 'wa-api-token', waShopNumber: 'wa-shop-number', waMemoTemplate: 'wa-memo-template', waDeliveryTemplate: 'wa-delivery-template' };

function waReadForm() {
  const out = {};
  Object.entries(WA_FIELDS).forEach(([key, id]) => { out[key] = (document.getElementById(id)?.value || '').trim(); });
  out.waGateway = nltWaGateway(out);   // "meta" | "green-api" | "ultramsg"
  return out;
}

function waRenderToggle() {
  const on = erpConfig.waAutoEnabled === true;
  document.querySelectorAll('[data-wa-toggle]').forEach(btn => {
    btn.setAttribute('aria-checked', String(on));
    btn.textContent = on ? '🟢 WhatsApp অটোমেশন: চালু' : '⚪ WhatsApp অটোমেশন: বন্ধ';
    btn.className = `px-4 py-2 rounded-xl text-sm font-bold border ${on ? 'bg-emerald-100 text-emerald-900 border-emerald-500' : 'bg-slate-100 text-slate-700 border-slate-400'}`;
  });
}

function waFillSettingsForm() {
  const defaults = { waMemoTemplate: WA_DEFAULT_MEMO_TEMPLATE, waDeliveryTemplate: WA_DEFAULT_DELIVERY_TEMPLATE };
  Object.entries(WA_FIELDS).forEach(([key, id]) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.value = key === 'waGateway' ? nltWaGateway(erpConfig) : (erpConfig[key] || defaults[key] || '');
  });
  nltWaGatewayChanged();
  waRenderToggle();
}

async function waPersist(changes) {
  if (window.__erpConfigReady !== true || typeof window.__saveErpConfigToFirebase !== 'function') {
    throw new Error('Firebase সংযোগ এখনও প্রস্তুত নয়');
  }
  await window.__saveErpConfigToFirebase(changes);
  erpConfig = { ...erpConfig, ...changes };
  localStorage.setItem('nlt_erp_cfg_v7', JSON.stringify(erpConfig));
}

window.toggleWhatsAppAutomation = async function() {
  try {
    await waPersist({ waAutoEnabled: erpConfig.waAutoEnabled !== true });
  } catch (err) {
    alert('❌ ON/OFF অবস্থা সেভ হয়নি: ' + err.message);
  }
  waRenderToggle();
};

window.saveWhatsAppSettings = async function() {
  try {
    await waPersist(waReadForm());
    waFillSettingsForm();
    alert('✅ WhatsApp সেটিংস সেভ হয়েছে।');
  } catch (err) {
    alert('❌ সেভ হয়নি: ' + err.message);
  }
};

window.checkWhatsAppConnection = async function() {
  const box = document.getElementById('wa-status-box');
  if (nltWaGateway(waReadForm()) === 'meta') { box.textContent = 'Meta Cloud API-তে আলাদা কানেকশন-চেক নেই। "টেস্ট মেসেজ পাঠান" বোতামে পরীক্ষা করুন।'; return; }
  box.textContent = 'পরীক্ষা হচ্ছে...';
  try {
    const res = await fetch(waGatewayUrl(waReadForm(), 'status'));
    const data = await res.json();
    const state = data.stateInstance || data.status?.accountStatus?.status || JSON.stringify(data);
    box.textContent = (state === 'authorized' || state === 'authenticated') ? '✅ WhatsApp কানেক্টেড' : 'অবস্থা: ' + state;
  } catch (err) {
    box.textContent = '❌ সংযোগ হয়নি। API URL, Instance ID ও Token মিলিয়ে দেখুন।';
  }
};

window.showWhatsAppQr = async function() {
  const cfg = waReadForm(), box = document.getElementById('wa-status-box');
  if (cfg.waGateway === 'meta') { box.textContent = 'Meta Cloud API-তে QR স্ক্যান লাগে না।'; return; }
  if (!cfg.waInstanceId || !cfg.waApiToken) { box.textContent = 'আগে Instance ID ও Token দিন।'; return; }
  box.textContent = 'QR আনা হচ্ছে...';
  const img = document.createElement('img');
  img.alt = 'WhatsApp QR কোড';
  img.className = 'w-56 h-56 bg-white p-2 border rounded-lg mt-2';
  try {
    if (cfg.waGateway === 'ultramsg') {
      img.src = waGatewayUrl(cfg, 'qr');
    } else {
      const data = await (await fetch(waGatewayUrl(cfg, 'qr'))).json();
      if (data.type !== 'qrCode') { box.textContent = data.type === 'alreadyLogged' ? '✅ আগে থেকেই কানেক্টেড' : (data.message || 'QR পাওয়া যায়নি'); return; }
      img.src = 'data:image/png;base64,' + data.message;
    }
    box.textContent = 'দোকানের ফোনে WhatsApp → Linked devices → Link a device দিয়ে স্ক্যান করুন।';
    box.appendChild(img);
  } catch (err) {
    box.textContent = '❌ QR আনা যায়নি। গেটওয়ের ড্যাশবোর্ড থেকেও স্ক্যান করতে পারেন।';
  }
};

window.sendWhatsAppTest = async function() {
  const cfg = waReadForm(), box = document.getElementById('wa-status-box');
  if (!waIsOn()) { box.textContent = 'অটোমেশন বন্ধ আছে। টেস্ট করতে আগে চালু করুন।'; return; }
  box.textContent = 'টেস্ট পাঠানো হচ্ছে...';
  try {
    await waGatewaySend(cfg.waShopNumber || erpConfig.shopPhone, `✅ টেস্ট মেসেজ — ${erpConfig.shopName}`, cfg, cfg.waGateway === 'meta' ? nltMetaSampleCtx() : null);
    box.textContent = cfg.waGateway === 'meta' ? '✅ Meta (Cloud API) দিয়ে দোকানের নম্বরে টেস্ট মেসেজ পাঠানো হয়েছে।' : '✅ দোকানের নম্বরে টেস্ট মেসেজ পাঠানো হয়েছে।';
  } catch (err) {
    box.textContent = '❌ ' + err.message;
  }
};

document.addEventListener('DOMContentLoaded', waFillSettingsForm);

/* ===== মোবাইল ফিক্স: শেয়ার প্যানেল, ড্রাফট সেভ, ব্যাক বোতাম ===== */
const nltNativeOpen = window.open.bind(window);

function nltCloseSheet() { document.getElementById('nlt-sheet')?.remove(); }

// অ্যাপ ছেড়ে কিছু নিজে থেকে খোলে না; ইউজার বোতাম চাপলে তবেই খোলে
function nltShowShareSheet({ title = 'WhatsApp-এ পাঠান', text = '', imageCaptionText = null, phone = '', files = [], waUrl = '' }) {
  if (waIsOn()) {
    if (waUrl) waDeliverUrl(waUrl, files);
    else waDeliver(phone, text, files);
    return;
  }
  nltCloseSheet();
  const num = waRecipient(phone) || (String(waUrl).match(/wa\.me\/(\d+)/) || [])[1] || '';
  const url = waUrl || `https://wa.me/${num}?text=${encodeURIComponent(text)}`;
  // ছবির সাথে যে ক্যাপশন/টেক্সট যাবে সেটা আলাদা হতে পারে (যেমন কাস্টমারের ক্ষেত্রে শুধু
  // স্ট্যাটাস লিংক, কারিগরের ক্ষেত্রে কিছুই না) — কিন্তু "💬 WhatsApp-এ লেখা পাঠান" বাটনটা
  // সবসময় পূর্ণ/বিস্তারিত টেক্সট (text প্যারামিটার) ব্যবহার করে।
  const captionForImage = imageCaptionText !== null ? imageCaptionText : text;
  const wrap = document.createElement('div');
  wrap.id = 'nlt-sheet';
  wrap.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,.65);display:flex;align-items:flex-end;justify-content:center';
  const box = document.createElement('div');
  box.style.cssText = 'background:#fff;color:#0f172a;width:100%;max-width:480px;max-height:85vh;overflow:auto;border-radius:18px 18px 0 0;padding:16px;display:flex;flex-direction:column;gap:10px';
  const add = (tag, label, color, onClick) => {
    const el = document.createElement(tag);
    el.textContent = label;
    el.style.cssText = `display:block;text-align:center;padding:13px;border-radius:12px;font-weight:700;background:${color};color:${color === '#e2e8f0' ? '#0f172a' : '#fff'}`;
    if (onClick) el.onclick = onClick;
    box.appendChild(el);
    return el;
  };
  const head = document.createElement('b');
  head.textContent = title;
  box.appendChild(head);
  const who = document.createElement('p');
  who.style.cssText = 'margin:0;font-weight:700;color:' + (num ? '#065f46' : '#be123c');
  who.textContent = num ? `📱 যাকে পাঠাবেন: +${num}` : '⚠️ এঁর সঠিক WhatsApp নম্বর সেভ নেই। আগে নম্বর যোগ করুন।';
  box.appendChild(who);
  const a = add('a', !num ? '💬 WhatsApp-এ লেখা পাঠান' : files.length ? '1️⃣ এই নম্বরের চ্যাট খুলে লেখা পাঠান' : '💬 এই নম্বরে WhatsApp খুলুন', '#059669');
  a.href = url; a.target = '_blank'; a.rel = 'noopener';
  if (files.length) {
    if (num) {
      const tip = document.createElement('p');
      tip.style.cssText = 'margin:0;font-size:12px;color:#475569';
      tip.textContent = 'চ্যাটে Send চেপে ফিরে আসুন। তারপর ছবি শেয়ার করলে ওই চ্যাট WhatsApp তালিকার উপরের দিকে পাবেন।';
      box.appendChild(tip);
    }
    if (navigator.canShare && navigator.canShare({ files })) {
      add('button', num ? '2️⃣ ছবি শেয়ার করুন' : '📤 ছবিসহ শেয়ার করুন', '#4338ca', async () => {
        try {
          if (captionForImage) navigator.clipboard?.writeText(captionForImage).catch(() => {});
          await navigator.share(captionForImage ? { files, text: captionForImage } : { files });
        }
        catch (e) { if (e.name !== 'AbortError') showImagesForSave(files, captionForImage); }
      });
    }
    // আগে এখানে Blob URL + <a download> ক্লিক করানো হতো, যা র‍্যাপড অ্যাপে (APK/WebView)
    // "ডাউনলোড Intent" হ্যান্ডল করার কিছু না থাকায় পুরো অ্যাপ ক্র্যাশ করিয়ে দিতে পারত।
    // এখন saveOrDownloadFiles() মোবাইলে শুধু ছবি দেখায় (Long Press/কপি করে সেভ করার জন্য),
    // কোনো ডাউনলোড Intent ট্রিগার করে না — তাই এতে অ্যাপ ক্র্যাশ করার কথা নয়।
    add('button', isKarigarMobileDevice() ? '🖼️ ছবি দেখুন (চেপে ধরে/কপি করে সেভ করুন)' : '⬇️ ছবি ডাউনলোড করুন', '#7c3aed', () => saveOrDownloadFiles(files, captionForImage));
  }
  add('button', 'বন্ধ করুন', '#e2e8f0', nltCloseSheet);
  wrap.appendChild(box);
  document.body.appendChild(wrap);
}

// মোবাইলে সব WhatsApp লিংক আগে প্যানেলে দেখাবে (ডেস্কটপ আগের মতোই)
window.open = function (url, target, features) {
  if (waIsOn() && String(url).startsWith('https://wa.me/')) { waDeliverUrl(String(url)); return null; }
  if (isKarigarMobileDevice()) {
    const isWa = u => String(u).startsWith('https://wa.me/');
    if (isWa(url)) { nltShowShareSheet({ waUrl: url }); return null; }
    if (url === 'about:blank') {
      return { closed: false, close() {}, location: { set href(u) { if (isWa(u)) nltShowShareSheet({ waUrl: u }); else location.assign(u); } } };
    }
  }
  return nltNativeOpen(url, target, features);
};

/* ---- ড্রাফট: IndexedDB (ছবিসহ) ---- */
function nltDb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('nlt_draft_db', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function nltStore(value) {
  const db = await nltDb();
  return new Promise((res, rej) => {
    const tx = db.transaction('kv', value === undefined ? 'readonly' : 'readwrite');
    const os = tx.objectStore('kv');
    const req = value === undefined ? os.get('draft') : os.put(value, 'draft');
    tx.oncomplete = () => { db.close(); res(req.result); };
    tx.onerror = () => { db.close(); rej(tx.error); };
  });
}
function nltFields() {
  return [...document.querySelectorAll('#tab-new-order input, #tab-new-order select, #tab-new-order textarea, [id^="pm-"]')]
    .filter(el => /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && el.type !== 'file' && el.id !== 'order-timestamp' && (el.id || el.dataset.name));
}
const nltKey = el => el.id || 'm:' + el.dataset.name;
let nltReady = false, nltLast = '';
function nltSaveDraft() {
  if (!nltReady) return;
  const fields = {};
  nltFields().forEach(el => fields[nltKey(el)] = el.type === 'checkbox' ? el.checked : el.value);
  const data = { fields, cart: orderCart, edit: editingCartIndex, sample: uploadedSampleBase64, catalog: uploadedCatalogBase64List, pm: currentPmPhotosBase64 };
  const sig = JSON.stringify(data);
  if (sig === nltLast) return;
  nltLast = sig;
  nltStore(data).catch(e => console.warn('draft save failed', e));
}
async function nltRestoreDraft() {
  try {
    const d = await nltStore();
    if (!d) return;
    nltFields().forEach(el => {
      const v = d.fields[nltKey(el)];
      if (v === undefined) return;
      if (el.type === 'checkbox') { el.checked = v; return; }
      if (el.tagName === 'SELECT' && v && ![...el.options].some(o => o.value === v)) el.add(new Option(v, v));
      el.value = v;
    });
    orderCart = d.cart || [];
    editingCartIndex = d.edit ?? -1;
    uploadedSampleBase64 = d.sample || '';
    uploadedCatalogBase64List = d.catalog || [];
    currentPmPhotosBase64 = d.pm || [];
    if (editingCartIndex >= 0) {
      document.getElementById('cart-edit-indicator').classList.remove('hidden');
    }
    if (uploadedSampleBase64) {
      const img = document.getElementById('preview-sample-photo');
      img.src = uploadedSampleBase64; img.classList.remove('hidden');
    }
    renderNewOrderCatalogPreviews();
    renderCart();
    document.getElementById('pm-photo-preview-box').innerHTML = currentPmPhotosBase64.map(s => `<img src="${s}" onclick="openPhotoZoom(this.src)" class="h-14 w-14 object-cover rounded-lg border">`).join('');
  } catch (e) { console.warn('draft restore failed', e); }
  finally { nltReady = true; }
}

/* ---- ট্যাব মনে রাখা ও Android ব্যাক বোতাম ---- */
const nltSwitchTab = switchTab;
switchTab = function (tabId, pushHistory = true) {
  nltSwitchTab(tabId, pushHistory);
  try { localStorage.setItem('nlt_last_tab', tabId); } catch (_) {}
};

let nltGuard = false;
function nltArmBack() {
  if (!nltGuard && !getPortalMode()) { history.pushState({ nlt: 1 }, ''); nltGuard = true; }
}
window.addEventListener('popstate', () => {
  if (!nltGuard) return;
  nltGuard = false;
  const modals = [...document.querySelectorAll('[id*="modal"], [id*="Modal"]')].filter(m => !m.classList.contains('hidden') && getComputedStyle(m).position === 'fixed');
  if (document.getElementById('nlt-sheet')) nltCloseSheet();
  else if (modals.length) modals.pop().classList.add('hidden');
  else if (activeTabId !== 'dashboard') goBackTab();
  else return; // ড্যাশবোর্ডে আবার Back চাপলে বেরোবে
  nltArmBack();
});

document.addEventListener('click', () => { nltArmBack(); setTimeout(nltSaveDraft, 600); }, true);
document.addEventListener('visibilitychange', () => { if (document.hidden) nltSaveDraft(); });
window.addEventListener('pagehide', nltSaveDraft);

function nltRestoreTab() {
  const tab = localStorage.getItem('nlt_last_tab');
  if (tab && !getPortalMode() && nltOwnerLoggedIn() && document.getElementById('tab-' + tab)) switchTab(tab, false);
}
document.addEventListener('DOMContentLoaded', async () => {
  nltRestoreTab();
  await nltRestoreDraft();
  setInterval(nltSaveDraft, 2500);
});
window.addEventListener('nlt-backend-ready', () => { if (nltOwnerLoggedIn()) switchTab(activeTabId, false); });

/* ---- ১২ ঘণ্টা পর্যন্ত লগইন মনে রাখা ---- */
function nltOwnerLoggedIn() {
  return !!(window.__nltSession && window.__nltSession.role === 'owner') && Date.now() < Number(localStorage.getItem('nlt_owner_until') || 0);
}

/* ---- স্টাফ প্যানেল: মালিকের আসল ফর্ম/বোতাম, শুধু অনুমোদিত অংশ দেখা যায় ---- */
function saveHomeDelLocal() {
  try { localStorage.setItem('nlt_home_del_v7', JSON.stringify(homeDeliveries)); }
  catch (e) { localStorage.removeItem('nlt_home_del_v7'); console.warn('home delivery cache skipped', e); }
}

function staffAllowedTabs() {
  return (window.__nltStaff?.permissions || []).filter(p => document.getElementById('tab-' + p));
}

function applyStaffPermissions() {
  const allowed = staffAllowedTabs();
  document.querySelectorAll('#owner-erp-app [onclick^="switchTab("], #owner-erp-app [onclick^="openNext7"]').forEach(el => {
    const tab = (el.getAttribute('onclick').match(/switchTab\('([^']+)'/) || [])[1] || 'orders-list';
    el.classList.toggle('nlt-noperm', !allowed.includes(tab));
  });
  document.querySelectorAll('.nlt-user-label').forEach(el => { el.textContent = `স্টাফ: ${window.__nltStaff.name}`; });
}

function enterStaffMode(member) {
  window.__nltStaff = member;
  if (!staffAllowedTabs().length) { window.__nltStaff = null; alert('কোনো পারমিশন সক্রিয় নেই। মালিকের সাথে যোগাযোগ করুন।'); return; }
  try { localStorage.setItem('nlt_staff_session', JSON.stringify({ id: member.id, until: Date.now() + 12 * 3600000 })); } catch (_) {}
  document.body.classList.add('staff-mode');
  document.getElementById('external-portal-screen').classList.add('hidden');
  document.getElementById('owner-login-screen').classList.add('hidden');
  document.getElementById('owner-erp-app').classList.remove('hidden');
  applyShopConfigUI();
  applyStaffPermissions();
  updateHomeDeliveryNotifications();
  tabHistoryStack.length = 0;
  switchTab(staffAllowedTabs()[0], false);
}

function staffLogout() {
  localStorage.removeItem('nlt_staff_session');
  window.__nltSession = null;
  Promise.resolve(window.__nltAuth && window.__nltAuth.signOut()).catch(() => {}).finally(() => location.reload());
}

const staffSwitchTab = switchTab;
switchTab = function (tabId, pushHistory = true) {
  if (window.__nltStaff && !staffAllowedTabs().includes(tabId)) { tabId = staffAllowedTabs()[0]; pushHistory = false; }
  staffSwitchTab(tabId, pushHistory);
};

// রিলোডের পর লগইন ফেরানো, আর মালিক পারমিশন বদলালে সাথে সাথে কার্যকর করা
setInterval(() => {
  if (getPortalMode() !== 'staff') return;
  let session; try { session = JSON.parse(localStorage.getItem('nlt_staff_session')); } catch (_) {}
  if (!session) return;
  if (!window.__nltSession || window.__nltSession.memberId !== session.id) return;   // Firebase লগইন ছাড়া শুধু localStorage দিয়ে ঢোকা যাবে না
  if (Date.now() > session.until) return staffLogout();
  const m = (window.__erpFirebaseMembers || []).find(x => x.id === session.id);
  if (!m) return;
  if (m.active === false || String(m.role).normalize() === 'ডেলিভারি বয়'.normalize() || !(m.permissions || []).length) return staffLogout();
  if (!window.__nltStaff) return enterStaffMode(m);
  if (String(m.permissions) !== String(window.__nltStaff.permissions)) {
    window.__nltStaff = m; applyStaffPermissions(); switchTab(activeTabId, false);
  }
}, 1500);

/* ===== Firebase Firestore Backend ===== */
(async () => {
'use strict';
try {

    const { initializeApp } = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js");
    const { getAuth, RecaptchaVerifier, signInWithPhoneNumber, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, onAuthStateChanged, updatePassword, reauthenticateWithCredential, EmailAuthProvider } = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js");
    const {
      getFirestore, collection, onSnapshot: rawOnSnapshot, getDocFromServer, getDoc, deleteField,
      doc, setDoc, updateDoc, deleteDoc, query, orderBy, serverTimestamp, runTransaction
    } = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js");

    // Refresh বোতামের জন্য: সব লাইভ লিসেনার মনে রাখি, দরকারে বন্ধ করে সার্ভার থেকে আবার চালু করি
    const __nltSnapReg = [];
    const onSnapshot = (...args) => {
      const entry = { args, un: null, dead: false };
      entry.un = rawOnSnapshot(...args);
      __nltSnapReg.push(entry);
      return () => { entry.dead = true; try { entry.un && entry.un(); } catch (_) {} };
    };
    window.__nltRestartListeners = () => {
      let n = 0;
      __nltSnapReg.forEach(e => {
        if (e.dead) return;
        try { e.un && e.un(); } catch (_) {}
        try { e.un = rawOnSnapshot(...e.args); n++; } catch (err) { console.error('listener restart failed', err); }
      });
      return n;
    };

    const firebaseConfig = {
      apiKey: "AIzaSyAvEWjBVXpqQNwB3w2yCPbkyeu5Lk4SjWg",
      authDomain: "newnamitatailor.firebaseapp.com",
      projectId: "newnamitatailor",
      storageBucket: "newnamitatailor.firebasestorage.app",
      messagingSenderId: "830079278190",
      appId: "1:830079278190:web:4160392b78bb7754639a7f"
    };

    const app = initializeApp(firebaseConfig);
    const db = getFirestore(app);

    // কারিগর/সাপ্লায়ার খাতা সব ডিভাইসে এক রাখতে ক্লাউড ব্রিজ (erp_ledgers/karigar, erp_ledgers/supplier)
    window.__nltLedgerCloud = {
      push: (kind, records) => setDoc(doc(db, 'erp_ledgers', kind), {
        records, updatedAtIso: new Date().toISOString(), device: String(navigator.userAgent || '').slice(0, 90)
      }),
      pull: async (kind) => {
        const s = await getDocFromServer(doc(db, 'erp_ledgers', kind));
        return s.exists() ? s.data() : null;
      },
      listen: (kind, cb, errCb) => onSnapshot(doc(db, 'erp_ledgers', kind), (snap) => {
        cb(snap.exists() ? snap.data() : null, { pending: snap.metadata.hasPendingWrites, fromCache: snap.metadata.fromCache });
      }, errCb)
    };
    window.dispatchEvent(new Event('nlt-ledger-cloud-ready'));
    // ম্যানুয়াল স্যাম্পল মাপ ক্লাউডে (erp_photo_measurements) + সেভ করা অর্ডার আপডেট
    const pmCloudCol = collection(db, 'erp_photo_measurements');
    window.__nltPmCloud = {
      push: (rec) => setDoc(doc(db, 'erp_photo_measurements', rec.id), {
        ...JSON.parse(JSON.stringify(rec)), deleted: false, updatedAtMs: Date.now(), updatedAt: serverTimestamp()
      }),
      remove: (id) => setDoc(doc(db, 'erp_photo_measurements', id), { id, deleted: true, updatedAtMs: Date.now(), updatedAt: serverTimestamp() }),
      listen: (cb, errCb) => onSnapshot(pmCloudCol, (snap) => {
        cb(snap.docs.map(d => ({ ...d.data(), id: d.id })), { pending: snap.metadata.hasPendingWrites, fromCache: snap.metadata.fromCache });
      }, errCb)
    };
    window.__nltUpdateOrder = (orderId, patch) => updateDoc(doc(db, 'erp_orders', orderId), { ...patch, updatedAt: serverTimestamp(), updatedAtMs: Date.now() });
    window.dispatchEvent(new Event('nlt-pm-cloud-ready'));
    const auth = getAuth(app);
    let adminResetConfirmation = null;
    let adminResetRecaptcha = null;
    window.__sendAdminResetOtp = async function(phone) {
      if (adminResetRecaptcha) { try { adminResetRecaptcha.clear(); } catch (_) {} }
      adminResetRecaptcha = new RecaptchaVerifier(auth, 'admin-reset-recaptcha', { size: 'invisible' });
      adminResetConfirmation = await signInWithPhoneNumber(auth, phone, adminResetRecaptcha);
      return true;
    };
    window.__confirmAdminResetOtp = async function(code, newPassword) {
      if (!adminResetConfirmation) throw new Error('আগে OTP পাঠান।');
      throw new Error('পাসওয়ার্ড রিসেট এখন বন্ধ।');
      adminResetConfirmation = null;
      if (adminResetRecaptcha) { try { adminResetRecaptcha.clear(); } catch (_) {} adminResetRecaptcha = null; }
      return true;
    };
    const ordersCol = collection(db, "erp_orders");
    const membersCol = collection(db, "erp_members");
    const customerDirectoryCol = collection(db, "erp_customer_directory");
    const homeDeliveryCol = collection(db, "erp_home_deliveries");
    const deliverySettlementCol = collection(db, "erp_delivery_settlements");
    const deliveryBoyPaymentsCol = collection(db, "erp_delivery_boy_payments");
    const counterDocRef = doc(db, "erp_counters", "memo_counter");
    // One shared settings document is the source of truth for every device.
    const erpSettingsDocRef = doc(db, "erp_settings", "main");

    // ---- Firebase Authentication ব্রিজ ----
    let nltSecondaryAuth = null;
    const nltGetSecondaryAuth = () => { if (!nltSecondaryAuth) nltSecondaryAuth = getAuth(initializeApp(firebaseConfig, 'nlt-secondary')); return nltSecondaryAuth; };
    window.__nltAuth = {
      ownerEmail: 'owner@nlt-erp.local',
      signIn: async (email, pass) => { const c = await signInWithEmailAndPassword(auth, email, pass); return { uid: c.user.uid, email: c.user.email }; },
      signOut: () => signOut(auth),
      current: () => auth.currentUser ? { uid: auth.currentUser.uid, email: auth.currentUser.email } : null,
      onChange: (cb) => onAuthStateChanged(auth, (u) => cb(u ? { uid: u.uid, email: u.email } : null)),
      loadRole: async (uid) => { const s = await getDoc(doc(db, 'erp_roles', uid)); return s.exists() ? s.data() : null; },
      setRole: (uid, data) => setDoc(doc(db, 'erp_roles', uid), { ...data, tenantId: 'nlt', updatedAtIso: new Date().toISOString() }),
      // মালিকের সেশন না ছেড়ে নতুন স্টাফ/ডেলিভারি অ্যাকাউন্ট: আলাদা (secondary) অ্যাপ দিয়ে
      createAccount: async (email, password) => { const a2 = nltGetSecondaryAuth(); const c = await createUserWithEmailAndPassword(a2, email, password); const uid = c.user.uid; await signOut(a2); return uid; },
      changePassword: async (current, next) => {
        const u = auth.currentUser; if (!u || !u.email) throw new Error('লগইন নেই');
        await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, current));
        await updatePassword(u, next);
      },
      purgeSecrets: () => setDoc(erpSettingsDocRef, { ownerPass: deleteField() }, { merge: true })
    };
    window.dispatchEvent(new Event('nlt-auth-ready'));


    // Shared customer directory: one record per normalized phone number.
    window.__syncCustomerDirectoryToFirebase = async function(customer) {
      const phoneDigits = String(customer?.phone || '').replace(/\D/g, '');
      if (!phoneDigits) return false;
      const key = phoneDigits.length > 10 ? phoneDigits.slice(-10) : phoneDigits;
      await setDoc(doc(customerDirectoryCol, key), {
        name: String(customer?.name || '').trim(),
        phone: String(customer?.phone || '').trim(),
        address: String(customer?.address || '').trim(),
        updatedAtIso: new Date().toISOString()
      }, { merge: true });
      return true;
    };
    window.__updateCustomerDirectoryInFirebase = async function(oldCustomer, updatedCustomer) {
      const getKey = (v) => { const d = String(v?.phone || '').replace(/\D/g, ''); return d.length > 10 ? d.slice(-10) : d; };
      const oldKey = getKey(oldCustomer), newKey = getKey(updatedCustomer);
      if (!newKey) throw new Error('Invalid customer phone');
      await setDoc(doc(customerDirectoryCol, newKey), {
        name: String(updatedCustomer.name || '').trim(),
        phone: String(updatedCustomer.phone || '').trim(),
        address: String(updatedCustomer.address || '').trim(),
        updatedAtIso: new Date().toISOString()
      }, { merge: true });
      if (oldKey && oldKey !== newKey) await deleteDoc(doc(customerDirectoryCol, oldKey));
      return true;
    };
    window.__deleteCustomerDirectoryFromFirebase = async function(customer) {
      const digits = String(customer?.phone || '').replace(/\D/g, '');
      const key = digits.length > 10 ? digits.slice(-10) : digits;
      if (key) await deleteDoc(doc(customerDirectoryCol, key));
      return true;
    };
    onSnapshot(customerDirectoryCol, (snap) => {
      const remoteCustomers = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      const merged = new Map();
      (customerDirectory || []).forEach(c => {
        const key = String(c.phone || c.id || c.name || '').replace(/\D/g, '') || String(c.name || '').toLowerCase();
        if (key) merged.set(key, c);
      });
      remoteCustomers.forEach(c => {
        const key = String(c.phone || c.id || c.name || '').replace(/\D/g, '') || String(c.name || '').toLowerCase();
        if (key) merged.set(key, { ...(merged.get(key) || {}), ...c });
      });
      customerDirectory = Array.from(merged.values());
      localStorage.setItem('nlt_cust_dir_v7', JSON.stringify(customerDirectory));
      const search = document.getElementById('customer-directory-search');
      if (search && document.activeElement === search) filterCustomerSuggestions();
      if (typeof renderCustomerDirectoryManager === 'function') renderCustomerDirectoryManager();
    }, (err) => console.error('Customer directory Firestore listener failed:', err));

    window.__saveErpConfigToFirebase = async function(config) {
      await setDoc(erpSettingsDocRef, {
        ...config,
        updatedAtIso: new Date().toISOString()
      }, { merge: true });
      return true;
    };

    onSnapshot(erpSettingsDocRef, (snap) => {
      if (snap.exists()) {
        window.__applyRemoteErpConfig(snap.data());
      }
      // If this is a new installation with no cloud settings yet, allow login;
      // the first Settings save will create the shared document.
      window.__erpConfigReady = true;
    }, (err) => {
      console.error("ERP settings Firestore listener failed:", err);
      window.__erpConfigReady = false;
      const badge = document.getElementById("firebase-status-badge");
      if (badge) {
        badge.className = "mt-3 inline-block bg-red-600 text-white text-[10px] px-2 py-0.5 rounded-full font-semibold";
        badge.innerText = "সেটিংস Firebase সংযোগে সমস্যা ⚠️";
      }
    });

    let savedOrders = [];
    window.__erpOrdersLoading = true;
    window.__erpFirebaseMembers = [];

    // Sync Staff & Delivery Boy Accounts across Firebase & LocalStorage
    window.__syncMemberToFirebase = async function(memberObj) {
      try {
        // পাসওয়ার্ড কখনোই Firestore-এ যাবে না; থাকলে মুছে যায়
        await setDoc(doc(membersCol, memberObj.id), { ...memberObj, password: deleteField() }, { merge: true });
        if (memberObj.authUid) {
          await setDoc(doc(db, 'erp_roles', memberObj.authUid), {
            role: memberObj.role === 'ডেলিভারি বয়' ? 'delivery' : 'staff', active: memberObj.active !== false, tenantId: 'nlt',
            permissions: Array.isArray(memberObj.permissions) ? memberObj.permissions : [], name: memberObj.name || '', memberId: memberObj.id,
            phoneKey: String(memberObj.phone || '').replace(/\D/g, '').slice(-10), updatedAtIso: new Date().toISOString()
          });
        }
      } catch (err) {
        console.warn("Member sync warning:", err);
      }
    };

    window.__deleteMemberFromFirebase = async function(memberId, authUid) {
      try {
        await deleteDoc(doc(membersCol, memberId));
        if (authUid) await deleteDoc(doc(db, 'erp_roles', authUid));
      } catch (err) {
        console.warn("Member delete warning:", err);
      }
    };

    onSnapshot(membersCol, (snap) => {
      const fbMembers = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      window.__erpFirebaseMembers = fbMembers;
      if (fbMembers.length) {
        const mergedMap = new Map();
        portalMembers.forEach(m => mergedMap.set(m.id, m));
        fbMembers.forEach(fm => mergedMap.set(fm.id, { ...(mergedMap.get(fm.id) || {}), ...fm }));
        portalMembers = Array.from(mergedMap.values());
        localStorage.setItem('nlt_portal_members_v7', JSON.stringify(portalMembers));
        if (typeof renderPortalMembers === "function") renderPortalMembers();
        if (typeof renderHomeDeliveries === "function") renderHomeDeliveries();
      }
    });

    // Shared delivery-boy wage payments across mobile and desktop devices.
    window.__syncDeliveryBoyPaymentToFirebase = async function(payment) {
      await setDoc(doc(deliveryBoyPaymentsCol, payment.id), { ...payment, updatedAtIso: new Date().toISOString() }, { merge: true });
      return true;
    };
    onSnapshot(deliveryBoyPaymentsCol, async (snap) => {
      const cloudRows = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      const legacyRows = JSON.parse(localStorage.getItem('nlt_delivery_boy_payments_v1') || '[]');
      const merged = new Map(cloudRows.map(row => [row.id, row]));
      legacyRows.forEach(row => { if (row?.id && !merged.has(row.id)) merged.set(row.id, row); });
      const rows = [...merged.values()].sort((a,b) => String(a.date || '').localeCompare(String(b.date || '')));
      localStorage.setItem('nlt_delivery_boy_payments_v1', JSON.stringify(rows));
      // Migrate older browser-only payment entries to the shared collection once.
      for (const row of legacyRows) {
        if (row?.id && !cloudRows.some(cloud => cloud.id === row.id)) {
          try { await setDoc(doc(deliveryBoyPaymentsCol, row.id), { ...row, updatedAtIso: new Date().toISOString() }, { merge: true }); }
          catch (migrationError) { console.warn('Legacy delivery payment migration warning:', migrationError); }
        }
      }
      if (typeof renderDeliveryBoyPayments === 'function') renderDeliveryBoyPayments();
    }, (err) => console.warn('Delivery-boy payment sync warning:', err));

    // Sync Home Delivery Requests & Status across Firebase & LocalStorage
    window.__syncHomeDeliveryToFirebase = async function(hdObj) {
      // Base64 photos are intentionally not duplicated into the delivery document (Firestore 1 MiB limit).
      // renderHomeDeliveries() rehydrates sample/catalog photos from the linked erp_orders document.
      const { memoPhotos, ...lightPayload } = hdObj;
      await setDoc(doc(homeDeliveryCol, hdObj.id), { ...lightPayload, updatedAtIso: new Date().toISOString() }, { merge: true });
      return true;
    };

    window.__deleteHomeDeliveryFromFirebase = async function(hdId) {
      // Let Firestore errors reach the caller so the UI cannot pretend deletion succeeded.
      await deleteDoc(doc(homeDeliveryCol, hdId));
      return true;
    };

    onSnapshot(homeDeliveryCol, (snap) => {
      // Firestore is the source of truth. Never merge local-only rows into this snapshot:
      // doing so resurrects deleted Pending Request records and their notification badges.
      homeDeliveries = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) =>
        (b.updatedAtIso || b.id || '').localeCompare(a.updatedAtIso || a.id || '')
      );
      saveHomeDelLocal();
      if (typeof updateHomeDeliveryNotifications === "function") updateHomeDeliveryNotifications();
      if (typeof renderHomeDeliveries === "function") renderHomeDeliveries();
      if (activeDeliveryPortalMember) renderDeliveryBoyPortal(activeDeliveryPortalMember);
    }, (err) => {
      console.error("Home delivery Firestore listener failed:", err);
      const badge = document.getElementById("firebase-status-badge");
      if (badge) {
        badge.className = "mt-3 inline-block bg-red-600 text-white text-[10px] px-2 py-0.5 rounded-full font-semibold";
        badge.innerText = "হোম ডেলিভারি ডাটাবেস সংযোগে সমস্যা ⚠️";
      }
    });

    function getOrderPieceCount(order, delivery = {}) {
      const items = Array.isArray(order?.items) ? order.items : null;
      if (items && items.length) {
        return items.reduce((sum, item) => {
          const qty = Number(item?.quantity ?? item?.qty ?? item?.pieces ?? item?.pieceCount ?? 1);
          return sum + (Number.isFinite(qty) && qty > 0 ? qty : 1);
        }, 0);
      }
      const stored = Number(delivery?.pieceCount ?? delivery?.deliveryPieceCount);
      return Number.isFinite(stored) && stored > 0 ? stored : 1;
    }

    window.__completeDeliveryBoyFirebase = async function(deliveryId, enteredOtp, collectedAmount, member) {
      const deliveryRef = doc(homeDeliveryCol, deliveryId);
      const result = await runTransaction(db, async (tx) => {
        const deliverySnap = await tx.get(deliveryRef);
        if (!deliverySnap.exists()) throw new Error('Delivery record not found');
        const delivery = { id: deliverySnap.id, ...deliverySnap.data() };
        if (String(delivery.memoOtp || '') !== String(enteredOtp || '')) throw new Error('OTP mismatch');
        if (delivery.deliveryBoy && !(delivery.deliveryBoy.includes(member.phone) || delivery.deliveryBoy.includes(member.name))) {
          throw new Error('এই ডেলিভারি আপনার নামে নির্ধারিত নয়');
        }
        if (!['Accepted','Dispatched','Out for Delivery'].includes(String(delivery.status || ''))) throw new Error('ডেলিভারি এখন সম্পন্ন করার উপযুক্ত অবস্থায় নেই');
        const orderRef = delivery.orderId ? doc(db, 'erp_orders', delivery.orderId) : null;
        let remainingDue = Math.max(0, Number(delivery.dueAmount) || 0);
        let customerName = delivery.name || '';
        let appliedToOrder = 0;
        let completedOrder = null;
        if (orderRef) {
          const orderSnap = await tx.get(orderRef);
          if (!orderSnap.exists()) throw new Error('মূল অর্ডার পাওয়া যায়নি');
          const order = orderSnap.data();
          completedOrder = order;
          const currentOrderDue = Math.max(0, Number(order.dueAmount) || 0);
          const totalDeliveryDue = Math.max(0, Number(delivery.totalDueAmount ?? delivery.dueAmount) || 0);
          if (collectedAmount > totalDeliveryDue) throw new Error('সংগৃহীত টাকা হোম ডেলিভারিসহ মোট বকেয়ার চেয়ে বেশি');
          appliedToOrder = Math.min(collectedAmount, currentOrderDue);
          remainingDue = Math.max(0, totalDeliveryDue - collectedAmount);
          customerName = order.custName || customerName;
          tx.update(orderRef, {
            advance: (Number(order.advance) || 0) + appliedToOrder,
            dueAmount: Math.max(0, currentOrderDue - appliedToOrder),
            delivered: true,
            workStatus: 'ডেলিভারি সম্পন্ন',
            deliveryCollectedAmount: collectedAmount,
            deliveryCharge: Number(delivery.charge) || 0,
            deliveryCompletedBy: `${member.name} (${member.phone})`,
            deliveryCompletedAt: serverTimestamp()
          });
        } else if (collectedAmount > remainingDue) {
          throw new Error('সংগৃহীত টাকা বকেয়ার চেয়ে বেশি');
        }
        tx.update(deliveryRef, {
          status: 'Completed',
          cashCollected: collectedAmount,
          collectedAtIso: new Date().toISOString(),
          completedBy: `${member.name} (${member.phone})`,
          completedByPhone: member.phone || '',
          deliveryPieceCount: getOrderPieceCount(completedOrder, delivery),
          deliveryRatePerPiece: Math.max(0, Number(member.deliveryRatePerPiece) || 0),
          deliveryCompletedAtIso: new Date().toISOString(),
          updatedAtIso: new Date().toISOString(),
          dueAmount: remainingDue
        });
        return { remainingDue, customerName, orderId: delivery.orderId || '', appliedToOrder };
      });
      if (result.appliedToOrder > 0 && result.orderId && typeof recordCustomerDuePaymentLog === 'function') {
        recordCustomerDuePaymentLog(result.orderId, result.customerName, result.appliedToOrder, result.remainingDue);
      }
      return true;
    };

    // Delivery-boy wage ledger. Rate is controlled only from Staff & Permissions.
    function renderDeliveryBoyPayments() {
      const box = document.getElementById('delivery-boy-payments');
      if (!box) return;
      const members = [...(portalMembers || []), ...(window.__erpFirebaseMembers || [])];
      const unique = new Map();
      members.filter(m => m && m.role === 'ডেলিভারি বয়' && m.active !== false)
        .forEach(m => unique.set(normalizePhoneKey(m.phone) || m.id, { ...(unique.get(normalizePhoneKey(m.phone) || m.id) || {}), ...m }));
      const boys = [...unique.values()];
      const pays = JSON.parse(localStorage.getItem('nlt_delivery_boy_payments_v1') || '[]');
      const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
      const dateValue = d => {
        const raw = d?.deliveryCompletedAtIso || d?.collectedAtIso || d?.deliveryCompletedAt?.toDate?.()?.toISOString?.() || d?.updatedAtIso || d?.createdAtIso || '';
        const dt = raw ? new Date(raw) : null;
        if (dt && !Number.isNaN(dt.getTime())) return `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`;
        return String(d?.deliveryDate || '').slice(0,10);
      };
      box.innerHTML = boys.map((b, i) => {
        const key = normalizePhoneKey(b.phone) || b.id;
        const rate = Math.max(0, Number(b.deliveryRatePerPiece) || 0);
        const history = pays.filter(x => x.boyKey === key).slice(-5).reverse();
        return `<div class="bg-white border-2 border-indigo-200 rounded-xl p-3 sm:p-4 space-y-3">
          <div class="flex flex-wrap justify-between gap-2 items-center">
            <div><b class="text-base text-slate-900">${esc(b.name)}</b><p class="text-xs text-slate-500">📞 ${esc(b.phone)} • ডেলিভারি বয়</p></div>
            <span class="rounded-full bg-indigo-100 text-indigo-900 px-3 py-1 text-xs font-bold">প্রতি পিস ₹${rate.toFixed(2)}</span>
          </div>
          <p class="text-xs text-slate-600">প্রতি পিসের রেট পরিবর্তন করতে হলে “স্টাফ ও পারমিশন কন্ট্রোল” থেকে পরিবর্তন করুন। এই প্যানেলে রেট পরিবর্তন করা যাবে না।</p>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <label class="text-xs font-bold">শুরুর তারিখ<input id="db-from-${i}" type="date" class="w-full border rounded-lg p-2 mt-1 text-sm"></label>
            <label class="text-xs font-bold">শেষের তারিখ<input id="db-to-${i}" type="date" class="w-full border rounded-lg p-2 mt-1 text-sm"></label>
            <label class="text-xs font-bold">এখন যে টাকা দেবেন (₹)<input id="db-paid-${i}" type="number" min="0" step="0.01" class="w-full border-2 border-emerald-300 rounded-lg p-2 mt-1 text-base" placeholder="পরিশোধের টাকা"></label>
          </div>
          <div class="flex flex-wrap gap-2">
            <button type="button" onclick="previewDeliveryBoyPay(${i})" class="bg-indigo-700 text-white rounded-lg px-4 py-2.5 text-sm font-bold">তারিখ অনুযায়ী হিসাব দেখুন</button>
            <button type="button" onclick="clearDeliveryBoyPayDates(${i})" class="bg-slate-600 text-white rounded-lg px-4 py-2.5 text-sm font-bold">সব তারিখ</button>
            <button type="button" onclick="saveDeliveryBoyPay(${i})" class="bg-emerald-700 text-white rounded-lg px-4 py-2.5 text-sm font-bold">✓ টাকা পরিশোধ ও সেভ করুন</button>
          </div>
          <div id="db-summary-${i}" class="rounded-lg bg-indigo-50 border border-indigo-200 p-3 text-sm font-bold text-indigo-950">হিসাব তৈরি হচ্ছে...</div>
          <div id="db-history-${i}" class="border-t pt-3 space-y-2 text-xs text-slate-700"></div>
          <div class="border-t pt-2 text-xs text-slate-600"><b>সাম্প্রতিক পেমেন্ট:</b> ${history.length ? history.map(x=>`${esc(new Date(x.date).toLocaleDateString('bn-IN'))}: ₹${Number(x.amount).toFixed(2)}`).join(' • ') : 'এখনও কোনো পেমেন্ট দেওয়া হয়নি।'}</div>
        </div>`;
      }).join('') || '<div class="rounded-xl border-2 border-dashed border-indigo-300 bg-white p-4 text-sm text-slate-600">এখনও কোনো সক্রিয় ডেলিভারি বয় নেই। প্রথমে <b>স্টাফ ও পারমিশন কন্ট্রোল</b> থেকে ডেলিভারি বয়ের নাম, ফোন নম্বর ও প্রতি পিস পারিশ্রমিক দিয়ে অ্যাকাউন্ট তৈরি করুন।</div>';
      window.__deliveryBoyPayRows = boys.map(b => ({...b, key: normalizePhoneKey(b.phone) || b.id}));
      boys.forEach((b,i) => {
        ['from','to'].forEach(which => document.getElementById(`db-${which}-${i}`)?.addEventListener('change', () => previewDeliveryBoyPay(i)));
        previewDeliveryBoyPay(i);
      });
    }

    window.clearDeliveryBoyPayDates = function(i) {
      const from = document.getElementById(`db-from-${i}`), to = document.getElementById(`db-to-${i}`);
      if (from) from.value = '';
      if (to) to.value = '';
      previewDeliveryBoyPay(i);
    };

    window.previewDeliveryBoyPay = function(i) {
      const b = window.__deliveryBoyPayRows?.[i]; if (!b) return;
      const rate = Math.max(0, Number(b.deliveryRatePerPiece) || 0);
      const from = document.getElementById(`db-from-${i}`)?.value || '';
      const to = document.getElementById(`db-to-${i}`)?.value || '';
      if (from && to && from > to) { alert('শুরুর তারিখ শেষের তারিখের পরে হতে পারে না।'); return; }
      const startMs = from ? new Date(`${from}T00:00:00`).getTime() : 0;
      const endMs = to ? new Date(`${to}T23:59:59.999`).getTime() : Infinity;
      const boyPhone = String(b.phone || '').replace(/\D/g, '').slice(-10);
      const boyName = String(b.name || '').trim().toLowerCase();
      const matchesBoy = d => {
        const assigned = [d.deliveryBoy, d.completedBy, d.deliveryBoyPhone, d.completedByPhone].filter(Boolean).join(' ').toLowerCase();
        const digits = assigned.replace(/\D/g, '');
        return !!((boyPhone && (digits.includes(boyPhone) || digits.slice(-10) === boyPhone)) || (boyName && assigned.includes(boyName)));
      };
      // Lifetime assigned count includes every non-cancelled request assigned to this boy,
      // whether still in progress or already completed. It is independent of wage date filters.
      const assignedTotal = homeDeliveries.filter(d => d && matchesBoy(d) &&
        !['cancelled','canceled','রিকোয়েস্ট বাতিল'].includes(String(d.status || '').trim().toLowerCase())).length;
      const rows = homeDeliveries.filter(d => {
        if (String(d.status || '').trim().toLowerCase() !== 'completed' || !matchesBoy(d)) return false;
        const day = dateValueForWage(d);
        const time = day ? new Date(`${day}T12:00:00`).getTime() : 0;
        return time >= startMs && time <= endMs;
      }).sort((a,b) => dateValueForWage(b).localeCompare(dateValueForWage(a)));
      const details = rows.map(d => {
        const pieces = Math.max(1, Number(d.deliveryPieceCount ?? d.pieceCount) || 1);
        const rowRate = Math.max(0, Number(d.deliveryRatePerPiece ?? rate) || 0);
        return {d, pieces, rowRate, earned: pieces * rowRate, date: dateValueForWage(d)};
      });
      const count = rows.length, pieces = details.reduce((sum,x) => sum + x.pieces, 0);
      const total = details.reduce((sum,x) => sum + x.earned, 0);
      const allPays = JSON.parse(localStorage.getItem('nlt_delivery_boy_payments_v1') || '[]');
      const paidRows = allPays.filter(x => x.boyKey === b.key && (!from || String(x.date).slice(0,10) >= from) && (!to || String(x.date).slice(0,10) <= to));
      const already = paidRows.reduce((sum,x) => sum + (Number(x.amount) || 0), 0);
      const due = Math.max(0, total - already);
      const periodLabel = from || to ? `${from || 'শুরু থেকে'} — ${to || 'আজ পর্যন্ত'}` : 'সব সময়';
      const el = document.getElementById(`db-summary-${i}`);
      if (el) el.innerHTML = `<div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <div class="bg-white rounded-lg p-2 border border-indigo-200"><span class="block text-xs text-indigo-700">মোট বরাদ্দ ডেলিভারি</span><b class="text-xl text-indigo-900">${assignedTotal}টি</b><span class="block text-[10px] text-slate-500">এই বয়ের নামে মোট পাওয়া অর্ডার</span></div>
        <div class="bg-white rounded-lg p-2"><span class="block text-xs text-slate-500">নির্বাচিত সময়ে সম্পন্ন ডেলিভারি</span><b class="text-lg">${count}টি</b></div>
        <div class="bg-white rounded-lg p-2"><span class="block text-xs text-slate-500">মোট পোশাকের পিস</span><b class="text-lg">${pieces} পিস</b></div>
        <div class="bg-white rounded-lg p-2"><span class="block text-xs text-slate-500">প্রতি পিসের রেট</span><b class="text-lg">₹${rate.toFixed(2)}</b></div>
        <div class="bg-white rounded-lg p-2"><span class="block text-xs text-slate-500">মোট পারিশ্রমিক</span><b class="text-lg">₹${total.toFixed(2)}</b></div>
        <div class="bg-white rounded-lg p-2"><span class="block text-xs text-slate-500">আগে পরিশোধ</span><b class="text-lg">₹${already.toFixed(2)}</b></div>
        <div class="bg-white rounded-lg p-2"><span class="block text-xs text-slate-500">এখন বাকি</span><b class="text-lg text-rose-700">₹${due.toFixed(2)}</b></div>
      </div><p class="mt-2 text-xs font-normal text-slate-600">হিসাবের সময়: ${periodLabel}</p>`;
      const hist = document.getElementById(`db-history-${i}`);
      if (hist) hist.innerHTML = `<b class="block text-sm text-slate-900">📅 ডেলিভারি হিস্ট্রি (${periodLabel})</b>` + (details.length ? details.map(x => `<div class="flex flex-wrap justify-between gap-2 border-b py-2"><span>${x.date || '-'} • মেমো #${String(x.d.memoNo || '-')} • ${x.pieces} পিস</span><b>₹${x.earned.toFixed(2)}</b></div>`).join('') : '<p class="text-slate-500 py-2">এই সময়সীমায় কোনো সম্পন্ন ডেলিভারি নেই।</p>') + (paidRows.length ? `<b class="block pt-2">পেমেন্ট হিস্ট্রি</b>${paidRows.map(x => `<div class="flex justify-between gap-2 border-b py-1"><span>${new Date(x.date).toLocaleDateString('bn-IN')} • পেমেন্ট</span><b>₹${Number(x.amount).toFixed(2)}</b></div>`).join('')}` : '');
      return {b,rate,from,to,count,pieces,total,already,due,periodLabel};
    };

    function dateValueForWage(d) {
      const raw = d?.deliveryCompletedAtIso || d?.collectedAtIso || d?.deliveryCompletedAt?.toDate?.()?.toISOString?.() || d?.updatedAtIso || d?.createdAtIso || '';
      const dt = raw ? new Date(raw) : null;
      if (dt && !Number.isNaN(dt.getTime())) return `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`;
      return String(d?.deliveryDate || '').slice(0,10);
    }

    window.saveDeliveryBoyPay = async function(i) {
      const x = window.previewDeliveryBoyPay(i); if (!x) return;
      const amount = Number(document.getElementById(`db-paid-${i}`)?.value);
      if (!Number.isFinite(amount) || amount <= 0) return alert('যে টাকা পরিশোধ করবেন, সেই টাকার পরিমাণ লিখুন।');
      if (amount > x.due + 0.009) return alert(`এখন বাকি পারিশ্রমিক ₹${x.due.toFixed(2)}। এর বেশি দেওয়া যাবে না।`);
      const pays = JSON.parse(localStorage.getItem('nlt_delivery_boy_payments_v1') || '[]');
      const date = new Date().toISOString();
      const remainingAfterPayment = Math.max(0, x.due - amount);
      const paymentDate = new Date(date).toLocaleDateString('bn-IN');
      const paymentId = 'DBP-' + Date.now();
      pays.push({id:paymentId,boyKey:x.b.key,boyName:x.b.name,phone:x.b.phone,amount,deliveryCount:x.count,pieceCount:x.pieces,rate:x.rate,fromDate:x.from,toDate:x.to,periodLabel:x.periodLabel,date,remainingAfterPayment});
      localStorage.setItem('nlt_delivery_boy_payments_v1', JSON.stringify(pays));
      try {
        if (typeof window.__syncDeliveryBoyPaymentToFirebase !== 'function') throw new Error('Firebase পেমেন্ট সিঙ্ক প্রস্তুত নয়');
        await window.__syncDeliveryBoyPaymentToFirebase(pays[pays.length - 1]);
      } catch (syncError) {
        pays.pop();
        localStorage.setItem('nlt_delivery_boy_payments_v1', JSON.stringify(pays));
        alert('পেমেন্ট Firebase-এ সেভ হয়নি। ইন্টারনেট/Firebase Rules পরীক্ষা করে আবার চেষ্টা করুন।');
        console.error(syncError);
        return;
      }
      document.getElementById(`db-paid-${i}`).value = '';
      const receiptMessage = `*${erpConfig.shopName}*\nডেলিভারি বয়ের পারিশ্রমিক পরিশোধের রসিদ\n━━━━━━━━━━━━━━━━\nনাম: *${x.b.name}*\nফোন: ${x.b.phone || '-'}\nরসিদ নম্বর: ${paymentId}\nতারিখ: ${paymentDate}\nহিসাবের সময়: ${x.periodLabel}\nসম্পন্ন ডেলিভারি: *${x.count}টি*\nমোট পোশাকের পিস: *${x.pieces} পিস*\nপ্রতি পিস পারিশ্রমিক: ₹${x.rate.toFixed(2)}\nমোট পারিশ্রমিক: ₹${x.total.toFixed(2)}\nআগে পরিশোধ: ₹${x.already.toFixed(2)}\nআজ পরিশোধ করেছেন: *₹${amount.toFixed(2)}*\n━━━━━━━━━━━━━━━━\n*এই টাকা দেওয়ার পর আপনার এখনও পাওনা: ₹${remainingAfterPayment.toFixed(2)}*\nধন্যবাদ।`;
      renderDeliveryBoyPayments();
      if (typeof window.__openWhatsAppDirect === 'function') {
        window.__openWhatsAppDirect(x.b.phone, receiptMessage);
        alert('পেমেন্ট সেভ হয়েছে। WhatsApp-এ রসিদ তৈরি হয়েছে। Send চাপলে মেসেজ যাবে।');
      } else alert('পেমেন্ট সেভ হয়েছে।');
    };

    // Admin cash deposit reconciliation: supports partial deposits and keeps the balance pending.
    window.renderDeliveryCashSettlement = function() {
      const box = document.getElementById('delivery-cash-settlement');
      if (!box) return;
      const completed = homeDeliveries.filter(d => {
        if (String(d.status || '').trim().toLowerCase() !== 'completed') return false;
        const collected = Math.max(0, Number(d.cashCollected) || 0);
        const deposited = d.cashDepositedAmount != null ? Math.max(0, Number(d.cashDepositedAmount) || 0) : (d.settlementId ? collected : 0);
        return collected - deposited > 0.009;
      });
      const groups = new Map();
      completed.forEach(d => {
        const key = d.deliveryBoy || d.completedBy || 'নির্ধারিত বয় নেই';
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(d);
      });
      const safe = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
      const entries = [...groups.entries()];
      box.innerHTML = entries.map(([boy, rows], i) => {
        const expected = rows.reduce((sum, d) => sum + Math.max(0, (Number(d.cashCollected) || 0) - (d.cashDepositedAmount != null ? (Number(d.cashDepositedAmount) || 0) : (d.settlementId ? (Number(d.cashCollected) || 0) : 0))), 0);
        const totalCollected = rows.reduce((sum, d) => sum + (Number(d.cashCollected) || 0), 0);
        const totalDeposited = rows.reduce((sum, d) => sum + (d.cashDepositedAmount != null ? (Number(d.cashDepositedAmount) || 0) : (d.settlementId ? (Number(d.cashCollected) || 0) : 0)), 0);
        const details = rows.map(d => `<div class="flex flex-wrap justify-between gap-2 text-xs border-t pt-1"><span>মেমো #${safe(d.memoNo || '-')} • ${safe(d.name || '')}</span><span>সংগ্রহ ₹${(Number(d.cashCollected)||0).toFixed(2)} • আগে জমা ₹${(d.cashDepositedAmount != null ? (Number(d.cashDepositedAmount)||0) : (d.settlementId ? (Number(d.cashCollected)||0) : 0)).toFixed(2)} • বাকি ₹${Math.max(0,(Number(d.cashCollected)||0)-(d.cashDepositedAmount != null ? (Number(d.cashDepositedAmount)||0) : (d.settlementId ? (Number(d.cashCollected)||0) : 0))).toFixed(2)}</span></div>`).join('');
        return `<div class="bg-white border border-emerald-200 rounded-xl p-3 space-y-2">
          <div class="flex flex-wrap justify-between gap-2"><b class="text-emerald-950">ডেলিভারি বয়: ${safe(boy)}</b><span class="text-sm font-extrabold text-rose-700">এখন জমা বাকি: ₹${expected.toFixed(2)}</span></div>
          <div class="rounded-xl border-2 border-emerald-500 bg-emerald-50 p-3 space-y-2">
            <label for="settle-actual-${i}" class="block text-sm font-extrabold text-emerald-950">💰 ডেলিভারি বয়ের কাছ থেকে দোকানে যে টাকা বুঝে পেয়েছেন, এখানে লিখুন (₹)</label>
            <input id="settle-actual-${i}" type="number" min="0.01" max="${expected.toFixed(2)}" step="0.01" value="${expected.toFixed(2)}" class="w-full border-2 border-emerald-600 rounded-lg px-3 py-3 text-lg font-bold bg-white" placeholder="জমা পাওয়া টাকা লিখুন">
            <button type="button" onclick="settleDeliveryCash(${i})" class="w-full bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg px-4 py-3 text-sm font-extrabold">✓ জমা সাবমিট করুন</button>
            <p class="text-xs text-emerald-900">সম্পূর্ণ টাকা জমা হলে COMPLETED হবে। আংশিক জমা হলে বাকি টাকা PENDING থাকবে।</p>
          </div>
          <p class="text-xs text-slate-600">সম্পন্ন ডেলিভারি: ${rows.length} • মোট সংগ্রহ: ₹${totalCollected.toFixed(2)} • আগে জমা: ₹${totalDeposited.toFixed(2)}</p>
          <div class="space-y-1">${details}</div>
          <p class="text-[11px] text-slate-500">সম্পূর্ণ টাকা জমা হলে স্ট্যাটাস COMPLETED হবে। আংশিক জমা হলে বাকি টাকা পরবর্তী জমা পর্যন্ত Pending থাকবে।</p>
        </div>`;
      }).join('') || `<div class="bg-white border border-dashed border-emerald-300 rounded-xl p-3 space-y-2"><p class="text-sm font-bold text-emerald-900">এখনও কোনো সম্পন্ন ডেলিভারির টাকা জমা বাকি নেই।</p><p class="text-xs text-slate-600">ডেলিভারি বয় OTP দিয়ে ডেলিভারি সম্পন্ন করলে এখানে তাঁর নাম, সংগ্রহ করা টাকা এবং সক্রিয় জমার ইনপুট বক্স স্বয়ংক্রিয়ভাবে দেখা যাবে।</p><label class="block text-xs font-semibold text-slate-500" for="settle-waiting-input">দোকানে জমা পাওয়া টাকা (₹)</label><input id="settle-waiting-input" type="number" disabled placeholder="ডেলিভারি সম্পন্ন হলে ইনপুট সক্রিয় হবে" class="w-full border rounded-lg px-3 py-2 text-sm bg-slate-100"><button type="button" disabled class="bg-slate-300 text-slate-600 rounded-lg px-4 py-2 text-sm font-bold cursor-not-allowed">জমা সাবমিট করুন</button></div>`;
      window.__deliverySettlementRows = entries.map(([boy, rows]) => ({boy, rows}));
    }

    window.settleDeliveryCash = async function(index) {
      const group = window.__deliverySettlementRows?.[index];
      if (!group) return alert('সেটেলমেন্টের তথ্য পাওয়া যায়নি।');
      const actual = Number(document.getElementById(`settle-actual-${index}`)?.value);
      const rows = group.rows.slice().sort((a,b) => String(a.collectedAtIso || a.id).localeCompare(String(b.collectedAtIso || b.id)));
      const expected = rows.reduce((sum, d) => sum + Math.max(0, (Number(d.cashCollected) || 0) - (d.cashDepositedAmount != null ? (Number(d.cashDepositedAmount) || 0) : (d.settlementId ? (Number(d.cashCollected) || 0) : 0))), 0);
      if (!Number.isFinite(actual) || actual <= 0) return alert('জমা পাওয়া টাকার পরিমাণ ০-এর বেশি লিখুন।');
      if (actual - expected > 0.009) return alert(`জমা বাকি আছে ₹${expected.toFixed(2)}। এর বেশি টাকা জমা হিসেবে লেখা যাবে না।`);
      if (!confirm(`ডেলিভারি বয়: ${group.boy}\nএখন জমা: ₹${actual.toFixed(2)}\nআগের বাকি: ₹${expected.toFixed(2)}\nএই জমা Firebase-এ সংরক্ষণ করবেন?`)) return;
      try {
        const settlementId = 'ds_' + Date.now() + '_' + Math.random().toString(36).slice(2,7);
        const settledAtIso = new Date().toISOString();
        const settlementRef = doc(deliverySettlementCol, settlementId);
        await runTransaction(db, async (tx) => {
          const freshRows = [];
          for (const row of rows) {
            const ref = doc(homeDeliveryCol, row.id);
            const snap = await tx.get(ref);
            if (!snap.exists()) throw new Error(`মেমো ${row.memoNo || row.id} পাওয়া যায়নি`);
            const data = {id:snap.id, ...snap.data()};
            const remaining = Math.max(0, (Number(data.cashCollected) || 0) - (data.cashDepositedAmount != null ? (Number(data.cashDepositedAmount) || 0) : (data.settlementId ? (Number(data.cashCollected) || 0) : 0)));
            freshRows.push({ref, data, remaining});
          }
          const freshExpected = freshRows.reduce((sum, x) => sum + x.remaining, 0);
          if (actual - freshExpected > 0.009) throw new Error('ডেলিভারি বয়ের বকেয়া জমার হিসাব পরিবর্তিত হয়েছে। তালিকা রিফ্রেশ করে আবার চেষ্টা করুন।');
          let left = actual;
          const affected = [];
          freshRows.forEach(({ref, data, remaining}) => {
            if (left <= 0.009 || remaining <= 0.009) return;
            const applied = Math.min(left, remaining);
            const newDeposited = (data.cashDepositedAmount != null ? (Number(data.cashDepositedAmount) || 0) : (data.settlementId ? (Number(data.cashCollected) || 0) : 0)) + applied;
            const cashRemaining = Math.max(0, (Number(data.cashCollected) || 0) - newDeposited);
            const isFullyDeposited = cashRemaining <= 0.009;
            tx.update(ref, {
              cashDepositedAmount: newDeposited,
              cashDepositRemaining: cashRemaining,
              cashSettlementStatus: isFullyDeposited ? 'COMPLETED' : 'PENDING',
              lastCashDepositAtIso: settledAtIso,
              lastCashSettlementId: settlementId,
              ...(isFullyDeposited ? {settlementId, settlementAtIso:settledAtIso} : {}),
              updatedAtIso: settledAtIso
            });
            affected.push({deliveryId:data.id, memoNo:data.memoNo || '', depositedNow:applied, depositedTotal:newDeposited, remaining:cashRemaining, status:isFullyDeposited?'COMPLETED':'PENDING'});
            left -= applied;
          });
          tx.set(settlementRef, {
            id:settlementId,
            deliveryBoy:group.boy,
            deliveryIds:affected.map(x=>x.deliveryId),
            deliveryCount:affected.length,
            expectedCash:freshExpected,
            actualCash:actual,
            difference:actual-freshExpected,
            affectedDeliveries:affected,
            settledAtIso,
            settledBy:'Shop Admin',
            status: actual + 0.009 >= freshExpected ? 'COMPLETED' : 'PARTIAL'
          });
        });
        window.renderDeliveryCashSettlement();
        renderHomeDeliveries();
        alert(actual + 0.009 >= expected
          ? `সফল! ₹${actual.toFixed(2)} জমা সংরক্ষিত হয়েছে। এই ডেলিভারি বয়ের বকেয়া জমা সম্পূর্ণ। স্ট্যাটাস: COMPLETED।`
          : `আংশিক জমা ₹${actual.toFixed(2)} সংরক্ষিত হয়েছে। এখনও ₹${(expected-actual).toFixed(2)} জমা বাকি। স্ট্যাটাস: PENDING।`);
      } catch(err) {
        console.error('Delivery cash settlement failed:', err);
        alert('জমার হিসাব সংরক্ষণ হয়নি: ' + (err?.message || 'Firebase error') + '\nইন্টারনেট ও Firestore Rules পরীক্ষা করুন।');
      }
    };

    async function computeNextMemoNumber() {
      const maxExisting = savedOrders.reduce((max, o) => Math.max(max, Number(o.memoNo) || 0), 0);
      try {
        const nextNum = await runTransaction(db, async (tx) => {
          const snap = await tx.get(counterDocRef);
          const current = snap.exists() ? (Number(snap.data().lastMemoNo) || 0) : 0;
          const base = Math.max(current, maxExisting);
          const candidate = base + 1;
          tx.set(counterDocRef, { lastMemoNo: candidate }, { merge: true });
          return candidate;
        });
        return nextNum;
      } catch (e) {
        return maxExisting + 1;
      }
    }

    window.updateNextMemoPreview = function() {
      const el = document.getElementById("next-memo-preview");
      if (!el) return;
      const maxExisting = savedOrders.reduce((max, o) => Math.max(max, Number(o.memoNo) || 0), 0);
      el.innerText = maxExisting + 1;
    };

    // Firestore-safe order serialization.
    // Store the complete cart as JSON text in one scalar field. This avoids
    // backend validation errors for arrays containing nested entity values,
    // while restoring the original cart/measurement/photo arrays on read.
    const NS_ARRAY_MARKER = "namitaFirestoreArrayMarkerV1";

    function makeFirestoreSafeOrder(order) {
      const safeOrder = { ...order };
      safeOrder._itemsJson = JSON.stringify(Array.isArray(order?.items) ? order.items : []);
      delete safeOrder.items;
      return safeOrder;
    }

    function decodeLegacyFirestoreArrays(value) {
      if (value === null || typeof value !== "object") return value;
      if (Array.isArray(value)) return value.map(decodeLegacyFirestoreArrays);
      if (value[NS_ARRAY_MARKER] === true && value.entries && typeof value.entries === "object") {
        const length = Math.max(0, Number(value.length) || 0);
        return Array.from({ length }, (_, index) => decodeLegacyFirestoreArrays(value.entries[String(index)]));
      }
      const out = {};
      Object.keys(value).forEach(key => { out[key] = decodeLegacyFirestoreArrays(value[key]); });
      return out;
    }

    function restoreFirestoreOrder(order) {
      const restored = decodeLegacyFirestoreArrays(order || {});
      if (typeof restored._itemsJson === "string") {
        try {
          const parsedItems = JSON.parse(restored._itemsJson);
          restored.items = Array.isArray(parsedItems) ? parsedItems : [];
        } catch (parseError) {
          console.warn("Order cart JSON could not be restored:", parseError);
          restored.items = [];
        }
        delete restored._itemsJson;
      }

      // Backward compatibility for documents saved by previous versions.
      if (Array.isArray(restored.items)) {
        restored.items = restored.items.map(item => {
          const cleanItem = { ...item };
          if (cleanItem.catalogPhotos && !Array.isArray(cleanItem.catalogPhotos) &&
              typeof cleanItem.catalogPhotos === "object") {
            cleanItem.catalogPhotos = Object.keys(cleanItem.catalogPhotos)
              .filter(key => /^photo_\d+$/.test(key))
              .sort((a, b) => Number(a.slice(6)) - Number(b.slice(6)))
              .map(key => cleanItem.catalogPhotos[key])
              .filter(photo => typeof photo === "string" && photo);
          } else if (!Array.isArray(cleanItem.catalogPhotos)) {
            cleanItem.catalogPhotos = [];
          }
          return cleanItem;
        });
      }
      return restored;
    }

    onSnapshot(query(ordersCol, orderBy("createdAt", "desc")), (snap) => {
      window.__erpOrdersLoading = false;
      savedOrders = snap.docs.map(d => restoreFirestoreOrder({ id: d.id, ...d.data() }));
      window.__erpSavedOrders = savedOrders;
      try { if (typeof emgHandleSnapshot === 'function') emgHandleSnapshot(snap); } catch (emgErr) { console.warn('Emergency notification skipped:', emgErr); }
      // Rebuild customer measurement/photo history from cloud-saved orders, not only this browser's localStorage.
      if (typeof syncSavedOrdersToPhotoMeasurements === 'function') syncSavedOrdersToPhotoMeasurements(savedOrders);
      // Backfill the shared customer directory from all saved orders, not device-local storage.
      savedOrders.forEach(o => {
        const n = o.custName || o.customerName || o.name || '';
        const ph = o.custPhone || o.customerPhone || o.phone || '';
        const ad = o.custAddress || o.customerAddress || o.address || '';
        if ((n || ph) && !customerDirectory.some(c => normalizePhoneKey(c.phone) && normalizePhoneKey(c.phone) === normalizePhoneKey(ph))) syncCustomerDirectory(n, ph, ad);
      });
      updateDashboard();
      renderOrdersList();
      renderShopDelivery();
      populateDueSelect();
      if (typeof renderCustomerDueHistory === "function") renderCustomerDueHistory();
      if (typeof updateUpcoming7DaysBadge === "function") updateUpcoming7DaysBadge();
      updateNextMemoPreview();
      if (typeof recalculateAllReports === "function") recalculateAllReports();
      if (typeof renderDateWiseHistory === "function") renderDateWiseHistory();
      if (typeof renderHomeDeliveries === "function") renderHomeDeliveries();
      if (activeDeliveryPortalMember) renderDeliveryBoyPortal(activeDeliveryPortalMember);

      const mode = new URLSearchParams(window.location.search).get("portal");
      const phoneParam = new URLSearchParams(window.location.search).get("phone");
      const otpParam = new URLSearchParams(window.location.search).get("otp");
      if (mode === "customer" && phoneParam && otpParam && typeof checkCustomerOrderByOtp === "function") {
        checkCustomerOrderByOtp();
      }
    }, (err) => {
      window.__erpOrdersLoading = false;
      console.error(err);
      try { if (typeof nltFail === 'function') nltFail('অর্ডার তালিকা লোড', err); } catch (_) {}
      const badge = document.getElementById("firebase-status-badge");
      if (badge) {
        badge.className = "mt-3 inline-block bg-red-600 text-white text-[10px] px-2 py-0.5 rounded-full font-semibold";
        badge.innerText = "Firestore Rules চেক করুন ⚠️";
      }
      const custBox = document.getElementById("custPortalResult");
      if (custBox) {
        custBox.innerHTML = `<span class="text-rose-600 font-bold">⚠️ ডাটাবেস সংযোগে সমস্যা দেখা দিয়েছে।</span>`;
      }
    });

    function getCustomerStatusLink(order) {
      const base = window.location.protocol === "file:"
        ? "https://namita-tailoring-app.netlify.app/"
        : (window.location.origin + window.location.pathname);
      const cleanPhone = (order.custPhone || "").replace(/\D/g, "");
      return `${base}?portal=customer&phone=${encodeURIComponent(cleanPhone)}&otp=${encodeURIComponent(order.memoOtp || "")}`;
    }
    window.__getCustomerStatusLink = getCustomerStatusLink;

    function buildDirectMemoText(order) {
      const lines = (order.items || []).map((i, idx) => {
        const sampleInfo = i.samplePhoto ? ' [কাস্টমার স্যাম্পল ছবি যুক্ত]' : '';
        return `${idx + 1}. *${i.garment}*${i.designNo ? ` (${i.designNo})` : ''}${i.picoChecked ? ` [পিকো ₹${i.picoPrice}]` : ''}${i.interlockChecked ? ` [ইন্টারলক ₹${i.interlockPrice}]` : ''} — মোট মজুরি ₹${i.price}${sampleInfo}`;
      }).join('\n');

      const statusText = order.delivered ? 'ডেলিভারি সম্পন্ন ✅' : (order.workStatus || 'কাজ চলছে');

      const shopPhoneLine = erpConfig.shopPhone ? `📞 দোকান ফোন: *${erpConfig.shopPhone}*\n` : '';
      return `*${erpConfig.shopName || 'নিউ নমিতা লেডিস টেলার'}*\n` +
        `📍 ঠিকানা: ${erpConfig.shopAddress || 'বাগডহর মোড়, জিয়াগঞ্জ, মুর্শিদাবাদ'}\n` +
        shopPhoneLine +
        `----------------------------\n` +
        `মেমো নং: *#${order.memoNo || '-'}* | মেমো OTP: *${order.memoOtp || '-'}*\n` +
        `কাস্টমার: *${order.custName}* (${order.custPhone})\n` +
        `${order.custAddress ? `কাস্টমার ঠিকানা: ${order.custAddress}\n` : ''}` +
        `স্ট্যাটাস: *${statusText}*\n` +
        `ডেলিভারি তারিখ: *${order.deliveryDate}*\n` +
        `${emgLabel(order) ? `🚨 *এমার্জেন্সি ডেলিভারি (${emgLabel(order)})*\n` : ''}` +
        `----------------------------\n` +
        `${lines}\n` +
        `----------------------------\n` +
        `সাব টোটাল (মোট মজুরি): ₹${order.totalBill}\n` +
        `অ্যাডভান্স জমা: ₹${order.advance}\n` +
        `বকেয়া টাকা: *₹${order.dueAmount}*\n` +
        `----------------------------\n` +
        `🏠 *স্ট্যাটাস ও হোম ডেলিভারি সুবিধা:*\n` +
        `নিচের লিংকে ক্লিক করে আপনার রেজিস্টার্ড *ফোন নম্বর* ও *মেমো OTP (${order.memoOtp || '-'})* দিয়ে লগইন করে বাড়িতে বসেই নিজের অর্ডারের স্ট্যাটাস দেখুন এবং হোম ডেলিভারি পেতে রিকোয়েস্ট পাঠান।\n` +
        `🔗 স্ট্যাটাস ও হোম ডেলিভারি লিংক: ${getCustomerStatusLink(order)}\n` +
        `----------------------------\n` +
        `শর্তাবলী: ${erpConfig.shopTerms || DEFAULT_TERMS}`;
    }

    function buildReadyMessageText(order) {
      const shopPhoneLine = erpConfig.shopPhone ? ` | 📞 ${erpConfig.shopPhone}` : '';
      return `নমস্কার *${order.custName}* (মেমো *#${order.memoNo || '-'}*),\n` +
        `*${erpConfig.shopName || 'নিউ নমিতা লেডিস টেলার'}* (📍 ${erpConfig.shopAddress || 'বাগডহর মোড়, জিয়াগঞ্জ, মুর্শিদাবাদ'}${shopPhoneLine}) থেকে জানানো হচ্ছে যে আপনার অর্ডারের মাল *রেডি হয়ে গেছে* ✅\n` +
        `ডেলিভারি তারিখ: *${order.deliveryDate}*\n` +
        `মোট বিল: ₹${order.totalBill} | অ্যাডভান্স জমা: ₹${order.advance} | বকেয়া: *₹${order.dueAmount}*\n` +
        `মেমো OTP: *${order.memoOtp || '-'}*\n` +
        `নিচের লিংকে ক্লিক করে আপনার রেজিস্টার্ড *ফোন নম্বর* ও *মেমো OTP (${order.memoOtp || '-'})* দিয়ে লগইন করে বাড়িতে বসেই স্ট্যাটাস দেখুন এবং হোম ডেলিভারি পেতে রিকোয়েস্ট পাঠান।\n` +
        `🔗 স্ট্যাটাস ও হোম ডেলিভারি লিংক: ${getCustomerStatusLink(order)}`;
    }

    function openWhatsAppDirect(phoneRaw, text, ctx) {
      if (waIsOn()) { waDeliver(phoneRaw, text, [], ctx || null); return; }
      const phone = waRecipient(phoneRaw);
      const url = phone
        ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}`
        : `https://wa.me/?text=${encodeURIComponent(text)}`;
      window.open(url, "_blank");
    }
    window.__openWhatsAppDirect = openWhatsAppDirect;

    window.finalizeOrder = async function() {
      const custName = document.getElementById("cust-name").value.trim();
      const custPhone = document.getElementById("cust-phone").value.trim();
      const custAddress = (document.getElementById("cust-address")?.value || "").trim();
      const deliveryDate = document.getElementById("delivery-date").value;
      const advance = Number(document.getElementById("advance-paid").value) || 0;

      if (!custName || !custPhone || !deliveryDate) {
        alert("কাস্টমারের নাম, মোবাইল নম্বর এবং ডেলিভারির তারিখ দিন।");
        return;
      }
      if (!orderCart.length) {
        alert("অন্তত একটি আইটেম কার্টে যোগ করুন।");
        return;
      }

      const otherCharge = getOtherCharge();
      const emgPuja = !!document.getElementById("emg-puja")?.checked;
      const emgBiye = !!document.getElementById("emg-biye")?.checked;
      const emergency = emgPuja || emgBiye;
      const emergencyType = emgPuja && emgBiye ? "পুজো ও বিয়ে" : (emgPuja ? "পুজো" : (emgBiye ? "বিয়ে" : ""));
      const totalBill = getCartGrandTotal();
      const dueAmount = Math.max(0, totalBill - advance);
      const memoOtp = String(Math.floor(1000 + Math.random() * 9000));

      const btn = document.getElementById("finalize-order-btn");
      btn.disabled = true;
      btn.innerText = "ছবি অপটিমাইজ ও সেভ হচ্ছে...";

      try {
        // Auto-compress cart sample & catalog images so _itemsJson stays well under Firestore's 1MB limit
        const optimizedCartItems = typeof window.__optimizeOrderItemsForFirestore === "function"
          ? await window.__optimizeOrderItemsForFirestore(orderCart)
          : orderCart;

        // Allocate the memo number and create the order in one atomic Firestore
        // transaction (one commit instead of a counter transaction followed by addDoc).
        const maxExisting = savedOrders.reduce((max, o) => Math.max(max, Number(o.memoNo) || 0), 0);
        const docRef = doc(ordersCol);
        let memoNo;
        const orderObj = {
          custName,
          custPhone,
          custAddress,
          deliveryDate,
          memoOtp,
          workStatus: "কাজ শুরু হয়েছে (Processing)",
          items: optimizedCartItems,
          totalBill,
          advance,
          discount: 0,
          otherCharge,
          emergency,
          emergencyPuja: emgPuja,
          emergencyBiye: emgBiye,
          emergencyType,
          dueAmount,
          delivered: false,
          createdAt: serverTimestamp()
        };

        await runTransaction(db, async (tx) => {
          const counterSnap = await tx.get(counterDocRef);
          const currentCounter = counterSnap.exists() ? (Number(counterSnap.data().lastMemoNo) || 0) : 0;
          memoNo = Math.max(currentCounter, maxExisting) + 1;
          tx.set(counterDocRef, { lastMemoNo: memoNo }, { merge: true });
          tx.set(docRef, makeFirestoreSafeOrder({ ...orderObj, memoNo }));
        });
        const createdOrder = { id: docRef.id, ...orderObj, memoNo };

        if (typeof syncCustomerDirectory === "function") {
          syncCustomerDirectory(custName, custPhone, custAddress);
        }
        if (typeof autoAppendOrderToPhotoMeasurements === "function") {
          autoAppendOrderToPhotoMeasurements(createdOrder);
        }
        if (typeof renderLatestMemoCard === "function") {
          renderLatestMemoCard(createdOrder);
        }

        // ব্যাকগ্রাউন্ডে মেমো (অটোমেশন ON থাকলে); ফর্ম আটকে থাকবে না
        waAutoSendMemo(createdOrder);

        orderCart = [];
        if (typeof resetItemFormInputs === "function") resetItemFormInputs();
        renderCart();
        document.getElementById("cust-name").value = "";
        document.getElementById("cust-phone").value = "";
        if (document.getElementById("cust-address")) document.getElementById("cust-address").value = "";
        document.getElementById("customer-directory-search").value = "";
        document.getElementById("delivery-date").value = "";
        document.getElementById("advance-paid").value = "0";
        if (document.getElementById("other-charge")) document.getElementById("other-charge").value = "";
        if (document.getElementById("emg-puja")) document.getElementById("emg-puja").checked = false;
        if (document.getElementById("emg-biye")) document.getElementById("emg-biye").checked = false;
        refreshCartTotals();
        // পুরনো কাস্টমারের নাম/ফোন যাতে পরের অর্ডারে আবার ফিরে না আসে, তাই ফর্ম খালি
        // করার সাথে সাথেই সেই খালি অবস্থাটা ড্রাফটে সেভ করা হলো (নইলে অ্যাপ পুনরায়
        // চালু হলে আগের সেভ-করা পুরনো ড্রাফট থেকে কাস্টমারের তথ্য আবার চলে আসতে পারত)।
        if (typeof nltSaveDraft === "function") nltSaveDraft();
      } catch (e) {
        console.error("Order save failed:", e);
        const detail = e?.message || String(e || "অজানা সমস্যা");
        alert("❌ অর্ডার সেভ করা যায়নি: " + detail + "\nইন্টারনেট সংযোগ ও Firebase Rules পরীক্ষা করুন। কার্টের তথ্য এই পেজে রাখা হয়েছে; আবার চেষ্টা করতে পারবেন।");
      } finally {
        btn.disabled = false;
        btn.innerText = "💾 অর্ডার ফাইনাল, কালারিং মেমো ও WhatsApp";
      }
    };

    window.updateOrderWorkStatus = async function(id, newStatus) {
      const isDelivered = newStatus === "ডেলিভারি সম্পন্ন";
      await updateDoc(doc(db, "erp_orders", id), {
        workStatus: newStatus,
        delivered: isDelivered
      });
    };

    window.sendReadyWhatsApp = async function(id) {
      const o = savedOrders.find(x => x.id === id);
      if (!o) return;
      await updateDoc(doc(db, "erp_orders", id), {
        workStatus: "মাল রেডি হয়েছে (Ready)",
        delivered: false
      });
      openWhatsAppDirect(o.custPhone, buildReadyMessageText({ ...o, workStatus: "মাল রেডি হয়েছে (Ready)" }), nltMetaCtxFromOrder({ ...o, workStatus: "মাল রেডি হয়েছে (Ready)" }));
    };

    function updateDashboard() {
      const totalBill = savedOrders.reduce((s, o) => s + (Number(o.totalBill) || 0), 0);
      const collected = savedOrders.reduce((s, o) => s + (Number(o.advance) || 0), 0);
      const due = savedOrders.reduce((s, o) => s + (Number(o.dueAmount) || 0), 0);
      const pendingDelCount = savedOrders.filter(o => !o.delivered).length;

      document.getElementById("dash-total-orders").innerText = `${savedOrders.length} টি`;
      document.getElementById("dash-collected").innerText = `₹ ${collected}`;
      document.getElementById("dash-due").innerText = `₹ ${due}`;
      const pendEl = document.getElementById("dash-pending-delivery");
      if (pendEl) pendEl.innerText = `${pendingDelCount} টি`;

      const box = document.getElementById("dash-recent-activity");
      box.innerHTML = savedOrders.length
        ? savedOrders.slice(0, 5).map(o => `
            <div class="flex flex-wrap justify-between items-center gap-2 p-3 rounded-xl bg-white/10 border border-white/15">
              <span><b>#${o.memoNo || '-'} • ${o.custName}</b> (${o.custPhone}) • ডেলিভারি: <b>${o.deliveryDate || '-'}</b> • স্ট্যাটাস: <b>${o.delivered ? 'ডেলিভারি সম্পন্ন' : (o.workStatus || 'Processing')}</b></span>
              <span class="font-bold text-amber-200">OTP: ${o.memoOtp || '-'} | বাকি: ₹${o.dueAmount}</span>
            </div>
          `).join("")
        : `<p class="text-indigo-200">এখনো কোনো অর্ডার সেভ করা হয়নি।</p>`;
    }

    window.renderOrdersList = function() {
      const qText = (document.getElementById("order-search-box")?.value || "").toLowerCase();
      const specificDate = document.getElementById("order-delivery-date-filter")?.value || "";
      const btn7d = document.getElementById("btn-filter-7days");
      if (btn7d) {
        btn7d.className = filterNext7DaysActive
          ? "bg-amber-400 text-slate-950 px-3.5 py-2 rounded-lg ring-2 ring-indigo-900"
          : "bg-indigo-700 hover:bg-indigo-800 text-white px-3.5 py-2 rounded-lg";
      }

      const list = savedOrders.filter(o => {
        const matchSearch = !qText ||
          (o.custName || "").toLowerCase().includes(qText) ||
          (o.custPhone || "").includes(qText) ||
          String(o.memoNo || "").includes(qText);
        if (!matchSearch) return false;
        if (specificDate && o.deliveryDate !== specificDate) return false;
        if (filterNext7DaysActive && (o.delivered || !isWithinNext7Days(o.deliveryDate))) return false;
        return true;
      });

      const box = document.getElementById("orders-list-container");
      if (!list.length) {
        box.innerHTML = `<p class="text-center text-slate-400 col-span-full py-6">কোনো অর্ডার পাওয়া যায়নি।</p>`;
        return;
      }

      const statuses = [
        "কাজ শুরু হয়েছে (Processing)",
        "কাটিং চলছে (Cutting)",
        "সেলাই চলছে (Stitching)",
        "মাল রেডি হয়েছে (Ready)",
        "ডেলিভারি সম্পন্ন"
      ];

      box.innerHTML = list.map(o => {
        const itemsText = (o.items || []).map(i => `${i.garment} (₹${i.price})`).join(", ");
        const currentStatus = o.delivered ? "ডেলিভারি সম্পন্ন" : (o.workStatus || "কাজ শুরু হয়েছে (Processing)");

        return `
          <div class="border rounded-xl p-4 bg-gradient-to-br from-slate-50 to-indigo-50/40 space-y-3">
            <div class="flex justify-between items-start gap-2">
              <div>
                <span class="text-xs font-bold bg-indigo-900 text-white px-2 py-0.5 rounded">মেমো #${o.memoNo || '-'}</span>
                <h4 class="font-bold text-slate-800 mt-1">${o.custName}</h4>
                <p class="text-xs text-slate-500">📞 ${o.custPhone} • ডেলিভারি: <b>${o.deliveryDate}</b> • OTP: <b>${o.memoOtp || '-'}</b></p>
                ${o.custAddress ? `<p class="text-xs text-slate-600">📍 ${o.custAddress}</p>` : ''}
              </div>
              <span class="text-xs font-bold px-2.5 py-1 rounded-full ${o.delivered ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">
                ${o.delivered ? 'Delivered' : 'বাকি: ₹' + o.dueAmount}
              </span>
            </div>
            <p class="text-xs text-indigo-900 font-medium">আইটেম: ${itemsText || "-"}</p>
            <div>${nltDetailsBtn('order', o.id)}</div>

            <div class="flex flex-wrap items-center gap-2 pt-1">
              <select onchange="updateOrderWorkStatus('${o.id}', this.value)" class="border rounded-lg px-2.5 py-1.5 text-xs font-bold bg-white flex-1 min-w-[180px]">
                ${statuses.map(st => `<option value="${st}" ${currentStatus === st ? 'selected' : ''}>${st}</option>`).join('')}
              </select>
              <button type="button" onclick="sendReadyWhatsApp('${o.id}')" class="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg">
                ✅ মাল রেডি — WhatsApp
              </button>
            </div>

            <div class="text-xs text-slate-600 pt-2 border-t flex flex-wrap justify-between items-center gap-2">
              <span>মোট: ₹${o.totalBill} • জমা: ₹${o.advance}</span>
              <div class="flex flex-wrap gap-2 font-bold">
                <button type="button" onclick="downloadMemoImageByOrderId('${o.id}')" class="text-purple-700 hover:underline">মেমো ইমেজ</button>
                <button type="button" onclick="sendOrderMemoNow('${o.id}')" class="text-emerald-700 hover:underline">WhatsApp মেমো</button>
                <button type="button" onclick="editOrderCustomer('${o.id}')" class="text-indigo-700 hover:underline">এডিট</button>
                <button type="button" onclick="deleteOrderDoc('${o.id}')" class="text-rose-600 hover:underline">ডিলিট</button>
              </div>
            </div>
          </div>
        `;
      }).join("");
    };

    window.sendOrderMemoNow = function(id) {
      const o = savedOrders.find(x => x.id === id);
      if (!o) return;
      if (waIsOn()) { waDeliver(o.custPhone, waBuildMemoMessage(o), [], nltMetaCtxFromOrder(o)); return; }
      const text = buildDirectMemoText(o);
      if (!isKarigarMobileDevice()) return openWhatsAppDirect(o.custPhone, text);
      (async () => {
        let files = [];
        try {
          // ছবিসহ মেমো/ইনভয়েস তৈরি হয় canvas.toBlob() দিয়ে এবং সরাসরি Blob থেকে File
          // বানানো হয় — আগের মতো fetch(dataURL) করা হয় না, তাই মোবাইলে মেমরি ওভারফ্লো
          // হয়ে অ্যাপ ক্র্যাশ করার সম্ভাবনা থাকে না।
          const imageResult = await generateCustomerMemoCanvasDataUrl(o);
          const file = await toFileFromImageResult(imageResult, `Memo-${o.memoNo || 'order'}.jpg`, 'image/jpeg');
          if (file) files = [file];
        } catch (e) { console.warn('memo image failed', e); }
        // টেমপ্লেট/ছবিসহ পাঠানোর সময় ক্যাপশনে শুধু স্ট্যাটাস লিংকটাই যাবে — নাম/বিল/বকেয়া
        // ইত্যাদি বাকি সব তথ্য তো ছবির মধ্যেই লেখা আছে। পুরো বিস্তারিত টেক্সট (buildDirectMemoText)
        // শুধুই "💬 WhatsApp-এ লেখা পাঠান" (টেক্সট-শুধু) বাটনে ব্যবহার হবে, ইচ্ছা করলে সেটাও পাঠানো যাবে।
        const statusLink = typeof getCustomerStatusLink === 'function' ? getCustomerStatusLink(o) : '';
        const imageCaptionText = statusLink
          ? `🔗 স্ট্যাটাস ও হোম ডেলিভারি লিংক: ${statusLink}`
          : '';
        nltShowShareSheet({ title: `মেমো #${o.memoNo || '-'} — ${o.custName}`, text, imageCaptionText, phone: o.custPhone, files });
      })();
    };
    window.__sendOrderMemoNow = sendOrderMemoNow;

    window.editOrderCustomer = function(id) {
      if (typeof nltOpenOrderEdit === 'function') return nltOpenOrderEdit(id);
      return window.__legacyEditOrderCustomer(id);
    };
    window.__legacyEditOrderCustomer = async function(id) {
      const o = savedOrders.find(x => x.id === id);
      if (!o) return;
      const newName = prompt("কাস্টমারের নাম:", o.custName);
      if (newName === null) return;
      const newAddr = prompt("কাস্টমারের ঠিকানা:", o.custAddress || "");
      if (newAddr === null) return;
      const newDate = prompt("ডেলিভারি তারিখ:", o.deliveryDate);
      if (newDate === null) return;
      await updateDoc(doc(db, "erp_orders", id), {
        custName: newName.trim() || o.custName,
        custAddress: newAddr.trim(),
        deliveryDate: newDate.trim() || o.deliveryDate
      });
    };

    window.deleteOrderDoc = async function(id) {
      if (!confirm("এই অর্ডারটি ডিলিট করতে চান?")) return;
      await deleteDoc(doc(db, "erp_orders", id));
    };

    window.renderShopDelivery = function() {
      const box = document.getElementById("shop-delivery-list");
      if (!box) return;
      const query = (document.getElementById('shop-delivery-search')?.value || '').trim().toLowerCase();
      const rows = savedOrders.filter(o => !query ||
        String(o.memoNo || '').toLowerCase().includes(query) ||
        String(o.custName || '').toLowerCase().includes(query) ||
        String(o.custPhone || '').toLowerCase().includes(query) ||
        String(o.phone || '').toLowerCase().includes(query));
      if (!rows.length) {
        box.innerHTML = `<p class="text-slate-400 col-span-full text-center py-6">${query ? 'এই নাম, ফোন বা মেমো নম্বরে কোনো অর্ডার পাওয়া যায়নি।' : 'ডেলিভারির জন্য কোনো অর্ডার নেই।'}</p>`;
        return;
      }
      box.innerHTML = rows.map(o => `
        <div class="border rounded-xl p-4 bg-slate-50 space-y-3">
          <div class="flex justify-between items-start">
            <div>
              <h4 class="font-bold text-slate-800">#${o.memoNo || '-'} • ${o.custName} (${o.custPhone})</h4>
              <p class="text-xs text-slate-500">মোট: ₹${o.totalBill} • জমা: ₹${o.advance} • বর্তমান বাকি: <b class="text-rose-600">₹${o.dueAmount}</b></p>
            </div>
            <span class="text-xs font-bold px-2.5 py-1 rounded-full ${o.delivered ? 'bg-emerald-100 text-emerald-800' : 'bg-indigo-100 text-indigo-800'}">
              ${o.delivered ? 'Completed' : (o.workStatus || 'Pending')}
            </span>
          </div>

          <div>${nltDetailsBtn('order', o.id)}</div>

          <div class="rounded-lg border-2 border-emerald-300 bg-emerald-50 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
            <span class="text-xs font-bold text-emerald-900">💰 ডিসকাউন্ট-পরবর্তী ফাইনাল প্রাইস</span>
            <span class="text-right">
              <b id="delFinal-${o.id}" class="text-lg text-emerald-800">₹${nltShopFinal(o, o.discount).final}</b>
              <span id="delFinalNote-${o.id}" class="block text-[10px] text-slate-600">${nltShopFinalNote(nltShopFinal(o, o.discount))}</span>
            </span>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div>
              <label class="block text-[11px] font-bold text-slate-700 mb-1">💵 আজ বকেয়া নেওয়া হচ্ছে (₹)</label>
              <input type="number" id="delPay-${o.id}" placeholder="বকেয়া নেওয়া (₹)" value="${o.dueAmount}" oninput="this.dataset.userEdited='1'" class="w-full border rounded-lg px-2.5 py-1.5 text-xs bg-white">
            </div>
            <div>
              <label class="block text-[11px] font-bold text-amber-800 mb-1">🏷️ ছাড় / ডিসকাউন্ট (₹) — বকেয়া থেকে বাদ যাবে (না দিলে ০)</label>
              <input type="number" id="delDisc-${o.id}" placeholder="ডিসকাউন্ট (₹)" value="${o.discount || 0}" min="0" oninput="nltShopDeliveryRecalc('${o.id}')" class="w-full border rounded-lg px-2.5 py-1.5 text-xs bg-white">
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-700 mb-1">🔑 কাস্টমারের মেমো OTP</label>
              <input type="text" id="delOtp-${o.id}" placeholder="মেমো OTP (কাস্টমারের ৪ সংখ্যার OTP)" class="w-full border rounded-lg px-2.5 py-1.5 text-xs bg-white">
            </div>
          </div>

          <div class="flex flex-wrap justify-between items-center gap-2 pt-2 border-t text-xs font-bold">
            <button type="button" onclick="completeShopDelivery('${o.id}')" class="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg">
              ✅ OTP মিলিয়ে ডেলিভারি কমপ্লিট
            </button>
            <div class="flex gap-2">
              <button type="button" onclick="sendReadyWhatsApp('${o.id}')" class="text-emerald-700 hover:underline">মাল রেডি WhatsApp</button>
              <button type="button" onclick="deleteOrderDoc('${o.id}')" class="text-rose-600 hover:underline">ডিলিট</button>
            </div>
          </div>
        </div>
      `).join("");
    };

    window.completeShopDelivery = async function(id) {
      const o = savedOrders.find(x => x.id === id);
      if (!o) return;
      if (nltShopDeliveryBusy.has(id)) return;           // ডাবল-ক্লিকে দুবার সেভ/মেসেজ ঠেকাতে
      const enteredOtp = (document.getElementById(`delOtp-${id}`).value || "").trim();
      if (o.memoOtp && enteredOtp !== String(o.memoOtp)) {
        // ভুল OTP: ডেলিভারি সেভ হবে না, WhatsApp-এও কিছু যাবে না (সঠিক OTP আর দেখানো হয় না)
        alert("❌ মেমো OTP সঠিক নয়! ডেলিভারি সেভ হয়নি এবং কাস্টমারকে কোনো মেসেজও যায়নি।");
        return;
      }
      const paidNow = Math.max(0, Number(document.getElementById(`delPay-${id}`).value) || 0);
      const fin = nltShopFinal(o, document.getElementById(`delDisc-${id}`).value);
      const discountAmt = fin.applied;                    // বকেয়ার বেশি ডিসকাউন্ট কেটে বকেয়া পর্যন্ত সীমিত
      const newAdvance = (Number(o.advance) || 0) + paidNow;
      const newDue = Math.max(0, (Number(o.totalBill) || 0) - newAdvance - discountAmt);

      nltShopDeliveryBusy.add(id);
      try {
        await updateDoc(doc(db, "erp_orders", id), {
          advance: newAdvance,
          discount: discountAmt,
          dueAmount: newDue,
          delivered: true,
          workStatus: "ডেলিভারি সম্পন্ন"
        });
      } catch (err) {
        console.error('shop delivery save failed', err);
        nltShopDeliveryBusy.delete(id);
        alert("❌ ডেলিভারি সেভ হয়নি, তাই কাস্টমারকে কোনো মেসেজ যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।");
        return;
      }
      nltShopDeliveryBusy.delete(id);
      if (paidNow > 0 && typeof recordCustomerDuePaymentLog === "function") {
        recordCustomerDuePaymentLog(o.id, o.custName, paidNow, newDue);
      }

      // সেভ সফল হওয়ার পরেই কাস্টমারের রেজিস্টার্ড নম্বরে ডেলিভারি কনফার্মেশন
      let waNote = '';
      try {
        if (!waNormalizePhone(o.custPhone)) {
          waNote = '\n⚠️ কাস্টমারের মোবাইল নম্বর ঠিক নেই, তাই WhatsApp মেসেজ যায়নি।';
        } else {
          openWhatsAppDirect(o.custPhone, nltBuildDeliveryConfirmText(o, fin, paidNow, newDue), { name: o.custName, memo: o.memoNo, total: fin.total, advance: fin.adv, discount: fin.applied, final: fin.final, paid_now: paidNow, due: newDue, phone: o.custPhone });
          waNote = waIsOn() ? '\n📲 কাস্টমারকে WhatsApp কনফার্মেশন পাঠানো হয়েছে।' : '\n📲 WhatsApp খুলেছে — মেসেজটি "Send" চাপুন।';
        }
      } catch (err) {
        console.warn('delivery confirmation message failed', err);
        waNote = '\n⚠️ WhatsApp মেসেজ পাঠানো যায়নি (ডেলিভারি কিন্তু সেভ হয়েছে)।';
      }
      alert("✅ ডেলিভারি সফলভাবে কমপ্লিট হয়েছে!" + waNote);
    };

    window.populateDueSelect = function() {
      const sel = document.getElementById("due-customer-select");
      if (!sel) return;
      const groups = new Map();
      savedOrders.filter(o => Number(o.dueAmount) > 0).forEach(o => {
        const key = normalizePhoneKey(o.custPhone) || `name:${String(o.custName||'').toLowerCase()}`;
        if (!groups.has(key)) groups.set(key, { key, name:o.custName, phone:o.custPhone, due:0, orders:[] });
        const g = groups.get(key);
        g.due += Number(o.dueAmount)||0;
        g.orders.push(o);
      });
      const list = Array.from(groups.values());
      sel.innerHTML = list.length
        ? list.map(g => `<option value="${g.key}">${g.name} (${g.phone || '-'}) — সর্বমোট বকেয়া ₹${g.due}</option>`).join("")
        : `<option value="">কোনো কাস্টমার বকেয়া নেই</option>`;
      if (typeof renderCustomerDueHistory === "function") renderCustomerDueHistory();
    };

    window.collectCustomerDue = async function() {
      const customerKey = document.getElementById("due-customer-select").value;
      let amount = Number(document.getElementById("due-customer-amount").value) || 0;
      if (!customerKey || amount <= 0) return alert("কাস্টমার ও জমার সঠিক পরিমাণ দিন।");
      const customerOrders = savedOrders
        .filter(o => (normalizePhoneKey(o.custPhone) || `name:${String(o.custName||'').toLowerCase()}`) === customerKey && Number(o.dueAmount) > 0)
        .sort((a,b)=>String(a.deliveryDate||'').localeCompare(String(b.deliveryDate||'')));
      const totalDue = customerOrders.reduce((sum,o)=>sum+(Number(o.dueAmount)||0),0);
      if (amount > totalDue) return alert(`জমার পরিমাণ মোট বকেয়া ₹${totalDue} টাকার বেশি হতে পারবে না।`);
      for (const o of customerOrders) {
        if (amount <= 0) break;
        const paidForOrder = Math.min(amount, Number(o.dueAmount)||0);
        const newAdv = (Number(o.advance)||0) + paidForOrder;
        const newDue = Math.max(0, (Number(o.totalBill)||0) - newAdv - (Number(o.discount)||0));
        await updateDoc(doc(db, "erp_orders", o.id), { advance:newAdv, dueAmount:newDue });
        if (typeof recordCustomerDuePaymentLog === "function") recordCustomerDuePaymentLog(o.id, o.custName, paidForOrder, newDue);
        amount -= paidForOrder;
      }
      document.getElementById("due-customer-amount").value = "";
      alert("✅ কাস্টমারের মোট বকেয়া থেকে পেমেন্ট আপডেট হয়েছে!");
    };

  
window.dispatchEvent(new Event('nlt-backend-ready'));
} catch (e) {
  console.error('Firebase load failed:', e);
  alert('সার্ভার সংযোগ লোড হয়নি। ইন্টারনেট চালু করে পেজটি আবার খুলুন।');
}
})();

/* ================= এমার্জেন্সি অর্ডার (পুজো / বিয়ে) ================= */
function emgEsc(v) {
  return String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function emgLabel(order) {
  if (!order || order.emergency !== true) return '';
  if (order.emergencyType) return order.emergencyType;
  if (order.emergencyPuja && order.emergencyBiye) return 'পুজো ও বিয়ে';
  if (order.emergencyPuja) return 'পুজো';
  if (order.emergencyBiye) return 'বিয়ে';
  return 'এমার্জেন্সি';
}

function emgDaysLeft(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr + 'T00:00:00');
  if (isNaN(d)) return null;
  const t = new Date(); t.setHours(0, 0, 0, 0);
  return Math.round((d - t) / 86400000);
}

function emgDaysText(o) {
  if (o.delivered) return '<span class="text-emerald-700 font-bold">✅ ডেলিভারি সম্পন্ন</span>';
  const n = emgDaysLeft(o.deliveryDate);
  if (n === null) return '';
  if (n < 0) return `<span class="text-rose-700 font-extrabold">⚠️ ${Math.abs(n)} দিন দেরি হয়ে গেছে</span>`;
  if (n === 0) return '<span class="text-rose-700 font-extrabold">🔥 আজই ডেলিভারি</span>';
  if (n === 1) return '<span class="text-orange-700 font-extrabold">⏰ আগামীকাল ডেলিভারি</span>';
  return `<span class="text-amber-800 font-bold">আর ${n} দিন বাকি</span>`;
}

function emgItemMeasurements(item) {
  const categories = item.measurementCategories || {
    ...(item.bodyMeasurements && Object.keys(item.bodyMeasurements).length ? { body: item.bodyMeasurements } : {}),
    ...(item.measurements && Object.keys(item.measurements).length ? { blouse: item.measurements } : {}),
    ...(item.churidarMeasurements && Object.keys(item.churidarMeasurements).length ? { churidar: item.churidarMeasurements } : {})
  };
  const names = { body: 'বডি মাপ', blouse: 'ব্লাউজ মাপ', churidar: 'চুরিদার মাপ' };
  return Object.entries(categories || {}).map(([cat, values]) => {
    const details = Object.entries(values || {})
      .filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '')
      .map(([k, v]) => `${emgEsc(k)}: <b>${emgEsc(v)}</b>`).join(' • ');
    return details ? `<p><span class="font-bold text-indigo-900">[${emgEsc(names[cat] || cat)}]</span> ${details}</p>` : '';
  }).filter(Boolean).join('');
}

function emgGetOrders() {
  return (Array.isArray(savedOrders) ? savedOrders : []).filter(o => o && o.emergency === true);
}

function updateEmergencyBadges() {
  const pending = emgGetOrders().filter(o => !o.delivered).length;
  ['sidebar-emg-badge', 'mobile-emg-badge'].forEach(id => {
    const b = document.getElementById(id);
    if (!b) return;
    if (pending > 0) { b.innerText = pending; b.classList.remove('hidden'); }
    else b.classList.add('hidden');
  });
  const headBtn = document.getElementById('header-emg-notif-btn');
  const headCount = document.getElementById('header-emg-count');
  if (headCount) headCount.innerText = pending;
  if (headBtn) headBtn.classList.toggle('hidden', pending === 0);
}

function emgOrderCardHtml(o) {
  const items = Array.isArray(o.items) ? o.items : [];
  const label = emgLabel(o);
  const itemsHtml = items.map((it, idx) => `
    <div class="rounded-lg border bg-white p-2.5 space-y-1 text-xs text-slate-700">
      <p class="font-bold text-slate-900 text-sm">${idx + 1}. ${emgEsc(it.garment || 'পোশাক')}${it.designNo ? ` <span class="text-[11px] font-semibold text-slate-500">(ডিজাইন: ${emgEsc(it.designNo)})</span>` : ''}</p>
      <p>কারিগর: <b>${emgEsc(it.tailor || '-')}</b> • মজুরি: <b>₹${emgEsc(it.price ?? '-')}</b></p>
      ${emgItemMeasurements(it) || '<p class="text-slate-400">মাপ উল্লেখ করা হয়নি</p>'}
      ${it.extraNotes ? `<p class="rounded bg-orange-50 border border-orange-200 px-2 py-1">📝 ${emgEsc(it.extraNotes)}</p>` : ''}
      ${it.samplePhoto ? `<img loading="lazy" src="${it.samplePhoto}" onclick="openPhotoZoom(this.src, '${emgEsc(it.garment || 'পোশাক')} - স্যাম্পল')" class="w-14 h-14 object-cover rounded border cursor-zoom-in">` : ''}
    </div>`).join('');
  return `
    <div class="rounded-2xl border-2 ${o.delivered ? 'border-emerald-200 bg-emerald-50/40' : 'border-rose-300 bg-rose-50/60'} p-4 space-y-3">
      <div class="flex flex-wrap justify-between items-start gap-2">
        <div>
          <span class="text-[11px] font-bold bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded">মেমো #${emgEsc(o.memoNo || '-')}</span>
          <span class="text-[11px] font-extrabold bg-rose-600 text-white px-2 py-0.5 rounded ml-1">🚨 ${emgEsc(label)}</span>
          <h4 class="font-extrabold text-slate-900 mt-1.5 text-base">${emgEsc(o.custName)}</h4>
          <p class="text-xs text-slate-600">📞 <a href="tel:${emgEsc(o.custPhone)}" class="underline font-semibold">${emgEsc(o.custPhone)}</a>${o.custAddress ? ` • 📍 ${emgEsc(o.custAddress)}` : ''}</p>
        </div>
        <div class="text-right text-xs">
          <p class="font-bold text-slate-800">ডেলিভারি: ${emgEsc(o.deliveryDate || '-')}</p>
          <p>${emgDaysText(o)}</p>
          <p class="text-slate-500 mt-0.5">স্ট্যাটাস: <b>${emgEsc(o.delivered ? 'ডেলিভারি সম্পন্ন' : (o.workStatus || 'Processing'))}</b></p>
        </div>
      </div>
      <div class="space-y-2">${itemsHtml || '<p class="text-xs text-slate-400">আইটেমের তথ্য নেই</p>'}</div>
      <div class="rounded-lg bg-white border p-2.5 text-xs flex flex-wrap gap-x-4 gap-y-1">
        ${Number(o.otherCharge) > 0 ? `<span>আদার্স চার্জ: <b>₹${emgEsc(o.otherCharge)}</b></span>` : ''}
        <span>মোট বিল: <b>₹${emgEsc(o.totalBill)}</b></span>
        <span>জমা: <b>₹${emgEsc(o.advance)}</b></span>
        <span class="text-rose-700">বাকি: <b>₹${emgEsc(o.dueAmount)}</b></span>
        <span>OTP: <b>${emgEsc(o.memoOtp || '-')}</b></span>
      </div>
      <div class="flex flex-wrap gap-2 text-xs font-bold">
        <button type="button" onclick="switchTab('customer-photo-measurements')" class="bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-lg">📏 মাপ ঘর</button>
        ${o.delivered ? '' : `<button type="button" onclick="sendReadyWhatsApp('${o.id}')" class="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg">✅ মাল রেডি + WhatsApp</button>
        <button type="button" onclick="updateOrderWorkStatus('${o.id}', 'ডেলিভারি সম্পন্ন')" class="bg-slate-700 hover:bg-slate-800 text-white px-3 py-1.5 rounded-lg">🛍️ ডেলিভারি সম্পন্ন</button>`}
      </div>
    </div>`;
}

window.renderEmergencyOrders = function () {
  updateEmergencyBadges();
  const box = document.getElementById('emergency-orders-container');
  if (!box) return;
  const filter = document.getElementById('emg-filter')?.value || 'pending';
  const q = (document.getElementById('emg-search')?.value || '').toLowerCase();
  const all = emgGetOrders();
  let list = all.filter(o => {
    if (filter === 'pending' && o.delivered) return false;
    if (filter === 'done' && !o.delivered) return false;
    if (filter === 'puja' && !(o.emergencyPuja || /পুজো/.test(emgLabel(o)))) return false;
    if (filter === 'biye' && !(o.emergencyBiye || /বিয়ে/.test(emgLabel(o)))) return false;
    if (!q) return true;
    return (o.custName || '').toLowerCase().includes(q) || (o.custPhone || '').includes(q) || String(o.memoNo || '').includes(q);
  });
  list.sort((a, b) => String(a.deliveryDate || '9999').localeCompare(String(b.deliveryDate || '9999')));
  const pending = all.filter(o => !o.delivered).length;
  const sum = document.getElementById('emg-summary');
  if (sum) sum.innerText = `মোট এমার্জেন্সি: ${all.length} • ডেলিভারি বাকি: ${pending} (ডেলিভারির তারিখ অনুযায়ী সাজানো)`;
  box.innerHTML = list.length ? list.map(emgOrderCardHtml).join('') : '<p class="text-center text-slate-400 col-span-full py-6">কোনো এমার্জেন্সি অর্ডার পাওয়া যায়নি।</p>';
};

function emgBeep() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [0, 0.25].forEach(t => {
      const osc = ctx.createOscillator(); const gain = ctx.createGain();
      osc.type = 'square'; osc.frequency.value = 880;
      gain.gain.value = 0.08;
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(ctx.currentTime + t); osc.stop(ctx.currentTime + t + 0.18);
    });
    setTimeout(() => ctx.close && ctx.close(), 1200);
  } catch (_) {}
  try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (_) {}
}

function emgShowAlert(o) {
  document.getElementById('emg-alert-modal')?.remove();
  const wrap = document.createElement('div');
  wrap.id = 'emg-alert-modal';
  wrap.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,.65);display:flex;align-items:center;justify-content:center;padding:12px;';
  wrap.innerHTML = `
    <div style="max-width:560px;width:100%;max-height:90vh;overflow:auto;background:#fff;border-radius:18px;border:3px solid #e11d48;box-shadow:0 20px 50px rgba(0,0,0,.4)">
      <div style="background:#e11d48;color:#fff;padding:12px 16px;font-weight:800;font-size:16px">🚨 নতুন এমার্জেন্সি অর্ডার — ${emgEsc(emgLabel(o))}</div>
      <div style="padding:12px 14px">${emgOrderCardHtml({ ...o, delivered: false })}</div>
      <div style="display:flex;gap:8px;padding:0 14px 14px">
        <button type="button" id="emg-alert-view" style="flex:1;background:#4f46e5;color:#fff;font-weight:700;border-radius:10px;padding:10px">📋 এমার্জেন্সি তালিকায় দেখুন</button>
        <button type="button" id="emg-alert-close" style="flex:1;background:#e2e8f0;color:#0f172a;font-weight:700;border-radius:10px;padding:10px">বন্ধ করুন</button>
      </div>
    </div>`;
  document.body.appendChild(wrap);
  wrap.querySelector('#emg-alert-close').onclick = () => wrap.remove();
  wrap.querySelector('#emg-alert-view').onclick = () => { wrap.remove(); switchTab('emergency-orders'); };
  emgBeep();
}

let emgFirstSnapshotDone = false;
function emgHandleSnapshot(snap) {
  updateEmergencyBadges();
  if (document.getElementById('tab-emergency-orders') && !document.getElementById('tab-emergency-orders').classList.contains('hidden')) renderEmergencyOrders();
  const portal = typeof getPortalMode === 'function' ? getPortalMode() : null;
  if (!emgFirstSnapshotDone) { emgFirstSnapshotDone = true; return; }
  if (portal) return;
  snap.docChanges().forEach(ch => {
    if (ch.type !== 'added') return;
    const o = savedOrders.find(x => x.id === ch.doc.id);
    if (o && o.emergency === true && !o.delivered) emgShowAlert(o);
  });
}

/* ================= নতুন অর্ডার: সব ক্লিয়ার, মেমো কার্ড বন্ধ, ফোন শুধু নম্বর ================= */
function hideLatestMemoCard() {
  const card = document.getElementById('latest-memo-preview-card');
  if (card) card.classList.add('hidden');
}

// বাংলা অঙ্ক ইংরেজিতে বদলে শুধু ডিজিট রাখে
function sanitizeCustPhoneInput(el) {
  const bn = '০১২৩৪৫৬৭৮৯';
  const cleaned = String(el.value || '')
    .replace(/[০-৯]/g, d => String(bn.indexOf(d)))
    .replace(/\D/g, '')
    .slice(0, 15);
  if (el.value !== cleaned) el.value = cleaned;
  hideLatestMemoCard();
}

window.clearNewOrderForm = function (skipConfirm) {
  const hasData = orderCart.length ||
    ['cust-name', 'cust-phone', 'cust-address', 'customer-directory-search', 'delivery-date', 'advance-paid', 'item-other-charge']
      .some(id => { const v = (document.getElementById(id)?.value || '').trim(); return v && v !== '0'; });
  if (skipConfirm !== true && hasData && !confirm('নতুন অর্ডারের ফর্মের সব তথ্য (কাস্টমার, কার্ট, মাপ) মুছে ফেলবেন?')) return;

  ['cust-name', 'cust-phone', 'cust-address', 'customer-directory-search', 'delivery-date', 'item-other-charge'].forEach(id => {
    const el = document.getElementById(id); if (el) el.value = '';
  });
  const adv = document.getElementById('advance-paid'); if (adv) adv.value = '0';
  ['emg-puja', 'emg-biye'].forEach(id => { const el = document.getElementById(id); if (el) el.checked = false; });
  const dd = document.getElementById('customer-suggestion-dropdown'); if (dd) dd.classList.add('hidden');

  orderCart = [];
  if (typeof resetItemFormInputs === 'function') resetItemFormInputs();
  currentPmPhotosBase64 = [];
  const pmBox = document.getElementById('pm-photo-preview-box'); if (pmBox) pmBox.innerHTML = '';
  if (typeof renderNewOrderCatalogPreviews === 'function') renderNewOrderCatalogPreviews();
  renderCart();
  hideLatestMemoCard();
  if (typeof nltSaveDraft === 'function') nltSaveDraft();
};

// কাস্টমার নাম লেখা শুরু করলেও আগের অর্ডারের মেমো কার্ড সরে যাবে
document.addEventListener('input', e => {
  if (e.target && (e.target.id === 'cust-name' || e.target.id === 'customer-directory-search')) hideLatestMemoCard();
});

/* =====================================================================
   v10 আপডেট
   ১) মোবাইল মেনু (ড্রয়ার + স্ক্রলযোগ্য চিপ-বার, কারিগর/সাপ্লায়ার সহ সব আইটেম)
   ২) কারিগর ও সাপ্লায়ার খাতায় From/To ডেট-রেঞ্জ ফিল্টার ও রিয়েল-টাইম সামারি
   ৩) অর্ডার/মাপ/দোকান-ডেলিভারি কার্ডে "বিস্তারিত ও ছবি দেখুন" মডাল
   ৪) Settings-এ Meta WhatsApp Cloud API কনফিগ (টোকেন স্থায়ীভাবে সেভ হয় না)
   ===================================================================== */

function nltEsc(v) {
  return String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}
function nltMoney(n) {
  const x = Math.round((Number(n) || 0) * 100) / 100;
  return (x < 0 ? '−₹' : '₹') + Math.abs(x);
}

/* ---------- মোবাইল ড্রয়ার ও চিপ-বার ---------- */
function nltSyncMobileNav(tabId) {
  const key = (tabId === 'orders-list' && typeof filterNext7DaysActive !== 'undefined' && filterNext7DaysActive) ? 'orders-7' : tabId;
  document.querySelectorAll('[data-nlt-tab]').forEach(b => b.classList.toggle('nlt-chip-active', b.getAttribute('data-nlt-tab') === key));
  const bar = document.getElementById('nlt-chipbar');
  const act = bar && bar.querySelector('.nlt-chip-active');
  if (act && act.scrollIntoView) { try { act.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); } catch (_) {} }
}
function nltOpenDrawer() {
  const d = document.getElementById('nlt-drawer-modal');
  if (!d) return;
  d.classList.remove('hidden');
  nltSyncMobileNav(activeTabId);
  const act = d.querySelector('nav .nlt-chip-active');
  if (act && act.scrollIntoView) { try { act.scrollIntoView({ block: 'center' }); } catch (_) {} }
}
function nltCloseDrawer() { document.getElementById('nlt-drawer-modal')?.classList.add('hidden'); }

const nltPrevSwitchTab = switchTab;
switchTab = function (tabId, pushHistory = true) {
  nltPrevSwitchTab(tabId, pushHistory);
  const eff = activeTabId;
  try {
    if (eff === 'karigar-ledger') renderKarigarLedger();
    if (eff === 'supplier-ledger') renderSupplierLedger();
  } catch (e) { console.warn('ledger render skipped', e); }
  nltSyncMobileNav(eff);
};

/* ---------- কারিগর / সাপ্লায়ার খাতা: ডেট-রেঞ্জ ফিল্টার ---------- */
const NLT_LEDGER = {
  karigar: {
    records: () => karigarRecords, list: 'karigarLedgerList', pay: 'payKarigarSelect', mat: 'kMatKarigarSelect',
    none: 'কোনো কারিগর নেই', empty: 'কারিগরের খাতা খালি।', desc: 'work',
    edit: 'editKarigarRecord', share: 'shareKarigarWhatsApp', del: 'deleteKarigarRecord', totalLabel: 'মোট কাজ'
  },
  supplier: {
    records: () => supplierRecords, list: 'supplierLedgerList', pay: 'paySupplierSelect', mat: 'sMatSupplierSelect',
    none: 'কোনো সাপ্লায়ার নেই', empty: 'সাপ্লায়ারের খাতা খালি।', desc: 'items',
    edit: 'editSupplierRecord', share: 'shareSupplierWhatsApp', del: 'deleteSupplierRecord', totalLabel: 'মোট বিল/কেনা'
  }
};

function nltLedgerRange(kind) {
  let from = document.getElementById(kind + '-date-from')?.value || '';
  let to = document.getElementById(kind + '-date-to')?.value || '';
  let swapped = false;
  if (from && to && from > to) { const t = from; from = to; to = t; swapped = true; }
  return { from, to, active: !!(from || to), swapped };
}
function nltLedgerRows(rec, range) {
  return (Array.isArray(rec.dueHistory) ? rec.dueHistory : []).filter(h => {
    const d = String(h.date || '').slice(0, 10);
    return (!range.from || d >= range.from) && (!range.to || d <= range.to);
  });
}
function nltIsSettlementRow(h) {
  return !(Number(h.dueAdded) > 0) && /পরিশোধ/.test(String(h.note || ''));
}
// Total = নতুন কাজ/বিল (পুরনো বকেয়া পরিশোধ বাদে), Paid = সব জমা/পরিশোধ, Due = Total − Paid
function nltRowsTotals(rows) {
  let total = 0, paid = 0;
  rows.forEach(h => {
    const da = Number(h.dueAdded) || 0, pa = Number(h.paidAdded) || 0;
    paid += pa;
    if (!nltIsSettlementRow(h)) total += da + pa;
  });
  return { total, paid, due: total - paid };
}
function nltLedgerFilterChanged(kind) { nltRenderLedger(kind); }
function nltResetLedgerRange(kind) {
  const f = document.getElementById(kind + '-date-from'), t = document.getElementById(kind + '-date-to');
  if (f) f.value = '';
  if (t) t.value = '';
  nltRenderLedger(kind);
}

function nltRenderLedger(kind) {
  const cfg = NLT_LEDGER[kind];
  const box = document.getElementById(cfg.list);
  if (!cfg || !box) return;
  const recs = cfg.records();

  const sel = document.getElementById(cfg.pay), matSel = document.getElementById(cfg.mat);
  const keepSel = sel ? sel.value : '', keepMat = matSel ? matSel.value : '';
  const opts = recs.length
    ? recs.map(r => `<option value="${nltEsc(r.id)}">${nltEsc(r.name)} (${nltEsc(r.phone)}) — মোট বকেয়া ₹${Number(r.due) || 0}</option>`).join('')
    : `<option value="">${cfg.none}</option>`;
  if (sel) { sel.innerHTML = opts; if (keepSel && recs.some(r => r.id === keepSel)) sel.value = keepSel; }
  if (matSel) { matSel.innerHTML = opts; if (keepMat && recs.some(r => r.id === keepMat)) matSel.value = keepMat; }

  const R = nltLedgerRange(kind);
  const shown = R.active ? recs.filter(r => nltLedgerRows(r, R).length) : recs;

  let tTotal = 0, tPaid = 0, tDue = 0;
  if (R.active) {
    shown.forEach(r => { const t = nltRowsTotals(nltLedgerRows(r, R)); tTotal += t.total; tPaid += t.paid; tDue += t.due; });
  } else {
    recs.forEach(r => { const p = Number(r.paid) || 0, d = Number(r.due) || 0; tPaid += p; tDue += d; tTotal += p + d; });
  }
  const sumBox = document.getElementById(kind + '-range-summary');
  if (sumBox) {
    const rangeText = R.active
      ? `📅 ${R.from || 'শুরু'} থেকে ${R.to || 'আজ পর্যন্ত'} • ${shown.length}টি খাতায় লেনদেন আছে${R.swapped ? ' (তারিখ উল্টে ছিল, ঠিক করে দেখানো হয়েছে)' : ''}`
      : 'সব সময়ের হিসাব (তারিখ বাছাই করলে সেই সময়ের হিসাব দেখাবে)';
    sumBox.innerHTML = `
      <div class="rounded-lg bg-white border p-2"><p class="text-[11px] font-bold text-slate-500">${cfg.totalLabel} (Total)</p><p class="text-base sm:text-lg font-extrabold text-indigo-900">${nltMoney(tTotal)}</p></div>
      <div class="rounded-lg bg-white border p-2"><p class="text-[11px] font-bold text-slate-500">জমা/পরিশোধ (Paid)</p><p class="text-base sm:text-lg font-extrabold text-emerald-700">${nltMoney(tPaid)}</p></div>
      <div class="rounded-lg bg-white border p-2"><p class="text-[11px] font-bold text-slate-500">বাকি (Due)</p><p class="text-base sm:text-lg font-extrabold ${tDue > 0 ? 'text-rose-700' : 'text-emerald-700'}">${nltMoney(tDue)}</p></div>
      <p class="col-span-3 text-[11px] text-slate-600 text-left">${rangeText}${R.active && tDue < 0 ? ' • বাকি ঋণাত্মক মানে এই সময়ে আগের বকেয়াও পরিশোধ হয়েছে' : ''}</p>`;
  }

  if (!shown.length) {
    box.innerHTML = `<p class="text-slate-400 col-span-full text-center py-4">${R.active ? 'এই তারিখ-সীমায় কোনো লেনদেন নেই।' : cfg.empty}</p>`;
    return;
  }
  box.innerHTML = shown.map(r => {
    const rows = R.active ? nltLedgerRows(r, R) : (Array.isArray(r.dueHistory) ? r.dueHistory : []).slice(0, 4);
    const histHtml = rows.map(h =>
      `<div class="text-[11px] text-slate-600 flex justify-between gap-2"><span>📅 ${nltEsc(h.date)}: ${nltEsc(h.note || 'হিসাব')}</span><span class="shrink-0">+${h.dueAdded ? 'বাকি ₹' + (Number(h.dueAdded) || 0) : ''}${h.paidAdded ? ' জমা ₹' + (Number(h.paidAdded) || 0) : ''}</span></div>`
    ).join('');
    const rt = R.active ? nltRowsTotals(rows) : null;
    const rangeChips = rt ? `
      <div class="grid grid-cols-3 gap-1.5 text-center text-[11px] font-bold">
        <span class="rounded bg-indigo-50 text-indigo-900 py-1">${cfg.totalLabel} ${nltMoney(rt.total)}</span>
        <span class="rounded bg-emerald-50 text-emerald-800 py-1">জমা ${nltMoney(rt.paid)}</span>
        <span class="rounded ${rt.due > 0 ? 'bg-rose-50 text-rose-800' : 'bg-emerald-50 text-emerald-800'} py-1">বাকি ${nltMoney(rt.due)}</span>
      </div>` : '';
    const id = nltEsc(r.id), due = Number(r.due) || 0;
    return `
      <div class="p-4 rounded-xl border bg-slate-50 space-y-2">
        <div class="flex justify-between gap-2">
          <div class="min-w-0">
            <h4 class="font-bold text-slate-800 break-words">${nltEsc(r.name)}</h4>
            <p class="text-xs text-slate-500 break-words">📞 ${nltEsc(r.phone)} ${r[cfg.desc] ? '• ' + nltEsc(r[cfg.desc]) : ''}</p>
            <p class="text-xs text-emerald-700 font-semibold mt-0.5">মোট জমা/পরিশোধিত: ₹${Number(r.paid) || 0}</p>
          </div>
          <span class="shrink-0 h-fit text-xs font-bold px-2.5 py-0.5 rounded-full ${due > 0 ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'}">মোট বাকি: ₹${due}</span>
        </div>
        ${rangeChips}
        ${histHtml ? `<div class="p-2 rounded-lg bg-white border space-y-1 ${R.active ? 'max-h-48 overflow-y-auto' : ''}">${histHtml}</div>` : ''}
        <div class="pt-2 border-t flex justify-end gap-3 text-xs font-bold">
          <button type="button" onclick="${cfg.edit}('${id}')" class="text-indigo-700 hover:underline">এডিট</button>
          <button type="button" onclick="${cfg.share}('${id}')" class="text-emerald-700 hover:underline">WhatsApp</button>
          <button type="button" onclick="${cfg.del}('${id}')" class="text-rose-600 hover:underline">ডিলিট</button>
        </div>
      </div>`;
  }).join('');
}

/* ---------- ছবি ও ডিটেইলস মডাল ---------- */
function nltFindDetailRecord(kind, id) {
  if (kind === 'order') return (window.__erpSavedOrders || []).find(o => o && o.id === id);
  if (kind === 'pm') return (Array.isArray(photoMeasurements) ? photoMeasurements : []).find(p => p && p.id === id);
  return null;
}
function nltDetailsBtn(kind, id) {
  const rec = nltFindDetailRecord(kind, id);
  let n = 0;
  try {
    if (rec) {
      if (kind === 'order') (rec.items || []).forEach(it => { n += collectAllItemPhotos(it).length; });
      else n = collectAllItemPhotos(rec).length;
    }
  } catch (_) {}
  return `<button type="button" onclick="nltOpenDetails('${kind}','${nltEsc(id)}')" class="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-indigo-50 hover:bg-indigo-100 border border-indigo-300 text-indigo-900 font-bold text-xs px-3.5 py-2 rounded-lg">🖼️ বিস্তারিত ও ছবি দেখুন${n ? ` (${n}টি ছবি)` : ''}</button>`;
}
function nltPhotoGridHtml(item, titleText) {
  const photos = collectAllItemPhotos(item || {});
  if (!photos.length) return '<div class="rounded-lg border border-dashed border-slate-300 bg-white text-slate-500 text-xs text-center py-3">এই আইটেমে কোনো ছবি নেই</div>';
  return `<div class="grid grid-cols-2 sm:grid-cols-3 gap-2">${photos.map(p => `
    <figure class="rounded-lg overflow-hidden border border-slate-200 bg-white">
      <img loading="lazy" decoding="async" src="${nltEsc(p.src)}" alt="${nltEsc(titleText + ' - ' + p.label)}" onclick="openPhotoZoom(this.src, this.alt)" onerror="photoLoadFailed(this)" class="w-full h-36 object-contain cursor-zoom-in">
      <figcaption class="text-[11px] font-bold text-center text-slate-700 bg-slate-100 py-0.5">${nltEsc(p.label)} • 🔍 ক্লিকে বড়</figcaption>
    </figure>`).join('')}</div>`;
}
function nltMeasHtml(it) {
  let meas = '';
  try { meas = typeof emgItemMeasurements === 'function' ? emgItemMeasurements(it) : ''; } catch (_) {}
  if (meas) return meas;
  const legacy = String(it.measText || '').trim();
  return legacy ? `<p class="whitespace-pre-wrap">${nltEsc(legacy)}</p>` : '<p class="text-slate-400">মাপ উল্লেখ করা হয়নি</p>';
}
function nltOrderDetailsHtml(o) {
  const items = Array.isArray(o.items) ? o.items : [];
  let emg = '';
  try { emg = typeof emgLabel === 'function' ? emgLabel(o) : ''; } catch (_) {}
  const itemsHtml = items.map((it, i) => `
    <section class="rounded-xl border bg-slate-50 p-3 space-y-2">
      <p class="font-bold text-indigo-950">${i + 1}. ${nltEsc(it.garment || 'পোশাক')}${it.designNo ? ` <span class="text-xs font-semibold text-slate-500">(ডিজাইন: ${nltEsc(it.designNo)})</span>` : ''}</p>
      <p class="text-xs text-slate-700">কারিগর: <b>${nltEsc(it.tailor || '-')}</b> • মজুরি: <b>₹${nltEsc(it.price ?? '-')}</b>${it.picoChecked ? ` • পিকো ₹${nltEsc(it.picoPrice)}` : ''}${it.interlockChecked ? ` • ইন্টারলক ₹${nltEsc(it.interlockPrice)}` : ''}</p>
      <div class="text-xs text-slate-800 space-y-0.5">${nltMeasHtml(it)}</div>
      ${it.extraNotes ? `<p class="text-xs rounded bg-orange-50 border border-orange-200 px-2 py-1">📝 ${nltEsc(it.extraNotes)}</p>` : ''}
      ${nltPhotoGridHtml(it, it.garment || 'পোশাক')}
    </section>`).join('');
  return `
    <div class="rounded-xl bg-indigo-50 border border-indigo-100 p-3 space-y-1 text-sm">
      <p><span class="text-[11px] font-bold bg-indigo-900 text-white px-2 py-0.5 rounded">মেমো #${nltEsc(o.memoNo || '-')}</span>${emg ? ` <span class="text-[11px] font-extrabold bg-rose-600 text-white px-2 py-0.5 rounded">🚨 ${nltEsc(emg)}</span>` : ''}</p>
      <p class="font-bold text-slate-900">${nltEsc(o.custName)} <span class="font-normal text-slate-600">📞 ${nltEsc(o.custPhone)}</span></p>
      ${o.custAddress ? `<p class="text-xs text-slate-600">📍 ${nltEsc(o.custAddress)}</p>` : ''}
      <p class="text-xs">ডেলিভারি তারিখ: <b>${nltEsc(o.deliveryDate || '-')}</b> • স্ট্যাটাস: <b>${nltEsc(o.delivered ? 'ডেলিভারি সম্পন্ন' : (o.workStatus || 'Processing'))}</b></p>
      <p class="text-xs">মোট: <b>₹${Number(o.totalBill) || 0}</b> • জমা: <b>₹${Number(o.advance) || 0}</b> • বাকি: <b class="text-rose-700">₹${Number(o.dueAmount) || 0}</b></p>
    </div>
    ${itemsHtml || '<p class="text-slate-400 text-center">কোনো আইটেম নেই।</p>'}`;
}
function nltPmDetailsHtml(p) {
  const title = `${p.garment || 'পোশাক'}${p.itemIndex ? ' (আইটেম ' + p.itemIndex + ')' : ''}`;
  return `
    <div class="rounded-xl bg-indigo-50 border border-indigo-100 p-3 space-y-1 text-sm">
      <p>${p.memoNo ? `<span class="text-[11px] font-bold bg-indigo-900 text-white px-2 py-0.5 rounded">মেমো #${nltEsc(p.memoNo)}</span>` : ''}${p.emergency ? ` <span class="text-[11px] font-extrabold bg-rose-600 text-white px-2 py-0.5 rounded">🚨 এমার্জেন্সি${p.emergencyType ? ' — ' + nltEsc(p.emergencyType) : ''}</span>` : ''}</p>
      <p class="font-bold text-slate-900">${nltEsc(p.name)} — ${nltEsc(title)}</p>
      <p class="text-xs text-slate-600">📞 ${nltEsc(p.phone || '-')} • কারিগর: ${nltEsc(p.tailor || '-')}${p.deliveryDate ? ' • ডেলিভারি: ' + nltEsc(p.deliveryDate) : ''}</p>
      ${p.address ? `<p class="text-xs text-slate-600">📍 ${nltEsc(p.address)}</p>` : ''}
    </div>
    <section class="rounded-xl border-2 border-indigo-200 bg-indigo-50/60 p-3 space-y-1">
      <p class="font-extrabold text-indigo-950">📏 ${nltEsc(typeof getKarigarMeasurementTitle === 'function' ? getKarigarMeasurementTitle(p) : 'মাপ')}</p>
      <div class="text-sm text-slate-800 space-y-0.5">${nltMeasHtml(p)}</div>
    </section>
    <section class="rounded-xl border-2 border-orange-200 bg-orange-50 p-3 space-y-1">
      <p class="font-extrabold text-orange-900">📝 বিবরণ / বিশেষ নির্দেশনা</p>
      <p class="text-sm whitespace-pre-wrap">${nltEsc(p.extraNotes || 'বিশেষ কোনো বিবরণ নেই')}</p>
      ${p.designNo ? `<p class="text-xs">ডিজাইন নম্বর: <b>${nltEsc(p.designNo)}</b></p>` : ''}
    </section>
    <section class="space-y-2">
      <p class="text-xs font-bold text-slate-700">🖼️ স্যাম্পল ও ক্যাটালগ ছবি</p>
      ${nltPhotoGridHtml(p, title)}
    </section>`;
}
function nltOpenDetails(kind, id) {
  const rec = nltFindDetailRecord(kind, id);
  if (!rec) return alert('বিস্তারিত তথ্য পাওয়া যায়নি। পাতাটি রিফ্রেশ করে আবার চেষ্টা করুন।');
  const titleEl = document.getElementById('nlt-detail-title'), body = document.getElementById('nlt-detail-body'), modal = document.getElementById('nlt-detail-modal');
  if (!titleEl || !body || !modal) return;
  if (kind === 'order') {
    titleEl.textContent = `মেমো #${rec.memoNo || '-'} — ${rec.custName || ''}`;
    body.innerHTML = nltOrderDetailsHtml(rec);
  } else {
    titleEl.textContent = `${rec.name || ''} — ${rec.garment || 'পোশাক'}`;
    body.innerHTML = nltPmDetailsHtml(rec);
  }
  body.scrollTop = 0;
  modal.classList.remove('hidden');
}
function nltCloseDetails() {
  const modal = document.getElementById('nlt-detail-modal');
  if (modal) modal.classList.add('hidden');
  const body = document.getElementById('nlt-detail-body');
  if (body) body.innerHTML = '';
}
function toggleZoomImg(img) {
  if (!img) return;
  if (img.dataset.full === '1') {
    img.dataset.full = '0';
    img.style.maxHeight = ''; img.style.maxWidth = ''; img.style.width = '';
    img.classList.add('max-h-[70vh]', 'cursor-zoom-in'); img.classList.remove('cursor-zoom-out');
  } else {
    img.dataset.full = '1';
    img.classList.remove('max-h-[70vh]', 'cursor-zoom-in'); img.classList.add('cursor-zoom-out');
    img.style.maxHeight = 'none'; img.style.maxWidth = 'none'; img.style.width = '170%';
  }
}
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  const zoom = document.getElementById('photo-zoom-modal');
  if (zoom && !zoom.classList.contains('hidden')) return closePhotoZoom();
  const det = document.getElementById('nlt-detail-modal');
  if (det && !det.classList.contains('hidden')) return nltCloseDetails();
  nltCloseDrawer();
});
// জুম বন্ধ হলে আবার স্বাভাবিক সাইজে ফেরা
const nltPrevClosePhotoZoom = closePhotoZoom;
closePhotoZoom = function () {
  const img = document.getElementById('zoom-photo-img');
  if (img && img.dataset.full === '1') toggleZoomImg(img);
  nltPrevClosePhotoZoom();
};

/* ---------- Settings: Meta WhatsApp Cloud API ---------- */
const NLT_META_GRAPH_VERSION = 'v20.0';
var NLT_META_LOCAL_KEY = 'nlt_meta_token_local', NLT_META_REMEMBER_KEY = 'nlt_meta_token_remember';   // শুধু ব্যবহারকারী চেকবক্স দিলে
const NLT_META_TOKEN_KEY = 'nlt_meta_token_session';   // শুধু sessionStorage (ট্যাব বন্ধ হলে মুছে যায়); Firestore/localStorage-এ নয়

function nltMetaEl(id) { return document.getElementById(id); }
function nltMetaStatus(msg, ok) {
  const b = nltMetaEl('meta-status-box');
  if (!b) return;
  b.textContent = msg;
  b.className = 'text-sm ' + (ok === true ? 'text-emerald-700' : ok === false ? 'text-rose-700' : 'text-slate-700');
}
function nltMetaFill() {
  const c = (typeof erpConfig === 'object' && erpConfig) ? erpConfig : {};
  const set = (id, v) => { const el = nltMetaEl(id); if (el) el.value = v || ''; };
  set('meta-phone-number-id', c.metaPhoneNumberId);
  set('meta-waba-id', c.metaWabaId);
  set('meta-template-name', c.metaTemplateName);
  set('meta-template-lang', c.metaTemplateLang);
  set('meta-template-params', c.metaTemplateParams);
  set('meta-proxy-url', c.metaProxyUrl);
  set('meta-access-token', nltMetaStoredToken());
  const rem = nltMetaEl('meta-remember-token');
  if (rem) rem.checked = nltMetaRemembered();
}
function nltMetaToggleToken() {
  const i = nltMetaEl('meta-access-token'), b = nltMetaEl('meta-token-toggle');
  if (!i) return;
  const show = i.type === 'password';
  i.type = show ? 'text' : 'password';
  if (b) b.textContent = show ? '🙈' : '👁️';
}
function nltMetaRead() {
  const v = id => (nltMetaEl(id)?.value || '').trim();
  return {
    phoneNumberId: v('meta-phone-number-id'), wabaId: v('meta-waba-id'), token: v('meta-access-token'),
    templateName: v('meta-template-name'), lang: v('meta-template-lang'), paramsRaw: v('meta-template-params'), proxyUrl: v('meta-proxy-url'), testTo: v('meta-test-to'), remember: !!nltMetaEl('meta-remember-token')?.checked
  };
}
function nltMetaValidate(f) {
  if (!/^\d{6,25}$/.test(f.phoneNumberId)) return 'Phone Number ID শুধু সংখ্যা হতে হবে (৬–২৫ ডিজিট)।';
  if (f.wabaId && !/^\d{6,25}$/.test(f.wabaId)) return 'Business Account ID শুধু সংখ্যা হতে হবে।';
  if (f.templateName && !/^[a-z0-9_]{1,200}$/.test(f.templateName)) return 'Template Name-এ শুধু ছোট হাতের ইংরেজি অক্ষর, সংখ্যা ও _ চলবে।';
  if (f.lang && !/^[a-z]{2,3}(_[A-Za-z]{2})?$/.test(f.lang)) return 'Language Code ঠিক নয় (যেমন: en_US বা bn)।';
  if (f.proxyUrl && !/^https:\/\/[^\s]+$/i.test(f.proxyUrl)) return 'প্রক্সি URL অবশ্যই https:// দিয়ে শুরু হতে হবে।';
  const plan = nltMetaPlan(f.paramsRaw);
  if (plan.length > 10) return 'টেমপ্লেট প্যারামিটার সর্বোচ্চ ১০টি।';
  const bad = plan.find(t => !NLT_META_TOKENS.includes(t));
  if (bad) return `অজানা প্যারামিটার "${bad}"। চলবে: ${NLT_META_TOKENS.join(', ')}`;
  return '';
}
async function nltMetaSave() {
  const f = nltMetaRead();
  const err = nltMetaValidate(f);
  if (err) return nltMetaStatus('❌ ' + err, false);
  try {
    // টোকেন বাদে বাকি (গোপন নয় এমন) তথ্য শেয়ার্ড সেটিংসে সেভ হয়
    const plan = nltMetaPlan(f.paramsRaw);   // ফাঁকা হলে []; placeholder কখনো মান নয়
    await waPersist({
      metaPhoneNumberId: f.phoneNumberId, metaWabaId: f.wabaId,
      metaTemplateName: f.templateName, metaTemplateLang: f.lang, metaTemplateParams: plan.join(', '), metaProxyUrl: f.proxyUrl
    });
    nltMetaEl('meta-template-params') && (nltMetaEl('meta-template-params').value = plan.join(', '));
    nltMetaStoreToken(f.token, f.remember);
    nltMetaStatus(`✅ Meta সেটিংস সেভ হয়েছে (টেমপ্লেট প্যারামিটার: ${plan.length}টি)। ` + (f.token && f.remember ? '⚠️ টোকেন এই ডিভাইসের localStorage-এ মনে রাখা হয়েছে।' : 'টোকেন শুধু এই ট্যাবে মনে থাকবে, কোথাও জমা হয়নি।'), true);
  } catch (e) {
    nltMetaStatus('❌ সেভ হয়নি: ' + (e && e.message ? e.message : 'অজানা সমস্যা'), false);
  }
}
async function nltMetaTest() {
  const f = nltMetaRead();
  const err = nltMetaValidate(f);
  if (err) return nltMetaStatus('❌ ' + err, false);
  const toRaw = f.testTo || (erpConfig && (erpConfig.waShopNumber || erpConfig.shopPhone)) || '';
  const to = typeof waNormalizePhone === 'function' ? waNormalizePhone(toRaw) : String(toRaw).replace(/\D/g, '');
  if (!to) return nltMetaStatus('❌ টেস্ট নম্বর দিন (বা Settings-এ দোকানের ফোন নম্বর সেভ করুন)।', false);
  if (!f.proxyUrl && !f.token) return nltMetaStatus('❌ Access Token দিন, অথবা ব্যাকএন্ড প্রক্সি URL দিন।', false);
  // টেমপ্লেট নাম ফাঁকা থাকলে Meta-র নিজস্ব নমুনা টেমপ্লেট (কোনো প্যারামিটার ছাড়া) দিয়ে সংযোগ পরীক্ষা
  const m = { phoneNumberId: f.phoneNumberId, wabaId: f.wabaId, templateName: f.templateName || 'hello_world', lang: f.lang || 'en_US', proxyUrl: f.proxyUrl, token: f.token };
  const params = f.templateName ? nltMetaBuildParams(nltMetaPlan(f.paramsRaw), nltMetaSampleCtx(), 'টেস্ট') : [];
  nltMetaStatus(`⏳ টেস্ট মেসেজ পাঠানো হচ্ছে (প্যারামিটার ${params.length}টি)...`, null);
  try {
    await nltMetaPost(m, to, params, 'meta-test');
    nltMetaStatus(`✅ টেস্ট মেসেজ পাঠানো হয়েছে (${m.templateName}, ভাষা ${m.lang}, প্যারামিটার ${params.length}টি → +${to})।`, true);
  } catch (e) { nltMetaStatus('❌ ' + (e && e.message ? e.message : 'অজানা সমস্যা'), false); }
}
const nltPrevWaFillSettingsForm = waFillSettingsForm;
waFillSettingsForm = function () { nltPrevWaFillSettingsForm(); nltMetaFill(); };

document.addEventListener('DOMContentLoaded', () => {
  nltMetaFill();
  nltSyncMobileNav(activeTabId || 'dashboard');
});

/* ---------- দোকান ডেলিভারি: ডিসকাউন্ট-পরবর্তী ফাইনাল প্রাইস ও কনফার্মেশন মেসেজ ---------- */
const nltShopDeliveryBusy = new Set();

// ফাইনাল প্রাইস = মোট বিল − অ্যাডভান্স − ডিসকাউন্ট (০-এর নিচে নামবে না; ডিসকাউন্ট বকেয়ার বেশি হলে বকেয়া পর্যন্তই ধরা হয়)
function nltShopFinal(o, discountRaw) {
  const total = Math.max(0, Number(o && o.totalBill) || 0);
  const adv = Math.max(0, Number(o && o.advance) || 0);
  const remaining = Math.max(0, total - adv);
  const entered = Math.max(0, Number(discountRaw) || 0);
  const applied = Math.min(entered, remaining);
  return { total, adv, entered, applied, capped: entered > remaining, final: Math.max(0, remaining - applied) };
}
function nltShopFinalNote(r) {
  return `মোট ₹${r.total} − অ্যাডভান্স ₹${r.adv} − ডিসকাউন্ট ₹${r.applied}${r.capped ? ` (দেওয়া ₹${r.entered} বকেয়ার বেশি, তাই ₹${r.applied} ধরা হয়েছে)` : ''}`;
}
function nltShopDeliveryRecalc(id) {
  const o = (window.__erpSavedOrders || []).find(x => x.id === id);
  if (!o) return;
  const r = nltShopFinal(o, document.getElementById(`delDisc-${id}`)?.value);
  const fin = document.getElementById(`delFinal-${id}`), note = document.getElementById(`delFinalNote-${id}`);
  if (fin) fin.textContent = `₹${r.final}`;
  if (note) note.textContent = nltShopFinalNote(r);
  // "আজ বকেয়া নেওয়া" ঘর নিজে না বদলালে ফাইনাল প্রাইসের সাথে মিলিয়ে দেওয়া হয়
  const pay = document.getElementById(`delPay-${id}`);
  if (pay && pay.dataset.userEdited !== '1') pay.value = r.final;
}
function nltBuildDeliveryConfirmText(o, r, paidNow, newDue) {
  const shop = (typeof erpConfig === 'object' && erpConfig && erpConfig.shopName) || 'নিউ নমিতা লেডিস টেলার';
  const lines = [
    `*${shop}*`,
    `✅ *ডেলিভারি সম্পন্ন হয়েছে*`,
    ``,
    `প্রিয় *${o.custName || 'কাস্টমার'}*,`,
    `অর্ডার (মেমো) নম্বর: *#${o.memoNo || '-'}*`,
    `মোট বিল: ₹${r.total}`,
    `অ্যাডভান্স জমা: ₹${r.adv}`,
    `ডিসকাউন্ট: ₹${r.applied}`,
    `ফাইনাল প্রাইস: *₹${r.final}*`
  ];
  if (paidNow > 0) lines.push(`আজ জমা: ₹${paidNow}`);
  if (newDue > 0) lines.push(`বাকি: ₹${newDue}`);
  lines.push(``, `আমাদের সেবা নেওয়ার জন্য ধন্যবাদ। 🙏`);
  return lines.join('\n');
}

/* ===== নেট প্রফিট: একটিই শেয়ার্ড হিসাব + কারিগর/সাপ্লায়ার খাতার ক্লাউড সিঙ্ক (v11) ===== */
function nltNum(v) { const n = Number(v); return Number.isFinite(n) ? n : 0; }
function nltSumLedger(list) {
  return (Array.isArray(list) ? list : []).reduce((s, r) => s + nltNum(r && r.paid) + nltNum(r && r.due), 0);
}
// একমাত্র হিসাব-ফাংশন: নেট প্রফিট = কালেকশন − কারিগর খরচ − কাঁচামাল/সাপ্লায়ার খরচ
function nltComputeNetProfit(orders, tailorRecords, supplierRecs) {
  const o = Array.isArray(orders) ? orders : [];
  const totalBill = o.reduce((s, x) => s + nltNum(x && x.totalBill), 0);
  const collection = o.reduce((s, x) => s + nltNum(x && x.advance), 0);
  const customerDue = o.reduce((s, x) => s + nltNum(x && x.dueAmount), 0);
  const tailorExpense = nltSumLedger(tailorRecords);
  const rawMaterialExpense = nltSumLedger(supplierRecs);
  return { totalBill, collection, customerDue, tailorExpense, rawMaterialExpense,
           netProfit: collection - tailorExpense - rawMaterialExpense };
}
window.nltComputeNetProfit = nltComputeNetProfit;

function nltNormLedger(kind, arr) {
  const today = new Date().toISOString().slice(0, 10);
  return (Array.isArray(arr) ? arr : []).filter(r => r && typeof r === 'object').map(r => {
    const paid = nltNum(r.paid), due = nltNum(r.due), date = r.date || today;
    return { ...r, paid, due, date,
      dueHistory: Array.isArray(r.dueHistory) ? r.dueHistory
        : [{ date, dueAdded: due, paidAdded: paid, note: (kind === 'karigar' ? r.work : r.items) || 'প্রারম্ভিক এন্ট্রি' }] };
  });
}
function nltGetLedger(kind) { return kind === 'karigar' ? karigarRecords : supplierRecords; }
function nltSetLedger(kind, arr) {
  if (kind === 'karigar') karigarRecords = arr; else supplierRecords = arr;
  try { localStorage.setItem(NLT_LEDGER_KEYS[kind], JSON.stringify(arr)); } catch (_) {}
}

// প্রতিটি সেভের পর: লোকাল সেভ + ক্লাউডে পাঠানো
function nltPersistLedger(kind) {
  try { localStorage.setItem(NLT_LEDGER_KEYS[kind], JSON.stringify(nltGetLedger(kind))); } catch (_) {}
  nltLedgerSync[kind].dirty = true;
  nltPushLedger(kind);
}
async function nltPushNow(kind) {
  const s = nltLedgerSync[kind], cloud = window.__nltLedgerCloud;
  if (!cloud) throw new Error('ক্লাউড সংযোগ নেই');
  await cloud.push(kind, JSON.parse(JSON.stringify(nltGetLedger(kind))));
  s.dirty = false; s.lastSyncAt = new Date(); s.error = '';
  if (s.state !== 'loading') s.state = 'synced';
}
function nltPushLedger(kind) {
  const s = nltLedgerSync[kind];
  // ক্লাউডের উত্তর আসার আগে পাঠালে ক্লাউডের ডেটা মুছে যেতে পারে — তাই অপেক্ষা
  if (!window.__nltLedgerCloud || !s.firstApplied) { nltUpdateSyncBar(); return; }
  clearTimeout(s.timer);
  s.timer = setTimeout(async () => {
    try { await nltPushNow(kind); }
    catch (e) { s.state = 'error'; s.error = (e && e.message) || String(e); console.error('Ledger push failed:', e); }
    nltUpdateSyncBar(); recalculateAllReports();
  }, 350);
}

function nltAfterLedgerChange() {
  try { if (typeof renderKarigarLedger === 'function') renderKarigarLedger(); } catch (e) { console.warn(e); }
  try { if (typeof renderSupplierLedger === 'function') renderSupplierLedger(); } catch (e) { console.warn(e); }
  try { recalculateAllReports(); } catch (e) { console.warn(e); }
  try { if (typeof renderDateWiseHistory === 'function') renderDateWiseHistory(); } catch (e) { console.warn(e); }
  nltRenderMergeBox();
}

// ক্লাউড থেকে আসা ডেটা প্রয়োগ
function nltApplyRemoteLedger(kind, data) {
  const s = nltLedgerSync[kind];
  const local = nltGetLedger(kind);
  if (!data) {
    // ক্লাউডে এখনো খাতা নেই: এই ডিভাইসে ডেটা থাকলে প্রথমবার ক্লাউডে তুলে দিই (খালি হলে কিছুই পাঠাই না)
    s.state = 'synced'; s.firstApplied = true; s.lastSyncAt = new Date();
    if (local.length) { s.dirty = true; nltPushLedger(kind); }
  } else {
    const remote = nltNormLedger(kind, data.records);
    if (!s.firstApplied || s.dirty) {
      const ids = new Set(remote.map(r => r.id));
      const localOnly = local.filter(r => !ids.has(r.id));
      if (localOnly.length) {
        try { localStorage.setItem(NLT_LEDGER_KEYS[kind] + '_backup_before_cloud', JSON.stringify(local)); } catch (_) {}
        s.localOnly = localOnly;
      }
    }
    nltSetLedger(kind, remote);
    s.state = 'synced'; s.firstApplied = true; s.lastSyncAt = new Date(); s.error = '';
  }
  nltAfterLedgerChange();
}

// এই ডিভাইসের আলাদা রেকর্ড: মার্জ বা বাদ — ব্যবহারকারী ঠিক করবেন (ডাবল গণনা এড়াতে)
function nltRenderMergeBox() {
  const box = document.getElementById('rep-merge-box');
  if (!box) return;
  const names = { karigar: 'কারিগর খাতা', supplier: 'সাপ্লায়ার খাতা' };
  const parts = ['karigar', 'supplier'].filter(k => nltLedgerSync[k].localOnly.length).map(k => {
    const list = nltLedgerSync[k].localOnly;
    const total = nltSumLedger(list);
    const rows = list.slice(0, 6).map(r => `${nltEsc(r.name || '-')} (₹${nltNum(r.paid) + nltNum(r.due)})`).join(', ');
    return `<div class="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs space-y-2">
      <p class="font-bold text-amber-900">⚠️ ${names[k]}: এই ডিভাইসে ${list.length}টি রেকর্ড আছে যা ক্লাউডে নেই (মোট ₹${total})।</p>
      <p class="text-amber-800 break-words">${rows}${list.length > 6 ? ' …' : ''}</p>
      <p class="text-amber-800">একই এন্ট্রি অন্য ডিভাইসে আগেই তোলা থাকলে "মার্জ" করবেন না — হিসাব দ্বিগুণ হবে। এই ডিভাইসের পুরনো কপি ব্রাউজারে ব্যাকআপ রাখা আছে।</p>
      <div class="flex gap-2">
        <button type="button" onclick="nltMergeLocalOnly('${k}')" class="bg-emerald-600 text-white px-3 py-1.5 rounded-lg font-bold">✅ ক্লাউডে মার্জ করুন</button>
        <button type="button" onclick="nltDiscardLocalOnly('${k}')" class="bg-white border text-slate-700 px-3 py-1.5 rounded-lg font-bold">বাদ দিন</button>
      </div></div>`;
  });
  box.innerHTML = parts.join('');
  box.classList.toggle('hidden', !parts.length);
}
function nltMergeLocalOnly(kind) {
  const s = nltLedgerSync[kind];
  let merged = [...nltGetLedger(kind), ...s.localOnly];
  try { if (typeof consolidateLedgerRecords === 'function') merged = consolidateLedgerRecords(merged, kind); } catch (_) {}
  s.localOnly = [];
  nltSetLedger(kind, merged);
  nltPersistLedger(kind);
  nltAfterLedgerChange();
}
function nltDiscardLocalOnly(kind) {
  nltLedgerSync[kind].localOnly = [];
  nltLedgerSync[kind].dirty = false;
  nltAfterLedgerChange();
}

// হেডারের সিঙ্ক স্ট্যাটাস
function nltUpdateSyncBar() {
  const badge = document.getElementById('rep-sync-badge'), det = document.getElementById('rep-sync-detail');
  if (!badge || !det) return;
  const ls = nltLedgerSync;
  const ordersLoading = window.__erpOrdersLoading !== false && !ls.timedOut;
  const st = (k) => ls[k].state;
  const bad = ['karigar', 'supplier'].filter(k => st(k) === 'error' || st(k) === 'offline');
  const loading = ls.refreshing || ordersLoading || st('karigar') === 'loading' || st('supplier') === 'loading';
  const dirty = ls.karigar.dirty || ls.supplier.dirty;
  let cls = 'bg-emerald-100 text-emerald-800', text = '✅ সব ডেটা সিঙ্ক হয়েছে';
  if (loading) { cls = 'bg-amber-100 text-amber-800'; text = ls.refreshing ? '🔄 রিফ্রেশ হচ্ছে…' : '⏳ ক্লাউড থেকে ডেটা লোড হচ্ছে…'; }
  else if (bad.length) { cls = 'bg-rose-100 text-rose-800'; text = '⚠️ ক্লাউড থেকে আনা যায়নি — এই ডিভাইসে সংরক্ষিত ডেটা দেখাচ্ছে (হিসাব ভুল হতে পারে)'; }
  else if (dirty) { cls = 'bg-amber-100 text-amber-800'; text = '⏳ ক্লাউডে সেভ হচ্ছে…'; }
  badge.className = 'inline-block text-xs font-bold px-3 py-1 rounded-full ' + cls;
  badge.textContent = text;
  const lab = { loading: 'লোড হচ্ছে', synced: 'সিঙ্কড', error: 'ত্রুটি', offline: 'সংযোগ নেই' };
  const last = [ls.karigar.lastSyncAt, ls.supplier.lastSyncAt].filter(Boolean).sort((a, b) => b - a)[0];
  const errMsg = ls.karigar.error || ls.supplier.error;
  det.textContent = `অর্ডার: ${ordersLoading ? 'লোড হচ্ছে' : 'লোড হয়েছে'} • কারিগর খাতা: ${lab[st('karigar')]} • সাপ্লায়ার খাতা: ${lab[st('supplier')]}`
    + (last ? ` • সর্বশেষ সিঙ্ক: ${last.toLocaleTimeString('bn-BD')}` : '')
    + ` • ভার্সন: ${nltCurrentBuild()}` + (errMsg ? ` • ${errMsg}` : '');
}
function nltCurrentBuild() {
  const sc = document.querySelector('script[src*="app.js"]');
  const m = sc && /[?&]v=([^&]+)/.exec(sc.getAttribute('src') || '');
  return m ? 'v' + m[1] : 'v15';
}

// রিফ্রেশ: লোকাল অসেভড কিছু থাকলে আগে পাঠায়, তারপর সার্ভার থেকে সরাসরি টেনে আনে
async function nltReportRefresh() {
  const cloud = window.__nltLedgerCloud, ls = nltLedgerSync;
  if (!cloud) { alert('ক্লাউড সংযোগ এখনো তৈরি হয়নি। ইন্টারনেট দেখে কিছুক্ষণ পরে আবার চেষ্টা করুন।'); return; }
  if (ls.refreshing) return;
  ls.refreshing = true; nltUpdateSyncBar();
  try {
    for (const kind of ['karigar', 'supplier']) {
      const s = ls[kind];
      try {
        if (s.dirty && s.firstApplied) await nltPushNow(kind);
        const data = await cloud.pull(kind);
        nltApplyRemoteLedger(kind, data);
      } catch (e) { s.state = 'error'; s.error = (e && e.message) || String(e); }
    }
    await nltCheckNewVersion();
  } finally { ls.refreshing = false; nltAfterLedgerChange(); nltUpdateSyncBar(); }
}
async function nltCheckNewVersion() {
  try {
    const r = await fetch(location.pathname + '?_=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return;
    const m = /app\.js\?v=([^"'&\s]+)/.exec(await r.text());
    const cur = /[?&]v=([^&]+)/.exec((document.querySelector('script[src*="app.js"]') || {}).getAttribute?.('src') || '');
    if (m && cur && m[1] !== cur[1] && confirm('অ্যাপের নতুন ভার্সন পাওয়া গেছে। এখনই হার্ড রিফ্রেশ করবেন?')) nltHardReload();
  } catch (_) { /* অফলাইন/লোকাল ফাইল — উপেক্ষা */ }
}
async function nltHardReload() {
  try { if (window.caches) for (const k of await caches.keys()) await caches.delete(k); } catch (_) {}
  try { if (navigator.serviceWorker) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); } catch (_) {}
  // সার্ভার থেকে সরাসরি নতুন index.html ও app.js নামিয়ে HTTP ক্যাশ ঠেলে দিই, তারপর ?v=timestamp দিয়ে লোড
  try {
    const sc = document.querySelector('script[src*="app.js"]');
    await Promise.all([fetch(location.pathname, { cache: 'reload' }), sc ? fetch(sc.src, { cache: 'reload' }) : Promise.resolve()]);
  } catch (_) {}
  const u = new URL(location.href);
  u.searchParams.delete('r'); u.searchParams.set('v', String(Date.now()));
  location.replace(u.toString());
}

function nltStartLedgerSync() {
  const cloud = window.__nltLedgerCloud;
  if (!cloud) return;
  ['karigar', 'supplier'].forEach(kind => {
    cloud.listen(kind, (data, info) => {
      if (info && info.pending) return;                 // আমার নিজের লেখার প্রতিধ্বনি
      if (!data && info && info.fromCache) return;      // ক্যাশের "নেই" মানে সত্যিই নেই নয়
      nltApplyRemoteLedger(kind, data);
    }, (err) => {
      const s = nltLedgerSync[kind];
      s.state = 'error'; s.error = (err && err.code) || (err && err.message) || 'ত্রুটি';
      console.error('Ledger listener failed:', err);
      nltUpdateSyncBar(); recalculateAllReports();
    });
  });
}
if (window.__nltLedgerCloud) nltStartLedgerSync();
else window.addEventListener('nlt-ledger-cloud-ready', nltStartLedgerSync, { once: true });
// ১২ সেকেন্ডে ক্লাউডের উত্তর না এলে "লোড হচ্ছে" আটকে না রেখে স্থানীয় ডেটা + সতর্কতা দেখাই
setTimeout(() => {
  nltLedgerSync.timedOut = true;
  ['karigar', 'supplier'].forEach(k => { if (nltLedgerSync[k].state === 'loading') nltLedgerSync[k].state = 'offline'; });
  try { recalculateAllReports(); } catch (_) {}
  nltUpdateSyncBar();
}, 12000);

/* ===== ধাপ ১: Firebase Authentication — পাসওয়ার্ড আর Firestore/ব্রাউজারে নেই (v12) ===== */
// লগইন আইডি -> Firebase-এর ভেতরের ইমেইল (ব্যবহারকারীকে দেখানো হয় না)
function nltAuthEmail(loginId) {
  let s = String(loginId || '').trim().toLowerCase();
  const digits = s.replace(/\D/g, '');
  if (digits.length >= 10 && /^[+\d\s-]+$/.test(s)) s = digits.slice(-10);
  if (!/^[a-z0-9._-]+$/.test(s) || !s) {
    s = 'u' + Array.from(new TextEncoder().encode(s || 'x')).map(b => b.toString(16).padStart(2, '0')).join('');
  }
  return s.slice(0, 60) + '@nlt-erp.local';
}
function nltAuthErrorText(err, isOwner) {
  const c = (err && err.code) || '';
  if (/invalid-credential|wrong-password|user-not-found|invalid-email|invalid-login/.test(c))
    return isOwner ? '❌ ভুল পাসওয়ার্ড! (প্রথমবার হলে Firebase-এ মালিকের অ্যাকাউন্ট তৈরি আছে কিনা দেখুন।)' : '❌ ইউজার আইডি/ফোন নম্বর, পাসওয়ার্ড বা পোর্টাল সঠিক নয়।';
  if (/too-many-requests/.test(c)) return '⏳ অনেকবার ভুল চেষ্টা হয়েছে। প্রায় ১৫ মিনিট পরে আবার চেষ্টা করুন।';
  if (/network/.test(c)) return '⚠️ ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।';
  if (/email-already-in-use/.test(c)) return '⚠️ এই আইডি/ফোন আগেই ব্যবহার হয়েছে। অন্য একটি ইউজার আইডি দিন।';
  if (/weak-password/.test(c)) return '⚠️ পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।';
  if (/requires-recent-login/.test(c)) return '⚠️ নিরাপত্তার জন্য আবার লগইন করে চেষ্টা করুন।';
  return (err && err.message) || 'অজানা সমস্যা';
}
function nltRoleLabel(r) { return r === 'delivery' ? 'ডেলিভারি বয়' : 'দোকানের স্টাফ'; }
function nltMemberFromRole(uid, rd) {
  const prof = [...(window.__erpFirebaseMembers || []), ...(portalMembers || [])].find(m => m && m.id === rd.memberId) || {};
  const m = { ...prof, id: rd.memberId || prof.id || uid, name: rd.name || prof.name || '', role: nltRoleLabel(rd.role),
              permissions: Array.isArray(rd.permissions) ? rd.permissions : (prof.permissions || []), active: rd.active !== false, authUid: uid };
  delete m.password;
  return m;
}
function nltRefreshAfterAuth() { try { initScreens(); } catch (_) {} }

// লগইন ছাড়া/মেয়াদ শেষ হলে সেশন বন্ধ; পেজ রিলোডে সেশন ফেরানো
function nltStartAuthWatch() {
  const A = window.__nltAuth;
  if (!A || window.__nltAuthWatching) return;
  window.__nltAuthWatching = true;
  A.onChange(async (u) => {
    if (!u) { window.__nltSession = null; nltRefreshAfterAuth(); return; }
    if (window.__nltLoggingIn || window.__nltSession) return;
    try {
      const rd = await A.loadRole(u.uid);
      if (!rd || rd.active !== true || rd.tenantId !== 'nlt') { await A.signOut(); return; }
      if (rd.role === 'owner') {
        if (Date.now() < Number(localStorage.getItem('nlt_owner_until') || 0)) {
          window.__nltSession = { uid: u.uid, role: 'owner' };
          nltRefreshAfterAuth();
          if (!getPortalMode()) { try { switchTab(activeTabId, false); } catch (_) {} }
        } else { await A.signOut(); }
      } else {
        window.__nltSession = { uid: u.uid, role: rd.role, memberId: rd.memberId };
      }
    } catch (e) { console.warn('auth restore skipped', e); }
  });
}
if (window.__nltAuth) nltStartAuthWatch();
else window.addEventListener('nlt-auth-ready', nltStartAuthWatch, { once: true });
setInterval(() => {   // ১২ ঘণ্টা পর মালিকের লগইন নিজে বন্ধ
  if (window.__nltSession && window.__nltSession.role === 'owner' && !nltOwnerLoggedIn() && !window.__nltLoggingIn) ownerLogout();
}, 60000);

// ---- পাসওয়ার্ড বদল (মালিক/স্টাফ/ডেলিভারি নিজে) ----
function nltOpenPwModal() {
  ['nlt-pw-cur', 'nlt-pw-new', 'nlt-pw-new2'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  document.getElementById('nlt-pw-modal')?.classList.remove('hidden');
}
function nltClosePwModal() { document.getElementById('nlt-pw-modal')?.classList.add('hidden'); }
async function nltChangePassword() {
  const A = window.__nltAuth;
  const cur = document.getElementById('nlt-pw-cur').value, nw = document.getElementById('nlt-pw-new').value, nw2 = document.getElementById('nlt-pw-new2').value;
  if (!A || !A.current()) return alert('আগে লগইন করুন।');
  if (nw.length < 6) return alert('নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
  if (nw !== nw2) return alert('নতুন পাসওয়ার্ড দুই ঘরে একরকম নয়।');
  if (nw === cur) return alert('নতুন পাসওয়ার্ড আগেরটার মতো হতে পারবে না।');
  try { await A.changePassword(cur, nw); nltClosePwModal(); alert('✅ পাসওয়ার্ড বদলেছে। এখন থেকে নতুনটি ব্যবহার করুন।'); }
  catch (err) { console.error(err); alert(/invalid-credential|wrong-password/.test(err.code || '') ? '❌ বর্তমান পাসওয়ার্ড ভুল।' : '❌ ' + nltAuthErrorText(err, true)); }
}

// ---- পুরনো স্টাফ/ডেলিভারি অ্যাকাউন্ট (সাদা-লেখা পাসওয়ার্ড) নিরাপদ লগইনে আনা ----
async function nltMigrateMembers() {
  const A = window.__nltAuth;
  if (!A || !nltOwnerLoggedIn()) return alert('মালিক হিসেবে লগইন করে চালান।');
  const byId = new Map();
  [...portalMembers, ...(window.__erpFirebaseMembers || [])].forEach(m => { if (m && m.id) byId.set(m.id, { ...(byId.get(m.id) || {}), ...m }); });
  const done = [], short = [], exists = [], failed = [];
  for (const m of byId.values()) {
    const pw = String(m.password || '').trim();
    if (m.authUid) { if (m.password !== undefined) await window.__syncMemberToFirebase({ ...m, password: undefined }); continue; }
    if (!pw) continue;
    if (pw.length < 6) { short.push(m.name || m.id); continue; }
    const loginId = m.loginId || m.username || m.phone;
    try {
      const uid = await A.createAccount(nltAuthEmail(loginId), pw);
      const clean = { ...m, loginId, authUid: uid, active: m.active !== false }; delete clean.password;
      await A.setRole(uid, nltRoleDoc(clean));
      await window.__syncMemberToFirebase(clean);
      portalMembers = portalMembers.some(x => x.id === m.id) ? portalMembers.map(x => x.id === m.id ? { ...x, ...clean } : x) : [...portalMembers, clean];
      done.push(m.name || m.id);
    } catch (err) {
      if (/email-already-in-use/.test(err.code || '')) exists.push(m.name || m.id); else { failed.push((m.name || m.id) + ' (' + nltAuthErrorText(err) + ')'); }
    }
  }
  portalMembers = portalMembers.map(x => { const y = { ...x }; if (y.authUid) delete y.password; return y; });
  try { localStorage.setItem('nlt_portal_members_v7', JSON.stringify(portalMembers)); } catch (_) {}
  if (!short.length && !exists.length && !failed.length) { try { localStorage.setItem('nlt_auth_migrated', '1'); } catch (_) {} }
  try { renderPortalMembers(); } catch (_) {}
  alert([`✅ নিরাপদ লগইনে আনা হয়েছে: ${done.length} জন${done.length ? ' (' + done.join(', ') + ')' : ''}`,
    short.length ? `⚠️ পাসওয়ার্ড ৬ অক্ষরের কম, তাই আনা যায়নি: ${short.join(', ')} → এদের ডিলিট করে নতুন ৬+ অক্ষরের পাসওয়ার্ডে আবার খুলুন।` : '',
    exists.length ? `⚠️ আইডি আগেই Firebase-এ আছে (লিংক করা যায়নি): ${exists.join(', ')} → ডিলিট করে অন্য আইডিতে আবার খুলুন।` : '',
    failed.length ? `❌ ব্যর্থ: ${failed.join('; ')}` : ''].filter(Boolean).join('\n\n'));
}
function nltRoleDoc(m) {
  return { role: m.role === 'ডেলিভারি বয়' ? 'delivery' : 'staff', active: m.active !== false, permissions: Array.isArray(m.permissions) ? m.permissions : [],
           name: m.name || '', memberId: m.id, phoneKey: normalizePhoneKey(m.phone) };
}
(function nltBootStrip() {   // মাইগ্রেশনের পর ব্রাউজারে আর কোনো পাসওয়ার্ড নয়
  try {
    if (localStorage.getItem('nlt_auth_migrated') === '1') {
      portalMembers = portalMembers.map(x => { const y = { ...x }; delete y.password; return y; });
      localStorage.setItem('nlt_portal_members_v7', JSON.stringify(portalMembers));
    }
  } catch (_) {}
})();

/* ===== WhatsApp গেটওয়ে: green-api | ultramsg | meta — নির্বাচিত গেটওয়ে ধরে কঠোরভাবে আলাদা পথ (v13) ===== */
function nltWaGateway(cfg) {
  const g = String((cfg && cfg.waGateway) || '').toLowerCase().replace(/[^a-z]/g, '');
  return g === 'meta' ? 'meta' : g === 'ultramsg' ? 'ultramsg' : 'green-api';   // পুরনো 'greenapi'ও green-api
}

// সেটিংস স্ক্রিনে Meta বাছলে Green-API/UltraMsg ঘর লুকায় ও নিষ্ক্রিয় হয় (ভ্যালু মুছে যায় না, ফেরত গেলে আবার পাওয়া যাবে)
function nltWaGatewayChanged() {
  const sel = document.getElementById('wa-gateway');
  const meta = !!sel && sel.value === 'meta';
  const box = document.getElementById('wa-legacy-fields');
  if (box) { box.classList.toggle('hidden', meta); box.querySelectorAll('input').forEach(i => { i.disabled = meta; }); }
  document.querySelectorAll('[data-wa-legacy-btn]').forEach(b => b.classList.toggle('hidden', meta));
  const hint = document.getElementById('wa-meta-hint');
  if (hint) hint.classList.toggle('hidden', !meta);
}

var NLT_META_TOKENS = ['name', 'memo', 'total', 'advance', 'due', 'delivery_date', 'status', 'phone', 'shop', 'link', 'discount', 'final', 'paid_now', 'text'];
function nltMetaPlan(raw) { return String(raw || '').split(/[,\s]+/).map(s => s.trim().toLowerCase()).filter(Boolean); }
function nltMetaClean(v, max) {   // Meta প্যারামিটারে নতুন লাইন/ট্যাব/৪+ স্পেস চলে না, ফাঁকাও চলে না
  const s = String(v == null ? '' : v).replace(/[\r\n\t]+/g, ' ').replace(/ {3,}/g, ' ').trim();
  return (s || '-').slice(0, max || 200);
}
function nltMetaBuildParams(plan, ctx, text) {
  const c = ctx || {};
  return plan.map(tok => {
    if (tok === 'shop') return nltMetaClean(erpConfig.shopName);
    if (tok === 'text') return nltMetaClean(text, 900);
    return nltMetaClean(c[tok]);
  });
}
function nltMetaCtxFromOrder(o) {
  o = o || {};
  let link = '';
  try { link = typeof window.__getCustomerStatusLink === 'function' ? window.__getCustomerStatusLink(o) : ''; } catch (_) {}
  return { name: o.custName, memo: o.memoNo, total: o.totalBill, advance: o.advance, due: o.dueAmount, delivery_date: o.deliveryDate,
           status: o.workStatus, phone: o.custPhone, link };
}
function nltMetaSampleCtx() {
  return { name: 'টেস্ট', memo: '0', total: 0, advance: 0, due: 0, delivery_date: '-', status: '-', phone: '-', link: '-', discount: 0, final: 0, paid_now: 0 };
}
// পাঠানোর সময় ব্যবহৃত সেভ-করা Meta সেটিংস (টোকেন শুধু এই ট্যাবের sessionStorage-এ)
function nltMetaSettings(cfg) {
  const c = { ...(typeof erpConfig === 'object' && erpConfig ? erpConfig : {}), ...(cfg || {}) };
  const token = nltMetaStoredToken();
  return { phoneNumberId: String(c.metaPhoneNumberId || '').trim(), wabaId: String(c.metaWabaId || '').trim(),
           templateName: String(c.metaTemplateName || '').trim(), lang: String(c.metaTemplateLang || '').trim(),
           proxyUrl: String(c.metaProxyUrl || '').trim(), token, plan: nltMetaPlan(c.metaTemplateParams) };
}
function nltMetaMissing(m) {
  if (!m.phoneNumberId) return 'Meta: Phone Number ID সেট করা নেই (সেটিংস → Meta WhatsApp Cloud API)';
  if (!m.templateName) return 'Meta: Template Name সেট করা নেই (সেটিংস → Meta WhatsApp Cloud API)';
  if (!m.lang) return 'Meta: Template Language Code সেট করা নেই (সেটিংস → Meta WhatsApp Cloud API)';
  if (!m.proxyUrl && !m.token) return 'Meta: Access Token (এই ট্যাবের জন্য) অথবা ব্যাকএন্ড প্রক্সি URL দিয়ে Meta সেটিংস সেভ করুন';
  return '';
}
async function nltMetaPost(m, to, params, action) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    let res, data, ok;
    if (m.proxyUrl) {   // প্রক্সি: অ্যাপ টোকেন পাঠায় না
      res = await fetch(m.proxyUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctrl.signal,
        body: JSON.stringify({ action, to, phoneNumberId: m.phoneNumberId, wabaId: m.wabaId, templateName: m.templateName, language: m.lang, ...(params.length ? { bodyParams: params } : {}) }) });
      data = await res.json().catch(() => ({}));
      ok = res.ok && data.ok !== false && !data.error;
    } else {
      const template = { name: m.templateName, language: { code: m.lang } };
      if (params.length) template.components = [{ type: 'body', parameters: params.map(t => ({ type: 'text', text: t })) }];
      res = await fetch(`https://graph.facebook.com/${NLT_META_GRAPH_VERSION}/${encodeURIComponent(m.phoneNumberId)}/messages`, {
        method: 'POST', signal: ctrl.signal, headers: { 'Authorization': 'Bearer ' + m.token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'template', template }) });
      data = await res.json().catch(() => ({}));
      ok = res.ok && Array.isArray(data.messages) && data.messages.length > 0;
    }
    if (!ok) throw new Error(String((data && data.error && (data.error.message || (typeof data.error === 'string' ? data.error : ''))) || `Meta/প্রক্সি ত্রুটি (${res.status})`));
    return data;
  } catch (e) {
    if (e && e.name === 'AbortError') throw new Error('সময় শেষ (২০ সেকেন্ড)। ইন্টারনেট/URL পরীক্ষা করুন।');
    if (e instanceof TypeError) throw new Error('সংযোগ হয়নি। ব্রাউজার থেকে সরাসরি Meta কল CORS-এ আটকে থাকতে পারে — ব্যাকএন্ড প্রক্সি URL ব্যবহার করুন।');
    throw e;
  } finally { clearTimeout(timer); }
}
// Meta মোডে সব ব্যাকগ্রাউন্ড মেসেজ এই পথে (Instance ID/Token-এর কোনো পরীক্ষা নয়)
async function nltMetaSend(phone, text, cfg, ctx) {
  const m = nltMetaSettings(cfg);
  const miss = nltMetaMissing(m);
  if (miss) throw new Error(miss);
  return nltMetaPost(m, phone, nltMetaBuildParams(m.plan, ctx, text), 'meta-send');
}

/* ===== Meta টোকেন: ডিফল্টে শুধু ট্যাব; ঐচ্ছিকভাবে এই ডিভাইসে মনে রাখা; Clear Token (v14) ===== */
function nltMetaRemembered() { try { return localStorage.getItem(NLT_META_REMEMBER_KEY) === '1'; } catch (_) { return false; } }
function nltMetaStoredToken() {
  let t = '';
  try { t = sessionStorage.getItem(NLT_META_TOKEN_KEY) || ''; } catch (_) {}
  if (!t && nltMetaRemembered()) { try { t = localStorage.getItem(NLT_META_LOCAL_KEY) || ''; } catch (_) {} }
  return t;
}
function nltMetaStoreToken(token, remember) {
  try {
    if (token) sessionStorage.setItem(NLT_META_TOKEN_KEY, token); else sessionStorage.removeItem(NLT_META_TOKEN_KEY);
    if (token && remember) { localStorage.setItem(NLT_META_LOCAL_KEY, token); localStorage.setItem(NLT_META_REMEMBER_KEY, '1'); }
    else { localStorage.removeItem(NLT_META_LOCAL_KEY); localStorage.removeItem(NLT_META_REMEMBER_KEY); }   // আনচেক = রিলোডে ফাঁকা
  } catch (_) {}
}
function nltMetaRememberChanged() {
  const c = nltMetaEl('meta-remember-token');
  if (c && c.checked && !confirm('⚠️ ঝুঁকিপূর্ণ: টোকেন এই ডিভাইসের ব্রাউজারে (localStorage) সেভ থাকবে। কম্পিউটার/ব্রাউজার অন্য কেউ ব্যবহার করলে বা পেজে কোনো ক্ষতিকর স্ক্রিপ্ট চললে টোকেন চুরি যেতে পারে। তবুও রাখবেন?')) c.checked = false;
}
function nltMetaClearToken() {
  try { sessionStorage.removeItem(NLT_META_TOKEN_KEY); localStorage.removeItem(NLT_META_LOCAL_KEY); localStorage.removeItem(NLT_META_REMEMBER_KEY); } catch (_) {}
  const i = nltMetaEl('meta-access-token'); if (i) i.value = '';
  const c = nltMetaEl('meta-remember-token'); if (c) c.checked = false;
  nltMetaStatus('🧹 টোকেন এই ট্যাব ও এই ডিভাইস থেকে মুছে ফেলা হয়েছে।', true);
}

// ===================== v15: Refresh / Hard Refresh, অর্ডার এডিট, মাপ ক্লাউড সিঙ্ক, এরর দৃশ্যমানতা =====================
var nltPm = { dirty: {}, seeded: false, lastErrAt: 0, state: 'loading' };

function nltToast(msg, ok = true, ms = 6000) {
  try {
    const el = document.createElement('div');
    el.setAttribute('role', ok ? 'status' : 'alert');
    el.className = `fixed left-3 right-3 bottom-20 md:left-auto md:right-4 md:max-w-md z-[10000] px-4 py-3 rounded-xl text-sm font-bold text-white shadow-lg cursor-pointer ${ok ? 'bg-emerald-700' : 'bg-rose-700'}`;
    el.textContent = msg;
    el.onclick = () => el.remove();
    document.body.appendChild(el);
    setTimeout(() => el.remove(), ms);
  } catch (_) { try { alert(msg); } catch (__) {} }
}
function nltReason(err) {
  const c = String((err && err.code) || ''), m = String((err && err.message) || err || '');
  const all = c + ' ' + m;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'ইন্টারনেট সংযোগ নেই';
  if (/permission-denied|insufficient permissions/i.test(all)) return 'অনুমতি নেই (লগইন বা Firestore Rules পরীক্ষা করুন)';
  if (/unauthenticated/i.test(all)) return 'লগইনের মেয়াদ শেষ, আবার লগইন করুন';
  if (/unavailable|network|offline|failed to fetch/i.test(all)) return 'সার্ভারে পৌঁছানো যায়নি (নেটওয়ার্ক সমস্যা)';
  if (/exceed|too large|invalid-argument|resource-exhausted|1048576|size/i.test(all)) return 'ডেটা বা ছবি বেশি বড় (ছবি ছোট করে বা কমিয়ে আবার দিন)';
  if (/not-found/i.test(all)) return 'রেকর্ড সার্ভারে পাওয়া যায়নি';
  return m || c || 'অজানা ত্রুটি';
}
function nltFail(ctx, err) {
  console.error(ctx, err);
  const msg = `❌ ${ctx} হয়নি: ${nltReason(err)}`;
  nltToast(msg, false, 9000);
  return msg;
}

// ---------- হেডার: Refresh / Hard Refresh ----------
var nltRefreshBusy = false;
async function nltGlobalRefresh() {
  if (nltRefreshBusy) return;
  nltRefreshBusy = true;
  const btn = document.getElementById('nlt-refresh-btn');
  const old = btn ? btn.innerHTML : '';
  if (btn) { btn.disabled = true; btn.innerHTML = '⏳ Refresh…'; }
  const problems = [];
  try {
    if (navigator.onLine === false) throw new Error('ইন্টারনেট সংযোগ নেই');
    // ১) সব লাইভ লিসেনার বন্ধ করে সার্ভার থেকে নতুন করে চালু (অর্ডার, ড্যাশবোর্ড, মাপ, খাতা ইত্যাদি নিজে রি-রেন্ডার হয়)
    let n = 0;
    try { n = window.__nltRestartListeners ? window.__nltRestartListeners() : 0; }
    catch (e) { problems.push('লিসেনার: ' + nltReason(e)); }
    if (!window.__nltRestartListeners) problems.push('ক্লাউড সংযোগ এখনো তৈরি হয়নি');
    // ২) কারিগর/সাপ্লায়ার খাতা সার্ভার থেকে সরাসরি
    try {
      const cloud = window.__nltLedgerCloud;
      if (cloud) {
        for (const kind of ['karigar', 'supplier']) {
          const s = nltLedgerSync[kind];
          if (s.dirty && s.firstApplied) await nltPushNow(kind);
          nltApplyRemoteLedger(kind, await cloud.pull(kind));
        }
      }
    } catch (e) { problems.push('খাতা: ' + nltReason(e)); }
    // ৩) বর্তমান ট্যাব আবার আঁকা (লোকাল ক্যাশ নয়, লাইভ ডেটা থেকে)
    await new Promise(r => setTimeout(r, 700));
    try { renderPhotoMeasurements(); } catch (_) {}
    try { recalculateAllReports(); } catch (_) {}
    try { if (typeof renderDateWiseHistory === 'function') renderDateWiseHistory(); } catch (_) {}
    try { if (typeof renderCustomerDirectoryManager === 'function') renderCustomerDirectoryManager(); } catch (_) {}
    try { if (typeof renderOrdersList === 'function' && window.renderOrdersList) window.renderOrdersList(); } catch (_) {}
    try { switchTab(activeTabId, false); } catch (_) {}
    try { nltUpdateSyncBar(); } catch (_) {}
    if (problems.length) nltToast('⚠️ Refresh আংশিক হয়েছে — ' + problems.join(' | '), false, 9000);
    else nltToast('✅ Refresh হয়েছে — সার্ভারের সর্বশেষ তথ্য দেখানো হচ্ছে (লগইন আছে)');
  } catch (e) { nltFail('Refresh', e); }
  finally { nltRefreshBusy = false; if (btn) { btn.disabled = false; btn.innerHTML = old; } }
}
async function nltGlobalHardRefresh() {
  if (!confirm('Hard Refresh: ব্রাউজারের ক্যাশ ও সার্ভিস ওয়ার্কার মুছে পেজ নতুন করে লোড হবে।\nলগইন থাকবে। এগিয়ে যাবেন?')) return;
  const btn = document.getElementById('nlt-hard-refresh-btn');
  if (btn) { btn.disabled = true; btn.textContent = '⏳ …'; }
  try {
    // সেভ হয়নি এমন খাতার তথ্য আগে ক্লাউডে পাঠাই
    for (const kind of ['karigar', 'supplier']) {
      const s = nltLedgerSync[kind];
      if (s && s.dirty && s.firstApplied) { try { await nltPushNow(kind); } catch (_) {} }
    }
    await nltHardReload();
  } catch (e) { nltFail('Hard Refresh', e); if (btn) { btn.disabled = false; btn.textContent = '⚡ Hard Refresh'; } }
}

// ---------- স্যাম্পল মাপ (ম্যানুয়াল রেকর্ড) ক্লাউড সিঙ্ক: erp_photo_measurements ----------
async function nltPmPrepare(rec) {
  const copy = JSON.parse(JSON.stringify(rec));
  const squeeze = async (dim, q) => {
    const one = async (x) => (typeof x === 'string' && x.startsWith('data:image/')) ? await compressDataUrlAsync(x, dim, q) : x;
    if (Array.isArray(copy.photos)) { const out = []; for (const p of copy.photos) out.push(await one(p)); copy.photos = out; }
    if (Array.isArray(copy.catalogPhotos)) { const out = []; for (const p of copy.catalogPhotos) out.push(await one(p)); copy.catalogPhotos = out; }
    if (copy.samplePhoto) copy.samplePhoto = await one(copy.samplePhoto);
    copy.photo = (copy.photos && copy.photos[0]) || copy.samplePhoto || '';
  };
  for (const [d, q] of [[800, 0.65], [560, 0.55], [400, 0.45]]) {
    await squeeze(d, q);
    if (JSON.stringify(copy).length < 900000) return copy;
  }
  throw new Error('ছবিগুলো বেশি বড় (১ MB সীমা) — কিছু ছবি কমান');
}
async function nltPmPush(rec) {
  if (!rec || rec.orderId) return;            // অর্ডার থেকে তৈরি রেকর্ডের আসল ঠিকানা অর্ডার নিজেই
  nltPm.dirty[rec.id] = true;
  const cloud = window.__nltPmCloud;
  if (!cloud) { nltToast('⚠️ ক্লাউড সংযোগ এখনো নেই — এই মাপ আপাতত শুধু এই ডিভাইসে আছে', false, 8000); return; }
  try {
    const p = await nltPmPrepare(rec);
    await cloud.push(p);
    delete nltPm.dirty[rec.id];
  } catch (e) { nltFail('স্যাম্পল মাপ ক্লাউডে সেভ', e); }
}
async function nltPmRemove(id) {
  nltPm.dirty[id] = true;
  const cloud = window.__nltPmCloud;
  if (!cloud) { nltToast('⚠️ ক্লাউড সংযোগ নেই — অন্য ডিভাইস থেকে এটি মুছবে না', false, 8000); return; }
  try { await cloud.remove(id); delete nltPm.dirty[id]; }
  catch (e) { nltFail('স্যাম্পল মাপ মোছা (ক্লাউডে)', e); }
}
function nltApplyRemotePm(list, info) {
  const remoteIds = new Set();
  let changed = false;
  (Array.isArray(list) ? list : []).forEach(r => {
    if (!r || !r.id) return;
    remoteIds.add(r.id);
    if (r.orderId || nltPm.dirty[r.id]) return;
    const i = photoMeasurements.findIndex(x => x.id === r.id);
    if (r.deleted) { if (i >= 0) { photoMeasurements.splice(i, 1); changed = true; } return; }
    const rec = { ...r }; delete rec.deleted;
    if (i < 0) { photoMeasurements.unshift(rec); changed = true; }
    else if ((photoMeasurements[i].updatedAtMs || 0) !== (rec.updatedAtMs || 0)) { photoMeasurements[i] = rec; changed = true; }
  });
  nltPm.state = 'ok';
  // প্রথম সত্যিকারের সার্ভার-উত্তরের পর: শুধু এই ডিভাইসে থাকা ম্যানুয়াল রেকর্ড ক্লাউডে তুলি
  if (!nltPm.seeded && info && !info.fromCache) {
    nltPm.seeded = true;
    photoMeasurements.filter(x => x && !x.orderId && !remoteIds.has(x.id)).forEach(x => { nltPmPush(x); });
  }
  if (changed) { try { savePmSafe(); } catch (_) {} try { renderPhotoMeasurements(); } catch (_) {} }
}
function nltStartPmSync() {
  const cloud = window.__nltPmCloud;
  if (!cloud || nltPm.started) return;
  nltPm.started = true;
  cloud.listen((list, info) => {
    if (info && info.pending) return;
    nltApplyRemotePm(list, info);
  }, (err) => {
    nltPm.state = 'error';
    if (Date.now() - nltPm.lastErrAt > 60000) { nltPm.lastErrAt = Date.now(); nltFail('স্যাম্পল মাপ সিঙ্ক', err); }
  });
}
if (window.__nltPmCloud) nltStartPmSync();
else window.addEventListener('nlt-pm-cloud-ready', nltStartPmSync, { once: true });

// ---------- সেভ করা অর্ডার এডিট: বিশেষ নির্দেশনা, ডিজাইন, স্যাম্পল মাপ, স্যাম্পল ছবি, ক্যাটলগ ছবি ----------
var nltOE = null;
function nltEsc(s) { return String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); }
function nltOpenOrderEdit(orderId, focusIdx) {
  const o = (window.__erpSavedOrders || []).find(x => x.id === orderId);
  if (!o) { nltToast('❌ অর্ডারটি পাওয়া যায়নি — উপরের Refresh চেপে আবার চেষ্টা করুন', false); return; }
  const items = JSON.parse(JSON.stringify(Array.isArray(o.items) ? o.items : []));
  const orig = items.map((it, i) => {
    const pm = photoMeasurements.find(x => x.id === `pm_${orderId}_${i}`);
    return it.measTextOverride || (pm && pm.measText) || '';
  });
  nltOE = { orderId, items, orig, busy: false };
  const old = document.getElementById('nlt-oe-modal'); if (old) old.remove();
  const box = document.createElement('div');
  box.id = 'nlt-oe-modal';
  box.className = 'fixed inset-0 bg-black/70 z-40 flex items-center justify-center p-3';
  const cards = items.map((it, i) => `
    <section class="border rounded-xl p-3 bg-slate-50 space-y-2" id="nlt-oe-item-${i}">
      <h5 class="font-bold text-sm text-indigo-950">আইটেম ${i + 1} — ${nltEsc(it.garment || it.name || 'পোশাক')}</h5>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div><label class="block text-xs font-bold text-slate-600 mb-1">ডিজাইন নং</label>
          <input type="text" id="nlt-oe-design-${i}" value="${nltEsc(it.designNo || '')}" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
        <div><label class="block text-xs font-bold text-slate-600 mb-1">বিশেষ নির্দেশনা</label>
          <textarea id="nlt-oe-notes-${i}" rows="2" class="w-full border rounded-lg px-3 py-2 text-sm">${nltEsc(it.extraNotes || '')}</textarea></div>
      </div>
      <div><label class="block text-xs font-bold text-slate-600 mb-1">স্যাম্পল মাপ (লেখা)</label>
        <textarea id="nlt-oe-meas-${i}" rows="2" class="w-full border rounded-lg px-3 py-2 text-sm">${nltEsc(orig[i])}</textarea></div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div class="space-y-1"><label class="block text-xs font-bold text-indigo-900">স্যাম্পল ছবি (বদলান/নতুন)</label>
          <input type="file" accept="image/*" onchange="nltOEPhoto(${i},'sample',event)" class="text-xs w-full"></div>
        <div class="space-y-1"><label class="block text-xs font-bold text-purple-900">নতুন ক্যাটলগ ছবি (সর্বোচ্চ ৩টি)</label>
          <input type="file" accept="image/*" multiple onchange="nltOEPhoto(${i},'catalog',event)" class="text-xs w-full"></div>
      </div>
      <div id="nlt-oe-prev-${i}" class="flex flex-wrap gap-2 items-center"></div>
    </section>`).join('');
  box.innerHTML = `
    <div class="bg-white rounded-2xl max-w-2xl w-full p-4 space-y-3 shadow-2xl max-h-[92vh] overflow-y-auto">
      <div class="flex justify-between items-center border-b pb-2">
        <h4 class="font-bold text-base text-indigo-950">✏️ অর্ডার এডিট — মেমো #${nltEsc(o.memoNo || '')}</h4>
        <button type="button" onclick="nltOEClose()" class="text-xs bg-slate-200 hover:bg-slate-300 px-3 py-1 rounded-lg font-bold">বন্ধ</button>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div><label class="block text-xs font-bold text-slate-600 mb-1">কাস্টমারের নাম</label><input type="text" id="nlt-oe-name" value="${nltEsc(o.custName || '')}" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
        <div><label class="block text-xs font-bold text-slate-600 mb-1">ঠিকানা</label><input type="text" id="nlt-oe-addr" value="${nltEsc(o.custAddress || '')}" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
        <div><label class="block text-xs font-bold text-slate-600 mb-1">ডেলিভারি তারিখ</label><input type="text" id="nlt-oe-date" value="${nltEsc(o.deliveryDate || '')}" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
      </div>
      ${cards || '<p class="text-sm text-slate-500">এই অর্ডারে কোনো আইটেম নেই।</p>'}
      <div class="flex justify-end gap-2 pt-1">
        <button type="button" onclick="nltOEClose()" class="bg-slate-200 text-slate-800 px-4 py-2 rounded-lg text-xs font-bold">বাতিল</button>
        <button type="button" id="nlt-oe-save" onclick="nltOESave()" class="bg-indigo-700 hover:bg-indigo-800 text-white px-5 py-2 rounded-lg text-xs font-bold">💾 সেভ করুন</button>
      </div>
    </div>`;
  document.body.appendChild(box);
  items.forEach((_, i) => nltOERenderPrev(i));
  if (typeof focusIdx === 'number') { const el = document.getElementById('nlt-oe-item-' + focusIdx); if (el && el.scrollIntoView) el.scrollIntoView(); }
}
function nltOEClose() { const m = document.getElementById('nlt-oe-modal'); if (m) m.remove(); nltOE = null; }
function nltOERenderPrev(i) {
  const box = document.getElementById('nlt-oe-prev-' + i), it = nltOE && nltOE.items[i];
  if (!box || !it) return;
  const sample = it.samplePhoto || it.sampleImage || '';
  const cats = Array.isArray(it.catalogPhotos) ? it.catalogPhotos : (Array.isArray(it.catalogImages) ? it.catalogImages : []);
  box.innerHTML =
    (sample ? `<div class="relative"><img src="${sample}" class="h-14 w-14 object-cover rounded-lg border" alt="স্যাম্পল"><button type="button" onclick="nltOEDel(${i},'sample',0)" class="absolute -top-1.5 -right-1.5 bg-rose-600 text-white rounded-full w-4 h-4 text-[10px] leading-none">✕</button><span class="block text-[9px] text-slate-500">স্যাম্পল</span></div>` : '<span class="text-xs text-slate-400">স্যাম্পল ছবি নেই</span>') +
    cats.map((src, k) => `<div class="relative"><img src="${src}" class="h-14 w-14 object-cover rounded-lg border" alt="ক্যাটলগ"><button type="button" onclick="nltOEDel(${i},'catalog',${k})" class="absolute -top-1.5 -right-1.5 bg-rose-600 text-white rounded-full w-4 h-4 text-[10px] leading-none">✕</button><span class="block text-[9px] text-slate-500">ক্যাটলগ ${k + 1}</span></div>`).join('');
}
function nltOEDel(i, kind, k) {
  const it = nltOE && nltOE.items[i]; if (!it) return;
  if (kind === 'sample') { it.samplePhoto = ''; it.sampleImage = ''; it.photo = ''; }
  else { const a = (Array.isArray(it.catalogPhotos) ? it.catalogPhotos : (Array.isArray(it.catalogImages) ? it.catalogImages : [])).slice(); a.splice(k, 1); it.catalogPhotos = a; delete it.catalogImages; }
  nltOERenderPrev(i);
}
async function nltOEPhoto(i, kind, ev) {
  const files = Array.from((ev.target && ev.target.files) || []);
  try { ev.target.value = ''; } catch (_) {}
  if (!files.length || !nltOE) return;
  try {
    const imgs = [];
    for (const f of files) {
      if (!/^image\//.test(f.type || '')) throw new Error('শুধু ছবি (JPG/PNG) দেওয়া যাবে: ' + (f.name || ''));
      imgs.push(await compressDataUrlAsync(await readFileAsDataURL(f), 900, 0.7));
    }
    const it = nltOE.items[i];
    if (kind === 'sample') { it.samplePhoto = imgs[0]; it.sampleImage = ''; it.photo = ''; }
    else {
      const cur = Array.isArray(it.catalogPhotos) ? it.catalogPhotos : (Array.isArray(it.catalogImages) ? it.catalogImages : []);
      it.catalogPhotos = [...cur, ...imgs].slice(-3); delete it.catalogImages;
    }
    nltOERenderPrev(i);
  } catch (e) { nltFail('ছবি আপলোড', e); }
}
async function nltOESave() {
  const S = nltOE; if (!S || S.busy) return;
  const g = id => document.getElementById(id);
  const btn = g('nlt-oe-save');
  S.busy = true; if (btn) { btn.disabled = true; btn.textContent = '⏳ সেভ হচ্ছে…'; }
  try {
    if (!window.__nltUpdateOrder) throw new Error('ক্লাউড সংযোগ এখনো তৈরি হয়নি, কিছুক্ষণ পরে আবার চেষ্টা করুন');
    const o = (window.__erpSavedOrders || []).find(x => x.id === S.orderId) || {};
    let items = S.items.map((it, i) => {
      const out = { ...it, extraNotes: g('nlt-oe-notes-' + i).value.trim(), designNo: g('nlt-oe-design-' + i).value.trim() };
      const m = g('nlt-oe-meas-' + i).value.trim();
      if (m !== S.orig[i]) { if (m) out.measTextOverride = m; else delete out.measTextOverride; }
      return out;
    });
    items = await window.__optimizeOrderItemsForFirestore(items);
    const json = JSON.stringify(items);
    if (new TextEncoder().encode(json).length > 950000) throw new Error('ছবিগুলো বেশি বড় (১ MB সীমা) — কিছু ছবি কমান');
    const patch = {
      custName: g('nlt-oe-name').value.trim() || o.custName || '',
      custAddress: g('nlt-oe-addr').value.trim(),
      deliveryDate: g('nlt-oe-date').value.trim() || o.deliveryDate || '',
      _itemsJson: json,
      specialInstructions: items.map(it => it.extraNotes).filter(Boolean).join(' | '),
      // হালকা সারাংশ (ছবি নয়): রিপোর্ট/অন্য ডিভাইস দ্রুত পড়তে পারে
      catalogSnapshot: items.map((it, i) => ({ itemIndex: i + 1, garment: it.garment || it.name || '', designNo: it.designNo || '', catalogPhotoCount: (it.catalogPhotos || []).length })),
      sampleMeasurements: items.map((it, i) => ({ itemIndex: i + 1, garment: it.garment || it.name || '', measText: it.measTextOverride || S.orig[i] || '', hasSamplePhoto: !!(it.samplePhoto || it.sampleImage) }))
    };
    await window.__nltUpdateOrder(S.orderId, patch);
    nltToast('✅ অর্ডার আপডেট হয়েছে — মোবাইল ও কম্পিউটার (রিপোর্টসহ) সব জায়গায় নতুন তথ্য আসবে');
    nltOEClose();
  } catch (e) {
    nltFail('অর্ডার আপডেট সেভ', e);
    S.busy = false; if (btn) { btn.disabled = false; btn.textContent = '💾 সেভ করুন'; }
  }
}
