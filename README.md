# OneCal

![Electron](https://img.shields.io/badge/Electron-35-47848F?logo=electron&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)

A clean, modern desktop calendar inspired by **One UI 8** (Galaxy Tab landscape layout), built with **Electron + React + TypeScript + Tailwind CSS**.

> **Disclaimer:** OneCal is an unofficial, fan-made open-source project inspired by the One UI 8 design language. It is not affiliated with, endorsed by, or connected to Samsung Electronics.

## Download (Windows)
No Node.js or terminal required — grab the latest `.exe` from [**GitHub Releases**](https://github.com/khandsgn/OneCal/releases/latest):
- **`OneCal-Setup-1.0.0.exe`** — Standard Windows installer with Start Menu & Desktop shortcuts
- **`OneCal-Portable-1.0.0.exe`** — Run directly without installing

> **Windows SmartScreen note:** Because this is a free, unsigned open-source build, Windows may show *"Windows protected your PC"* on first launch. Click **More info → Run anyway** (or build from source below).

## Features
- **One UI 8 Glassmorphic Design**
  - Floating translucent pill toolbars (`backdrop-blur-xl`) with subtle specular borders
  - Soft radial-lit **Dark & Light modes** (manual toggle or match system theme)
  - Dynamic Windows title bar overlay and customizable accent colors
- **Galaxy Tab Split-View Layout**
  - **Resizable right-side Agenda pane** (drag the pill handle between the Month grid and Agenda list; double-click to reset)
  - Collapsible left drawer with Year / Month / Week / Day / List view switchers and circular calendar checkboxes
- **Rich Calendar Features**
  - **5 Views:** Year, Month, Week, Day, and List/Agenda
  - **Full-day soft shading** toggle (*Settings → Display → Highlight short events*)
  - **Stickers & Emojis** on events and reminders
  - **D-Day Countdowns** (`D-6`, `D-Day`, `D+2`) in both the calendar and sidebar
  - **Integrated Reminders** with inline checkable completion
  - **Recurrence** (Daily, Weekly, Monthly, Yearly), color overrides, locations, URLs, and notes
- **Desktop Integration**
  - **Native Windows Notifications** for upcoming events
  - **System Tray** support for background sync and alerts
  - **Keyboard Shortcuts** for fast navigation
- **Privacy-First Local Storage & Live Sync**
  - All data and credentials stay **locally on your machine**
  - **Google Calendar OAuth 2.0** (two-way sync via loopback browser login)
  - **CalDAV** (two-way sync for Google, iCloud, Fastmail, Nextcloud, or custom servers)
  - **Live ICS Subscription Feeds** (auto-refreshing read-only URLs)
  - **`.ics` Import / Export**

## Syncing With Your Phone
Samsung Cloud does not expose a public third-party Calendar or CalDAV API. To keep your phone and laptop synced automatically:
1. Export any existing local phone events as `.ics` and import them via **Settings → Backup & .ics → Import .ics file**.
2. Add your **Google** (or **CalDAV**) account inside your phone's calendar app and set it as the default calendar.
3. Open **OneCal → Settings → Device Sync** and connect that same account.

## Build From Source

### Prerequisites
- [Node.js](https://nodejs.org/) 18+

### Install & Run
```bash
git clone https://github.com/khandsgn/OneCal.git
cd OneCal
npm install
npm start
```

### Development (Hot Reload)
```bash
npm run app:dev
```

### Build Windows `.exe` (Installer + Portable)
```bash
npm run dist:win
```
The compiled `.exe` files are output to `release/` (`OneCal-Setup-1.0.0.exe` and `OneCal-Portable-1.0.0.exe`).

> **Windows PowerShell tip:** If launching from an IDE terminal that sets `ELECTRON_RUN_AS_NODE=1`, clear it first:
> ```powershell
> Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
> npm start
> ```

## Keyboard Shortcuts
| Key | Action |
|---|---|
| `N` | New event |
| `T` | Jump to today |
| `Ctrl + F` | Search events |
| `←` / `→` | Previous / next period |
| `1` – `5` | Switch Year / Month / Week / Day / List view |
| `Esc` | Close active modal |

## Tech Stack
- **Desktop:** Electron 35 + electron-builder
- **Frontend:** React 19, TypeScript, Tailwind CSS 3, Vite 6
- **Dates & Icons:** `date-fns`, `lucide-react`
- **Sync:** Native `fetch` (Google Calendar REST API v3, RFC 4791 CalDAV, RFC 5545 iCalendar)

## Author
Made by [**khandsgn.uz**](https://khandsgn.uz) ([@khandsgn](https://github.com/khandsgn)).

## License
Released under the [MIT License](./LICENSE).
