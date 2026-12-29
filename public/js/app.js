(function () {
  'use strict';

  var TOKEN_KEY = 'sharekind_token';
  var grid = document.getElementById('item-grid');
  var empty = document.getElementById('empty-state');
  var addDialog = document.getElementById('add-dialog');
  var detailsDialog = document.getElementById('details-dialog');
  var authDialog = document.getElementById('auth-dialog');
  var form = document.getElementById('add-form');
  var authForm = document.getElementById('auth-form');
  var profileForm = document.getElementById('profile-form');
  var categoryInput = form.elements.category;
  var foodExpiryField = document.getElementById('food-expiry-field');
  var foodExpiryInput = form.elements.foodExpiresAt;
  var search = document.getElementById('search');
  var categoryFilter = document.getElementById('category-filter');
  var toast = document.getElementById('toast');
  var backendStatus = document.getElementById('backend-status');
  var backendStatusText = document.getElementById('backend-status-text');
  var authMode = 'signin';
  var token = readToken();
  var user = null;
  var items = [];
  var demoItems = [
    { id: 'demo-1', ownerId: null, title: 'Cooked vegetable rice', category: 'Food', quantity: '5 plates', location: 'Green Park, near the main gate', expires: new Date(Date.now() + 5 * 3600000).toISOString(), contact: '98765 43210', description: 'Freshly cooked vegetarian rice. Please collect within today.', status: 'available', createdAt: Date.now() },
    { id: 'demo-2', ownerId: null, title: 'Children’s clothing bundle', category: 'Clothes', quantity: '8 items', location: 'Lake Road community centre', expires: new Date(Date.now() + 2 * 86400000).toISOString(), contact: '98765 11122', description: 'Clean clothes for children aged 3 to 7.', status: 'available', createdAt: Date.now() - 3600000 },
    { id: 'demo-3', ownerId: null, title: 'School and story books', category: 'Books', quantity: '12 books', location: 'Central Library area', expires: new Date(Date.now() + 6 * 86400000).toISOString(), contact: '98765 77889', description: 'Story books and school textbooks in good condition.', status: 'available', createdAt: Date.now() - 7200000 }
  ];

  function readToken() {
    try { return localStorage.getItem(TOKEN_KEY); } catch (_) { return null; }
  }

  function saveToken(value) {
    token = value;
    try {
      if (value) localStorage.setItem(TOKEN_KEY, value);
      else localStorage.removeItem(TOKEN_KEY);
    } catch (_) {}
  }

  async function api(path, options) {
    var request = options || {};
    request.headers = Object.assign({}, request.headers || {});
    if (token) request.headers.Authorization = 'Bearer ' + token;
    if (request.body && typeof request.body !== 'string') {
      request.headers['Content-Type'] = 'application/json';
      request.body = JSON.stringify(request.body);
    }

    var response;
    try {
      response = await fetch('/api/' + path, request);
    } catch (_) {
      throw new Error('Could not reach the ShareKind service. Please try again later.');
    }
    var result = {};
    try { result = await response.json(); } catch (_) {}
    if (!response.ok) {
      if (response.status === 401 && token) {
        saveToken(null);
        user = null;
        updateAuthUI();
      }
      throw new Error(result.error || 'The request could not be completed.');
    }
    return result;
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (char) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char];
    });
  }

  function categoryIcon(category) {
    return { Food: '🍲', Clothes: '👕', Household: '🏠', Books: '📚', Other: '📦' }[category] || '📦';
  }

  function timeLeft(value) {
    var remaining = new Date(value).getTime() - Date.now();
    if (remaining <= 0) return 'Expired';
    var hours = Math.ceil(remaining / 3600000);
    if (hours < 24) return 'Available ' + hours + 'h';
    return 'Available ' + Math.ceil(hours / 24) + 'd';
  }

  function formatDateTime(value) {
    return new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add('show');
    window.setTimeout(function () { toast.classList.remove('show'); }, 2600);
  }

  async function refreshBackendStatus() {
    try {
      var result = await api('health');
      var connected = result.ok && result.database === 'connected';
      backendStatus.className = 'backend-status ' + (connected ? 'connected' : 'disconnected');
      backendStatusText.textContent = connected
        ? 'Backend & storage connected'
        : 'Backend connected · Storage offline';
    } catch (_) {
      backendStatus.className = 'backend-status disconnected';
      backendStatusText.textContent = 'Backend/storage unavailable';
    }
  }

  function showView(id) {
    document.querySelectorAll('.view').forEach(function (view) {
      view.hidden = view.id !== id;
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function updateAuthUI() {
    var authButton = document.getElementById('auth-button');
    if (user) {
      authButton.textContent = user.name.split(' ')[0];
      authButton.dataset.signedIn = 'true';
      document.getElementById('profile-avatar').textContent = user.name.charAt(0).toUpperCase();
      profileForm.elements.name.value = user.name || '';
      profileForm.elements.email.value = user.email || '';
      profileForm.elements.phone.value = user.phone || '';
      profileForm.elements.area.value = user.area || '';
    } else {
      authButton.textContent = 'Sign in';
      authButton.dataset.signedIn = 'false';
    }
  }

  function requireAuth() {
    if (user) return true;
    setAuthMode('signin');
    authDialog.showModal();
    return false;
  }

  function openAdd() {
    if (!requireAuth()) return;
    syncFoodExpiryField();
    addDialog.showModal();
  }

  function syncFoodExpiryField() {
    var isFood = categoryInput.value === 'Food';
    foodExpiryField.hidden = !isFood;
    foodExpiryInput.required = isFood;
    if (!isFood) foodExpiryInput.value = '';
  }

  function mergeItems(incoming) {
    incoming.forEach(function (item) {
      var index = items.findIndex(function (existing) { return existing.id === item.id; });
      if (index === -1) items.push(item);
      else items[index] = item;
    });
  }

  function render() {
    var query = search.value.trim().toLowerCase();
    var category = categoryFilter.value;
    var visible = items.filter(function (item) {
      var matchesCategory = category === 'all' || item.category === category;
      var matchesSearch = !query ||
        item.title.toLowerCase().includes(query) ||
        item.location.toLowerCase().includes(query) ||
        (item.description || '').toLowerCase().includes(query);
      return matchesCategory && matchesSearch && item.status === 'available' &&
        new Date(item.expires).getTime() > Date.now();
    }).sort(function (a, b) { return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(); });

    grid.textContent = '';
    visible.forEach(function (item) {
      var card = document.createElement('article');
      card.className = 'item-card';
      card.innerHTML =
        '<button class="card-button" type="button" data-id="' + escapeHtml(item.id) + '" aria-label="View ' + escapeHtml(item.title) + '">' +
          '<div class="item-image"><span>' + categoryIcon(item.category) + '</span><span class="category-tag">' + escapeHtml(item.category) + '</span></div>' +
          '<div class="item-body"><h3>' + escapeHtml(item.title) + '</h3><p class="quantity">' + escapeHtml(item.quantity) + '</p>' +
          '<p class="location"><span>⌖</span> ' + escapeHtml(item.location) + '</p>' +
          '<div class="item-footer"><span>' + timeLeft(item.expires) + '</span><strong>View details ›</strong></div></div></button>';
      grid.appendChild(card);
    });
    empty.hidden = visible.length !== 0;
  }

  function renderDashboard() {
    if (!user) return showView('browse-view');
    var mine = items.filter(function (item) { return item.ownerId === user.id; });
    document.getElementById('stat-listings').textContent = mine.length;
    document.getElementById('stat-active').textContent = mine.filter(function (item) { return item.status === 'available'; }).length;
    document.getElementById('stat-collected').textContent = mine.filter(function (item) { return item.status === 'collected'; }).length;

    var list = document.getElementById('dashboard-list');
    list.textContent = '';
    if (!mine.length) {
      list.innerHTML = '<div class="dashboard-empty"><div>📦</div><h3>No listings yet</h3><p>Add your first item to share with the community.</p><button class="primary" id="empty-add" type="button">Add an item</button></div>';
      document.getElementById('empty-add').addEventListener('click', openAdd);
      return;
    }

    mine.sort(function (a, b) { return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(); }).forEach(function (item) {
      var row = document.createElement('article');
      row.className = 'dashboard-row';
      row.innerHTML =
        '<div class="dashboard-icon">' + categoryIcon(item.category) + '</div>' +
        '<div class="dashboard-info"><h3>' + escapeHtml(item.title) + '</h3><p>' + escapeHtml(item.quantity) + ' · ' + escapeHtml(item.location) + '</p></div>' +
        '<span class="status ' + escapeHtml(item.status) + '">' + escapeHtml(item.status) + '</span>' +
        '<div class="row-actions">' +
        (item.status === 'available' ? '<button type="button" class="row-button collected" data-collected="' + escapeHtml(item.id) + '">Mark collected</button>' : '') +
        '<button type="button" class="row-button danger" data-delete="' + escapeHtml(item.id) + '">Delete</button></div>';
      list.appendChild(row);
    });
  }

  async function loadMine() {
    var result = await api('items/mine');
    mergeItems(result);
    render();
    renderDashboard();
  }

  async function showDashboard() {
    if (!requireAuth()) return;
    showView('dashboard-view');
    try { await loadMine(); } catch (error) { showToast(error.message); }
  }

  function setAuthMode(mode) {
    authMode = mode;
    var signup = mode === 'signup';
    document.getElementById('auth-eyebrow').textContent = signup ? 'JOIN THE COMMUNITY' : 'WELCOME BACK';
    document.getElementById('auth-title').textContent = signup ? 'Create account' : 'Sign in';
    document.getElementById('auth-submit').textContent = signup ? 'Create account' : 'Sign in';
    document.getElementById('auth-toggle').textContent = signup ? 'Already have an account? Sign in' : 'New here? Create an account';
    var nameField = authForm.querySelector('.signup-only');
    nameField.hidden = !signup;
    authForm.elements.name.required = signup;
  }

  document.getElementById('open-add').addEventListener('click', openAdd);
  document.getElementById('hero-add').addEventListener('click', openAdd);
  document.getElementById('dashboard-add').addEventListener('click', openAdd);
  document.getElementById('close-add').addEventListener('click', function () { addDialog.close(); });
  document.getElementById('cancel-add').addEventListener('click', function () { addDialog.close(); });
  document.getElementById('close-auth').addEventListener('click', function () { authDialog.close(); });

  document.getElementById('auth-button').addEventListener('click', function () {
    if (!user) {
      setAuthMode('signin');
      authDialog.showModal();
    } else showDashboard();
  });
  document.getElementById('auth-toggle').addEventListener('click', function () {
    setAuthMode(authMode === 'signin' ? 'signup' : 'signin');
  });

  document.getElementById('home-link').addEventListener('click', function () { showView('browse-view'); });
  document.querySelector('.brand').addEventListener('click', function (event) {
    event.preventDefault();
    showView('browse-view');
  });
  document.getElementById('dashboard-link').addEventListener('click', showDashboard);
  document.getElementById('profile-link').addEventListener('click', function () {
    if (requireAuth()) showView('profile-view');
  });

  authForm.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (!authForm.reportValidity()) return;
    var data = new FormData(authForm);
    var body = { email: data.get('email').trim().toLowerCase(), password: data.get('password') };
    if (authMode === 'signup') body.name = data.get('name').trim();
    try {
      var result = await api('auth/' + (authMode === 'signup' ? 'signup' : 'signin'), { method: 'POST', body: body });
      saveToken(result.token);
      user = result.user;
      authDialog.close();
      authForm.reset();
      updateAuthUI();
      showToast(authMode === 'signup' ? 'Account created. Welcome to ShareKind!' : 'Signed in successfully.');
    } catch (error) { showToast(error.message); }
  });

  profileForm.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (!user) return requireAuth();
    try {
      var result = await api('auth/me', {
        method: 'PUT',
        body: {
          name: profileForm.elements.name.value.trim(),
          email: profileForm.elements.email.value.trim().toLowerCase(),
          phone: profileForm.elements.phone.value.trim(),
          area: profileForm.elements.area.value.trim()
        }
      });
      user = result.user;
      updateAuthUI();
      showToast('Profile saved.');
    } catch (error) { showToast(error.message); }
  });

  document.getElementById('signout-button').addEventListener('click', async function () {
    try { if (token) await api('auth/signout', { method: 'POST' }); } catch (_) {}
    saveToken(null);
    user = null;
    updateAuthUI();
    showView('browse-view');
    showToast('You have been signed out.');
  });

  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (!requireAuth()) return;
    if (!form.reportValidity()) return;
    var data = new FormData(form);
    var body = {
      title: data.get('title').trim(),
      category: data.get('category'),
      quantity: data.get('quantity').trim(),
      location: data.get('location').trim(),
      expires: new Date(data.get('expires')).toISOString(),
      foodExpiresAt: data.get('foodExpiresAt') ? new Date(data.get('foodExpiresAt')).toISOString() : null,
      contact: data.get('contact').trim(),
      description: data.get('description').trim()
    };
    if (new Date(body.expires).getTime() <= Date.now()) return showToast('Please choose a future availability time.');
    if (body.category === 'Food' && !body.foodExpiresAt) return showToast('Add the food expiry date and time.');
    if (body.foodExpiresAt && new Date(body.foodExpiresAt).getTime() <= Date.now()) {
      return showToast('Food expiry must be in the future.');
    }
    if (body.foodExpiresAt && new Date(body.expires).getTime() > new Date(body.foodExpiresAt).getTime()) {
      return showToast('Pickup availability cannot go past the food expiry time.');
    }
    try {
      var item = await api('items', { method: 'POST', body: body });
      mergeItems([item]);
      form.reset();
      addDialog.close();
      render();
      renderDashboard();
      showToast('Your item is now visible to the community.');
    } catch (error) { showToast(error.message); }
  });

  document.getElementById('dashboard-list').addEventListener('click', async function (event) {
    var collected = event.target.closest('[data-collected]');
    var deleted = event.target.closest('[data-delete]');
    try {
      if (collected) {
        var updated = await api('items/' + encodeURIComponent(collected.dataset.collected) + '/status', {
          method: 'PATCH', body: { status: 'collected' }
        });
        mergeItems([updated]);
      } else if (deleted) {
        await api('items/' + encodeURIComponent(deleted.dataset.delete), { method: 'DELETE' });
        items = items.filter(function (item) { return item.id !== deleted.dataset.delete; });
      } else return;
      render();
      renderDashboard();
      showToast(collected ? 'Listing marked as collected.' : 'Listing deleted.');
    } catch (error) { showToast(error.message); }
  });

  grid.addEventListener('click', function (event) {
    var button = event.target.closest('[data-id]');
    if (!button) return;
    var item = items.find(function (entry) { return entry.id === button.dataset.id; });
    if (!item) return;
    var content = document.getElementById('details-content');
    content.innerHTML =
      '<div class="dialog-head"><div><p class="eyebrow">' + escapeHtml(item.category) + '</p><h2>' + escapeHtml(item.title) + '</h2></div>' +
      '<button class="icon-button" id="close-details" type="button" aria-label="Close">×</button></div>' +
      '<div class="details-emoji">' + categoryIcon(item.category) + '</div>' +
      '<div class="details-info"><p><strong>Quantity</strong><span>' + escapeHtml(item.quantity) + '</span></p>' +
      '<p><strong>Pickup location</strong><span>' + escapeHtml(item.location) + '</span></p>' +
      (item.foodExpiresAt ? '<p><strong>Food expires</strong><span>' + escapeHtml(formatDateTime(item.foodExpiresAt)) + '</span></p>' : '') +
      '<p><strong>Available</strong><span>' + timeLeft(item.expires) + '</span></p></div>' +
      (item.description ? '<p class="details-description">' + escapeHtml(item.description) + '</p>' : '') +
      '<a class="primary detail-contact" href="tel:' + escapeHtml(item.contact.replace(/\s/g, '')) + '">Call ' + escapeHtml(item.contact) + '</a>';
    detailsDialog.showModal();
    document.getElementById('close-details').addEventListener('click', function () { detailsDialog.close(); });
  });

  search.addEventListener('input', render);
  categoryFilter.addEventListener('change', render);
  categoryInput.addEventListener('change', syncFoodExpiryField);
  [addDialog, detailsDialog, authDialog].forEach(function (dialog) {
    dialog.addEventListener('click', function (event) {
      var rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });
  });

  async function initialize() {
    syncFoodExpiryField();
    updateAuthUI();
    setAuthMode('signin');
    refreshBackendStatus();
    window.setInterval(refreshBackendStatus, 30000);
    items = demoItems.slice();
    render();
    try {
      var publicItems = await api('items');
      items = publicItems;
    } catch (_) {
      items = demoItems.slice();
    }
    if (token) {
      try {
        var result = await api('auth/me');
        user = result.user;
        updateAuthUI();
        await loadMine();
      } catch (_) {
        saveToken(null);
        user = null;
        updateAuthUI();
      }
    }
    render();
  }

  initialize();
}());
