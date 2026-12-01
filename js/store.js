// Gestionnaire d'état, persistance (API PowerShell + localStorage) et logique métier - Benchekroun
(function (global) {
    const STORAGE_KEY = 'benchekroun_db_v1';
    const SESSION_KEY = 'benchekroun_session_uid';

    let state = null;
    let serverAvailable = false;
    const listeners = new Set();

    function notify() {
        listeners.forEach((fn) => {
            try { fn(state); } catch (e) { console.error(e); }
        });
    }

    function subscribe(fn) {
        listeners.add(fn);
        return () => listeners.delete(fn);
    }

    async function persist() {
        if (!state) return;
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch (e) {
            console.warn('localStorage indisponible:', e);
        }
        if (serverAvailable && window.location.protocol !== 'file:') {
            try {
                await fetch('/api/db', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(state)
                });
            } catch (e) {
                console.warn('Synchronisation serveur échouée:', e);
            }
        }
    }

    async function init() {
        let loaded = null;

        if (window.location.protocol !== 'file:') {
            try {
                const health = await fetch('/api/health', { cache: 'no-store' });
                if (health.ok) {
                    serverAvailable = true;
                    const res = await fetch('/api/db', { cache: 'no-store' });
                    if (res.ok) {
                        const data = await res.json();
                        if (data && data.initialized) {
                            loaded = data;
                        }
                    }
                }
            } catch (e) {
                serverAvailable = false;
            }
        }

        if (!loaded) {
            try {
                const raw = localStorage.getItem(STORAGE_KEY);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (parsed && parsed.initialized) {
                        loaded = parsed;
                    }
                }
            } catch (e) {
                console.warn('Lecture localStorage échouée:', e);
            }
        }

        if (!loaded) {
            loaded = global.BenchekrounSeed.createSeedData();
        }

        state = loaded;
        if (!Array.isArray(state.contactMessages)) {
            state.contactMessages = [];
        }
        if (!Array.isArray(state.unavailableDays)) {
            state.unavailableDays = [];
        }
        if (!Array.isArray(state.reviews)) {
            state.reviews = [];
        }
        global.BenchekrounWhatsApp.processDueReminders(state, new Date());
        await persist();
        notify();
        return state;
    }

    function getState() {
        return state;
    }

    function isServerConnected() {
        return serverAvailable;
    }

    function getCurrentUser() {
        if (!state) return null;
        const uid = localStorage.getItem(SESSION_KEY);
        if (!uid) return null;
        const user = state.users.find((u) => u.id === uid);
        if (!user || user.status !== 'active') {
            localStorage.removeItem(SESSION_KEY);
            return null;
        }
        return user;
    }

    function login(identifier, password) {
        const cleanId = String(identifier || '').trim().toLowerCase();
        const user = state.users.find(
            (u) =>
                (u.email && u.email.toLowerCase() === cleanId) ||
                (u.telOfficiel && u.telOfficiel.replace(/\s+/g, '') === cleanId.replace(/\s+/g, ''))
        );
        if (!user) {
            return { ok: false, error: 'Aucun compte trouvé avec cet identifiant.' };
        }
        if (user.password !== password) {
            return { ok: false, error: 'Mot de passe incorrect.' };
        }
        if (user.status !== 'active') {
            return {
                ok: false,
                error: 'Votre compte a été désactivé par le cabinet. Veuillez contacter le gestionnaire.'
            };
        }
        localStorage.setItem(SESSION_KEY, user.id);
        notify();
        return { ok: true, user };
    }

    function quickLogin(userId) {
        const user = state.users.find((u) => u.id === userId);
        if (!user) return { ok: false, error: 'Utilisateur introuvable.' };
        if (user.status !== 'active') return { ok: false, error: 'Compte désactivé.' };
        localStorage.setItem(SESSION_KEY, user.id);
        notify();
        return { ok: true, user };
    }

    function logout() {
        localStorage.removeItem(SESSION_KEY);
        notify();
    }

    async function registerClient(payload) {
        const nom = String(payload.nom || '').trim().toUpperCase();
        const prenom = String(payload.prenom || '').trim();
        const dateNaissance = String(payload.dateNaissance || '').trim();
        const telOfficiel = String(payload.telOfficiel || '').trim();
        const whatsapp = String(payload.whatsapp || '').trim();
        const email = String(payload.email || '').trim().toLowerCase();
        const password = String(payload.password || '');

        if (!nom || !prenom || !dateNaissance || !telOfficiel || !whatsapp || !email || !password) {
            return { ok: false, error: 'Tous les champs obligatoires doivent être renseignés.' };
        }
        if (password.length < 6) {
            return { ok: false, error: 'Le mot de passe doit contenir au moins 6 caractères.' };
        }
        const duplicateEmail = state.users.some((u) => u.email.toLowerCase() === email);
        if (duplicateEmail) {
            return { ok: false, error: 'Un compte existe déjà avec cette adresse e-mail.' };
        }

        const newUser = {
            id: `usr-cli-${Date.now().toString(36)}`,
            role: 'client',
            nom,
            prenom,
            dateNaissance,
            telOfficiel,
            whatsapp,
            email,
            password,
            status: 'active',
            createdAt: new Date().toISOString().slice(0, 19)
        };

        state.users.push(newUser);
        localStorage.setItem(SESSION_KEY, newUser.id);
        await persist();
        notify();
        return { ok: true, user: newUser };
    }

    // ---- Calcul des créneaux horaires libres ----
    function timeToMinutes(hhmm) {
        const [h, m] = hhmm.split(':').map(Number);
        return h * 60 + m;
    }

    function minutesToTime(mins) {
        const h = Math.floor(mins / 60);
        const m = mins % 60;
        return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }

    function isDateUnavailable(dateStr) {
        if (!state || !Array.isArray(state.unavailableDays)) return null;
        return state.unavailableDays.find((u) => u.date === dateStr) || null;
    }

    function getDaySlots(dateStr, serviceId) {
        if (!state || !dateStr) return { closed: true, reason: 'Date invalide', slots: [] };
        const [y, m, d] = dateStr.split('-').map(Number);
        const targetDate = new Date(y, m - 1, d);
        const dayOfWeek = targetDate.getDay(); // 0 = Dimanche, 6 = Samedi

        if (dayOfWeek === 0) {
            return { closed: true, reason: 'Le cabinet est fermé le dimanche.', slots: [] };
        }

        const blocked = isDateUnavailable(dateStr);
        if (blocked) {
            return {
                closed: true,
                unavailable: true,
                reason: blocked.reason || 'Le docteur est indisponible à cette date.',
                slots: []
            };
        }

        const service = state.services.find((s) => s.id === serviceId) || state.services[0];
        const duration = service ? service.duration : 30;
        const step = state.settings.slotStepMinutes || 30;

        const ranges = [];
        if (dayOfWeek === 6) {
            ranges.push([
                timeToMinutes(state.settings.morningStart || '09:00'),
                timeToMinutes(state.settings.saturdayEnd || '14:00')
            ]);
        } else {
            ranges.push([
                timeToMinutes(state.settings.morningStart || '09:00'),
                timeToMinutes(state.settings.morningEnd || '13:00')
            ]);
            ranges.push([
                timeToMinutes(state.settings.afternoonStart || '14:30'),
                timeToMinutes(state.settings.afternoonEnd || '19:00')
            ]);
        }

        const dayAppointments = state.appointments.filter(
            (a) => a.date === dateStr && a.status !== 'cancelled' && a.status !== 'cancelled_doctor'
        );

        const now = new Date();
        const todayStr = global.BenchekrounSeed.formatYMD(now);
        const nowMins = now.getHours() * 60 + now.getMinutes();

        const slots = [];
        ranges.forEach(([startMin, endMin]) => {
            for (let t = startMin; t + duration <= endMin; t += step) {
                const slotStart = t;
                const slotEnd = t + duration;
                const timeStr = minutesToTime(slotStart);

                let status = 'free';
                if (dateStr < todayStr || (dateStr === todayStr && slotStart <= nowMins + 15)) {
                    status = 'past';
                } else {
                    const conflict = dayAppointments.some((apt) => {
                        const aptSrv = state.services.find((s) => s.id === apt.serviceId);
                        const aptDur = aptSrv ? aptSrv.duration : 30;
                        const aStart = timeToMinutes(apt.time);
                        const aEnd = aStart + aptDur;
                        return slotStart < aEnd && slotEnd > aStart;
                    });
                    if (conflict) status = 'booked';
                }

                slots.push({
                    time: timeStr,
                    endTime: minutesToTime(slotEnd),
                    status
                });
            }
        });

        return { closed: false, reason: '', slots };
    }

    async function createPaidAppointment({ clientId, serviceId, date, time, notes, paymentMethod, cardLast4, rebookFromAppointmentId }) {
        const user = state.users.find((u) => u.id === clientId);
        if (!user || user.status !== 'active') {
            return { ok: false, error: 'Vous devez être connecté avec un compte actif pour réserver.' };
        }
        const service = state.services.find((s) => s.id === serviceId);
        if (!service) {
            return { ok: false, error: 'Nature de rendez-vous invalide.' };
        }

        const dayInfo = getDaySlots(date, serviceId);
        const slot = dayInfo.slots.find((s) => s.time === time);
        if (!slot || slot.status !== 'free') {
            return { ok: false, error: 'Ce créneau horaire n’est plus disponible. Veuillez en choisir un autre.' };
        }

        let rebookOrigin = null;
        if (rebookFromAppointmentId) {
            rebookOrigin = state.appointments.find(
                (a) =>
                    a.id === rebookFromAppointmentId &&
                    a.clientId === user.id &&
                    a.status === 'cancelled_doctor' &&
                    a.rebookCreditAvailable &&
                    !a.rebookedToId
            );
        }

        const nowIso = new Date().toISOString().slice(0, 19);
        const creditApplied = rebookOrigin ? Number(rebookOrigin.amount || 0) : 0;
        const amountPaidNow = Math.max(0, service.price - creditApplied);
        const paymentRef = rebookOrigin && amountPaidNow === 0
            ? rebookOrigin.paymentRef
            : `TXN-BCK-${Math.floor(100000 + Math.random() * 900000)}`;

        const newApt = {
            id: `rdv-${Date.now().toString(36)}`,
            clientId: user.id,
            serviceId: service.id,
            date,
            time,
            notes: String(notes || '').trim(),
            amount: service.price,
            creditApplied,
            amountPaidNow,
            paymentStatus: 'paid',
            paymentMethod: rebookOrigin && amountPaidNow === 0
                ? `Report suite à absence docteur (Réf ${rebookOrigin.paymentRef})`
                : (paymentMethod || `Carte Bancaire (•••• ${cardLast4 || '4242'})`),
            paymentRef,
            paidAt: nowIso,
            status: 'confirmed',
            confirmedBy: null,
            confirmedByName: null,
            confirmedAt: null,
            operationNote: '',
            rebookedFromId: rebookOrigin ? rebookOrigin.id : null,
            reminders: { h24: false, morning: false, h1: false },
            createdAt: nowIso
        };

        if (rebookOrigin) {
            rebookOrigin.rebookedToId = newApt.id;
            rebookOrigin.rebookCreditAvailable = false;
        }

        state.appointments.push(newApt);
        global.BenchekrounWhatsApp.processDueReminders(state, new Date());
        await persist();
        notify();
        return { ok: true, appointment: newApt };
    }

    async function cancelAppointment(appointmentId, actor) {
        const apt = state.appointments.find((a) => a.id === appointmentId);
        if (!apt) return { ok: false, error: 'Rendez-vous introuvable.' };
        if (apt.status === 'completed') {
            return { ok: false, error: 'Une opération déjà confirmée ne peut pas être annulée.' };
        }
        if (actor.role === 'client' && apt.clientId !== actor.id) {
            return { ok: false, error: 'Action non autorisée.' };
        }
        apt.status = 'cancelled';
        await persist();
        notify();
        return { ok: true };
    }

    function applyDoctorCancellationInternal(apt, reason, actor, nowIso) {
        const cli = state.users.find((u) => u.id === apt.clientId);
        const srv = state.services.find((s) => s.id === apt.serviceId);
        const actorName = `${actor.prenom} ${actor.nom}`;
        const finalReason = String(reason || '').trim() || 'Absence exceptionnelle du docteur';

        apt.status = 'cancelled_doctor';
        apt.cancelReason = finalReason;
        apt.cancelledBy = actor.id;
        apt.cancelledByName = actorName;
        apt.cancelledAt = nowIso;
        apt.rebookCreditAvailable = apt.paymentStatus === 'paid';
        apt.rebookedToId = null;

        if (cli && cli.whatsapp) {
            const msg = `Bonjour ${cli.prenom} ${cli.nom}, le Cabinet Benchekroun vous informe que le docteur ne pourra pas être présent le ${apt.date} à ${apt.time} (${srv ? srv.name : 'Consultation'}). Motif : ${finalReason}. Vous pouvez choisir un nouveau rendez-vous directement sur la plateforme benchekroun sans frais supplémentaires.`;
            state.whatsappLogs.unshift({
                id: `wa-doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                appointmentId: apt.id,
                clientId: cli.id,
                clientName: `${cli.prenom} ${cli.nom}`,
                whatsapp: cli.whatsapp,
                type: 'doctor_absence',
                typeLabel: 'Annulation (Absence docteur) — Report offert',
                message: msg,
                channel: 'Notification Gestionnaire (WhatsApp)',
                status: 'Envoyé',
                sentAt: nowIso
            });
        }
    }

    async function cancelAppointmentByDoctor(appointmentId, reason, actor) {
        if (!actor || (actor.role !== 'admin' && actor.role !== 'gestionnaire')) {
            return { ok: false, error: 'Seul le gestionnaire ou l’administrateur peut annuler pour absence du docteur.' };
        }
        const apt = state.appointments.find((a) => a.id === appointmentId);
        if (!apt) return { ok: false, error: 'Rendez-vous introuvable.' };
        if (apt.status !== 'confirmed') {
            return { ok: false, error: 'Seul un rendez-vous confirmé peut être annulé pour absence du docteur.' };
        }

        const nowIso = new Date().toISOString().slice(0, 19);
        applyDoctorCancellationInternal(apt, reason, actor, nowIso);
        await persist();
        notify();
        return { ok: true, appointment: apt };
    }

    async function addUnavailableRange(startDate, endDate, reason, cancelExisting, actor) {
        if (!actor || (actor.role !== 'admin' && actor.role !== 'gestionnaire')) {
            return { ok: false, error: 'Permission refusée.' };
        }
        if (!startDate) return { ok: false, error: 'Date de début requise.' };
        const end = endDate && endDate >= startDate ? endDate : startDate;

        const [sy, sm, sd] = startDate.split('-').map(Number);
        const [ey, em, ed] = end.split('-').map(Number);
        let cur = new Date(sy, sm - 1, sd);
        const last = new Date(ey, em - 1, ed);
        const diffDays = Math.round((last - cur) / (1000 * 60 * 60 * 24)) + 1;
        if (diffDays > 60) {
            return { ok: false, error: 'Veuillez sélectionner une plage de 60 jours maximum.' };
        }

        if (!Array.isArray(state.unavailableDays)) state.unavailableDays = [];
        const nowIso = new Date().toISOString().slice(0, 19);
        const actorName = `${actor.prenom} ${actor.nom}`;
        const finalReason = String(reason || '').trim() || 'Docteur indisponible';
        const addedDates = [];
        let cancelledCount = 0;

        while (cur <= last) {
            const ymd = global.BenchekrounSeed.formatYMD(cur);
            if (!state.unavailableDays.some((u) => u.date === ymd)) {
                state.unavailableDays.push({
                    id: `unavail-${ymd}-${Math.random().toString(36).slice(2, 6)}`,
                    date: ymd,
                    reason: finalReason,
                    createdByName: actorName,
                    createdAt: nowIso
                });
                addedDates.push(ymd);
            }
            if (cancelExisting) {
                state.appointments
                    .filter((a) => a.date === ymd && a.status === 'confirmed')
                    .forEach((apt) => {
                        applyDoctorCancellationInternal(apt, finalReason, actor, nowIso);
                        cancelledCount += 1;
                    });
            }
            cur.setDate(cur.getDate() + 1);
        }

        state.unavailableDays.sort((a, b) => a.date.localeCompare(b.date));
        await persist();
        notify();
        return { ok: true, addedCount: addedDates.length, cancelledCount };
    }

    async function removeUnavailableDay(id, actor) {
        if (!actor || (actor.role !== 'admin' && actor.role !== 'gestionnaire')) {
            return { ok: false, error: 'Permission refusée.' };
        }
        state.unavailableDays = (state.unavailableDays || []).filter((u) => u.id !== id);
        await persist();
        notify();
        return { ok: true };
    }

    async function submitReview(payload, actor) {
        if (!actor) return { ok: false, error: 'Connexion requise.' };
        const apt = state.appointments.find((a) => a.id === payload.appointmentId && a.clientId === actor.id);
        if (!apt || apt.status !== 'completed') {
            return { ok: false, error: 'Vous pouvez évaluer uniquement un rendez-vous déjà effectué.' };
        }
        if ((state.reviews || []).some((r) => r.appointmentId === apt.id)) {
            return { ok: false, error: 'Vous avez déjà donné votre avis pour ce rendez-vous.' };
        }

        const keys = ['behavior', 'careQuality', 'hygiene', 'location', 'accessibility', 'equipment'];
        const ratings = {};
        let sum = 0;
        for (const k of keys) {
            const val = Number(payload.ratings && payload.ratings[k]);
            if (!val || val < 1 || val > 5) {
                return { ok: false, error: 'Veuillez attribuer une note de 1 à 5 étoiles pour chaque critère.' };
            }
            ratings[k] = val;
            sum += val;
        }

        const liked = String(payload.liked || '').trim();
        const disliked = String(payload.disliked || '').trim();
        if (!liked && !disliked) {
            return { ok: false, error: 'Merci d’indiquer au moins ce que vous avez aimé ou ce qui peut être amélioré.' };
        }

        const srv = state.services.find((s) => s.id === apt.serviceId);
        const review = {
            id: `rev-${Date.now().toString(36)}`,
            appointmentId: apt.id,
            clientId: actor.id,
            clientName: `${actor.prenom} ${actor.nom}`,
            serviceId: apt.serviceId,
            serviceName: srv ? srv.name : 'Consultation dentaire',
            date: apt.date,
            ratings,
            overall: Number((sum / keys.length).toFixed(1)),
            liked,
            disliked,
            createdAt: new Date().toISOString().slice(0, 19)
        };

        if (!Array.isArray(state.reviews)) state.reviews = [];
        state.reviews.unshift(review);
        await persist();
        notify();
        return { ok: true, review };
    }

    async function deleteReview(reviewId, actor) {
        if (!actor || (actor.role !== 'admin' && actor.role !== 'gestionnaire')) {
            return { ok: false, error: 'Permission refusée.' };
        }
        state.reviews = (state.reviews || []).filter((r) => r.id !== reviewId);
        await persist();
        notify();
        return { ok: true };
    }

    // ---- Confirmation post-consultation par le Gestionnaire / Admin -> Portefeuille & Historique ----
    async function confirmOperation(appointmentId, { clinicalNote, toothZone, practitioner }, actor) {
        if (!actor || (actor.role !== 'admin' && actor.role !== 'gestionnaire')) {
            return { ok: false, error: 'Seul un gestionnaire ou administrateur peut confirmer l’opération.' };
        }
        const apt = state.appointments.find((a) => a.id === appointmentId);
        if (!apt) return { ok: false, error: 'Rendez-vous introuvable.' };
        if (apt.status === 'completed') {
            return { ok: false, error: 'Cette opération est déjà confirmée dans le portefeuille.' };
        }
        if (apt.status === 'cancelled' || apt.status === 'cancelled_doctor') {
            return { ok: false, error: 'Impossible de confirmer un rendez-vous annulé.' };
        }

        const service = state.services.find((s) => s.id === apt.serviceId);
        const nowIso = new Date().toISOString().slice(0, 19);
        const actorName = `${actor.prenom} ${actor.nom}`;

        apt.status = 'completed';
        apt.confirmedBy = actor.id;
        apt.confirmedByName = actorName;
        apt.confirmedAt = nowIso;
        apt.operationNote = String(clinicalNote || '').trim() || 'Consultation et soin effectués conformément au protocole.';

        const portfolioEntry = {
            id: `op-${Date.now().toString(36)}`,
            appointmentId: apt.id,
            clientId: apt.clientId,
            serviceId: apt.serviceId,
            serviceName: service ? service.name : 'Consultation dentaire',
            date: apt.date,
            time: apt.time,
            amount: apt.amount,
            paymentRef: apt.paymentRef,
            practitioner: String(practitioner || '').trim() || 'Dr. Karim BENCHEKROUN',
            confirmedBy: actor.id,
            confirmedByName: actorName,
            confirmedAt: nowIso,
            clinicalNote: apt.operationNote,
            toothZone: String(toothZone || '').trim() || 'Non précisée'
        };

        state.portfolio.unshift(portfolioEntry);
        await persist();
        notify();
        return { ok: true, portfolioEntry };
    }

    // ---- Gestion des Utilisateurs (Admin & Gestionnaire : Ajouter, Modifier, Désactiver, Supprimer) ----
    function canManageTarget(actor, targetRole) {
        if (!actor) return false;
        if (actor.role === 'admin') return true;
        if (actor.role === 'gestionnaire') {
            return targetRole !== 'admin';
        }
        return false;
    }

    async function addUser(payload, actor) {
        if (!actor || (actor.role !== 'admin' && actor.role !== 'gestionnaire')) {
            return { ok: false, error: 'Permission refusée.' };
        }
        const role = payload.role || 'client';
        if (!canManageTarget(actor, role)) {
            return { ok: false, error: 'Un gestionnaire ne peut pas créer un compte Administrateur.' };
        }
        if (role === 'admin' && state.users.some((u) => u.role === 'admin')) {
            return { ok: false, error: 'La plateforme est limitée à 1 seul Administrateur.' };
        }

        const nom = String(payload.nom || '').trim().toUpperCase();
        const prenom = String(payload.prenom || '').trim();
        const dateNaissance = String(payload.dateNaissance || '').trim();
        const telOfficiel = String(payload.telOfficiel || '').trim();
        const whatsapp = String(payload.whatsapp || '').trim();
        const email = String(payload.email || '').trim().toLowerCase();
        const password = String(payload.password || 'Benchekroun123!');

        if (!nom || !prenom || !dateNaissance || !telOfficiel || !whatsapp || !email) {
            return { ok: false, error: 'Veuillez remplir tous les champs obligatoires.' };
        }
        if (state.users.some((u) => u.email.toLowerCase() === email)) {
            return { ok: false, error: 'Cet e-mail est déjà utilisé.' };
        }

        const user = {
            id: `usr-${role === 'gestionnaire' ? 'gest' : 'cli'}-${Date.now().toString(36)}`,
            role,
            nom,
            prenom,
            dateNaissance,
            telOfficiel,
            whatsapp,
            email,
            password,
            status: payload.status === 'inactive' ? 'inactive' : 'active',
            createdAt: new Date().toISOString().slice(0, 19)
        };

        state.users.push(user);
        await persist();
        notify();
        return { ok: true, user };
    }

    async function updateUser(userId, payload, actor) {
        if (!actor || (actor.role !== 'admin' && actor.role !== 'gestionnaire')) {
            return { ok: false, error: 'Permission refusée.' };
        }
        const target = state.users.find((u) => u.id === userId);
        if (!target) return { ok: false, error: 'Utilisateur introuvable.' };

        if (!canManageTarget(actor, target.role) && actor.id !== target.id) {
            return { ok: false, error: 'Vous ne pouvez pas modifier le compte Administrateur.' };
        }

        const nextRole = payload.role || target.role;
        if (nextRole !== target.role) {
            if (actor.role !== 'admin' && nextRole === 'admin') {
                return { ok: false, error: 'Seul l’administrateur peut attribuer le rôle Admin.' };
            }
            if (target.role === 'admin') {
                return { ok: false, error: 'Impossible de retirer le rôle Admin au compte principal.' };
            }
            if (nextRole === 'admin' && state.users.some((u) => u.role === 'admin' && u.id !== target.id)) {
                return { ok: false, error: 'Un seul administrateur est autorisé sur la plateforme.' };
            }
        }

        const email = String(payload.email || target.email).trim().toLowerCase();
        if (state.users.some((u) => u.id !== userId && u.email.toLowerCase() === email)) {
            return { ok: false, error: 'Cet e-mail est déjà utilisé par un autre compte.' };
        }

        target.nom = String(payload.nom || target.nom).trim().toUpperCase();
        target.prenom = String(payload.prenom || target.prenom).trim();
        target.dateNaissance = String(payload.dateNaissance || target.dateNaissance).trim();
        target.telOfficiel = String(payload.telOfficiel || target.telOfficiel).trim();
        target.whatsapp = String(payload.whatsapp || target.whatsapp).trim();
        target.email = email;
        target.role = nextRole;
        if (payload.password && String(payload.password).trim().length >= 6) {
            target.password = String(payload.password).trim();
        }
        if (payload.status && target.id !== actor.id && target.role !== 'admin') {
            target.status = payload.status;
        }

        await persist();
        notify();
        return { ok: true, user: target };
    }

    async function toggleUserStatus(userId, actor) {
        if (!actor || (actor.role !== 'admin' && actor.role !== 'gestionnaire')) {
            return { ok: false, error: 'Permission refusée.' };
        }
        const target = state.users.find((u) => u.id === userId);
        if (!target) return { ok: false, error: 'Utilisateur introuvable.' };
        if (target.id === actor.id) {
            return { ok: false, error: 'Vous ne pouvez pas désactiver votre propre compte.' };
        }
        if (target.role === 'admin') {
            return { ok: false, error: 'Le compte Administrateur principal ne peut pas être désactivé.' };
        }
        target.status = target.status === 'active' ? 'inactive' : 'active';
        await persist();
        notify();
        return { ok: true, user: target };
    }

    async function deleteUser(userId, actor) {
        if (!actor || (actor.role !== 'admin' && actor.role !== 'gestionnaire')) {
            return { ok: false, error: 'Permission refusée.' };
        }
        const target = state.users.find((u) => u.id === userId);
        if (!target) return { ok: false, error: 'Utilisateur introuvable.' };
        if (target.id === actor.id) {
            return { ok: false, error: 'Vous ne pouvez pas supprimer votre propre compte.' };
        }
        if (target.role === 'admin') {
            return { ok: false, error: 'Le compte Administrateur principal ne peut pas être supprimé.' };
        }

        state.users = state.users.filter((u) => u.id !== userId);
        state.appointments = state.appointments.filter((a) => a.clientId !== userId);
        state.portfolio = state.portfolio.filter((p) => p.clientId !== userId);
        await persist();
        notify();
        return { ok: true };
    }

    async function updateProfileSelf(payload, actor) {
        if (!actor) return { ok: false, error: 'Non connecté.' };
        const target = state.users.find((u) => u.id === actor.id);
        if (!target) return { ok: false, error: 'Compte introuvable.' };
        target.nom = String(payload.nom || target.nom).trim().toUpperCase();
        target.prenom = String(payload.prenom || target.prenom).trim();
        target.dateNaissance = String(payload.dateNaissance || target.dateNaissance).trim();
        target.telOfficiel = String(payload.telOfficiel || target.telOfficiel).trim();
        target.whatsapp = String(payload.whatsapp || target.whatsapp).trim();
        await persist();
        notify();
        return { ok: true, user: target };
    }

    async function updateSettings(newSettings, actor) {
        if (!actor || actor.role !== 'admin') {
            return { ok: false, error: 'Seul l’administrateur peut modifier les paramètres du cabinet.' };
        }
        state.settings = { ...state.settings, ...newSettings };
        await persist();
        notify();
        return { ok: true };
    }

    async function runReminderSweep(simulatedDate) {
        const sent = global.BenchekrounWhatsApp.processDueReminders(state, simulatedDate || new Date());
        if (sent.length > 0) {
            await persist();
            notify();
        }
        return sent;
    }

    async function sendManualReminder(appointmentId, type) {
        const entry = global.BenchekrounWhatsApp.sendManualWhatsApp(state, appointmentId, type);
        if (entry) {
            await persist();
            notify();
        }
        return entry;
    }

    async function submitContactMessage(payload) {
        const fullName = String(payload.fullName || '').trim();
        const phone = String(payload.phone || '').trim();
        const email = String(payload.email || '').trim();
        const subject = String(payload.subject || '').trim();
        const message = String(payload.message || '').trim();

        if (!fullName || !phone || !email || !subject || !message) {
            return { ok: false, error: 'Veuillez renseigner tous les champs du formulaire de contact.' };
        }

        const entry = {
            id: `msg-${Date.now().toString(36)}`,
            fullName,
            phone,
            email,
            subject,
            message,
            status: 'new',
            createdAt: new Date().toISOString().slice(0, 19)
        };
        if (!Array.isArray(state.contactMessages)) state.contactMessages = [];
        state.contactMessages.unshift(entry);
        await persist();
        notify();
        return { ok: true, entry };
    }

    async function markContactMessageRead(msgId, actor) {
        if (!actor || (actor.role !== 'admin' && actor.role !== 'gestionnaire')) {
            return { ok: false, error: 'Permission refusée.' };
        }
        const msg = (state.contactMessages || []).find((m) => m.id === msgId);
        if (!msg) return { ok: false, error: 'Message introuvable.' };
        msg.status = msg.status === 'handled' ? 'new' : 'handled';
        await persist();
        notify();
        return { ok: true };
    }

    async function resetDemoData() {
        state = global.BenchekrounSeed.createSeedData();
        localStorage.removeItem(SESSION_KEY);
        await persist();
        notify();
        return state;
    }

    global.BenchekrounStore = {
        init,
        subscribe,
        getState,
        isServerConnected,
        getCurrentUser,
        login,
        quickLogin,
        logout,
        registerClient,
        isDateUnavailable,
        getDaySlots,
        createPaidAppointment,
        cancelAppointment,
        cancelAppointmentByDoctor,
        addUnavailableRange,
        removeUnavailableDay,
        submitReview,
        deleteReview,
        confirmOperation,
        addUser,
        updateUser,
        toggleUserStatus,
        deleteUser,
        updateProfileSelf,
        updateSettings,
        runReminderSweep,
        sendManualReminder,
        submitContactMessage,
        markContactMessageRead,
        resetDemoData
    };
})(window);
