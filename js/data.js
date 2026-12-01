// Données initiales et configuration du Cabinet Dentaire Benchekroun
(function (global) {
    function formatYMD(date) {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    function addDays(base, days) {
        const d = new Date(base);
        d.setDate(d.getDate() + days);
        return d;
    }

    // Prochain jour ouvrable (hors dimanche)
    function nextWorkingDay(base, offsetDays) {
        let d = addDays(base, offsetDays);
        while (d.getDay() === 0) {
            d = addDays(d, 1);
        }
        return d;
    }

    function createSeedData() {
        const now = new Date();
        const todayStr = formatYMD(now);
        const tomorrow = addDays(now, 1);
        const tomorrowStr = formatYMD(tomorrow);
        const day2Str = formatYMD(nextWorkingDay(now, 2));
        const day3Str = formatYMD(nextWorkingDay(now, 3));
        const past1Str = formatYMD(addDays(now, -18));
        const past2Str = formatYMD(addDays(now, -5));

        const services = [
            {
                id: 'srv-consult',
                name: 'Consultation & Bilan dentaire',
                category: 'Diagnostic',
                duration: 30,
                price: 200,
                description: 'Examen clinique complet, bilan bucco-dentaire et plan de traitement personnalisé.',
                icon: 'stethoscope'
            },
            {
                id: 'srv-detartrage',
                name: 'Détartrage & Prophylaxie',
                category: 'Prévention',
                duration: 45,
                price: 350,
                description: 'Élimination du tartre par ultrasons, polissage et conseils d’hygiène bucco-dentaire.',
                icon: 'sparkles'
            },
            {
                id: 'srv-carie',
                name: 'Soin des caries & Obturation',
                category: 'Soins conservateurs',
                duration: 45,
                price: 450,
                description: 'Traitement conservateur de la carie et reconstitution esthétique en composite.',
                icon: 'shield'
            },
            {
                id: 'srv-blanchiment',
                name: 'Blanchiment dentaire LED',
                category: 'Esthétique',
                duration: 60,
                price: 1800,
                description: 'Éclaircissement dentaire au fauteuil sous contrôle médical pour un sourire lumineux.',
                icon: 'sun'
            },
            {
                id: 'srv-ortho',
                name: 'Orthodontie & Alignement',
                category: 'Orthodontie',
                duration: 45,
                price: 600,
                description: 'Bilan orthodontique, empreinte numérique et suivi d’aligneurs ou bagues.',
                icon: 'smile'
            },
            {
                id: 'srv-extraction',
                name: 'Extraction dentaire',
                category: 'Chirurgie',
                duration: 45,
                price: 500,
                description: 'Extraction simple ou complexe sous anesthésie locale avec protocole indolore.',
                icon: 'activity'
            },
            {
                id: 'srv-implant',
                name: 'Implantologie & Prothèse',
                category: 'Prothèse',
                duration: 60,
                price: 1200,
                description: 'Consultation pré-implantaire, prise d’empreinte et acompte de planification prothétique.',
                icon: 'layers'
            },
            {
                id: 'srv-urgence',
                name: 'Urgence dentaire',
                category: 'Urgence',
                duration: 30,
                price: 300,
                description: 'Prise en charge rapide des douleurs aiguës, abcès, fracture ou couronne descellée.',
                icon: 'alert'
            }
        ];

        const users = [
            {
                id: 'usr-admin-1',
                role: 'admin',
                nom: 'BENCHEKROUN',
                prenom: 'Dr. Karim',
                dateNaissance: '1980-03-12',
                telOfficiel: '+212 5 22 48 10 00',
                whatsapp: '+212 6 61 00 10 00',
                email: 'admin@benchekroun.ma',
                password: 'Admin123!',
                status: 'active',
                createdAt: '2026-01-10T09:00:00'
            },
            {
                id: 'usr-gest-1',
                role: 'gestionnaire',
                nom: 'IDRISSI',
                prenom: 'Salma',
                dateNaissance: '1992-07-19',
                telOfficiel: '+212 6 61 45 20 11',
                whatsapp: '+212 6 61 45 20 11',
                email: 'gestion@benchekroun.ma',
                password: 'Gestion123!',
                status: 'active',
                createdAt: '2026-01-15T10:00:00'
            },
            {
                id: 'usr-gest-2',
                role: 'gestionnaire',
                nom: 'TAZI',
                prenom: 'Youssef',
                dateNaissance: '1990-11-28',
                telOfficiel: '+212 6 63 88 12 40',
                whatsapp: '+212 6 63 88 12 40',
                email: 'youssef@benchekroun.ma',
                password: 'Gestion123!',
                status: 'active',
                createdAt: '2026-02-01T10:30:00'
            },
            {
                id: 'usr-cli-1',
                role: 'client',
                nom: 'EL AMRANI',
                prenom: 'Sara',
                dateNaissance: '1994-05-14',
                telOfficiel: '+212 6 61 23 45 67',
                whatsapp: '+212 6 61 23 45 67',
                email: 'sara.amrani@email.ma',
                password: 'Client123!',
                status: 'active',
                createdAt: '2026-03-04T14:20:00'
            },
            {
                id: 'usr-cli-2',
                role: 'client',
                nom: 'BENNANI',
                prenom: 'Mehdi',
                dateNaissance: '1988-11-03',
                telOfficiel: '+212 6 62 98 76 54',
                whatsapp: '+212 6 62 98 76 54',
                email: 'mehdi.bennani@email.ma',
                password: 'Client123!',
                status: 'active',
                createdAt: '2026-03-11T11:10:00'
            },
            {
                id: 'usr-cli-3',
                role: 'client',
                nom: 'CHRAIBI',
                prenom: 'Nadia',
                dateNaissance: '1999-02-22',
                telOfficiel: '+212 6 70 11 22 33',
                whatsapp: '+212 7 00 44 55 66',
                email: 'nadia.chraibi@email.ma',
                password: 'Client123!',
                status: 'active',
                createdAt: '2026-04-02T16:05:00'
            }
        ];

        const appointments = [
            {
                id: 'rdv-1001',
                clientId: 'usr-cli-1',
                serviceId: 'srv-consult',
                date: past1Str,
                time: '10:00',
                notes: 'Sensibilité au froid côté droit.',
                amount: 200,
                paymentStatus: 'paid',
                paymentMethod: 'Carte Bancaire (CMI)',
                paymentRef: 'TXN-BCK-849201',
                paidAt: `${past1Str}T09:42:00`,
                status: 'completed',
                confirmedBy: 'usr-gest-1',
                confirmedByName: 'Salma IDRISSI',
                confirmedAt: `${past1Str}T10:40:00`,
                operationNote: 'Bilan complet réalisé. Détartrage recommandé + soin molaire 46.',
                reminders: { h24: true, morning: true, h1: true },
                createdAt: `${past1Str}T09:40:00`
            },
            {
                id: 'rdv-1002',
                clientId: 'usr-cli-1',
                serviceId: 'srv-detartrage',
                date: past2Str,
                time: '15:00',
                notes: 'Suite au bilan dentaire.',
                amount: 350,
                paymentStatus: 'paid',
                paymentMethod: 'Carte Bancaire (Visa)',
                paymentRef: 'TXN-BCK-910442',
                paidAt: `${past2Str}T11:15:00`,
                status: 'completed',
                confirmedBy: 'usr-gest-1',
                confirmedByName: 'Salma IDRISSI',
                confirmedAt: `${past2Str}T15:50:00`,
                operationNote: 'Détartrage ultrasonique complet et polissage fluoré effectués sans incident.',
                reminders: { h24: true, morning: true, h1: true },
                createdAt: `${past2Str}T11:12:00`
            },
            {
                id: 'rdv-1003',
                clientId: 'usr-cli-2',
                serviceId: 'srv-carie',
                date: todayStr,
                time: '16:30',
                notes: 'Douleur légère à la mastication.',
                amount: 450,
                paymentStatus: 'paid',
                paymentMethod: 'Carte Bancaire (Mastercard)',
                paymentRef: 'TXN-BCK-993104',
                paidAt: `${past2Str}T18:20:00`,
                status: 'confirmed',
                confirmedBy: null,
                confirmedByName: null,
                confirmedAt: null,
                operationNote: '',
                reminders: { h24: true, morning: true, h1: false },
                createdAt: `${past2Str}T18:18:00`
            },
            {
                id: 'rdv-1004',
                clientId: 'usr-cli-1',
                serviceId: 'srv-blanchiment',
                date: tomorrowStr,
                time: '11:00',
                notes: 'Première séance d’éclaircissement LED.',
                amount: 1800,
                paymentStatus: 'paid',
                paymentMethod: 'Carte Bancaire (CMI)',
                paymentRef: 'TXN-BCK-998120',
                paidAt: `${todayStr}T09:15:00`,
                status: 'confirmed',
                confirmedBy: null,
                confirmedByName: null,
                confirmedAt: null,
                operationNote: '',
                reminders: { h24: false, morning: false, h1: false },
                createdAt: `${todayStr}T09:12:00`
            },
            {
                id: 'rdv-1005',
                clientId: 'usr-cli-3',
                serviceId: 'srv-ortho',
                date: day2Str,
                time: '10:30',
                notes: 'Devis pour aligneurs transparents.',
                amount: 600,
                paymentStatus: 'paid',
                paymentMethod: 'Carte Bancaire (CMI)',
                paymentRef: 'TXN-BCK-998415',
                paidAt: `${todayStr}T10:02:00`,
                status: 'confirmed',
                confirmedBy: null,
                confirmedByName: null,
                confirmedAt: null,
                operationNote: '',
                reminders: { h24: false, morning: false, h1: false },
                createdAt: `${todayStr}T10:00:00`
            },
            {
                id: 'rdv-1006',
                clientId: 'usr-cli-2',
                serviceId: 'srv-consult',
                date: day3Str,
                time: '09:30',
                notes: 'Contrôle post-soin.',
                amount: 200,
                paymentStatus: 'paid',
                paymentMethod: 'Carte Bancaire (Visa)',
                paymentRef: 'TXN-BCK-998602',
                paidAt: `${todayStr}T11:30:00`,
                status: 'confirmed',
                confirmedBy: null,
                confirmedByName: null,
                confirmedAt: null,
                operationNote: '',
                reminders: { h24: false, morning: false, h1: false },
                createdAt: `${todayStr}T11:28:00`
            }
        ];

        // Portefeuille & Historique (opérations confirmées par un gestionnaire après consultation)
        const portfolio = [
            {
                id: 'op-5001',
                appointmentId: 'rdv-1001',
                clientId: 'usr-cli-1',
                serviceId: 'srv-consult',
                serviceName: 'Consultation & Bilan dentaire',
                date: past1Str,
                time: '10:00',
                amount: 200,
                paymentRef: 'TXN-BCK-849201',
                practitioner: 'Dr. Karim BENCHEKROUN',
                confirmedBy: 'usr-gest-1',
                confirmedByName: 'Salma IDRISSI',
                confirmedAt: `${past1Str}T10:40:00`,
                clinicalNote: 'Bilan complet réalisé. Détartrage recommandé + soin molaire 46.',
                toothZone: 'Général / Molaire 46'
            },
            {
                id: 'op-5002',
                appointmentId: 'rdv-1002',
                clientId: 'usr-cli-1',
                serviceId: 'srv-detartrage',
                serviceName: 'Détartrage & Prophylaxie',
                date: past2Str,
                time: '15:00',
                amount: 350,
                paymentRef: 'TXN-BCK-910442',
                practitioner: 'Dr. Karim BENCHEKROUN',
                confirmedBy: 'usr-gest-1',
                confirmedByName: 'Salma IDRISSI',
                confirmedAt: `${past2Str}T15:50:00`,
                clinicalNote: 'Détartrage ultrasonique complet et polissage fluoré effectués sans incident.',
                toothZone: 'Arcades supérieure & inférieure'
            }
        ];

        const whatsappLogs = [
            {
                id: 'wa-seed-1',
                appointmentId: 'rdv-1003',
                clientId: 'usr-cli-2',
                clientName: 'Mehdi BENNANI',
                whatsapp: '+212 6 62 98 76 54',
                type: 'h24',
                typeLabel: 'Rappel 24h avant',
                message: `Bonjour Mehdi BENNANI, rappel du Cabinet Dentaire Benchekroun : vous avez rendez-vous demain le ${todayStr} à 16:30 pour "Soin des caries & Obturation".`,
                channel: 'Automatique (WhatsApp)',
                status: 'Envoyé',
                sentAt: `${formatYMD(addDays(now, -1))}T16:30:00`
            },
            {
                id: 'wa-seed-2',
                appointmentId: 'rdv-1003',
                clientId: 'usr-cli-2',
                clientName: 'Mehdi BENNANI',
                whatsapp: '+212 6 62 98 76 54',
                type: 'morning',
                typeLabel: 'Rappel Matin du RDV',
                message: `Bonjour Mehdi BENNANI, le Cabinet Benchekroun vous rappelle votre rendez-vous aujourd'hui à 16:30 (Soin des caries & Obturation). À tout à l'heure !`,
                channel: 'Automatique (WhatsApp)',
                status: 'Envoyé',
                sentAt: `${todayStr}T08:00:00`
            }
        ];

        const settings = {
            cabinetName: 'Cabinet Benchekroun - Dentiste',
            address: 'Boulevard d’Anfa, Résidence Les Jasmins, Casablanca',
            phone: '+212 5 22 48 10 00',
            whatsappCabinet: '+212 6 61 00 10 00',
            email: 'contact@benchekroun.ma',
            morningStart: '09:00',
            morningEnd: '13:00',
            afternoonStart: '14:30',
            afternoonEnd: '19:00',
            saturdayEnd: '14:00',
            slotStepMinutes: 30,
            whatsappMode: 'simulation', // 'simulation' | 'cloud_api'
            whatsappApiToken: '',
            whatsappPhoneNumberId: ''
        };

        const contactMessages = [
            {
                id: 'msg-seed-1',
                fullName: 'Karima FASSI',
                phone: '+212 6 65 14 22 90',
                email: 'karima.fassi@email.ma',
                subject: 'Demande de renseignement - Détartrage',
                message: 'Bonjour, est-ce que le cabinet est ouvert samedi matin pour un détartrage ?',
                status: 'new',
                createdAt: `${todayStr}T10:15:00`
            }
        ];

        const unavailableDateStr = formatYMD(nextWorkingDay(now, 7));
        const unavailableDays = [
            {
                id: 'unavail-seed-1',
                date: unavailableDateStr,
                reason: 'Congrès d’implantologie — Docteur absent',
                createdByName: 'Salma IDRISSI',
                createdAt: `${todayStr}T09:00:00`
            }
        ];

        const reviews = [
            {
                id: 'rev-seed-1',
                appointmentId: 'rdv-1001',
                clientId: 'usr-cli-1',
                clientName: 'Sara EL AMRANI',
                serviceId: 'srv-consult',
                serviceName: 'Consultation & Bilan dentaire',
                date: past1Str,
                ratings: {
                    behavior: 5,
                    careQuality: 5,
                    hygiene: 5,
                    location: 4,
                    accessibility: 4,
                    equipment: 5
                },
                overall: 4.7,
                liked: 'Accueil très chaleureux de toute l’équipe, stérilisation irréprochable, matériel moderne et explications très claires du Dr. Benchekroun.',
                disliked: 'Stationnement parfois un peu dense sur le boulevard en fin d’après-midi.',
                createdAt: `${past1Str}T14:20:00`
            },
            {
                id: 'rev-seed-2',
                appointmentId: 'rdv-ext-seed',
                clientId: 'usr-cli-2',
                clientName: 'Mehdi BENNANI',
                serviceId: 'srv-detartrage',
                serviceName: 'Détartrage & Prophylaxie',
                date: past2Str,
                ratings: {
                    behavior: 5,
                    careQuality: 5,
                    hygiene: 5,
                    location: 5,
                    accessibility: 5,
                    equipment: 4
                },
                overall: 4.8,
                liked: 'Ponctualité parfaite, cabinet très propre, prise en charge sans douleur et rappels WhatsApp très pratiques.',
                disliked: 'Rien à signaler, expérience excellente.',
                createdAt: `${past2Str}T18:10:00`
            }
        ];

        return {
            initialized: true,
            version: 1,
            services,
            users,
            appointments,
            portfolio,
            whatsappLogs,
            contactMessages,
            unavailableDays,
            reviews,
            settings
        };
    }

    global.BenchekrounSeed = {
        createSeedData,
        formatYMD,
        addDays
    };
})(window);
