// Interface utilisateur et contrôleur principal - Plateforme Benchekroun (FR / AR / Tamazight)
(function (global) {
    const store = global.BenchekrounStore;
    const seed = global.BenchekrounSeed;
    const wa = global.BenchekrounWhatsApp;
    const i18n = global.BenchekrounI18n;

    const ui = {
        view: 'home', // 'home' | 'slots' | 'book' | 'reviews' | 'contact' | 'client' | 'manage'
        clientTab: 'appointments', // 'appointments' | 'portfolio' | 'profile'
        manageTab: 'appointments', // 'appointments' | 'unavailable' | 'users' | 'whatsapp' | 'contact' | 'settings'
        selectedDate: seed.formatYMD(new Date()),
        contactSubmitted: false,
        booking: {
            step: 1, // 1: nature, 2: horaire, 3: paiement, 4: succès
            serviceId: 'srv-consult',
            date: seed.formatYMD(seed.addDays(new Date(), 1)),
            time: '',
            notes: '',
            rebookFromId: null,
            lastReceipt: null
        },
        filters: {
            aptStatus: 'all',
            userSearch: '',
            userRole: 'all'
        }
    };

    function t(key, vars) {
        return i18n.t(key, vars);
    }

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function getLocaleTag() {
        const l = i18n.getLang();
        if (l === 'ar') return 'ar-MA';
        return 'fr-FR';
    }

    function formatDateFr(dateStr) {
        if (!dateStr) return '—';
        const parts = dateStr.split('-').map(Number);
        if (parts.length !== 3) return dateStr;
        const dt = new Date(parts[0], parts[1] - 1, parts[2]);
        return dt.toLocaleDateString(getLocaleTag(), { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
    }

    function formatDateShort(dateStr) {
        const parts = dateStr.split('-').map(Number);
        const dt = new Date(parts[0], parts[1] - 1, parts[2]);
        const loc = getLocaleTag();
        return {
            day: dt.toLocaleDateString(loc, { weekday: 'short' }),
            num: dt.toLocaleDateString(loc, { day: '2-digit', month: 'short' })
        };
    }

    function roleLabel(role) {
        if (role === 'admin') return t('roleAdmin');
        if (role === 'gestionnaire') return t('roleManager');
        return t('roleClient');
    }

    function roleBadgeClass(role) {
        if (role === 'admin') return 'badge-accent';
        if (role === 'gestionnaire') return 'badge-primary';
        return 'badge-muted';
    }

    function showToast(message, type = 'info') {
        const box = document.getElementById('toastContainer');
        const el = document.createElement('div');
        el.className = `toast ${type}`;
        el.textContent = message;
        box.appendChild(el);
        setTimeout(() => {
            el.remove();
        }, 4200);
    }

    function getDateStripDays(count = 14) {
        const base = new Date();
        const days = [];
        for (let i = 0; i < count; i++) {
            const d = seed.addDays(base, i);
            days.push(seed.formatYMD(d));
        }
        return days;
    }

    // ---- Navigation, Langue & Header ----
    function renderHeader() {
        i18n.applyDocumentLang();
        const user = store.getCurrentUser();
        const nav = document.getElementById('mainNav');
        const actions = document.getElementById('navActions');
        const langBox = document.getElementById('langSwitcher');
        const serverBadge = document.getElementById('serverStatusBadge');

        const brandSub = document.getElementById('brandSubtitle');
        if (brandSub) brandSub.textContent = t('brandSubtitle');

        const footerText = document.getElementById('footerBrandText');
        if (footerText) {
            footerText.innerHTML = `<strong>benchekroun</strong> — ${escapeHtml(t('footerText'))}`;
        }

        if (serverBadge) {
            serverBadge.innerHTML = store.isServerConnected()
                ? '<span class="badge badge-success">Serveur local actif (data/db.json)</span>'
                : '<span class="badge badge-muted">Mode navigateur autonome</span>';
        }

        if (langBox) {
            const curLang = i18n.getLang();
            const langs = [
                { code: 'fr', label: 'FR' },
                { code: 'ar', label: 'العربية' },
                { code: 'zgh', label: 'ⵜⴰⵎⴰⵣⵉⵖⵜ' }
            ];
            langBox.innerHTML = langs
                .map(
                    (l) =>
                        `<button type="button" class="lang-btn ${curLang === l.code ? 'active' : ''}" data-set-lang="${l.code}">${l.label}</button>`
                )
                .join('');
            langBox.querySelectorAll('[data-set-lang]').forEach((btn) => {
                btn.onclick = () => {
                    i18n.setLang(btn.dataset.setLang);
                    render();
                };
            });
        }

        const navItems = [
            { id: 'home', label: t('navHome') },
            { id: 'slots', label: t('navSlots') },
            { id: 'book', label: t('navBook') },
            { id: 'reviews', label: t('navReviews') },
            { id: 'contact', label: t('navContact') }
        ];

        if (user && user.role === 'client') {
            navItems.push({ id: 'client', label: t('navClient') });
        }
        if (user && (user.role === 'admin' || user.role === 'gestionnaire')) {
            navItems.push({ id: 'manage', label: user.role === 'admin' ? t('navAdmin') : t('navManager') });
        }

        nav.innerHTML = navItems
            .map(
                (item) =>
                    `<button class="nav-btn ${ui.view === item.id ? 'active' : ''}" data-nav="${item.id}">${escapeHtml(item.label)}</button>`
            )
            .join('');

        if (!user) {
            actions.innerHTML = `
                <button class="btn btn-secondary btn-sm" id="btnOpenLogin">${escapeHtml(t('btnLogin'))}</button>
                <button class="btn btn-primary btn-sm" id="btnOpenRegister">${escapeHtml(t('btnRegister'))}</button>
            `;
        } else {
            actions.innerHTML = `
                <span class="badge ${roleBadgeClass(user.role)}">${escapeHtml(roleLabel(user.role))}</span>
                <span style="font-size:0.86rem; font-weight:700;">${escapeHtml(user.prenom)} ${escapeHtml(user.nom)}</span>
                <button class="btn btn-secondary btn-sm" id="btnLogout">${escapeHtml(t('btnLogout'))}</button>
            `;
        }
    }

    function setView(view) {
        ui.view = view;
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // ---- Modals ----
    function openAuthModal(mode = 'login', afterAuthAction = null) {
        const modal = document.getElementById('authModal');
        const body = document.getElementById('authModalBody');
        modal.classList.add('open');

        function renderAuth(currentMode) {
            const db = store.getState();
            const activeAdmins = db.users.filter((u) => u.role === 'admin' && u.status === 'active');
            const activeGests = db.users.filter((u) => u.role === 'gestionnaire' && u.status === 'active');
            const activeClients = db.users.filter((u) => u.role === 'client' && u.status === 'active');

            if (currentMode === 'login') {
                body.innerHTML = `
                    <div class="modal-header">
                        <h3>${escapeHtml(t('loginTitle'))}</h3>
                        <button class="close-btn" id="closeAuthModal">&times;</button>
                    </div>
                    <div class="tabs" style="margin-bottom:16px;">
                        <button class="tab-btn active" data-auth-tab="login">${escapeHtml(t('tabLogin'))}</button>
                        <button class="tab-btn" data-auth-tab="register">${escapeHtml(t('tabNewPatient'))}</button>
                    </div>
                    <form id="loginForm" class="form-grid">
                        <div class="form-group full">
                            <label>${escapeHtml(t('fieldIdentifier'))}</label>
                            <input type="text" class="form-control" name="identifier" placeholder="ex: sara.amrani@email.ma" required />
                        </div>
                        <div class="form-group full">
                            <label>${escapeHtml(t('fieldPassword'))}</label>
                            <input type="password" class="form-control" name="password" placeholder="••••••••" required />
                        </div>
                        <div id="authErrorBox" class="form-group full" style="display:none;"></div>
                        <div class="form-group full">
                            <button type="submit" class="btn btn-primary btn-lg" style="width:100%;">${escapeHtml(t('btnLogin'))}</button>
                        </div>
                    </form>
                    <div style="margin-top:18px; padding-top:16px; border-top:1px dashed var(--border);">
                        <div class="helper-text" style="margin-bottom:8px; font-weight:700;">${escapeHtml(t('quickDemoTitle'))}</div>
                        <div style="display:flex; flex-wrap:wrap; gap:8px;">
                            ${activeAdmins[0] ? `<button type="button" class="btn btn-secondary btn-sm" data-quick-login="${activeAdmins[0].id}">${escapeHtml(t('roleAdmin'))} (${escapeHtml(activeAdmins[0].prenom)})</button>` : ''}
                            ${activeGests[0] ? `<button type="button" class="btn btn-secondary btn-sm" data-quick-login="${activeGests[0].id}">${escapeHtml(t('roleManager'))} (${escapeHtml(activeGests[0].prenom)})</button>` : ''}
                            ${activeClients[0] ? `<button type="button" class="btn btn-secondary btn-sm" data-quick-login="${activeClients[0].id}">${escapeHtml(t('roleClient'))} (${escapeHtml(activeClients[0].prenom)})</button>` : ''}
                        </div>
                    </div>
                `;
            } else {
                body.innerHTML = `
                    <div class="modal-header">
                        <h3>${escapeHtml(t('registerTitle'))}</h3>
                        <button class="close-btn" id="closeAuthModal">&times;</button>
                    </div>
                    <div class="tabs" style="margin-bottom:16px;">
                        <button class="tab-btn" data-auth-tab="login">${escapeHtml(t('tabLogin'))}</button>
                        <button class="tab-btn active" data-auth-tab="register">${escapeHtml(t('tabNewPatient'))}</button>
                    </div>
                    <div class="alert-box alert-info">${escapeHtml(t('regNotice'))}</div>
                    <form id="registerForm" class="form-grid">
                        <div class="form-group">
                            <label>${escapeHtml(t('fieldNom'))}</label>
                            <input type="text" class="form-control" name="nom" placeholder="ex: BENALI" required />
                        </div>
                        <div class="form-group">
                            <label>${escapeHtml(t('fieldPrenom'))}</label>
                            <input type="text" class="form-control" name="prenom" placeholder="ex: Amine" required />
                        </div>
                        <div class="form-group">
                            <label>${escapeHtml(t('fieldDob'))}</label>
                            <input type="date" class="form-control" name="dateNaissance" required />
                        </div>
                        <div class="form-group">
                            <label>${escapeHtml(t('fieldTelOff'))}</label>
                            <input type="tel" class="form-control" name="telOfficiel" id="regTelOfficiel" placeholder="+212 6 61 00 00 00" required />
                        </div>
                        <div class="form-group full">
                            <label>${escapeHtml(t('fieldWa'))}</label>
                            <input type="tel" class="form-control" name="whatsapp" id="regWhatsapp" placeholder="+212 6 61 00 00 00" required />
                            <label style="display:flex; align-items:center; gap:6px; font-weight:500; font-size:0.82rem; margin-top:4px; cursor:pointer;">
                                <input type="checkbox" id="sameAsOfficialPhone" /> ${escapeHtml(t('sameAsPhone'))}
                            </label>
                        </div>
                        <div class="form-group">
                            <label>${escapeHtml(t('fieldEmail'))}</label>
                            <input type="email" class="form-control" name="email" placeholder="amine.benali@email.ma" required />
                        </div>
                        <div class="form-group">
                            <label>${escapeHtml(t('fieldPassMin'))}</label>
                            <input type="password" class="form-control" name="password" minlength="6" required />
                        </div>
                        <div id="authErrorBox" class="form-group full" style="display:none;"></div>
                        <div class="form-group full">
                            <button type="submit" class="btn btn-primary btn-lg" style="width:100%;">${escapeHtml(t('btnCreateAndContinue'))}</button>
                        </div>
                    </form>
                `;
            }

            body.querySelector('#closeAuthModal').onclick = () => modal.classList.remove('open');
            body.querySelectorAll('[data-auth-tab]').forEach((btn) => {
                btn.onclick = () => renderAuth(btn.dataset.authTab);
            });

            const sameCb = body.querySelector('#sameAsOfficialPhone');
            if (sameCb) {
                sameCb.onchange = () => {
                    if (sameCb.checked) {
                        body.querySelector('#regWhatsapp').value = body.querySelector('#regTelOfficiel').value;
                    }
                };
            }

            body.querySelectorAll('[data-quick-login]').forEach((btn) => {
                btn.onclick = () => {
                    const res = store.quickLogin(btn.dataset.quickLogin);
                    if (res.ok) {
                        modal.classList.remove('open');
                        showToast(`${res.user.prenom} ${res.user.nom}`, 'success');
                        if (afterAuthAction) afterAuthAction(res.user);
                        else if (res.user.role !== 'client') setView('manage');
                        else render();
                    } else {
                        showToast(res.error, 'error');
                    }
                };
            });

            const loginForm = body.querySelector('#loginForm');
            if (loginForm) {
                loginForm.onsubmit = (e) => {
                    e.preventDefault();
                    const fd = new FormData(loginForm);
                    const res = store.login(fd.get('identifier'), fd.get('password'));
                    if (!res.ok) {
                        const errBox = body.querySelector('#authErrorBox');
                        errBox.style.display = 'block';
                        errBox.innerHTML = `<div class="alert-box alert-err" style="margin:0;">${escapeHtml(res.error)}</div>`;
                        return;
                    }
                    modal.classList.remove('open');
                    showToast(`${res.user.prenom} ${res.user.nom}`, 'success');
                    if (afterAuthAction) afterAuthAction(res.user);
                    else if (res.user.role !== 'client') setView('manage');
                    else render();
                };
            }

            const regForm = body.querySelector('#registerForm');
            if (regForm) {
                regForm.onsubmit = async (e) => {
                    e.preventDefault();
                    const fd = new FormData(regForm);
                    const res = await store.registerClient({
                        nom: fd.get('nom'),
                        prenom: fd.get('prenom'),
                        dateNaissance: fd.get('dateNaissance'),
                        telOfficiel: fd.get('telOfficiel'),
                        whatsapp: fd.get('whatsapp'),
                        email: fd.get('email'),
                        password: fd.get('password')
                    });
                    if (!res.ok) {
                        const errBox = body.querySelector('#authErrorBox');
                        errBox.style.display = 'block';
                        errBox.innerHTML = `<div class="alert-box alert-err" style="margin:0;">${escapeHtml(res.error)}</div>`;
                        return;
                    }
                    modal.classList.remove('open');
                    showToast(`${res.user.prenom} ${res.user.nom}`, 'success');
                    if (afterAuthAction) afterAuthAction(res.user);
                    else render();
                };
            }
        }

        renderAuth(mode);
    }

    function closeGenericModal() {
        document.getElementById('genericModal').classList.remove('open');
    }

    function openGenericModal(htmlContent) {
        const modal = document.getElementById('genericModal');
        const body = document.getElementById('genericModalBody');
        body.innerHTML = htmlContent;
        modal.classList.add('open');
        const closeBtn = body.querySelector('[data-close-modal]');
        if (closeBtn) closeBtn.onclick = closeGenericModal;
        return body;
    }

    // ---- Shared Slots Explorer Component ----
    function renderSlotsExplorerHtml(dateStr, serviceId, contextPrefix) {
        const db = store.getState();
        const days = getDateStripDays(14);
        const dayInfo = store.getDaySlots(dateStr, serviceId);
        const freeCount = dayInfo.slots.filter((s) => s.status === 'free').length;

        return `
            <div class="card">
                <div style="display:flex; flex-wrap:wrap; gap:14px; align-items:flex-end; justify-content:space-between; margin-bottom:18px;">
                    <div class="form-group" style="min-width:260px; flex:1;">
                        <label>${escapeHtml(t('natureLabel'))}</label>
                        <select class="form-control" id="${contextPrefix}ServiceSelect">
                            ${db.services
                                .map(
                                    (s) =>
                                        `<option value="${s.id}" ${s.id === serviceId ? 'selected' : ''}>${escapeHtml(i18n.serviceField(s, 'name'))} (${s.duration} ${escapeHtml(t('minLabel'))} — ${s.price} MAD)</option>`
                                )
                                .join('')}
                        </select>
                    </div>
                    <div class="form-group" style="min-width:190px;">
                        <label>${escapeHtml(t('otherDateLabel'))}</label>
                        <input type="date" class="form-control" id="${contextPrefix}DateInput" value="${dateStr}" min="${seed.formatYMD(new Date())}" />
                    </div>
                    <div>
                        <span class="badge ${freeCount > 0 ? 'badge-success' : 'badge-warning'}">${freeCount} ${escapeHtml(t('freeSlotsBadge'))}</span>
                    </div>
                </div>

                <div class="date-strip">
                    ${days
                        .map((d) => {
                            const f = formatDateShort(d);
                            const isBlocked = !!store.isDateUnavailable(d);
                            return `
                                <button type="button" class="date-pill ${d === dateStr ? 'active' : ''}" data-pick-date="${d}" style="${isBlocked ? 'opacity:0.65; border-style:dashed;' : ''}">
                                    <div class="dp-day">${escapeHtml(f.day)}</div>
                                    <div class="dp-num">${escapeHtml(f.num)}</div>
                                    ${isBlocked ? '<div style="font-size:0.68rem; color:#b45309; font-weight:700;">Indisp.</div>' : ''}
                                </button>
                            `;
                        })
                        .join('')}
                </div>

                ${
                    dayInfo.closed
                        ? `<div class="alert-box alert-warn">${
                              dayInfo.unavailable
                                  ? `<strong>${escapeHtml(t('doctorUnavailableBanner'))}</strong> — ${escapeHtml(dayInfo.reason)}`
                                  : `${escapeHtml(t('sundayClosed'))} ${escapeHtml(t('pickMonSat'))}`
                          }</div>`
                        : `<div class="slots-grid">
                            ${dayInfo.slots
                                .map((slot) => {
                                    const isSelected = contextPrefix === 'book' && ui.booking.date === dateStr && ui.booking.time === slot.time;
                                    const cls = isSelected ? 'selected' : slot.status;
                                    const statusText = slot.status === 'free'
                                        ? `${t('slotFree')} (${slot.endTime})`
                                        : slot.status === 'booked'
                                            ? t('slotBooked')
                                            : t('slotPast');
                                    return `
                                        <button type="button" class="slot-btn ${cls}" ${slot.status !== 'free' ? 'disabled' : ''} data-pick-slot="${slot.time}">
                                            ${slot.time}
                                            <span class="slot-sub">${escapeHtml(statusText)}</span>
                                        </button>
                                    `;
                                })
                                .join('')}
                        </div>`
                }

                <div style="display:flex; gap:16px; flex-wrap:wrap; margin-top:16px; font-size:0.82rem; color:var(--text-muted);">
                    <span><strong style="color:var(--primary);">&#9632;</strong> ${escapeHtml(t('legendFree'))}</span>
                    <span><strong style="color:#9ca3af;">&#9632;</strong> ${escapeHtml(t('legendBooked'))}</span>
                    <span><strong style="color:#cbd5e1;">&#9632;</strong> ${escapeHtml(t('legendPast'))}</span>
                </div>
            </div>
        `;
    }

    // ---- View: Home ----
    function renderHome(root) {
        const db = store.getState();
        root.innerHTML = `
            <section class="hero">
                <div class="container">
                    <div class="hero-card">
                        <div>
                            <div class="hero-brand-badge">
                                <img src="assets/logo.png" alt="Logo Benchekroune" />
                                <div class="hero-kicker" style="margin-bottom:0;">${escapeHtml(t('heroKicker'))}</div>
                            </div>
                            <h1>${escapeHtml(t('heroTitle'))}</h1>
                            <p>${escapeHtml(t('heroDesc'))}</p>
                            <div class="hero-cta">
                                <button class="btn btn-accent btn-lg" id="heroBookBtn">${escapeHtml(t('heroCtaBook'))}</button>
                                <button class="btn btn-secondary btn-lg" id="heroSlotsBtn">${escapeHtml(t('heroCtaSlots'))}</button>
                                <button class="btn btn-secondary btn-lg" id="heroContactBtn">${escapeHtml(t('heroCtaContact'))}</button>
                            </div>
                        </div>
                        <div class="hero-info-panel">
                            <h3>${escapeHtml(t('heroPanelTitle'))}</h3>
                            <ul class="hero-checklist">
                                <li><span class="hero-check-dot">1</span><span>${t('heroStep1')}</span></li>
                                <li><span class="hero-check-dot">2</span><span>${t('heroStep2')}</span></li>
                                <li><span class="hero-check-dot">3</span><span>${t('heroStep3')}</span></li>
                                <li><span class="hero-check-dot">4</span><span>${t('heroStep4')}</span></li>
                            </ul>
                        </div>
                    </div>
                </div>
            </section>

            <section class="section">
                <div class="container">
                    <div class="section-header">
                        <div>
                            <h2>${escapeHtml(t('servicesTitle'))}</h2>
                            <p>${escapeHtml(t('servicesSub'))}</p>
                        </div>
                    </div>
                    <div class="grid-4">
                        ${db.services
                            .map(
                                (s) => `
                                <div class="service-card">
                                    <div>
                                        <div class="service-top">
                                            <span class="badge badge-primary">${escapeHtml(i18n.serviceField(s, 'category'))}</span>
                                            <span class="service-price">${s.price} MAD</span>
                                        </div>
                                        <h3 class="service-title">${escapeHtml(i18n.serviceField(s, 'name'))}</h3>
                                        <p class="service-desc">${escapeHtml(i18n.serviceField(s, 'description'))}</p>
                                    </div>
                                    <div class="service-meta">
                                        <span>${escapeHtml(t('durationLabel'))} : ${s.duration} ${escapeHtml(t('minLabel'))}</span>
                                        <button class="btn btn-primary btn-sm" data-book-service="${s.id}">${escapeHtml(t('btnBook'))}</button>
                                    </div>
                                </div>
                            `
                            )
                            .join('')}
                    </div>
                </div>
            </section>

            <section class="section">
                <div class="container">
                    <div class="section-header">
                        <div>
                            <h2>${escapeHtml(t('slotsTitle'))}</h2>
                            <p>${escapeHtml(t('slotsSub'))}</p>
                        </div>
                    </div>
                    ${renderSlotsExplorerHtml(ui.selectedDate, ui.booking.serviceId, 'home')}
                </div>
            </section>
        `;

        root.querySelector('#heroBookBtn').onclick = () => setView('book');
        root.querySelector('#heroSlotsBtn').onclick = () => setView('slots');
        root.querySelector('#heroContactBtn').onclick = () => setView('contact');
        root.querySelectorAll('[data-book-service]').forEach((btn) => {
            btn.onclick = () => {
                ui.booking.serviceId = btn.dataset.bookService;
                ui.booking.step = 2;
                setView('book');
            };
        });
        bindSlotsExplorer(root, 'home', (time) => {
            ui.booking.date = ui.selectedDate;
            ui.booking.time = time;
            ui.booking.step = 3;
            startBookingOrAuth();
        });
    }

    // ---- View: Horaires Libres ----
    function renderSlotsView(root) {
        root.innerHTML = `
            <section class="section">
                <div class="container">
                    <div class="section-header">
                        <div>
                            <h2>${escapeHtml(t('slotsPageTitle'))}</h2>
                            <p>${escapeHtml(t('slotsPageSub'))}</p>
                        </div>
                        <button class="btn btn-primary" id="goToBookWizardBtn">${escapeHtml(t('btnOpenWizard'))}</button>
                    </div>
                    ${renderSlotsExplorerHtml(ui.selectedDate, ui.booking.serviceId, 'slots')}
                </div>
            </section>
        `;

        root.querySelector('#goToBookWizardBtn').onclick = () => setView('book');
        bindSlotsExplorer(root, 'slots', (time) => {
            ui.booking.date = ui.selectedDate;
            ui.booking.time = time;
            ui.booking.step = 3;
            startBookingOrAuth();
        });
    }

    // ---- View: Contact (Formulaire en ligne + Numéro de téléphone du cabinet) ----
    function renderContactView(root) {
        const db = store.getState();
        const s = db.settings;
        const user = store.getCurrentUser();
        const defaultName = user ? `${user.prenom} ${user.nom}` : '';
        const defaultPhone = user ? (user.whatsapp || user.telOfficiel) : '';
        const defaultEmail = user ? user.email : '';

        root.innerHTML = `
            <section class="section">
                <div class="container">
                    <div class="section-header">
                        <div>
                            <h2>${escapeHtml(t('contactTitle'))}</h2>
                            <p>${escapeHtml(t('contactSub'))}</p>
                        </div>
                    </div>

                    <div class="grid-2">
                        <div>
                            <div class="contact-phone-box">
                                <div>
                                    <div style="font-size:0.84rem; opacity:0.85; margin-bottom:4px;">${escapeHtml(t('contactPhoneTitle'))}</div>
                                    <a href="tel:${escapeHtml(s.phone.replace(/\s+/g, ''))}" class="contact-phone-number">${escapeHtml(s.phone)}</a>
                                </div>
                                <a href="tel:${escapeHtml(s.phone.replace(/\s+/g, ''))}" class="btn btn-accent">${escapeHtml(t('contactPhoneCall'))}</a>
                            </div>

                            <div class="card" style="display:grid; gap:16px;">
                                <div style="display:flex; align-items:center; gap:14px;">
                                    <img src="assets/logo.png" alt="Logo Benchekroune" style="width:56px; height:56px; border-radius:14px; object-fit:cover;" />
                                    <div>
                                        <strong style="font-size:1.1rem;">${escapeHtml(s.cabinetName)}</strong>
                                        <div class="helper-text">${escapeHtml(s.email)}</div>
                                    </div>
                                </div>

                                <div style="border-top:1px solid var(--border); padding-top:14px;">
                                    <div class="helper-text">${escapeHtml(t('contactWhatsAppTitle'))}</div>
                                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-top:4px;">
                                        <strong style="direction:ltr; display:inline-block;">${escapeHtml(s.whatsappCabinet)}</strong>
                                        <a href="${wa.getWhatsAppDeepLink(s.whatsappCabinet, 'Bonjour Cabinet Benchekroun, je souhaite des informations.')}" target="_blank" rel="noopener" class="btn btn-whatsapp btn-sm">${escapeHtml(t('contactWhatsAppOpen'))}</a>
                                    </div>
                                </div>

                                <div style="border-top:1px solid var(--border); padding-top:14px;">
                                    <div class="helper-text">${escapeHtml(t('contactAddressLabel'))}</div>
                                    <strong>${escapeHtml(s.address)}</strong>
                                </div>

                                <div style="border-top:1px solid var(--border); padding-top:14px;">
                                    <div class="helper-text">${escapeHtml(t('contactHoursLabel'))}</div>
                                    <strong>${escapeHtml(t('contactHoursValue'))}</strong>
                                </div>
                            </div>
                        </div>

                        <div class="card">
                            <h3 style="margin-top:0;">${escapeHtml(t('contactFormTitle'))}</h3>
                            ${
                                ui.contactSubmitted
                                    ? `<div class="alert-box alert-info">${escapeHtml(t('contactSentSuccess'))}</div>`
                                    : ''
                            }
                            <form id="contactPublicForm" class="form-grid">
                                <div class="form-group">
                                    <label>${escapeHtml(t('contactFullName'))}</label>
                                    <input type="text" class="form-control" name="fullName" value="${escapeHtml(defaultName)}" required />
                                </div>
                                <div class="form-group">
                                    <label>${escapeHtml(t('contactPhone'))}</label>
                                    <input type="tel" class="form-control" name="phone" value="${escapeHtml(defaultPhone)}" placeholder="+212 6..." required />
                                </div>
                                <div class="form-group full">
                                    <label>${escapeHtml(t('contactEmail'))}</label>
                                    <input type="email" class="form-control" name="email" value="${escapeHtml(defaultEmail)}" required />
                                </div>
                                <div class="form-group full">
                                    <label>${escapeHtml(t('contactSubject'))}</label>
                                    <input type="text" class="form-control" name="subject" required />
                                </div>
                                <div class="form-group full">
                                    <label>${escapeHtml(t('contactMessage'))}</label>
                                    <textarea class="form-control" name="message" rows="4" required></textarea>
                                </div>
                                <div class="form-group full">
                                    <button type="submit" class="btn btn-primary btn-lg">${escapeHtml(t('contactSendBtn'))}</button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            </section>
        `;

        const form = root.querySelector('#contactPublicForm');
        form.onsubmit = async (e) => {
            e.preventDefault();
            const fd = new FormData(form);
            const res = await store.submitContactMessage({
                fullName: fd.get('fullName'),
                phone: fd.get('phone'),
                email: fd.get('email'),
                subject: fd.get('subject'),
                message: fd.get('message')
            });
            if (!res.ok) {
                showToast(res.error, 'error');
                return;
            }
            ui.contactSubmitted = true;
            showToast(t('contactSentSuccess'), 'success');
            render();
        };
    }

    // ---- View: Avis Clients ----
    function renderStarsText(score) {
        const rounded = Math.round(Number(score || 0));
        return '★'.repeat(rounded) + '☆'.repeat(Math.max(0, 5 - rounded));
    }

    function renderReviewsView(root) {
        const db = store.getState();
        const user = store.getCurrentUser();
        const reviews = db.reviews || [];
        const criteriaList = [
            { key: 'behavior', label: t('critBehavior') },
            { key: 'careQuality', label: t('critCare') },
            { key: 'hygiene', label: t('critHygiene') },
            { key: 'location', label: t('critLocation') },
            { key: 'accessibility', label: t('critAccessibility') },
            { key: 'equipment', label: t('critEquipment') }
        ];

        const globalAvg = reviews.length
            ? (reviews.reduce((s, r) => s + Number(r.overall || 0), 0) / reviews.length).toFixed(1)
            : '—';

        const pendingReviewApts = user
            ? db.appointments.filter(
                  (a) =>
                      a.clientId === user.id &&
                      a.status === 'completed' &&
                      !reviews.some((r) => r.appointmentId === a.id)
              )
            : [];

        root.innerHTML = `
            <section class="section">
                <div class="container">
                    <div class="section-header">
                        <div>
                            <h2>${escapeHtml(t('reviewsTitle'))}</h2>
                            <p>${escapeHtml(t('reviewsSub'))}</p>
                        </div>
                        ${
                            pendingReviewApts.length > 0
                                ? `<button class="btn btn-primary" id="reviewsGiveFeedbackBtn">${escapeHtml(t('btnGiveFeedback'))}</button>`
                                : ''
                        }
                    </div>

                    <div class="review-hero-score">
                        <div>
                            <div style="font-size:0.88rem; opacity:0.86;">${escapeHtml(t('reviewsAverage'))}</div>
                            <div style="font-size:2.4rem; font-weight:800; line-height:1.1;">${globalAvg} <span style="font-size:1.2rem; opacity:0.8;">/ 5</span></div>
                            <div style="color:#fbbf24; font-size:1.15rem; margin-top:4px;">${reviews.length ? renderStarsText(globalAvg) : ''}</div>
                        </div>
                        <div style="text-align:right;">
                            <div style="font-size:1.6rem; font-weight:800;">${reviews.length}</div>
                            <div style="font-size:0.9rem; opacity:0.86;">${escapeHtml(t('reviewsCountLabel'))}</div>
                        </div>
                    </div>

                    <div class="criteria-grid">
                        ${criteriaList
                            .map((c) => {
                                const avg = reviews.length
                                    ? reviews.reduce((s, r) => s + Number((r.ratings && r.ratings[c.key]) || 0), 0) / reviews.length
                                    : 0;
                                const pct = Math.round((avg / 5) * 100);
                                return `
                                    <div class="criteria-box">
                                        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                                            <strong style="font-size:0.9rem;">${escapeHtml(c.label)}</strong>
                                            <span class="badge badge-primary">${reviews.length ? avg.toFixed(1) : '—'} / 5</span>
                                        </div>
                                        <div class="criteria-bar"><div class="criteria-bar-fill" style="width:${pct}%;"></div></div>
                                    </div>
                                `;
                            })
                            .join('')}
                    </div>

                    <div style="display:grid; gap:16px;">
                        ${
                            reviews.length === 0
                                ? '<div class="card"><p class="helper-text" style="margin:0;">Aucun avis publié pour le moment.</p></div>'
                                : reviews
                                      .map((r) => {
                                          const canMod = user && (user.role === 'admin' || user.role === 'gestionnaire');
                                          return `
                                            <div class="review-card">
                                                <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:10px;">
                                                    <div>
                                                        <strong style="font-size:1.05rem;">${escapeHtml(r.clientName)}</strong>
                                                        <span class="badge badge-primary" style="margin-left:8px;">${escapeHtml(r.serviceName)}</span>
                                                        <div class="helper-text">${formatDateFr(r.date)}</div>
                                                    </div>
                                                    <div style="display:flex; align-items:center; gap:10px;">
                                                        <span style="color:#f59e0b; font-weight:800; font-size:1.05rem;">${renderStarsText(r.overall)} (${r.overall}/5)</span>
                                                        ${canMod ? `<button class="btn btn-danger btn-sm" data-delete-review="${r.id}">${escapeHtml(t('btnDelete'))}</button>` : ''}
                                                    </div>
                                                </div>

                                                <div style="display:flex; flex-wrap:wrap; gap:8px; font-size:0.8rem;">
                                                    ${criteriaList
                                                        .map(
                                                            (c) =>
                                                                `<span class="badge badge-muted">${escapeHtml(c.label)} : <strong>${(r.ratings && r.ratings[c.key]) || 0}/5</strong></span>`
                                                        )
                                                        .join('')}
                                                </div>

                                                <div class="feedback-split">
                                                    <div class="feedback-like">
                                                        <strong style="color:#15803d; display:block; margin-bottom:4px;">&#128077; ${escapeHtml(t('likedLabel'))}</strong>
                                                        ${escapeHtml(r.liked || '—')}
                                                    </div>
                                                    <div class="feedback-dislike">
                                                        <strong style="color:#b45309; display:block; margin-bottom:4px;">&#128172; ${escapeHtml(t('dislikedLabel'))}</strong>
                                                        ${escapeHtml(r.disliked || '—')}
                                                    </div>
                                                </div>
                                            </div>
                                        `;
                                      })
                                      .join('')
                        }
                    </div>
                </div>
            </section>
        `;

        const giveBtn = root.querySelector('#reviewsGiveFeedbackBtn');
        if (giveBtn && pendingReviewApts[0]) {
            giveBtn.onclick = () => openFeedbackModal(pendingReviewApts[0].id, user);
        }
        root.querySelectorAll('[data-delete-review]').forEach((btn) => {
            btn.onclick = async () => {
                if (!confirm('Supprimer cet avis ?')) return;
                const res = await store.deleteReview(btn.dataset.deleteReview, user);
                if (res.ok) {
                    showToast('Avis supprimé.', 'success');
                    render();
                }
            };
        });
    }

    function openFeedbackModal(appointmentId, actor) {
        const db = store.getState();
        const apt = db.appointments.find((a) => a.id === appointmentId);
        if (!apt) return;
        const srv = db.services.find((s) => s.id === apt.serviceId);

        const criteria = [
            { key: 'behavior', label: t('critBehavior') },
            { key: 'careQuality', label: t('critCare') },
            { key: 'hygiene', label: t('critHygiene') },
            { key: 'location', label: t('critLocation') },
            { key: 'accessibility', label: t('critAccessibility') },
            { key: 'equipment', label: t('critEquipment') }
        ];
        const ratingState = {
            behavior: 5,
            careQuality: 5,
            hygiene: 5,
            location: 5,
            accessibility: 5,
            equipment: 5
        };

        const body = openGenericModal(`
            <div class="modal-header">
                <h3>${escapeHtml(t('feedbackModalTitle'))}</h3>
                <button class="close-btn" data-close-modal>&times;</button>
            </div>
            <div class="alert-box alert-info">
                <strong>${escapeHtml(i18n.serviceField(srv, 'name'))}</strong> — ${formatDateFr(apt.date)} (${apt.time})
            </div>
            <form id="patientFeedbackForm" class="form-grid">
                ${criteria
                    .map(
                        (c) => `
                        <div class="form-group">
                            <label>${escapeHtml(c.label)}</label>
                            <div class="star-row" data-star-group="${c.key}">
                                ${[1, 2, 3, 4, 5]
                                    .map(
                                        (n) =>
                                            `<button type="button" class="star-pick ${n <= ratingState[c.key] ? 'active' : ''}" data-star-val="${n}" aria-label="${n} étoiles">&#9733;</button>`
                                    )
                                    .join('')}
                            </div>
                        </div>
                    `
                    )
                    .join('')}

                <div class="form-group full">
                    <label>${escapeHtml(t('likedLabel'))} *</label>
                    <textarea class="form-control" name="liked" rows="2" placeholder="Accueil, écoute, propreté, qualité du soin, matériel..." required></textarea>
                </div>
                <div class="form-group full">
                    <label>${escapeHtml(t('dislikedLabel'))}</label>
                    <textarea class="form-control" name="disliked" rows="2" placeholder="Attente, accès, stationnement, suggestions..."></textarea>
                </div>
                <div class="form-group full" style="display:flex; flex-direction:row; justify-content:flex-end; gap:10px;">
                    <button type="button" class="btn btn-secondary" data-close-modal>${escapeHtml(t('btnCancel'))}</button>
                    <button type="submit" class="btn btn-primary">${escapeHtml(t('feedbackSubmitBtn'))}</button>
                </div>
            </form>
        `);

        body.querySelectorAll('[data-close-modal]').forEach((b) => (b.onclick = closeGenericModal));
        body.querySelectorAll('[data-star-group]').forEach((group) => {
            const key = group.dataset.starGroup;
            group.querySelectorAll('[data-star-val]').forEach((starBtn) => {
                starBtn.onclick = () => {
                    const val = Number(starBtn.dataset.starVal);
                    ratingState[key] = val;
                    group.querySelectorAll('[data-star-val]').forEach((b) => {
                        b.classList.toggle('active', Number(b.dataset.starVal) <= val);
                    });
                };
            });
        });

        body.querySelector('#patientFeedbackForm').onsubmit = async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const res = await store.submitReview(
                {
                    appointmentId,
                    ratings: ratingState,
                    liked: fd.get('liked'),
                    disliked: fd.get('disliked')
                },
                actor
            );
            if (!res.ok) {
                showToast(res.error, 'error');
                return;
            }
            closeGenericModal();
            showToast('Merci pour votre avis ! Il est désormais visible dans la rubrique Avis Clients.', 'success');
            render();
        };
    }

    function bindSlotsExplorer(container, prefix, onSlotPicked) {
        const srvSelect = container.querySelector(`#${prefix}ServiceSelect`);
        const dateInput = container.querySelector(`#${prefix}DateInput`);
        if (srvSelect) {
            srvSelect.onchange = () => {
                ui.booking.serviceId = srvSelect.value;
                render();
            };
        }
        if (dateInput) {
            dateInput.onchange = () => {
                if (prefix === 'book') ui.booking.date = dateInput.value;
                else ui.selectedDate = dateInput.value;
                ui.booking.time = '';
                render();
            };
        }
        container.querySelectorAll('[data-pick-date]').forEach((btn) => {
            btn.onclick = () => {
                if (prefix === 'book') ui.booking.date = btn.dataset.pickDate;
                else ui.selectedDate = btn.dataset.pickDate;
                ui.booking.time = '';
                render();
            };
        });
        container.querySelectorAll('[data-pick-slot]').forEach((btn) => {
            btn.onclick = () => onSlotPicked(btn.dataset.pickSlot);
        });
    }

    function startBookingOrAuth() {
        const user = store.getCurrentUser();
        if (!user) {
            openAuthModal('register', () => {
                setView('book');
            });
            return;
        }
        setView('book');
    }

    // ---- View: Tunnel de Réservation & Paiement en ligne ----
    function renderBookView(root) {
        const db = store.getState();
        const user = store.getCurrentUser();
        const selectedService = db.services.find((s) => s.id === ui.booking.serviceId) || db.services[0];

        if (!user) {
            root.innerHTML = `
                <section class="section">
                    <div class="container" style="max-width:760px;">
                        <div class="card" style="text-align:center; padding:36px;">
                            <span class="badge badge-warning" style="margin-bottom:12px;">${escapeHtml(t('gateBadge'))}</span>
                            <h2 style="margin:0 0 10px;">${escapeHtml(t('gateTitle'))}</h2>
                            <p style="color:var(--text-muted); max-width:560px; margin:0 auto 24px;">${escapeHtml(t('gateDesc'))}</p>
                            <div style="display:flex; justify-content:center; gap:12px; flex-wrap:wrap;">
                                <button class="btn btn-primary btn-lg" id="bookGateRegister">${escapeHtml(t('gateBtnReg'))}</button>
                                <button class="btn btn-secondary btn-lg" id="bookGateLogin">${escapeHtml(t('gateBtnLogin'))}</button>
                            </div>
                        </div>
                    </div>
                </section>
            `;
            root.querySelector('#bookGateRegister').onclick = () => openAuthModal('register', () => render());
            root.querySelector('#bookGateLogin').onclick = () => openAuthModal('login', () => render());
            return;
        }

        if (ui.booking.step === 4 && ui.booking.lastReceipt) {
            const apt = ui.booking.lastReceipt;
            const srv = db.services.find((s) => s.id === apt.serviceId);
            root.innerHTML = `
                <section class="section">
                    <div class="container" style="max-width:780px;">
                        <div class="card" style="border-top:5px solid var(--success);">
                            <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:12px;">
                                <div>
                                    <span class="badge badge-success">${escapeHtml(t('receiptBadge'))}</span>
                                    <h2 style="margin:10px 0 4px;">${escapeHtml(t('receiptTitle'))}</h2>
                                    <p style="margin:0; color:var(--text-muted);">${escapeHtml(t('receiptRef'))} : <strong>${escapeHtml(apt.paymentRef)}</strong></p>
                                </div>
                                <button class="btn btn-secondary no-print" onclick="window.print()">${escapeHtml(t('btnPrint'))}</button>
                            </div>

                            <div class="grid-2" style="margin:22px 0; background:var(--surface-soft); padding:18px; border-radius:12px;">
                                <div>
                                    <div class="helper-text">${escapeHtml(t('roleClient'))}</div>
                                    <strong>${escapeHtml(user.prenom)} ${escapeHtml(user.nom)}</strong><br/>
                                    <span class="helper-text">WhatsApp : ${escapeHtml(user.whatsapp)}</span>
                                </div>
                                <div>
                                    <div class="helper-text">${escapeHtml(t('natureLabel'))}</div>
                                    <strong>${escapeHtml(i18n.serviceField(srv, 'name'))}</strong><br/>
                                    <span class="helper-text">${apt.amount} MAD</span>
                                </div>
                                <div>
                                    <div class="helper-text">${escapeHtml(t('step2Title'))}</div>
                                    <strong>${formatDateFr(apt.date)} — ${apt.time}</strong>
                                </div>
                                <div>
                                    <div class="helper-text">${escapeHtml(t('payMethod'))}</div>
                                    <strong>${escapeHtml(apt.paymentMethod)}</strong>
                                </div>
                            </div>

                            <div class="no-print" style="display:flex; gap:12px; flex-wrap:wrap;">
                                <button class="btn btn-primary" id="afterBookSpaceBtn">${escapeHtml(t('btnMyApts'))}</button>
                                <button class="btn btn-secondary" id="newBookBtn">${escapeHtml(t('btnNewBook'))}</button>
                            </div>
                        </div>
                    </div>
                </section>
            `;
            root.querySelector('#afterBookSpaceBtn').onclick = () => {
                ui.booking.step = 1;
                setView(user.role === 'client' ? 'client' : 'manage');
            };
            root.querySelector('#newBookBtn').onclick = () => {
                ui.booking.step = 1;
                ui.booking.time = '';
                ui.booking.lastReceipt = null;
                render();
            };
            return;
        }

        const step = ui.booking.step;

        root.innerHTML = `
            <section class="section">
                <div class="container">
                    <div class="section-header">
                        <div>
                            <h2>${escapeHtml(t('bookTitle'))}</h2>
                            <p>${escapeHtml(t('patientConnected'))} : <strong>${escapeHtml(user.prenom)} ${escapeHtml(user.nom)}</strong> &bull; WhatsApp : ${escapeHtml(user.whatsapp)}</p>
                        </div>
                    </div>

                    <div class="stepper">
                        <div class="step-item ${step === 1 ? 'active' : step > 1 ? 'done' : ''}">
                            <div class="step-num">${step > 1 ? '&#10003;' : '1'}</div>
                            <div><strong>${escapeHtml(t('step1Title'))}</strong><div class="helper-text">${escapeHtml(i18n.serviceField(selectedService, 'name'))}</div></div>
                        </div>
                        <div class="step-item ${step === 2 ? 'active' : step > 2 ? 'done' : ''}">
                            <div class="step-num">${step > 2 ? '&#10003;' : '2'}</div>
                            <div><strong>${escapeHtml(t('step2Title'))}</strong><div class="helper-text">${ui.booking.time ? `${formatDateFr(ui.booking.date)} — ${ui.booking.time}` : escapeHtml(t('toChoose'))}</div></div>
                        </div>
                        <div class="step-item ${step === 3 ? 'active' : ''}">
                            <div class="step-num">3</div>
                            <div><strong>${escapeHtml(t('step3Title'))}</strong><div class="helper-text">${selectedService.price} MAD</div></div>
                        </div>
                    </div>

                    ${step === 1 ? renderBookingStep1(db, selectedService) : ''}
                    ${step === 2 ? renderBookingStep2(selectedService) : ''}
                    ${step === 3 ? renderBookingStep3(selectedService, user) : ''}
                </div>
            </section>
        `;

        if (step === 1) {
            root.querySelectorAll('[data-select-srv]').forEach((card) => {
                card.onclick = () => {
                    ui.booking.serviceId = card.dataset.selectSrv;
                    ui.booking.time = '';
                    render();
                };
            });
            root.querySelector('#bookNotesInput').oninput = (e) => {
                ui.booking.notes = e.target.value;
            };
            root.querySelector('#step1NextBtn').onclick = () => {
                ui.booking.step = 2;
                render();
            };
        } else if (step === 2) {
            bindSlotsExplorer(root, 'book', (time) => {
                ui.booking.time = time;
                render();
            });
            root.querySelector('#step2BackBtn').onclick = () => {
                ui.booking.step = 1;
                render();
            };
            root.querySelector('#step2NextBtn').onclick = () => {
                if (!ui.booking.time) {
                    showToast(t('toChoose'), 'error');
                    return;
                }
                ui.booking.step = 3;
                render();
            };
        } else if (step === 3) {
            root.querySelector('#step3BackBtn').onclick = () => {
                ui.booking.step = 2;
                render();
            };
            const freeRebookBtn = root.querySelector('#confirmFreeRebookBtn');
            if (freeRebookBtn) {
                freeRebookBtn.onclick = async () => {
                    const res = await store.createPaidAppointment({
                        clientId: user.id,
                        serviceId: ui.booking.serviceId,
                        date: ui.booking.date,
                        time: ui.booking.time,
                        notes: ui.booking.notes,
                        rebookFromAppointmentId: ui.booking.rebookFromId
                    });
                    if (!res.ok) {
                        showToast(res.error, 'error');
                        return;
                    }
                    ui.booking.rebookFromId = null;
                    ui.booking.lastReceipt = res.appointment;
                    ui.booking.step = 4;
                    showToast(t('receiptTitle'), 'success');
                    render();
                };
            }
            const payForm = root.querySelector('#onlinePaymentForm');
            if (payForm) {
                const cardNumInput = payForm.querySelector('#cardNumberInput');
                cardNumInput.oninput = (e) => {
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 16);
                    e.target.value = digits.replace(/(.{4})/g, '$1 ').trim();
                };
                payForm.onsubmit = async (e) => {
                    e.preventDefault();
                    const fd = new FormData(payForm);
                    const method = fd.get('paymentMethod');
                    const cardNum = String(fd.get('cardNumber') || '').replace(/\s+/g, '');
                    if (method.startsWith('Carte') && cardNum.length < 12) {
                        showToast('Numéro de carte invalide.', 'error');
                        return;
                    }
                    const res = await store.createPaidAppointment({
                        clientId: user.id,
                        serviceId: ui.booking.serviceId,
                        date: ui.booking.date,
                        time: ui.booking.time,
                        notes: ui.booking.notes,
                        paymentMethod: `${method}${cardNum ? ` (•••• ${cardNum.slice(-4)})` : ''}`,
                        cardLast4: cardNum.slice(-4),
                        rebookFromAppointmentId: ui.booking.rebookFromId
                    });
                    if (!res.ok) {
                        showToast(res.error, 'error');
                        return;
                    }
                    ui.booking.rebookFromId = null;
                    ui.booking.lastReceipt = res.appointment;
                    ui.booking.step = 4;
                    showToast(t('receiptTitle'), 'success');
                    render();
                };
            }
        }
    }

    function renderBookingStep1(db, selectedService) {
        return `
            <div class="grid-3" style="margin-bottom:20px;">
                ${db.services
                    .map(
                        (s) => `
                        <div class="service-card ${s.id === selectedService.id ? 'selected' : ''}" data-select-srv="${s.id}" style="cursor:pointer;">
                            <div>
                                <div class="service-top">
                                    <span class="badge badge-primary">${escapeHtml(i18n.serviceField(s, 'category'))}</span>
                                    <span class="service-price">${s.price} MAD</span>
                                </div>
                                <h3 class="service-title">${escapeHtml(i18n.serviceField(s, 'name'))}</h3>
                                <p class="service-desc">${escapeHtml(i18n.serviceField(s, 'description'))}</p>
                            </div>
                            <div class="service-meta">
                                <span>${escapeHtml(t('durationLabel'))} : ${s.duration} ${escapeHtml(t('minLabel'))}</span>
                                <strong>${s.id === selectedService.id ? escapeHtml(t('selectedLabel')) : escapeHtml(t('chooseLabel'))}</strong>
                            </div>
                        </div>
                    `
                    )
                    .join('')}
            </div>
            <div class="card">
                <div class="form-group">
                    <label>${escapeHtml(t('notesLabel'))}</label>
                    <textarea class="form-control" id="bookNotesInput" rows="2" placeholder="${escapeHtml(t('notesPlaceholder'))}">${escapeHtml(ui.booking.notes)}</textarea>
                </div>
                <div style="display:flex; justify-content:flex-end; margin-top:16px;">
                    <button class="btn btn-primary btn-lg" id="step1NextBtn">${escapeHtml(t('btnNextSlot'))}</button>
                </div>
            </div>
        `;
    }

    function renderBookingStep2(selectedService) {
        return `
            ${renderSlotsExplorerHtml(ui.booking.date, selectedService.id, 'book')}
            <div style="display:flex; justify-content:space-between; align-items:center; margin-top:18px; flex-wrap:wrap; gap:12px;">
                <button class="btn btn-secondary" id="step2BackBtn">${escapeHtml(t('btnBackNature'))}</button>
                <div style="display:flex; align-items:center; gap:12px; flex-wrap:wrap;">
                    ${ui.booking.time ? `<span class="badge badge-success">${formatDateFr(ui.booking.date)} — ${ui.booking.time}</span>` : ''}
                    <button class="btn btn-primary btn-lg" id="step2NextBtn">${escapeHtml(t('btnNextPay'))}</button>
                </div>
            </div>
        `;
    }

    function renderBookingStep3(selectedService, user) {
        const db = store.getState();
        const rebookOrigin = ui.booking.rebookFromId
            ? db.appointments.find(
                  (a) =>
                      a.id === ui.booking.rebookFromId &&
                      a.clientId === user.id &&
                      a.status === 'cancelled_doctor' &&
                      a.rebookCreditAvailable &&
                      !a.rebookedToId
              )
            : null;
        const creditApplied = rebookOrigin ? Number(rebookOrigin.amount || 0) : 0;
        const amountDue = Math.max(0, selectedService.price - creditApplied);

        return `
            <div class="grid-2">
                <div class="card">
                    <h3 style="margin-top:0;">${escapeHtml(t('summaryTitle'))}</h3>
                    <div style="display:grid; gap:12px; font-size:0.94rem;">
                        <div style="display:flex; justify-content:space-between; border-bottom:1px solid var(--border); padding-bottom:8px;">
                            <span style="color:var(--text-muted);">${escapeHtml(t('roleClient'))}</span>
                            <strong>${escapeHtml(user.prenom)} ${escapeHtml(user.nom)}</strong>
                        </div>
                        <div style="display:flex; justify-content:space-between; border-bottom:1px solid var(--border); padding-bottom:8px;">
                            <span style="color:var(--text-muted);">WhatsApp</span>
                            <strong>${escapeHtml(user.whatsapp)}</strong>
                        </div>
                        <div style="display:flex; justify-content:space-between; border-bottom:1px solid var(--border); padding-bottom:8px;">
                            <span style="color:var(--text-muted);">${escapeHtml(t('natureLabel'))}</span>
                            <strong>${escapeHtml(i18n.serviceField(selectedService, 'name'))}</strong>
                        </div>
                        <div style="display:flex; justify-content:space-between; border-bottom:1px solid var(--border); padding-bottom:8px;">
                            <span style="color:var(--text-muted);">${escapeHtml(t('step2Title'))}</span>
                            <strong>${formatDateFr(ui.booking.date)} — ${ui.booking.time}</strong>
                        </div>
                        ${
                            rebookOrigin
                                ? `<div style="display:flex; justify-content:space-between; border-bottom:1px solid var(--border); padding-bottom:8px; color:var(--success);">
                                    <span>${escapeHtml(t('rebookCreditApplied'))}</span>
                                    <strong>-${creditApplied} MAD</strong>
                                </div>`
                                : ''
                        }
                        <div style="display:flex; justify-content:space-between; font-size:1.15rem; padding-top:4px;">
                            <strong>${escapeHtml(t('totalOnline'))}</strong>
                            <strong style="color:var(--primary);">${amountDue} MAD</strong>
                        </div>
                    </div>
                    <div class="alert-box alert-info" style="margin-top:18px; margin-bottom:0;">
                        ${escapeHtml(t('portfolioHint'))}
                    </div>
                </div>

                <div class="card">
                    <div class="payment-box">
                        <div style="font-size:0.78rem; opacity:0.8; text-transform:uppercase; letter-spacing:0.06em;">${escapeHtml(t('payGateway'))}</div>
                        <div style="font-size:1.25rem; font-weight:800; margin-top:4px;">Cabinet Benchekroun &bull; ${amountDue} MAD</div>
                    </div>
                    ${
                        amountDue === 0 && rebookOrigin
                            ? `<div class="alert-box alert-info">
                                <strong>${escapeHtml(t('rebookBannerTitle'))}</strong><br/>
                                ${escapeHtml(t('rebookBannerDesc'))}
                            </div>
                            <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:10px; margin-top:16px;">
                                <button type="button" class="btn btn-secondary" id="step3BackBtn">${escapeHtml(t('btnBack'))}</button>
                                <button type="button" class="btn btn-primary btn-lg" id="confirmFreeRebookBtn">${escapeHtml(t('btnConfirmRebook'))}</button>
                            </div>`
                            : `<form id="onlinePaymentForm" class="form-grid">
                                <div class="form-group full">
                                    <label>${escapeHtml(t('payMethod'))}</label>
                                    <select class="form-control" name="paymentMethod">
                                        <option value="Carte Bancaire (CMI / Visa)">CMI / Visa</option>
                                        <option value="Carte Bancaire (Mastercard)">Mastercard</option>
                                        <option value="Portefeuille Mobile (CIH / Attijari Pay)">CIH / Attijari Pay</option>
                                    </select>
                                </div>
                                <div class="form-group full">
                                    <label>${escapeHtml(t('cardHolder'))}</label>
                                    <input type="text" class="form-control" name="cardHolder" value="${escapeHtml(user.prenom)} ${escapeHtml(user.nom)}" required />
                                </div>
                                <div class="form-group full">
                                    <label>${escapeHtml(t('cardNumber'))}</label>
                                    <input type="text" class="form-control" id="cardNumberInput" name="cardNumber" placeholder="4532 8910 2234 4242" value="4532 8910 2234 4242" required />
                                </div>
                                <div class="form-group">
                                    <label>${escapeHtml(t('cardExp'))}</label>
                                    <input type="text" class="form-control" name="cardExpiry" placeholder="09/29" value="09/29" required />
                                </div>
                                <div class="form-group">
                                    <label>${escapeHtml(t('cardCvv'))}</label>
                                    <input type="password" class="form-control" name="cardCvv" placeholder="123" maxlength="4" value="482" required />
                                </div>
                                <div class="form-group full" style="display:flex; flex-direction:row; justify-content:space-between; flex-wrap:wrap; gap:10px; margin-top:8px;">
                                    <button type="button" class="btn btn-secondary" id="step3BackBtn">${escapeHtml(t('btnBack'))}</button>
                                    <button type="submit" class="btn btn-primary btn-lg">${escapeHtml(t('btnPayAndConfirm', { amount: amountDue }))}</button>
                                </div>
                            </form>`
                    }
                </div>
            </div>
        `;
    }

    // ---- View: Espace Client (RDV, Portefeuille & Historique, Profil) ----
    function renderClientView(root) {
        const user = store.getCurrentUser();
        if (!user) { setView('home'); return; }

        const db = store.getState();
        const myAppointments = db.appointments
            .filter((a) => a.clientId === user.id)
            .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
        const myPortfolio = db.portfolio
            .filter((p) => p.clientId === user.id)
            .sort((a, b) => b.confirmedAt.localeCompare(a.confirmedAt));
        const totalSpent = myPortfolio.reduce((sum, p) => sum + Number(p.amount || 0), 0);

        root.innerHTML = `
            <section class="section">
                <div class="container">
                    <div class="section-header">
                        <div>
                            <h2>${escapeHtml(t('clientSpaceTitle'))} — ${escapeHtml(user.prenom)} ${escapeHtml(user.nom)}</h2>
                            <p>${escapeHtml(t('clientSpaceSub'))}</p>
                        </div>
                        <button class="btn btn-primary" id="clientNewBookBtn">${escapeHtml(t('btnNewApt'))}</button>
                    </div>

                    <div class="grid-3" style="margin-bottom:22px;">
                        <div class="kpi-card">
                            <div class="kpi-label">${escapeHtml(t('kpiUpcoming'))}</div>
                            <div class="kpi-value">${myAppointments.filter((a) => a.status === 'confirmed').length}</div>
                        </div>
                        <div class="kpi-card">
                            <div class="kpi-label">${escapeHtml(t('kpiConfirmedOps'))}</div>
                            <div class="kpi-value">${myPortfolio.length}</div>
                        </div>
                        <div class="kpi-card">
                            <div class="kpi-label">${escapeHtml(t('kpiTotalSpent'))}</div>
                            <div class="kpi-value" style="color:var(--primary);">${totalSpent} MAD</div>
                        </div>
                    </div>

                    <div class="tabs">
                        <button class="tab-btn ${ui.clientTab === 'appointments' ? 'active' : ''}" data-ctab="appointments">${escapeHtml(t('tabMyApts'))} (${myAppointments.length})</button>
                        <button class="tab-btn ${ui.clientTab === 'portfolio' ? 'active' : ''}" data-ctab="portfolio">${escapeHtml(t('tabMyPortfolio'))} (${myPortfolio.length})</button>
                        <button class="tab-btn ${ui.clientTab === 'profile' ? 'active' : ''}" data-ctab="profile">${escapeHtml(t('tabMyProfile'))}</button>
                    </div>

                    ${ui.clientTab === 'appointments' ? renderClientAppointments(db, myAppointments) : ''}
                    ${ui.clientTab === 'portfolio' ? renderClientPortfolio(myPortfolio) : ''}
                    ${ui.clientTab === 'profile' ? renderClientProfile(user) : ''}
                </div>
            </section>
        `;

        root.querySelector('#clientNewBookBtn').onclick = () => {
            ui.booking.step = 1;
            setView('book');
        };
        root.querySelectorAll('[data-ctab]').forEach((btn) => {
            btn.onclick = () => {
                ui.clientTab = btn.dataset.ctab;
                render();
            };
        });

        root.querySelectorAll('[data-cancel-apt]').forEach((btn) => {
            btn.onclick = async () => {
                if (!confirm('Confirmer l’annulation de ce rendez-vous ?')) return;
                const res = await store.cancelAppointment(btn.dataset.cancelApt, user);
                if (res.ok) {
                    showToast('Rendez-vous annulé.', 'success');
                    render();
                } else showToast(res.error, 'error');
            };
        });

        const profForm = root.querySelector('#clientProfileForm');
        if (profForm) {
            profForm.onsubmit = async (e) => {
                e.preventDefault();
                const fd = new FormData(profForm);
                const res = await store.updateProfileSelf(
                    {
                        nom: fd.get('nom'),
                        prenom: fd.get('prenom'),
                        dateNaissance: fd.get('dateNaissance'),
                        telOfficiel: fd.get('telOfficiel'),
                        whatsapp: fd.get('whatsapp')
                    },
                    user
                );
                if (res.ok) {
                    showToast('Profil mis à jour.', 'success');
                    render();
                } else showToast(res.error, 'error');
            };
        }
    }

    function renderClientAppointments(db, list) {
        if (!list.length) {
            return `<div class="card"><p style="margin:0; color:var(--text-muted);">Aucun rendez-vous.</p></div>`;
        }
        return `
            <div class="table-wrap">
                <table>
                    <thead>
                        <tr>
                            <th>${escapeHtml(t('step2Title'))}</th>
                            <th>${escapeHtml(t('natureLabel'))}</th>
                            <th>${escapeHtml(t('step3Title'))}</th>
                            <th>WhatsApp (24h / Matin / 1h)</th>
                            <th>Statut</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${list
                            .map((apt) => {
                                const srv = db.services.find((s) => s.id === apt.serviceId);
                                const rem = apt.reminders || {};
                                const statusBadge =
                                    apt.status === 'completed'
                                        ? '<span class="badge badge-success">Opération confirmée</span>'
                                        : apt.status === 'cancelled'
                                            ? '<span class="badge badge-danger">Annulé</span>'
                                            : '<span class="badge badge-primary">Confirmé &amp; Payé</span>';
                                return `
                                    <tr>
                                        <td><strong>${formatDateFr(apt.date)}</strong><br/><span class="helper-text">${apt.time}</span></td>
                                        <td><strong>${escapeHtml(i18n.serviceField(srv, 'name'))}</strong><br/><span class="helper-text">${escapeHtml(apt.notes || '')}</span></td>
                                        <td><strong>${apt.amount} MAD</strong><br/><span class="helper-text">${escapeHtml(apt.paymentRef)}</span></td>
                                        <td>
                                            <div style="display:flex; gap:4px; flex-wrap:wrap;">
                                                <span class="badge ${rem.h24 ? 'badge-wa' : 'badge-muted'}">24h ${rem.h24 ? '&#10003;' : ''}</span>
                                                <span class="badge ${rem.morning ? 'badge-wa' : 'badge-muted'}">Matin ${rem.morning ? '&#10003;' : ''}</span>
                                                <span class="badge ${rem.h1 ? 'badge-wa' : 'badge-muted'}">1h ${rem.h1 ? '&#10003;' : ''}</span>
                                            </div>
                                        </td>
                                        <td>${statusBadge}</td>
                                        <td>
                                            ${
                                                apt.status === 'confirmed'
                                                    ? `<button class="btn btn-danger btn-sm" data-cancel-apt="${apt.id}">${escapeHtml(t('btnCancel'))}</button>`
                                                    : '<span class="helper-text">—</span>'
                                            }
                                        </td>
                                    </tr>
                                `;
                            })
                            .join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    function renderClientPortfolio(items) {
        if (!items.length) {
            return `
                <div class="card">
                    <p style="margin:0; color:var(--text-muted);">${escapeHtml(t('portfolioHint'))}</p>
                </div>
            `;
        }
        return `
            <div style="display:grid; gap:14px;">
                ${items
                    .map(
                        (op) => `
                        <div class="portfolio-item">
                            <div class="portfolio-header">
                                <div>
                                    <span class="badge badge-success">Validé par le gestionnaire</span>
                                    <h3 style="margin:8px 0 2px;">${escapeHtml(op.serviceName)}</h3>
                                    <div class="helper-text">${formatDateFr(op.date)} — ${op.time} &bull; Zone : ${escapeHtml(op.toothZone)}</div>
                                </div>
                                <div style="text-align:right;">
                                    <strong style="font-size:1.15rem; color:var(--primary);">${op.amount} MAD</strong>
                                    <div class="helper-text">${escapeHtml(op.paymentRef)}</div>
                                </div>
                            </div>
                            <div style="background:var(--surface-soft); padding:12px 14px; border-radius:10px; font-size:0.92rem;">
                                ${escapeHtml(op.clinicalNote)}
                            </div>
                            <div class="helper-text" style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px;">
                                <span><strong>${escapeHtml(op.practitioner)}</strong></span>
                                <span>${escapeHtml(op.confirmedByName)} (${escapeHtml(op.confirmedAt.replace('T', ' '))})</span>
                            </div>
                        </div>
                    `
                    )
                    .join('')}
            </div>
        `;
    }

    function renderClientProfile(user) {
        return `
            <div class="card" style="max-width:720px;">
                <h3 style="margin-top:0;">${escapeHtml(t('tabMyProfile'))}</h3>
                <form id="clientProfileForm" class="form-grid">
                    <div class="form-group">
                        <label>${escapeHtml(t('fieldNom'))}</label>
                        <input type="text" class="form-control" name="nom" value="${escapeHtml(user.nom)}" required />
                    </div>
                    <div class="form-group">
                        <label>${escapeHtml(t('fieldPrenom'))}</label>
                        <input type="text" class="form-control" name="prenom" value="${escapeHtml(user.prenom)}" required />
                    </div>
                    <div class="form-group">
                        <label>${escapeHtml(t('fieldDob'))}</label>
                        <input type="date" class="form-control" name="dateNaissance" value="${escapeHtml(user.dateNaissance)}" required />
                    </div>
                    <div class="form-group">
                        <label>${escapeHtml(t('fieldTelOff'))}</label>
                        <input type="tel" class="form-control" name="telOfficiel" value="${escapeHtml(user.telOfficiel)}" required />
                    </div>
                    <div class="form-group">
                        <label>${escapeHtml(t('fieldWa'))}</label>
                        <input type="tel" class="form-control" name="whatsapp" value="${escapeHtml(user.whatsapp)}" required />
                    </div>
                    <div class="form-group">
                        <label>${escapeHtml(t('fieldEmail'))}</label>
                        <input type="email" class="form-control" value="${escapeHtml(user.email)}" disabled />
                    </div>
                    <div class="form-group full">
                        <button type="submit" class="btn btn-primary">${escapeHtml(t('btnSave'))}</button>
                    </div>
                </form>
            </div>
        `;
    }

    // ---- View: Espace Gestionnaire & Admin ----
    function renderManageView(root) {
        const user = store.getCurrentUser();
        if (!user || (user.role !== 'admin' && user.role !== 'gestionnaire')) {
            setView('home');
            return;
        }
        const db = store.getState();
        const todayStr = seed.formatYMD(new Date());
        const toConfirmCount = db.appointments.filter((a) => a.status === 'confirmed').length;
        const todayCount = db.appointments.filter((a) => a.date === todayStr && a.status !== 'cancelled').length;
        const totalRevenue = db.appointments
            .filter((a) => a.paymentStatus === 'paid' && a.status !== 'cancelled')
            .reduce((sum, a) => sum + Number(a.amount || 0), 0);
        const contactMsgs = db.contactMessages || [];

        root.innerHTML = `
            <section class="section">
                <div class="container">
                    <div class="section-header">
                        <div>
                            <h2>${escapeHtml(user.role === 'admin' ? t('manageTitleAdmin') : t('manageTitleGest'))}</h2>
                            <p>${escapeHtml(t('manageSub'))}</p>
                        </div>
                        <button class="btn btn-primary" id="manageNewBookBtn">${escapeHtml(t('btnNewApt'))}</button>
                    </div>

                    <div class="grid-4" style="margin-bottom:22px;">
                        <div class="kpi-card">
                            <div class="kpi-label">Consultations à confirmer</div>
                            <div class="kpi-value" style="color:var(--warning);">${toConfirmCount}</div>
                        </div>
                        <div class="kpi-card">
                            <div class="kpi-label">Rendez-vous aujourd'hui</div>
                            <div class="kpi-value">${todayCount}</div>
                        </div>
                        <div class="kpi-card">
                            <div class="kpi-label">Paiements en ligne encaissés</div>
                            <div class="kpi-value" style="color:var(--primary);">${totalRevenue} MAD</div>
                        </div>
                        <div class="kpi-card">
                            <div class="kpi-label">Rappels WhatsApp envoyés</div>
                            <div class="kpi-value" style="color:var(--whatsapp);">${db.whatsappLogs.length}</div>
                        </div>
                    </div>

                    <div class="tabs">
                        <button class="tab-btn ${ui.manageTab === 'appointments' ? 'active' : ''}" data-mtab="appointments">${escapeHtml(t('tabManageApts'))}</button>
                        <button class="tab-btn ${ui.manageTab === 'users' ? 'active' : ''}" data-mtab="users">${escapeHtml(t('tabManageUsers'))} (${db.users.length})</button>
                        <button class="tab-btn ${ui.manageTab === 'whatsapp' ? 'active' : ''}" data-mtab="whatsapp">${escapeHtml(t('tabManageWa'))} (${db.whatsappLogs.length})</button>
                        <button class="tab-btn ${ui.manageTab === 'contact' ? 'active' : ''}" data-mtab="contact">${escapeHtml(t('tabManageContact'))} (${contactMsgs.length})</button>
                        ${user.role === 'admin' ? `<button class="tab-btn ${ui.manageTab === 'settings' ? 'active' : ''}" data-mtab="settings">${escapeHtml(t('tabManageSettings'))}</button>` : ''}
                    </div>

                    ${ui.manageTab === 'appointments' ? renderManageAppointments(db) : ''}
                    ${ui.manageTab === 'users' ? renderManageUsers(db, user) : ''}
                    ${ui.manageTab === 'whatsapp' ? renderManageWhatsApp(db) : ''}
                    ${ui.manageTab === 'contact' ? renderManageContact(contactMsgs) : ''}
                    ${ui.manageTab === 'settings' && user.role === 'admin' ? renderManageSettings(db) : ''}
                </div>
            </section>
        `;

        root.querySelector('#manageNewBookBtn').onclick = () => setView('book');
        root.querySelectorAll('[data-mtab]').forEach((btn) => {
            btn.onclick = () => {
                ui.manageTab = btn.dataset.mtab;
                render();
            };
        });

        bindManageEvents(root, user);
    }

    function renderManageAppointments(db) {
        const filtered = db.appointments
            .filter((a) => ui.filters.aptStatus === 'all' || a.status === ui.filters.aptStatus)
            .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));

        return `
            <div class="card" style="margin-bottom:16px; display:flex; gap:10px; flex-wrap:wrap; align-items:center; justify-content:space-between;">
                <div style="display:flex; gap:8px; flex-wrap:wrap;">
                    <button class="btn btn-sm ${ui.filters.aptStatus === 'all' ? 'btn-primary' : 'btn-secondary'}" data-apt-filter="all">Tous</button>
                    <button class="btn btn-sm ${ui.filters.aptStatus === 'confirmed' ? 'btn-primary' : 'btn-secondary'}" data-apt-filter="confirmed">À confirmer post-soin</button>
                    <button class="btn btn-sm ${ui.filters.aptStatus === 'completed' ? 'btn-primary' : 'btn-secondary'}" data-apt-filter="completed">Confirmés (Portefeuille)</button>
                    <button class="btn btn-sm ${ui.filters.aptStatus === 'cancelled' ? 'btn-primary' : 'btn-secondary'}" data-apt-filter="cancelled">Annulés</button>
                </div>
                <span class="helper-text">${filtered.length} RDV</span>
            </div>

            <div class="table-wrap">
                <table>
                    <thead>
                        <tr>
                            <th>Date / Heure</th>
                            <th>Patient &amp; Contacts</th>
                            <th>Nature du RDV</th>
                            <th>Paiement</th>
                            <th>Statut</th>
                            <th>Action Gestionnaire</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${filtered
                            .map((apt) => {
                                const cli = db.users.find((u) => u.id === apt.clientId);
                                const srv = db.services.find((s) => s.id === apt.serviceId);
                                const statusBadge =
                                    apt.status === 'completed'
                                        ? `<span class="badge badge-success">Dans le portefeuille</span><div class="helper-text">${escapeHtml(apt.confirmedByName || '')}</div>`
                                        : apt.status === 'cancelled'
                                            ? '<span class="badge badge-danger">Annulé</span>'
                                            : '<span class="badge badge-warning">À confirmer après visite</span>';

                                return `
                                    <tr>
                                        <td><strong>${formatDateFr(apt.date)}</strong><br/><span class="helper-text">${apt.time}</span></td>
                                        <td>
                                            <strong>${cli ? `${escapeHtml(cli.prenom)} ${escapeHtml(cli.nom)}` : 'Client supprimé'}</strong><br/>
                                            <span class="helper-text">WA : ${cli ? escapeHtml(cli.whatsapp) : '—'}</span>
                                        </td>
                                        <td><strong>${escapeHtml(i18n.serviceField(srv, 'name'))}</strong><br/><span class="helper-text">${escapeHtml(apt.notes || '')}</span></td>
                                        <td><strong>${apt.amount} MAD</strong><br/><span class="helper-text">${escapeHtml(apt.paymentRef)}</span></td>
                                        <td>${statusBadge}</td>
                                        <td>
                                            <div style="display:flex; gap:6px; flex-wrap:wrap;">
                                                ${
                                                    apt.status === 'confirmed'
                                                        ? `<button class="btn btn-primary btn-sm" data-confirm-op="${apt.id}">${escapeHtml(t('btnConfirmOp'))}</button>
                                                           <button class="btn btn-danger btn-sm" data-cancel-apt="${apt.id}">${escapeHtml(t('btnCancel'))}</button>`
                                                        : apt.status === 'completed' && cli
                                                            ? `<button class="btn btn-secondary btn-sm" data-view-portfolio="${cli.id}">${escapeHtml(t('btnViewPortfolio'))}</button>`
                                                            : '—'
                                                }
                                            </div>
                                        </td>
                                    </tr>
                                `;
                            })
                            .join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    function renderManageUsers(db, actor) {
        const q = ui.filters.userSearch.trim().toLowerCase();
        const roleFilter = ui.filters.userRole;
        const users = db.users.filter((u) => {
            if (roleFilter !== 'all' && u.role !== roleFilter) return false;
            if (!q) return true;
            return `${u.nom} ${u.prenom} ${u.email} ${u.telOfficiel} ${u.whatsapp}`.toLowerCase().includes(q);
        });

        return `
            <div class="card" style="margin-bottom:16px; display:flex; gap:12px; flex-wrap:wrap; align-items:center; justify-content:space-between;">
                <div style="display:flex; gap:10px; flex-wrap:wrap; flex:1;">
                    <input type="text" class="form-control" id="userSearchInput" style="max-width:280px;" placeholder="Rechercher nom, tél, e-mail..." value="${escapeHtml(ui.filters.userSearch)}" />
                    <select class="form-control" id="userRoleFilter" style="max-width:200px;">
                        <option value="all" ${roleFilter === 'all' ? 'selected' : ''}>Tous les rôles</option>
                        <option value="client" ${roleFilter === 'client' ? 'selected' : ''}>Clients</option>
                        <option value="gestionnaire" ${roleFilter === 'gestionnaire' ? 'selected' : ''}>Gestionnaires</option>
                        <option value="admin" ${roleFilter === 'admin' ? 'selected' : ''}>Admin</option>
                    </select>
                </div>
                <button class="btn btn-primary" id="btnAddUserModal">${escapeHtml(t('btnAddUser'))}</button>
            </div>

            <div class="table-wrap">
                <table>
                    <thead>
                        <tr>
                            <th>Identité</th>
                            <th>Rôle</th>
                            <th>Date de naissance</th>
                            <th>Tél officiel &amp; WhatsApp</th>
                            <th>Statut</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${users
                            .map((u) => {
                                const isSelf = u.id === actor.id;
                                const canEdit = actor.role === 'admin' || u.role !== 'admin';
                                const canDisableOrDelete = !isSelf && u.role !== 'admin';
                                const opsCount = db.portfolio.filter((p) => p.clientId === u.id).length;

                                return `
                                    <tr>
                                        <td>
                                            <strong>${escapeHtml(u.prenom)} ${escapeHtml(u.nom)}</strong>
                                            <div class="helper-text">${escapeHtml(u.email)}</div>
                                        </td>
                                        <td><span class="badge ${roleBadgeClass(u.role)}">${escapeHtml(roleLabel(u.role))}</span></td>
                                        <td>${escapeHtml(u.dateNaissance)}</td>
                                        <td>
                                            <div>Off. : ${escapeHtml(u.telOfficiel)}</div>
                                            <div class="helper-text">WA : ${escapeHtml(u.whatsapp)}</div>
                                        </td>
                                        <td>
                                            <span class="badge ${u.status === 'active' ? 'badge-success' : 'badge-danger'}">
                                                ${u.status === 'active' ? 'Actif' : 'Désactivé'}
                                            </span>
                                        </td>
                                        <td>
                                            <div style="display:flex; gap:6px; flex-wrap:wrap;">
                                                ${u.role === 'client' ? `<button class="btn btn-secondary btn-sm" data-view-portfolio="${u.id}">Portefeuille (${opsCount})</button>` : ''}
                                                ${canEdit ? `<button class="btn btn-secondary btn-sm" data-edit-user="${u.id}">${escapeHtml(t('btnEdit'))}</button>` : ''}
                                                ${
                                                    canDisableOrDelete
                                                        ? `<button class="btn btn-secondary btn-sm" data-toggle-user="${u.id}">${escapeHtml(u.status === 'active' ? t('btnDeactivate') : t('btnActivate'))}</button>
                                                           <button class="btn btn-danger btn-sm" data-delete-user="${u.id}">${escapeHtml(t('btnDelete'))}</button>`
                                                        : '<span class="helper-text">Protégé</span>'
                                                }
                                            </div>
                                        </td>
                                    </tr>
                                `;
                            })
                            .join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    function renderManageWhatsApp(db) {
        const queue = wa.getScheduledQueue(db);
        const nowLocal = new Date();
        const defaultSim = `${seed.formatYMD(seed.addDays(nowLocal, 1))}T10:30`;

        return `
            <div class="grid-2" style="margin-bottom:20px;">
                <div class="card">
                    <h3 style="margin-top:0;">Règles d'envoi automatique WhatsApp</h3>
                    <p class="helper-text" style="margin-top:0;">Chaque rendez-vous confirmé programme 3 rappels WhatsApp distincts :</p>
                    <ul style="margin:0 0 14px; padding-left:18px; font-size:0.9rem;">
                        <li><strong>24h avant</strong> le rendez-vous</li>
                        <li><strong>Le matin du rendez-vous</strong> (dès 07h00 / 08h00)</li>
                        <li><strong>1h avant</strong> le rendez-vous</li>
                    </ul>
                    <button class="btn btn-whatsapp" id="btnRunRealSweep">Exécuter la vérification maintenant</button>
                </div>

                <div class="card">
                    <h3 style="margin-top:0;">Simulateur d'horloge (Test des rappels)</h3>
                    <p class="helper-text" style="margin-top:0;">Testez immédiatement le déclenchement automatique en simulant une date/heure :</p>
                    <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
                        <input type="datetime-local" class="form-control" id="simClockInput" style="max-width:240px;" value="${defaultSim}" />
                        <button class="btn btn-primary" id="btnSimulateSweep">Simuler cette heure</button>
                    </div>
                </div>
            </div>

            <div class="card" style="margin-bottom:20px;">
                <h3 style="margin-top:0;">File des rappels programmés</h3>
                ${
                    queue.length === 0
                        ? '<p class="helper-text">Aucun rendez-vous en attente.</p>'
                        : `<div class="table-wrap">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Patient &amp; WhatsApp</th>
                                        <th>Rendez-vous</th>
                                        <th>24h avant</th>
                                        <th>Matin du RDV</th>
                                        <th>1h avant</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${queue
                                        .map(
                                            (item) => `
                                            <tr>
                                                <td><strong>${escapeHtml(item.clientName)}</strong><br/><span class="helper-text">${escapeHtml(item.whatsapp)}</span></td>
                                                <td><strong>${formatDateFr(item.aptDate)} — ${item.aptTime}</strong><br/><span class="helper-text">${escapeHtml(item.serviceName)}</span></td>
                                                ${item.stages
                                                    .map(
                                                        (st) => `
                                                        <td>
                                                            ${
                                                                st.sent
                                                                    ? '<span class="badge badge-wa">Envoyé &#10003;</span>'
                                                                    : `<button class="btn btn-secondary btn-sm" data-send-wa="${item.appointmentId}" data-wa-type="${st.type}">Envoyer (${escapeHtml(st.label)})</button>`
                                                            }
                                                        </td>
                                                    `
                                                    )
                                                    .join('')}
                                            </tr>
                                        `
                                        )
                                        .join('')}
                                </tbody>
                            </table>
                        </div>`
                }
            </div>

            <div class="card">
                <h3 style="margin-top:0;">Journal des messages WhatsApp envoyés (${db.whatsappLogs.length})</h3>
                <div style="display:grid; gap:12px;">
                    ${db.whatsappLogs
                        .map(
                            (log) => `
                            <div class="wa-card">
                                <div class="wa-meta">
                                    <div>
                                        <span class="badge badge-wa">${escapeHtml(log.typeLabel)}</span>
                                        <strong style="margin-left:6px;">${escapeHtml(log.clientName)}</strong>
                                        <span class="helper-text">(${escapeHtml(log.whatsapp)})</span>
                                    </div>
                                    <div style="display:flex; align-items:center; gap:8px;">
                                        <span class="helper-text">${escapeHtml(log.sentAt.replace('T', ' '))} &bull; ${escapeHtml(log.channel)}</span>
                                        <a class="btn btn-whatsapp btn-sm" href="${wa.getWhatsAppDeepLink(log.whatsapp, log.message)}" target="_blank" rel="noopener">WhatsApp</a>
                                    </div>
                                </div>
                                <div class="wa-msg">${escapeHtml(log.message)}</div>
                            </div>
                        `
                        )
                        .join('')}
                </div>
            </div>
        `;
    }

    function renderManageContact(messages) {
        if (!messages.length) {
            return '<div class="card"><p class="helper-text" style="margin:0;">Aucun message reçu via le formulaire de contact.</p></div>';
        }
        return `
            <div style="display:grid; gap:12px;">
                ${messages
                    .map(
                        (m) => `
                        <div class="card" style="display:grid; gap:10px;">
                            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                                <div>
                                    <span class="badge ${m.status === 'handled' ? 'badge-success' : 'badge-warning'}">${m.status === 'handled' ? 'Traité' : 'Nouveau'}</span>
                                    <strong style="margin-left:8px;">${escapeHtml(m.fullName)}</strong>
                                    <span class="helper-text">(${escapeHtml(m.phone)} &bull; ${escapeHtml(m.email)})</span>
                                </div>
                                <div style="display:flex; align-items:center; gap:8px;">
                                    <span class="helper-text">${escapeHtml(m.createdAt.replace('T', ' '))}</span>
                                    <button class="btn btn-secondary btn-sm" data-toggle-contact="${m.id}">
                                        ${m.status === 'handled' ? 'Marquer non lu' : 'Marquer traité'}
                                    </button>
                                </div>
                            </div>
                            <div><strong>${escapeHtml(m.subject)}</strong></div>
                            <div style="background:var(--surface-soft); padding:10px 14px; border-radius:8px; font-size:0.92rem;">${escapeHtml(m.message)}</div>
                        </div>
                    `
                    )
                    .join('')}
            </div>
        `;
    }

    function renderManageSettings(db) {
        const s = db.settings;
        return `
            <div class="card" style="max-width:760px;">
                <h3 style="margin-top:0;">Paramètres du Cabinet Benchekroun (Admin)</h3>
                <form id="adminSettingsForm" class="form-grid">
                    <div class="form-group">
                        <label>Téléphone du cabinet</label>
                        <input type="text" class="form-control" name="phone" value="${escapeHtml(s.phone)}" required />
                    </div>
                    <div class="form-group">
                        <label>WhatsApp du cabinet</label>
                        <input type="text" class="form-control" name="whatsappCabinet" value="${escapeHtml(s.whatsappCabinet)}" required />
                    </div>
                    <div class="form-group">
                        <label>Ouverture matin</label>
                        <input type="time" class="form-control" name="morningStart" value="${escapeHtml(s.morningStart)}" required />
                    </div>
                    <div class="form-group">
                        <label>Fermeture matin</label>
                        <input type="time" class="form-control" name="morningEnd" value="${escapeHtml(s.morningEnd)}" required />
                    </div>
                    <div class="form-group">
                        <label>Ouverture après-midi</label>
                        <input type="time" class="form-control" name="afternoonStart" value="${escapeHtml(s.afternoonStart)}" required />
                    </div>
                    <div class="form-group">
                        <label>Fermeture soir</label>
                        <input type="time" class="form-control" name="afternoonEnd" value="${escapeHtml(s.afternoonEnd)}" required />
                    </div>
                    <div class="form-group">
                        <label>Fermeture samedi</label>
                        <input type="time" class="form-control" name="saturdayEnd" value="${escapeHtml(s.saturdayEnd)}" required />
                    </div>
                    <div class="form-group">
                        <label>Mode d'envoi WhatsApp</label>
                        <select class="form-control" name="whatsappMode">
                            <option value="simulation" ${s.whatsappMode === 'simulation' ? 'selected' : ''}>Simulation &amp; Journal local</option>
                            <option value="cloud_api" ${s.whatsappMode === 'cloud_api' ? 'selected' : ''}>WhatsApp Cloud API</option>
                        </select>
                    </div>
                    <div class="form-group full" style="display:flex; flex-direction:row; justify-content:space-between; flex-wrap:wrap; gap:10px; margin-top:8px;">
                        <button type="submit" class="btn btn-primary">Sauvegarder</button>
                        <button type="button" class="btn btn-danger" id="btnResetDemoData">Réinitialiser les données de démo</button>
                    </div>
                </form>
            </div>
        `;
    }

    function bindManageEvents(root, actor) {
        const db = store.getState();

        root.querySelectorAll('[data-apt-filter]').forEach((btn) => {
            btn.onclick = () => {
                ui.filters.aptStatus = btn.dataset.aptFilter;
                render();
            };
        });

        root.querySelectorAll('[data-cancel-apt]').forEach((btn) => {
            btn.onclick = async () => {
                if (!confirm('Annuler ce rendez-vous ?')) return;
                const res = await store.cancelAppointment(btn.dataset.cancelApt, actor);
                if (res.ok) { showToast('Rendez-vous annulé.', 'success'); render(); }
                else showToast(res.error, 'error');
            };
        });

        root.querySelectorAll('[data-confirm-op]').forEach((btn) => {
            btn.onclick = () => openConfirmOperationModal(btn.dataset.confirmOp, actor);
        });

        root.querySelectorAll('[data-view-portfolio]').forEach((btn) => {
            btn.onclick = () => openClientPortfolioModal(btn.dataset.viewPortfolio);
        });

        const searchEl = root.querySelector('#userSearchInput');
        if (searchEl) {
            searchEl.oninput = (e) => {
                ui.filters.userSearch = e.target.value;
                render();
                const refocused = document.getElementById('userSearchInput');
                if (refocused) {
                    refocused.focus();
                    refocused.setSelectionRange(refocused.value.length, refocused.value.length);
                }
            };
        }

        const roleEl = root.querySelector('#userRoleFilter');
        if (roleEl) {
            roleEl.onchange = () => {
                ui.filters.userRole = roleEl.value;
                render();
            };
        }

        const addBtn = root.querySelector('#btnAddUserModal');
        if (addBtn) addBtn.onclick = () => openUserFormModal(null, actor);

        root.querySelectorAll('[data-edit-user]').forEach((btn) => {
            btn.onclick = () => {
                const target = db.users.find((u) => u.id === btn.dataset.editUser);
                if (target) openUserFormModal(target, actor);
            };
        });

        root.querySelectorAll('[data-toggle-user]').forEach((btn) => {
            btn.onclick = async () => {
                const res = await store.toggleUserStatus(btn.dataset.toggleUser, actor);
                if (res.ok) {
                    showToast(`Compte ${res.user.status === 'active' ? 'activé' : 'désactivé'}.`, 'success');
                    render();
                } else showToast(res.error, 'error');
            };
        });

        root.querySelectorAll('[data-delete-user]').forEach((btn) => {
            btn.onclick = async () => {
                if (!confirm('Supprimer définitivement cet utilisateur et ses rendez-vous ?')) return;
                const res = await store.deleteUser(btn.dataset.deleteUser, actor);
                if (res.ok) {
                    showToast('Utilisateur supprimé.', 'success');
                    render();
                } else showToast(res.error, 'error');
            };
        });

        root.querySelectorAll('[data-toggle-contact]').forEach((btn) => {
            btn.onclick = async () => {
                const res = await store.markContactMessageRead(btn.dataset.toggleContact, actor);
                if (res.ok) render();
            };
        });

        const realSweepBtn = root.querySelector('#btnRunRealSweep');
        if (realSweepBtn) {
            realSweepBtn.onclick = async () => {
                const sent = await store.runReminderSweep(new Date());
                showToast(sent.length ? `${sent.length} rappel(s) WhatsApp déclenché(s) !` : 'Aucun rappel dû.', sent.length ? 'wa' : 'info');
                render();
            };
        }

        const simSweepBtn = root.querySelector('#btnSimulateSweep');
        if (simSweepBtn) {
            simSweepBtn.onclick = async () => {
                const val = root.querySelector('#simClockInput').value;
                if (!val) return;
                const sent = await store.runReminderSweep(new Date(val));
                showToast(sent.length ? `${sent.length} rappel(s) simulé(s) !` : 'Aucun rappel dû.', sent.length ? 'wa' : 'info');
                render();
            };
        }

        root.querySelectorAll('[data-send-wa]').forEach((btn) => {
            btn.onclick = async () => {
                const entry = await store.sendManualReminder(btn.dataset.sendWa, btn.dataset.waType);
                if (entry) {
                    showToast(`WhatsApp envoyé à ${entry.clientName}`, 'wa');
                    render();
                }
            };
        });

        const settingsForm = root.querySelector('#adminSettingsForm');
        if (settingsForm) {
            settingsForm.onsubmit = async (e) => {
                e.preventDefault();
                const fd = new FormData(settingsForm);
                const res = await store.updateSettings(
                    {
                        phone: fd.get('phone'),
                        whatsappCabinet: fd.get('whatsappCabinet'),
                        morningStart: fd.get('morningStart'),
                        morningEnd: fd.get('morningEnd'),
                        afternoonStart: fd.get('afternoonStart'),
                        afternoonEnd: fd.get('afternoonEnd'),
                        saturdayEnd: fd.get('saturdayEnd'),
                        whatsappMode: fd.get('whatsappMode')
                    },
                    actor
                );
                if (res.ok) showToast('Paramètres sauvegardés.', 'success');
                else showToast(res.error, 'error');
            };
        }

        const resetBtn = root.querySelector('#btnResetDemoData');
        if (resetBtn) {
            resetBtn.onclick = async () => {
                if (!confirm('Réinitialiser toutes les données aux valeurs initiales ?')) return;
                await store.resetDemoData();
                showToast('Données réinitialisées.', 'success');
                setView('home');
            };
        }
    }

    // ---- Modal: Ajouter / Modifier un utilisateur ----
    function openUserFormModal(existingUser, actor) {
        const isEdit = !!existingUser;
        const u = existingUser || {
            role: 'client',
            nom: '',
            prenom: '',
            dateNaissance: '',
            telOfficiel: '',
            whatsapp: '',
            email: '',
            status: 'active'
        };

        const body = openGenericModal(`
            <div class="modal-header">
                <h3>${isEdit ? 'Modifier l’utilisateur' : 'Ajouter un utilisateur'}</h3>
                <button class="close-btn" data-close-modal>&times;</button>
            </div>
            <form id="userCrudForm" class="form-grid">
                <div class="form-group">
                    <label>Rôle</label>
                    <select class="form-control" name="role" ${isEdit && u.role === 'admin' ? 'disabled' : ''}>
                        <option value="client" ${u.role === 'client' ? 'selected' : ''}>Client</option>
                        <option value="gestionnaire" ${u.role === 'gestionnaire' ? 'selected' : ''}>Gestionnaire</option>
                        ${u.role === 'admin' ? '<option value="admin" selected>Admin</option>' : ''}
                    </select>
                </div>
                <div class="form-group">
                    <label>Statut</label>
                    <select class="form-control" name="status" ${isEdit && (u.role === 'admin' || u.id === actor.id) ? 'disabled' : ''}>
                        <option value="active" ${u.status === 'active' ? 'selected' : ''}>Actif</option>
                        <option value="inactive" ${u.status === 'inactive' ? 'selected' : ''}>Désactivé</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>NOM *</label>
                    <input type="text" class="form-control" name="nom" value="${escapeHtml(u.nom)}" required />
                </div>
                <div class="form-group">
                    <label>Prénom *</label>
                    <input type="text" class="form-control" name="prenom" value="${escapeHtml(u.prenom)}" required />
                </div>
                <div class="form-group">
                    <label>Date de naissance *</label>
                    <input type="date" class="form-control" name="dateNaissance" value="${escapeHtml(u.dateNaissance)}" required />
                </div>
                <div class="form-group">
                    <label>N° téléphone officiel *</label>
                    <input type="tel" class="form-control" name="telOfficiel" value="${escapeHtml(u.telOfficiel)}" required />
                </div>
                <div class="form-group">
                    <label>N° WhatsApp *</label>
                    <input type="tel" class="form-control" name="whatsapp" value="${escapeHtml(u.whatsapp)}" required />
                </div>
                <div class="form-group">
                    <label>Adresse e-mail *</label>
                    <input type="email" class="form-control" name="email" value="${escapeHtml(u.email)}" required />
                </div>
                <div class="form-group full">
                    <label>${isEdit ? 'Nouveau mot de passe (optionnel)' : 'Mot de passe initial *'}</label>
                    <input type="password" class="form-control" name="password" ${isEdit ? '' : 'required minlength="6"'} />
                </div>
                <div class="form-group full" style="display:flex; flex-direction:row; justify-content:flex-end; gap:10px; margin-top:8px;">
                    <button type="button" class="btn btn-secondary" data-close-modal>Annuler</button>
                    <button type="submit" class="btn btn-primary">${isEdit ? 'Enregistrer' : 'Créer'}</button>
                </div>
            </form>
        `);

        body.querySelectorAll('[data-close-modal]').forEach((b) => (b.onclick = closeGenericModal));
        const form = body.querySelector('#userCrudForm');
        form.onsubmit = async (e) => {
            e.preventDefault();
            const fd = new FormData(form);
            const payload = {
                role: fd.get('role') || u.role,
                status: fd.get('status') || u.status,
                nom: fd.get('nom'),
                prenom: fd.get('prenom'),
                dateNaissance: fd.get('dateNaissance'),
                telOfficiel: fd.get('telOfficiel'),
                whatsapp: fd.get('whatsapp'),
                email: fd.get('email'),
                password: fd.get('password')
            };

            const res = isEdit
                ? await store.updateUser(u.id, payload, actor)
                : await store.addUser(payload, actor);

            if (!res.ok) {
                showToast(res.error, 'error');
                return;
            }
            closeGenericModal();
            showToast(isEdit ? 'Utilisateur modifié.' : 'Utilisateur ajouté.', 'success');
            render();
        };
    }

    // ---- Modal: Confirmation post-consultation par le gestionnaire -> Portefeuille ----
    function openConfirmOperationModal(appointmentId, actor) {
        const db = store.getState();
        const apt = db.appointments.find((a) => a.id === appointmentId);
        if (!apt) return;
        const cli = db.users.find((u) => u.id === apt.clientId);
        const srv = db.services.find((s) => s.id === apt.serviceId);

        const body = openGenericModal(`
            <div class="modal-header">
                <h3>${escapeHtml(t('btnConfirmOp'))}</h3>
                <button class="close-btn" data-close-modal>&times;</button>
            </div>
            <div class="alert-box alert-info">
                Portefeuille de : <strong>${cli ? `${escapeHtml(cli.prenom)} ${escapeHtml(cli.nom)}` : ''}</strong>
            </div>
            <form id="confirmOpForm" class="form-grid">
                <div class="form-group full">
                    <label>Acte réalisé</label>
                    <input type="text" class="form-control" value="${escapeHtml(i18n.serviceField(srv, 'name'))} — ${apt.amount} MAD (${formatDateFr(apt.date)} ${apt.time})" disabled />
                </div>
                <div class="form-group">
                    <label>Praticien</label>
                    <input type="text" class="form-control" name="practitioner" value="Dr. Karim BENCHEKROUN" required />
                </div>
                <div class="form-group">
                    <label>Dent / Zone traitée</label>
                    <input type="text" class="form-control" name="toothZone" placeholder="ex: Molaire 46" />
                </div>
                <div class="form-group full">
                    <label>Compte-rendu clinique *</label>
                    <textarea class="form-control" name="clinicalNote" rows="3" required></textarea>
                </div>
                <div class="form-group full" style="display:flex; flex-direction:row; justify-content:flex-end; gap:10px;">
                    <button type="button" class="btn btn-secondary" data-close-modal>Annuler</button>
                    <button type="submit" class="btn btn-primary">${escapeHtml(t('btnConfirmOp'))}</button>
                </div>
            </form>
        `);

        body.querySelectorAll('[data-close-modal]').forEach((b) => (b.onclick = closeGenericModal));
        body.querySelector('#confirmOpForm').onsubmit = async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const res = await store.confirmOperation(
                appointmentId,
                {
                    practitioner: fd.get('practitioner'),
                    toothZone: fd.get('toothZone'),
                    clinicalNote: fd.get('clinicalNote')
                },
                actor
            );
            if (!res.ok) {
                showToast(res.error, 'error');
                return;
            }
            closeGenericModal();
            showToast('Opération ajoutée au portefeuille.', 'success');
            render();
        };
    }

    // ---- Modal: Consulter le portefeuille d'un patient ----
    function openClientPortfolioModal(clientId) {
        const db = store.getState();
        const cli = db.users.find((u) => u.id === clientId);
        if (!cli) return;
        const items = db.portfolio
            .filter((p) => p.clientId === clientId)
            .sort((a, b) => b.confirmedAt.localeCompare(a.confirmedAt));

        const body = openGenericModal(`
            <div class="modal-header">
                <h3>Portefeuille — ${escapeHtml(cli.prenom)} ${escapeHtml(cli.nom)}</h3>
                <button class="close-btn" data-close-modal>&times;</button>
            </div>
            <div class="helper-text" style="margin-bottom:14px;">
                Tél : ${escapeHtml(cli.telOfficiel)} &bull; WhatsApp : ${escapeHtml(cli.whatsapp)} &bull; ${escapeHtml(cli.dateNaissance)}
            </div>
            ${renderClientPortfolio(items)}
        `);
        body.querySelectorAll('[data-close-modal]').forEach((b) => (b.onclick = closeGenericModal));
    }

    // ---- Render Principal ----
    function render() {
        renderHeader();
        const root = document.getElementById('appRoot');
        if (ui.view === 'home') renderHome(root);
        else if (ui.view === 'slots') renderSlotsView(root);
        else if (ui.view === 'book') renderBookView(root);
        else if (ui.view === 'contact') renderContactView(root);
        else if (ui.view === 'client') renderClientView(root);
        else if (ui.view === 'manage') renderManageView(root);

        document.querySelectorAll('[data-nav]').forEach((btn) => {
            btn.onclick = () => setView(btn.dataset.nav);
        });
        const loginBtn = document.getElementById('btnOpenLogin');
        if (loginBtn) loginBtn.onclick = () => openAuthModal('login');
        const regBtn = document.getElementById('btnOpenRegister');
        if (regBtn) regBtn.onclick = () => openAuthModal('register');
        const logoutBtn = document.getElementById('btnLogout');
        if (logoutBtn) {
            logoutBtn.onclick = () => {
                store.logout();
                showToast(t('btnLogout'), 'info');
                setView('home');
            };
        }
    }

    async function bootstrap() {
        document.getElementById('brandHomeBtn').onclick = () => setView('home');
        await store.init();
        render();

        setInterval(async () => {
            const sent = await store.runReminderSweep(new Date());
            if (sent.length > 0) {
                showToast(`${sent.length} WhatsApp`, 'wa');
                render();
            }
        }, 60000);
    }

    document.addEventListener('DOMContentLoaded', bootstrap);
})(window);
