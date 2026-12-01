// Moteur de rappels automatiques WhatsApp - Plateforme Benchekroun
(function (global) {
    function cleanPhoneForWa(phone) {
        return String(phone || '').replace(/[^\d]/g, '');
    }

    function parseAppointmentDateTime(dateStr, timeStr) {
        const [y, m, d] = dateStr.split('-').map(Number);
        const [hh, mm] = timeStr.split(':').map(Number);
        return new Date(y, m - 1, d, hh, mm, 0, 0);
    }

    function formatDateFr(dateStr) {
        const [y, m, d] = dateStr.split('-').map(Number);
        const dt = new Date(y, m - 1, d);
        return dt.toLocaleDateString('fr-FR', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        });
    }

    function buildReminderMessage(type, patient, apt, service) {
        const fullName = `${patient.prenom} ${patient.nom}`;
        const serviceName = service ? service.name : 'Consultation dentaire';
        const dateLabel = formatDateFr(apt.date);

        if (type === 'h24') {
            return `Bonjour ${fullName}, rappel du Cabinet Dentaire Benchekroun : vous avez rendez-vous demain (${dateLabel}) à ${apt.time} pour "${serviceName}". Merci de nous prévenir en cas d'empêchement.`;
        }
        if (type === 'morning') {
            return `Bonjour ${fullName}, le Cabinet Benchekroun vous souhaite une excellente journée et vous rappelle votre rendez-vous ce matin/aujourd'hui à ${apt.time} (${serviceName}). À bientôt !`;
        }
        return `Rappel imminent - Cabinet Benchekroun : bonjour ${fullName}, votre rendez-vous "${serviceName}" débute dans 1 heure, à ${apt.time}. Merci de vous présenter 10 minutes avant l'heure prévue.`;
    }

    function getReminderLabel(type) {
        if (type === 'h24') return 'Rappel 24h avant';
        if (type === 'morning') return 'Rappel Matin du RDV';
        if (type === 'h1') return 'Rappel 1h avant';
        return 'Rappel WhatsApp';
    }

    /**
     * Vérifie tous les rendez-vous confirmés et déclenche les rappels WhatsApp dus :
     * - 24h avant le rendez-vous
     * - Le matin du rendez-vous (à partir de 07h30)
     * - 1h avant le rendez-vous
     */
    function processDueReminders(db, referenceDate) {
        const now = referenceDate ? new Date(referenceDate) : new Date();
        const todayYMD = global.BenchekrounSeed.formatYMD(now);
        const triggered = [];

        if (!db || !Array.isArray(db.appointments)) return triggered;

        db.appointments.forEach((apt) => {
            if (apt.status !== 'confirmed') return;
            const patient = db.users.find((u) => u.id === apt.clientId);
            if (!patient || patient.status !== 'active' || !patient.whatsapp) return;

            const service = db.services.find((s) => s.id === apt.serviceId);
            const aptDt = parseAppointmentDateTime(apt.date, apt.time);
            const diffHours = (aptDt.getTime() - now.getTime()) / (1000 * 60 * 60);

            if (!apt.reminders) {
                apt.reminders = { h24: false, morning: false, h1: false };
            }

            const dueTypes = [];

            // 1. 24h avant (fenêtre <= 24h et > 1.2h avant le RDV)
            if (!apt.reminders.h24 && diffHours <= 24.05 && diffHours > 1.2) {
                dueTypes.push('h24');
                apt.reminders.h24 = true;
            }

            // 2. Le jour du rendez-vous matin (à partir de 07h00 le jour J tant que le RDV n'est pas passé)
            const isSameDay = todayYMD === apt.date;
            if (!apt.reminders.morning && isSameDay && now.getHours() >= 7 && diffHours > 0.15) {
                dueTypes.push('morning');
                apt.reminders.morning = true;
            }

            // 3. 1h avant le rendez-vous (fenêtre <= 1h5m et > -0.1h)
            if (!apt.reminders.h1 && diffHours <= 1.08 && diffHours > -0.1) {
                dueTypes.push('h1');
                apt.reminders.h1 = true;
            }

            dueTypes.forEach((type) => {
                const message = buildReminderMessage(type, patient, apt, service);
                const logEntry = {
                    id: `wa-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                    appointmentId: apt.id,
                    clientId: patient.id,
                    clientName: `${patient.prenom} ${patient.nom}`,
                    whatsapp: patient.whatsapp,
                    type,
                    typeLabel: getReminderLabel(type),
                    message,
                    channel: db.settings && db.settings.whatsappMode === 'cloud_api'
                        ? 'WhatsApp Cloud API'
                        : 'Automatique (WhatsApp)',
                    status: 'Envoyé',
                    sentAt: now.toISOString().slice(0, 19)
                };
                db.whatsappLogs.unshift(logEntry);
                triggered.push(logEntry);
            });
        });

        return triggered;
    }

    /**
     * Retourne la planification des 3 rappels pour tous les RDV confirmés à venir
     */
    function getScheduledQueue(db) {
        if (!db || !Array.isArray(db.appointments)) return [];
        const items = [];
        db.appointments
            .filter((a) => a.status === 'confirmed')
            .forEach((apt) => {
                const patient = db.users.find((u) => u.id === apt.clientId);
                const service = db.services.find((s) => s.id === apt.serviceId);
                if (!patient) return;

                const aptDt = parseAppointmentDateTime(apt.date, apt.time);
                const h24Dt = new Date(aptDt.getTime() - 24 * 60 * 60 * 1000);
                const morningDt = parseAppointmentDateTime(apt.date, '08:00');
                const h1Dt = new Date(aptDt.getTime() - 60 * 60 * 1000);
                const rem = apt.reminders || { h24: false, morning: false, h1: false };

                items.push({
                    appointmentId: apt.id,
                    clientName: `${patient.prenom} ${patient.nom}`,
                    whatsapp: patient.whatsapp,
                    serviceName: service ? service.name : 'Consultation',
                    aptDate: apt.date,
                    aptTime: apt.time,
                    stages: [
                        { type: 'h24', label: '24h avant', plannedAt: h24Dt, sent: !!rem.h24 },
                        { type: 'morning', label: 'Jour J matin', plannedAt: morningDt, sent: !!rem.morning },
                        { type: 'h1', label: '1h avant', plannedAt: h1Dt, sent: !!rem.h1 }
                    ]
                });
            });

        return items.sort((a, b) => `${a.aptDate} ${a.aptTime}`.localeCompare(`${b.aptDate} ${b.aptTime}`));
    }

    function sendManualWhatsApp(db, appointmentId, type) {
        const apt = db.appointments.find((a) => a.id === appointmentId);
        if (!apt) return null;
        const patient = db.users.find((u) => u.id === apt.clientId);
        const service = db.services.find((s) => s.id === apt.serviceId);
        if (!patient) return null;

        if (!apt.reminders) apt.reminders = { h24: false, morning: false, h1: false };
        if (type === 'h24' || type === 'morning' || type === 'h1') {
            apt.reminders[type] = true;
        }

        const now = new Date();
        const entry = {
            id: `wa-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            appointmentId: apt.id,
            clientId: patient.id,
            clientName: `${patient.prenom} ${patient.nom}`,
            whatsapp: patient.whatsapp,
            type,
            typeLabel: getReminderLabel(type),
            message: buildReminderMessage(type, patient, apt, service),
            channel: 'Envoi manuel (Tableau de bord)',
            status: 'Envoyé',
            sentAt: now.toISOString().slice(0, 19)
        };
        db.whatsappLogs.unshift(entry);
        return entry;
    }

    function getWhatsAppDeepLink(phone, text) {
        const digits = cleanPhoneForWa(phone);
        return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
    }

    global.BenchekrounWhatsApp = {
        processDueReminders,
        getScheduledQueue,
        sendManualWhatsApp,
        getWhatsAppDeepLink,
        buildReminderMessage
    };
})(window);
