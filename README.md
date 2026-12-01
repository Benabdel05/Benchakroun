# benchekroun — Plateforme de Réservation Cabinet Dentaire Benchekroun

Plateforme web complète dédiée à la prise de rendez-vous en ligne, au paiement, aux rappels WhatsApp automatisés et au suivi du portefeuille patient pour le **Cabinet Dentaire Benchekroun**.

## Fonctionnalités principales

- **Consultation des horaires libres** : affichage en temps réel des créneaux disponibles, réservés ou passés selon la nature du soin et sa durée.
- **Inscription obligatoire avant réservation** : collecte de **NOM, Prénom, Date de naissance, N° de téléphone officiel, N° WhatsApp**, e-mail et mot de passe.
- **Réservation & Paiement en ligne** : sélection de la nature du rendez-vous (Consultation, Détartrage, Carie, Blanchiment, Orthodontie, Extraction, Implantologie, Urgence), choix du créneau, règlement en ligne et reçu imprimable.
- **Rappels WhatsApp automatiques** (3 étapes par rendez-vous) :
  1. **24h avant** le rendez-vous
  2. **Le matin du rendez-vous** (à partir de 07h00 / 08h00)
  3. **1h avant** le rendez-vous
- **Confirmation post-consultation & Portefeuille patient** : après le passage du client, le **Gestionnaire** (ou l'**Admin**) confirme l'opération avec le compte-rendu clinique ; l'opération s'ajoute automatiquement au **Portefeuille & Historique** du client.
- **Gestion des utilisateurs (Admin & Gestionnaire)** : Ajouter, Modifier, Désactiver/Activer et Supprimer les utilisateurs.

## Comptes de démonstration

| Rôle | E-mail | Mot de passe |
|---|---|---|
| **Admin (1)** | `admin@benchekroun.ma` | `Admin123!` |
| **Gestionnaire 1** | `gestion@benchekroun.ma` | `Gestion123!` |
| **Gestionnaire 2** | `youssef@benchekroun.ma` | `Gestion123!` |
| **Client** | `sara.amrani@email.ma` | `Client123!` |

## Lancement sous Windows

Double-cliquez sur `Lancer-Benchekroun.bat` ou exécutez dans PowerShell :

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Start-Server.ps1
```

Le serveur démarre sur `http://localhost:8090/` avec persistance locale dans `data/db.json` et vérification automatique des rappels WhatsApp toutes les 30 secondes.
