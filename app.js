import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = 'https://irjfhmdqzkqspuqetvbn.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_VE0QO10LKFl2YdvjaSsqag_sdAHGiQc';

const loadingScreen = document.getElementById('loadingScreen');
const authLandingScreen = document.getElementById('authLandingScreen');
const loginScreen = document.getElementById('loginScreen');
const setupScreen = document.getElementById('setupScreen');
const appScreen = document.getElementById('app');
const phoneShell = document.querySelector('.phone-shell');
const headerStatus = document.getElementById('headerStatus');
const contactsList = document.getElementById('contactsList');
const chatList = document.getElementById('chatList');
const callsList = document.getElementById('callsList');
const callsCountEl = document.getElementById('callsCount');
const groupsList = document.getElementById('groupsList');
const messagesEl = document.getElementById('messages');
const chatTitle = document.getElementById('chatTitle');
const chatSubtitle = document.getElementById('chatSubtitle');
const chatAvatar = document.getElementById('chatAvatar');
const chatScreen = document.getElementById('chatScreen');
const messageForm = document.getElementById('messageForm');
const messageInput = document.getElementById('messageInput');
const myNameEl = document.getElementById('myName');
const myPhoneEl = document.getElementById('myPhone');
const myUsernameEl = document.getElementById('myUsername');
const settingsAvatar = document.getElementById('settingsAvatar');
const blockedCountEl = document.getElementById('blockedCount');
const blockedListEl = document.getElementById('blockedList');
const viewBlockedBtn = document.getElementById('viewBlockedBtn');
const blockedModal = document.getElementById('blockedModal');
const closeBlockedModalBtn = document.getElementById('closeBlockedModalBtn');
const searchUsersInput = document.getElementById('searchUsersInput');
const chatsCountEl = document.getElementById('chatsCount');
const contactsCountEl = document.getElementById('contactsCount');
const bottomNav = document.querySelector('.bottom-nav');
const navButtons = document.querySelectorAll('.nav-btn');
const tabPanels = {
  chats: document.getElementById('panelChats'),
  contacts: document.getElementById('panelContacts'),
  groups: document.getElementById('panelGroups'),
  calls: document.getElementById('panelCalls'),
  settings: document.getElementById('panelSettings')
};

let supabase;
let authUser = null;
let profile = null;
let contacts = [];
let chatSummaries = [];
let activeChat = null;
let activeChannel = null;
let eventsBound = false;
let currentTab = 'chats';
let groupsState = [];
let callsState = [];
const APP_SESSION_KEY = 'rossinni_current_username';

boot().catch(showFatal);

async function boot() {
  supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true }
  });

  document.getElementById('profileForm').onsubmit = saveProfile;
  document.getElementById('loginForm').onsubmit = loginExistingAccount;
  document.getElementById('goLoginBtn').onclick = showLoginScreen;
  document.getElementById('goRegisterBtn').onclick = showRegisterScreen;
  document.getElementById('backToLandingFromLoginBtn').onclick = showLandingScreen;
  document.getElementById('backToLandingFromRegisterBtn').onclick = showLandingScreen;

  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;

  authUser = sessionData.session?.user ?? null;
  if (!authUser) {
    const { data, error } = await supabase.auth.signInAnonymously();
    if (error) throw error;
    authUser = data.user;
  }

  const { data: existingProfile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', authUser.id)
    .maybeSingle();

  if (profileError) throw profileError;

  loadingScreen.classList.add('hidden');
  profile = existingProfile || null;

  const rememberedUsername = localStorage.getItem(APP_SESSION_KEY);
  if (profile && rememberedUsername && rememberedUsername === profile.username) {
    await enterApp();
    return;
  }

  showLandingScreen();
}

function showLandingScreen() {
  authLandingScreen.classList.remove('hidden');
  loginScreen.classList.add('hidden');
  setupScreen.classList.add('hidden');
  appScreen.classList.add('hidden');
}

function showLoginScreen() {
  authLandingScreen.classList.add('hidden');
  loginScreen.classList.remove('hidden');
  setupScreen.classList.add('hidden');
  appScreen.classList.add('hidden');
  document.getElementById('loginError').textContent = '';
}

function showRegisterScreen() {
  authLandingScreen.classList.add('hidden');
  loginScreen.classList.add('hidden');
  setupScreen.classList.remove('hidden');
  appScreen.classList.add('hidden');
  document.getElementById('setupError').textContent = '';
}

async function loginExistingAccount(e) {
  e.preventDefault();
  const loginError = document.getElementById('loginError');
  loginError.textContent = '';
  const username = normalizeUsername(document.getElementById('loginUsernameInput').value.trim());

  if (!username) {
    loginError.textContent = 'Escribe tu @username.';
    return;
  }

  if (!profile) {
    loginError.textContent = 'No hay cuenta creada en este dispositivo. Usa Crear cuenta nueva.';
    return;
  }

  if (profile.username !== username) {
    loginError.textContent = 'Ese @username no coincide con la cuenta guardada en este dispositivo.';
    return;
  }

  localStorage.setItem(APP_SESSION_KEY, profile.username);
  await enterApp();
}

async function saveProfile(e) {
  e.preventDefault();
  const name = document.getElementById('nameInput').value.trim();
  const usernameInput = document.getElementById('usernameInput').value.trim();
  const phone = document.getElementById('phoneInput').value.trim();
  const errorEl = document.getElementById('setupError');
  errorEl.textContent = '';

  if (!name) {
    errorEl.textContent = 'Escribe tu nombre.';
    return;
  }

  const username = normalizeUsername(usernameInput);
  if (username.length < 3) {
    errorEl.textContent = 'El username debe tener al menos 3 caracteres.';
    return;
  }

  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    errorEl.textContent = 'Usa solo letras, números y guion bajo en el username.';
    return;
  }

  const { data: takenUser, error: takenError } = await supabase
    .from('profiles')
    .select('id, username')
    .eq('username', username)
    .neq('id', authUser.id)
    .maybeSingle();

  if (takenError) {
    errorEl.textContent = takenError.message;
    return;
  }

  if (takenUser) {
    errorEl.textContent = 'Ese @username ya está en uso.';
    return;
  }

  const payload = {
    id: authUser.id,
    name,
    username,
    phone: phone || null,
    avatar_emoji: profile?.avatar_emoji || '😎',
    is_anonymous: true,
    updated_at: new Date().toISOString()
  };

  const { data, error } = await supabase
    .from('profiles')
    .upsert(payload, { onConflict: 'id' })
    .select()
    .single();

  if (error) {
    errorEl.textContent = error.message;
    console.error(error);
    return;
  }

  profile = data;
  localStorage.setItem(APP_SESSION_KEY, profile.username);
  await enterApp();
}

async function enterApp() {
  authLandingScreen.classList.add('hidden');
  loginScreen.classList.add('hidden');
  setupScreen.classList.add('hidden');
  appScreen.classList.remove('hidden');
  if (myNameEl) myNameEl.textContent = profile?.name || 'Usuario';
  if (myUsernameEl) myUsernameEl.textContent = profile?.username ? `@${profile.username}` : '@usuario';
  if (myPhoneEl) myPhoneEl.textContent = profile?.phone || 'Sin teléfono';
  if (settingsAvatar) settingsAvatar.textContent = profile?.avatar_emoji || '😎';
  bindEvents();
  initSettingsToggles();
  switchTab('chats');
  await refreshAllData();
}

function bindEvents() {
  if (eventsBound) return;
  eventsBound = true;

  document.getElementById('reloadUsersBtn').onclick = refreshAllData;
  document.getElementById('logoutBtn').onclick = confirmLogout;
  document.getElementById('editProfileBtn').onclick = editProfile;
  document.getElementById('refreshCallsBtn').onclick = loadCallsView;
  document.getElementById('viewQrBtn').onclick = viewMyQr;
  document.getElementById('scanQrBtn').onclick = scanContactQr;
  document.getElementById('createGroupBtn').onclick = createDemoGroup;
  if (viewBlockedBtn) viewBlockedBtn.onclick = openBlockedModal;
  if (closeBlockedModalBtn) closeBlockedModalBtn.onclick = closeBlockedModal;
  if (blockedModal) {
    blockedModal.addEventListener('click', (event) => {
      if (event.target === blockedModal) closeBlockedModal();
    });
  }
  const newChatBtn = document.getElementById('newChatBtn');
  if (newChatBtn) newChatBtn.onclick = () => switchTab('contacts');

  const floatingChatBtn = document.getElementById('floatingChatBtn');
  if (floatingChatBtn) floatingChatBtn.onclick = () => switchTab('contacts');

  const headerSearchBtn = document.getElementById('headerSearchBtn');
  if (headerSearchBtn) headerSearchBtn.onclick = () => {
    switchTab('contacts');
    searchUsersInput.focus();
  };
  document.getElementById('editProfileBtn').onclick = editProfile;
  document.getElementById('backChatBtn').onclick = closeChatScreen;
  messageForm.onsubmit = sendMessage;
  searchUsersInput.oninput = renderContacts;
  document.addEventListener('click', handleGlobalOutsideClick);

  if (bottomNav) {
    bottomNav.addEventListener('click', (event) => {
      const btn = event.target.closest('.nav-btn');
      if (!btn) return;
      event.preventDefault();
      const tab = btn.dataset.tab;
      if (!tab) return;
      switchTab(tab);
    });
  }

  [...navButtons].forEach((btn) => {
    btn.type = 'button';
    btn.onclick = (event) => {
      event.preventDefault();
      const tab = btn.dataset.tab;
      if (!tab) return;
      switchTab(tab);
    };
  });
}

function switchTab(tabName) {
  if (!tabPanels[tabName]) tabName = 'chats';
  currentTab = tabName;

  phoneShell.classList.remove('chat-open');
  chatScreen.classList.add('hidden');
  closeBlockedModal();

  [...navButtons].forEach((btn) => {
    const isActive = btn.dataset.tab === tabName;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
  });

  Object.entries(tabPanels).forEach(([key, panel]) => {
    if (!panel) return;
    const isActive = key === tabName;
    if (isActive) {
      panel.classList.remove('hidden');
      panel.classList.add('active-page');
    } else {
      panel.classList.add('hidden');
      panel.classList.remove('active-page');
    }
  });

  if (tabName === 'chats') headerStatus.textContent = 'Tu red de chats';
  if (tabName === 'contacts') headerStatus.textContent = 'Busca por nombre, teléfono o @username';
  if (tabName === 'groups') headerStatus.textContent = 'Comunidades Rossinni';
  if (tabName === 'calls') headerStatus.textContent = 'Llamadas Rossinni';
  if (tabName === 'settings') headerStatus.textContent = 'Privacidad y cuenta';
  if (phoneShell) phoneShell.classList.toggle('settings-mode', tabName === 'settings');
}

function openBlockedModal() {
  if (blockedModal) blockedModal.classList.remove('hidden');
}

function closeBlockedModal() {
  if (blockedModal) blockedModal.classList.add('hidden');
}

async function refreshAllData() {
  await Promise.all([loadContactsAndUsers(), loadChatSummaries(), loadCallsView(), loadGroupsView()]);
  await renderBlockedContacts();
}

async function loadContactsAndUsers() {
  contactsList.className = 'stack-list';
  contactsList.innerHTML = 'Cargando contactos…';

  const [{ data: contactRows, error: contactsError }, { data: users, error: usersError }] =
    await Promise.all([
      supabase.from('contacts').select('contact_id').eq('owner_id', authUser.id),
      supabase
        .from('profiles')
        .select('id,name,username,phone,avatar_emoji,updated_at')
        .neq('id', authUser.id)
        .order('updated_at', { ascending: false })
    ]);

  if (contactsError || usersError) {
    const err = contactsError || usersError;
    contactsList.className = 'empty-state';
    contactsList.textContent = err.message;
    return;
  }

  const contactIds = new Set((contactRows || []).map((row) => row.contact_id));
  const blockedIds = new Set(getBlockedIds());
  contacts = (users || [])
    .filter((user) => !blockedIds.has(user.id))
    .map((user) => ({ ...user, is_saved: contactIds.has(user.id), display_name: getDisplayName(user) }));
  contactsCountEl.textContent = `${contacts.length} usuario${contacts.length === 1 ? '' : 's'}`;
  renderContacts();
}


function renderContacts() {
  const term = searchUsersInput.value.trim().toLowerCase();
  const filtered = contacts.filter((contact) => {
    if (!term) return true;
    return [contact.name, contact.username ? `@${contact.username}` : '', contact.phone]
      .filter(Boolean)
      .some((value) => value.toLowerCase().includes(term));
  });

  if (!filtered.length) {
    contactsList.className = 'empty-state';
    contactsList.textContent = 'No hay usuarios para mostrar.';
    return;
  }

  contactsList.className = 'stack-list';
  contactsList.innerHTML = filtered.map((contact) => {
    const saved = contact.is_saved;
    return `
      <div class="contact-card ${saved ? 'saved-contact' : ''}" data-contact-card="${contact.id}">
        <div class="contact-main">
          <div class="avatar">${escapeHtml(contact.avatar_emoji || '😎')}</div>
          <div class="contact-text">
            <strong>${escapeHtml(contact.display_name || contact.name || 'Usuario')}</strong>
            <div class="contact-sub">${escapeHtml(contact.username ? `@${contact.username}` : (contact.phone || 'Disponible en Rossinni'))}</div>
            <div class="contact-sub">${escapeHtml(contact.display_name && contact.display_name !== contact.name ? `Nombre real: ${contact.name || 'Usuario'}` : (contact.phone || 'Disponible en Rossinni'))}</div>
          </div>
        </div>
        <div class="contact-actions stack-actions contact-actions-collapsed">
          <button class="primary-btn mini-btn" type="button" data-contact-options="${contact.id}">Opciones del contacto</button>
          <div class="contact-options-inline hidden" id="contact-options-inline-${contact.id}">
            ${saved
              ? `
                <button class="ghost-btn mini-btn" type="button" data-inline-open="${contact.id}">Abrir</button>
                <button class="ghost-btn mini-btn warn-btn" type="button" data-inline-block="${contact.id}">Bloquear</button>
                <button class="ghost-btn mini-btn danger-btn" type="button" data-inline-delete="${contact.id}">Eliminar</button>
              `
              : `
                <button class="primary-btn mini-btn" type="button" data-inline-add="${contact.id}">Agregar</button>
                <button class="ghost-btn mini-btn warn-btn" type="button" data-inline-block="${contact.id}">Bloquear</button>
              `}
          </div>
        </div>
      </div>
    `;
  }).join('');

  contactsList.querySelectorAll('[data-contact-options]').forEach((btn) => {
    btn.onclick = (event) => {
      event.stopPropagation();
      toggleInlineContactOptions(btn.dataset.contactOptions);
    };
  });

  contactsList.querySelectorAll('[data-inline-add]').forEach((btn) => {
    btn.onclick = async (event) => {
      event.stopPropagation();
      await addContact(btn.dataset.inlineAdd);
      closeInlineContactOptions();
    };
  });

  contactsList.querySelectorAll('[data-inline-open]').forEach((btn) => {
    btn.onclick = async (event) => {
      event.stopPropagation();
      switchTab('chats');
      await openChat(btn.dataset.inlineOpen);
      closeInlineContactOptions();
    };
  });

  contactsList.querySelectorAll('[data-inline-block]').forEach((btn) => {
    btn.onclick = async (event) => {
      event.stopPropagation();
      await blockContact(btn.dataset.inlineBlock);
      closeInlineContactOptions();
    };
  });

  contactsList.querySelectorAll('[data-inline-delete]').forEach((btn) => {
    btn.onclick = async (event) => {
      event.stopPropagation();
      await deleteContact(btn.dataset.inlineDelete);
      closeInlineContactOptions();
    };
  });
}


let activeInlineContactOptionsId = null;

function closeInlineContactOptions() {
  if (!activeInlineContactOptionsId) return;
  const options = document.getElementById(`contact-options-inline-${activeInlineContactOptionsId}`);
  const trigger = document.querySelector(`[data-contact-options="${activeInlineContactOptionsId}"]`);
  if (options) options.classList.add('hidden');
  if (trigger) trigger.classList.remove('hidden');
  activeInlineContactOptionsId = null;
}

function toggleInlineContactOptions(contactId) {
  if (activeInlineContactOptionsId && activeInlineContactOptionsId !== contactId) {
    closeInlineContactOptions();
  }

  const options = document.getElementById(`contact-options-inline-${contactId}`);
  const trigger = document.querySelector(`[data-contact-options="${contactId}"]`);
  if (!options || !trigger) return;

  const opening = options.classList.contains('hidden');
  if (opening) {
    options.classList.remove('hidden');
    trigger.classList.add('hidden');
    activeInlineContactOptionsId = contactId;
  } else {
    options.classList.add('hidden');
    trigger.classList.remove('hidden');
    activeInlineContactOptionsId = null;
  }
}




async function loadChatSummaries() {
  chatList.className = 'stack-list';
  chatList.innerHTML = 'Cargando chats…';

  const { data: directChats, error: directError } = await supabase
    .from('direct_chats')
    .select('chat_id,user_a,user_b')
    .or(`user_a.eq.${authUser.id},user_b.eq.${authUser.id}`);

  if (directError) {
    chatList.className = 'empty-state';
    chatList.textContent = directError.message;
    return;
  }

  if (!directChats?.length) {
    chatSummaries = [];
    chatsCountEl.textContent = '0 chats activos';
    renderChatList();
    return;
  }

  const otherIds = [...new Set(directChats.map((row) => row.user_a === authUser.id ? row.user_b : row.user_a))];
  const chatIds = directChats.map((row) => row.chat_id);

  const [{ data: otherProfiles, error: profilesError }, { data: messageRows, error: messagesError }] =
    await Promise.all([
      supabase.from('profiles').select('id,name,username,phone,avatar_emoji').in('id', otherIds),
      supabase.from('messages').select('chat_id,body,created_at,sender_id').in('chat_id', chatIds).order('created_at', { ascending: false })
    ]);

  if (profilesError || messagesError) {
    const err = profilesError || messagesError;
    chatList.className = 'empty-state';
    chatList.textContent = err.message;
    return;
  }

  const profileMap = new Map((otherProfiles || []).map((p) => [p.id, p]));
  const lastMessageMap = new Map();
  for (const row of messageRows || []) {
    if (!lastMessageMap.has(row.chat_id)) lastMessageMap.set(row.chat_id, row);
  }

  chatSummaries = directChats.map((row) => {
    const otherId = row.user_a === authUser.id ? row.user_b : row.user_a;
    const other = profileMap.get(otherId);
    const lastMessage = lastMessageMap.get(row.chat_id);
    return {
      chat_id: row.chat_id,
      other_id: otherId,
      name: getDisplayName({ id: otherId, name: other?.name || 'Usuario' }),
      username: other?.username || null,
      phone: other?.phone || 'Chat directo',
      avatar_emoji: other?.avatar_emoji || '😎',
      last_message: lastMessage?.body || 'Empieza la conversación',
      last_time: lastMessage?.created_at || null,
      last_sender_id: lastMessage?.sender_id || null,
      unread: activeChat?.chatId === row.chat_id ? 0 : (lastMessage ? 1 : 0)
    };
  }).sort((a, b) => new Date(b.last_time || 0) - new Date(a.last_time || 0));

  chatsCountEl.textContent = `${chatSummaries.length} chat${chatSummaries.length === 1 ? ' activo' : 's activos'}`;
  renderChatList();
}

function renderChatList() {
  if (!chatSummaries.length) {
    chatList.className = 'empty-state tall-empty';
    chatList.innerHTML = '<div><strong>Aún no tienes chats</strong><p>Ve a Contactos y abre una conversación nueva.</p></div>';
    return;
  }

  chatList.className = 'stack-list';
  chatList.innerHTML = chatSummaries.map((chat) => {
    const previewPrefix = chat.last_sender_id === authUser.id ? 'Tú: ' : '';
    return `
      <button class="chat-row ${activeChat?.chatId === chat.chat_id ? 'selected' : ''}" data-chat-user="${chat.other_id}">
        <div class="avatar">${escapeHtml(chat.avatar_emoji)}</div>
        <div class="chat-content">
          <div class="chat-topline">
            <strong>${escapeHtml(chat.name)}</strong>
            <span>${formatChatTime(chat.last_time)}</span>
          </div>
          <div class="chat-bottomline">
            <p>${escapeHtml(previewPrefix + truncateText(chat.last_message, 44))}</p>
            ${chat.unread ? `<span class="unread-badge">${chat.unread}</span>` : `<span class="saved-pill">activo</span>`}
          </div>
        </div>
      </button>
    `;
  }).join('');

  chatList.querySelectorAll('[data-chat-user]').forEach((btn) => {
    btn.onclick = () => openChat(btn.dataset.chatUser);
  });
}

async function addContact(contactId) {
  const contact = contacts.find((item) => item.id === contactId);
  if (!contact) return;

  const currentName = contact.name || 'Usuario';
  let savedName = currentName;

  const keepOriginal = confirm(`¿Quieres guardar este contacto como "${currentName}"?

Aceptar = guardar así
Cancelar = renombrarlo antes de guardar`);
  if (!keepOriginal) {
    const renamed = prompt('Escribe el nombre con el que quieres guardarlo', currentName);
    if (renamed === null) return;
    savedName = renamed.trim() || currentName;
  }

  const { error } = await supabase.from('contacts').insert({ owner_id: authUser.id, contact_id: contactId });
  if (error && !String(error.message || '').toLowerCase().includes('duplicate')) {
    alert(error.message);
    return;
  }

  setContactAlias(contactId, savedName);

  await refreshAllData();

  const openNow = confirm(`Contacto guardado como "${savedName}".

¿Quieres abrir el chat ahora?`);
  if (openNow) {
    switchTab('chats');
    await openChat(contactId);
  } else {
    switchTab('contacts');
  }
}

async function deleteContact(contactId) {
  const ok = confirm('¿Eliminar este contacto de tu lista?');
  if (!ok) return;

  const { error } = await supabase
    .from('contacts')
    .delete()
    .eq('owner_id', authUser.id)
    .eq('contact_id', contactId);

  if (error) {
    alert(error.message);
    return;
  }

  clearContactAlias(contactId);
  contacts = contacts.map((item) => item.id === contactId ? { ...item, is_saved: false, display_name: item.name } : item);
  renderContacts();
  await loadContactsAndUsers();
}

function getBlockedIds() {
  try {
    return JSON.parse(localStorage.getItem(`rossinni_blocked_${authUser.id}`) || '[]');
  } catch {
    return [];
  }
}

function setBlockedIds(ids) {
  localStorage.setItem(`rossinni_blocked_${authUser.id}`, JSON.stringify(ids));
}

function getContactAliases() {
  try {
    return JSON.parse(localStorage.getItem(`rossinni_aliases_${authUser.id}`) || '{}');
  } catch {
    return {};
  }
}

function setContactAliases(aliases) {
  localStorage.setItem(`rossinni_aliases_${authUser.id}`, JSON.stringify(aliases));
}

function setContactAlias(contactId, alias) {
  const aliases = getContactAliases();
  aliases[contactId] = alias;
  setContactAliases(aliases);
}

function clearContactAlias(contactId) {
  const aliases = getContactAliases();
  delete aliases[contactId];
  setContactAliases(aliases);
}

function getDisplayName(contact) {
  const aliases = getContactAliases();
  return aliases[contact.id] || contact.name || 'Usuario';
}

async function blockContact(contactId) {
  const ok = confirm('¿Bloquear este contacto? Se ocultará de tu lista.');
  if (!ok) return;

  const blocked = new Set(getBlockedIds());
  blocked.add(contactId);
  setBlockedIds([...blocked]);

  await supabase
    .from('contacts')
    .delete()
    .eq('owner_id', authUser.id)
    .eq('contact_id', contactId);

  await refreshAllData();
}


async function unblockContact(contactId) {
  const blocked = new Set(getBlockedIds());
  blocked.delete(contactId);
  setBlockedIds([...blocked]);
  await refreshAllData();
}

async function renderBlockedContacts() {
  if (!blockedListEl || !blockedCountEl) return;

  const blockedIds = getBlockedIds();
  blockedCountEl.textContent = `${blockedIds.length} bloqueado${blockedIds.length === 1 ? '' : 's'}`;

  if (!blockedIds.length) {
    blockedListEl.className = 'settings-card blocked-card';
    blockedListEl.innerHTML = '<div class="blocked-empty">No tienes contactos bloqueados.</div>';
    return;
  }

  const { data, error } = await supabase
    .from('profiles')
    .select('id,name,username,phone,avatar_emoji')
    .in('id', blockedIds);

  if (error) {
    blockedListEl.className = 'settings-card blocked-card';
    blockedListEl.innerHTML = `<div class="blocked-empty">${escapeHtml(error.message)}</div>`;
    return;
  }

  const aliases = getContactAliases();
  blockedListEl.className = 'settings-card blocked-card';
  blockedListEl.innerHTML = (data || []).map((user) => `
    <div class="blocked-row">
      <div class="blocked-meta">
        <div class="avatar small-avatar">${escapeHtml(user.avatar_emoji || '😎')}</div>
        <div>
          <strong>${escapeHtml(aliases[user.id] || user.name || 'Usuario')}</strong>
          <div class="contact-sub">${escapeHtml(user.username ? `@${user.username}` : (user.phone || 'Bloqueado'))}</div>
        </div>
      </div>
      <button class="ghost-btn mini-btn" data-unblock-contact="${user.id}" type="button">Desbloquear</button>
    </div>
  `).join('');

  blockedListEl.querySelectorAll('[data-unblock-contact]').forEach((btn) => {
    btn.onclick = () => unblockContact(btn.dataset.unblockContact);
  });
}

async function getOrCreateDirectChat(otherUserId) {
  const ordered = [authUser.id, otherUserId].sort();
  const { data: existing, error: existingError } = await supabase
    .from('direct_chats')
    .select('chat_id')
    .eq('user_a', ordered[0])
    .eq('user_b', ordered[1])
    .maybeSingle();

  if (existingError) throw existingError;
  if (existing?.chat_id) return existing.chat_id;

  const { data: newChat, error: chatError } = await supabase
    .from('chats')
    .insert({ created_by: authUser.id, is_group: false })
    .select('id')
    .single();
  if (chatError) throw chatError;

  const chatId = newChat.id;
  const { error: directError } = await supabase
    .from('direct_chats')
    .insert({ chat_id: chatId, user_a: ordered[0], user_b: ordered[1] });
  if (directError) throw directError;

  const { error: memberError } = await supabase
    .from('chat_members')
    .insert([{ chat_id: chatId, user_id: authUser.id }, { chat_id: chatId, user_id: otherUserId }]);
  if (memberError) throw memberError;

  return chatId;
}

async function openChat(otherUserId) {
  try {
    let other = contacts.find((item) => item.id === otherUserId);
    if (!other) {
      const found = chatSummaries.find((item) => item.other_id === otherUserId);
      if (found) other = {
        id: found.other_id,
        name: found.name,
        username: found.username,
        phone: found.phone,
        avatar_emoji: found.avatar_emoji
      };
    }
    if (!other) {
      const { data, error } = await supabase
        .from('profiles')
        .select('id,name,username,phone,avatar_emoji')
        .eq('id', otherUserId)
        .maybeSingle();
      if (error) throw error;
      other = data;
    }
    if (!other) return;

    const chatId = await getOrCreateDirectChat(otherUserId);
    activeChat = { chatId, otherUserId };
    chatAvatar.textContent = other.avatar_emoji || '😎';
    chatTitle.textContent = getDisplayName({ id: other.id, name: other.name || 'Usuario' });
    chatSubtitle.textContent = other.username ? `@${other.username}` : (other.phone || 'Disponible en Rossinni');
    messageForm.classList.remove('hidden');
    phoneShell.classList.add('chat-open');
    chatScreen.classList.remove('hidden');

    await loadMessages(chatId);
    subscribeToMessages(chatId);
    await loadChatSummaries();
  } catch (error) {
    console.error(error);
    alert(error.message || 'No se pudo abrir el chat.');
  }
}

function closeChatScreen() {
  chatScreen.classList.add('hidden');
  phoneShell.classList.remove('chat-open');
  switchTab('chats');
}

async function loadMessages(chatId) {
  const { data, error } = await supabase
    .from('messages')
    .select('id,sender_id,body,created_at')
    .eq('chat_id', chatId)
    .order('created_at', { ascending: true });

  if (error) {
    messagesEl.className = 'messages empty-state';
    messagesEl.textContent = error.message;
    return;
  }

  renderMessages(data || []);
}

function renderMessages(rows) {
  if (!rows.length) {
    messagesEl.className = 'messages empty-state';
    messagesEl.textContent = 'Todavía no hay mensajes. Envía el primero.';
    return;
  }

  messagesEl.className = 'messages';
  messagesEl.innerHTML = rows.map((row) => `
    <div class="chat-bubble ${row.sender_id === authUser.id ? 'mine' : 'theirs'}">
      <div>${escapeHtml(row.body)}</div>
      <time>${new Date(row.created_at).toLocaleString()}</time>
    </div>
  `).join('');
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function subscribeToMessages(chatId) {
  if (activeChannel) supabase.removeChannel(activeChannel);

  activeChannel = supabase
    .channel(`messages:${chatId}`)
    .on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'messages',
      filter: `chat_id=eq.${chatId}`
    }, async () => {
      await loadMessages(chatId);
      await loadChatSummaries();
    })
    .subscribe();
}

async function sendMessage(e) {
  e.preventDefault();
  const body = messageInput.value.trim();
  if (!body || !activeChat) return;

  const { error } = await supabase.from('messages').insert({
    chat_id: activeChat.chatId,
    sender_id: authUser.id,
    body
  });

  if (error) {
    alert(error.message);
    return;
  }

  messageInput.value = '';
  await loadMessages(activeChat.chatId);
  await loadChatSummaries();
}

function editProfile() {
  const newName = prompt('Nuevo nombre', profile?.name || '');
  if (newName === null) return;
  const newUsernameInput = prompt('Nuevo @username', profile?.username ? `@${profile.username}` : '');
  if (newUsernameInput === null) return;
  const normalizedUsername = normalizeUsername(newUsernameInput);
  if (!/^[a-z0-9_]{3,20}$/.test(normalizedUsername)) {
    alert('El username debe tener entre 3 y 20 caracteres y solo usar letras, números o _.');
    return;
  }
  const newPhone = prompt('Nuevo teléfono', profile?.phone || '');
  if (newPhone === null) return;
  const newEmoji = prompt(`Nuevo emoji\nOpciones: ${AVATAR_OPTIONS.join(' ')}`, profile?.avatar_emoji || '😎');
  if (newEmoji === null) return;

  updateProfile({
    name: newName.trim() || profile?.name || 'Usuario',
    username: normalizedUsername,
    phone: newPhone.trim() || null,
    avatar_emoji: newEmoji.trim() || '😎'
  });
}

async function updateProfile(changes) {
  const { data, error } = await supabase
    .from('profiles')
    .upsert({ id: authUser.id, ...changes, updated_at: new Date().toISOString() }, { onConflict: 'id' })
    .select()
    .single();

  if (error) {
    alert(error.message);
    return;
  }

  profile = data;
  if (myNameEl) myNameEl.textContent = profile.name || 'Usuario';
  if (myUsernameEl) myUsernameEl.textContent = profile.username ? `@${profile.username}` : '@usuario';
  if (myPhoneEl) myPhoneEl.textContent = profile.phone || 'Sin teléfono';
  if (settingsAvatar) settingsAvatar.textContent = profile.avatar_emoji || '😎';
  await refreshAllData();
}


function initSettingsToggles() {
  const ids = ['toggleEncryption','toggleBackup','toggleDevices'];
  ids.forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    const saved = localStorage.getItem(`rossinni_${id}_${authUser?.id || 'guest'}`);
    if (saved !== null) el.checked = saved === 'true';
    el.onchange = () => localStorage.setItem(`rossinni_${id}_${authUser.id}`, String(el.checked));
  });
}

async function loadCallsView() {
  const { data, error } = await supabase
    .from('messages')
    .select('sender_id, created_at, chat_id')
    .order('created_at', { ascending: false })
    .limit(12);

  if (error) {
    callsList.className = 'empty-state tall-empty';
    callsList.textContent = error.message;
    return;
  }

  callsState = (data || []).map((row, index) => ({
    id: `${row.chat_id}-${index}`,
    label: row.sender_id === authUser.id ? 'Llamada saliente' : 'Llamada entrante',
    when: row.created_at
  }));
  callsCountEl.textContent = `${callsState.length} registros`;
  renderCalls();
}

function renderCalls() {
  if (!callsState.length) {
    callsList.className = 'empty-state tall-empty';
    callsList.innerHTML = '<div><strong>Aún no tienes llamadas</strong><p>Cuando uses Rossinni, el historial aparecerá aquí.</p></div>';
    return;
  }
  callsList.className = 'stack-list';
  callsList.innerHTML = callsState.map((call) => `
    <div class="call-row">
      <div class="call-meta">
        <div class="avatar">📞</div>
        <div class="call-text">
          <strong>${escapeHtml(call.label)}</strong>
          <span class="muted-tiny">${formatChatTime(call.when)}</span>
        </div>
      </div>
      <button class="ghost-btn mini-btn" type="button">Ver</button>
    </div>
  `).join('');
}

async function loadGroupsView() {
  groupsState = JSON.parse(localStorage.getItem(`rossinni_groups_${authUser?.id || 'guest'}`) || '[]');
  renderGroups();
}

function renderGroups() {
  if (!groupsState.length) {
    groupsList.className = 'empty-state tall-empty';
    groupsList.innerHTML = '<div><strong>Aún no tienes grupos</strong><p>Crea uno para empezar tu comunidad en Rossinni.</p></div>';
    return;
  }
  groupsList.className = 'stack-list';
  groupsList.innerHTML = groupsState.map((group) => `
    <div class="group-row">
      <div class="group-meta">
        <div class="avatar">👥</div>
        <div class="group-text">
          <strong>${escapeHtml(group.name)}</strong>
          <span class="muted-tiny">${escapeHtml(group.members)}</span>
        </div>
      </div>
      <button class="ghost-btn mini-btn" type="button">Abrir</button>
    </div>
  `).join('');
}

function createDemoGroup() {
  const name = prompt('Nombre del grupo', 'Mi grupo Rossinni');
  if (!name) return;
  groupsState.unshift({ name: name.trim(), members: 'Solo tú por ahora' });
  localStorage.setItem(`rossinni_groups_${authUser.id}`, JSON.stringify(groupsState));
  renderGroups();
  switchTab('groups');
}

function viewMyQr() {
  alert(`Tu QR de Rossinni

@${profile?.username || 'usuario'}`);
}

function scanContactQr() {
  switchTab('contacts');
  alert('Escaneo QR demo: aquí luego conectaremos cámara o lector real.');
}


async function logout() {
  if (activeChannel) {
    supabase.removeChannel(activeChannel);
    activeChannel = null;
  }

  localStorage.removeItem(APP_SESSION_KEY);
  appScreen.classList.add('hidden');
  closeChatScreen();
  showLandingScreen();
}

function normalizeUsername(value = '') {
  return value.trim().replace(/^@+/, '').toLowerCase();
}

function formatChatTime(value) {
  if (!value) return 'nuevo';
  const date = new Date(value);
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function truncateText(text, maxLength) {
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}

function escapeHtml(str = '') {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}


function handleGlobalOutsideClick(event) {
  if (!activeInlineContactOptionsId) return;
  const card = event.target.closest(`[data-contact-card="${activeInlineContactOptionsId}"]`);
  if (!card) closeInlineContactOptions();
}

function showFatal(error) {
  console.error(error);
  loadingScreen.classList.add('hidden');
  setupScreen.classList.remove('hidden');
  document.getElementById('setupError').textContent = error?.message || 'Error inesperado.';
}

function showConfirm(title,text,yesCallback){
 const modal=document.getElementById("confirmModal");
 document.getElementById("confirmTitle").innerText=title;
 document.getElementById("confirmText").innerText=text;
 modal.style.display="flex";

 document.getElementById("confirmYes").onclick=function(){
   modal.style.display="none";
   if(yesCallback) yesCallback();
 }

 document.getElementById("confirmNo").onclick=function(){
   modal.style.display="none";
 }
}

// example hook for logout button

async function confirmLogout(){
  showConfirm(
    "Cerrar sesión",
    "¿Desea cerrar sesión?",
    async function(){
      try {
        if (typeof supabase !== "undefined" && supabase?.auth) {
          await supabase.auth.signOut();
        }
      } catch(e) {
        console.error("Error al cerrar sesión en Supabase:", e);
      }

      try {
        localStorage.removeItem("rossinni_user");
        localStorage.removeItem("rossinni_session");
        sessionStorage.removeItem("rossinni_user");
      } catch(e) {}

      window.location.href = "index.html";
    }
  );
}


