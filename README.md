# SIT Sandbox

SIT Sandbox is being migrated from an Expo/React Native application to a Laravel web application. The active web entry point is Laravel, with server-rendered Blade templates.

## Current starting point

- Laravel 13 application structure and SQLite development database
- Responsive Blade layout and public-board landing page
- Existing React Native screens and Firebase configuration retained as migration references

Authentication, Firebase integration, posts, voting, comments, and moderation are not wired into the Laravel app yet.

## Requirements

- PHP 8.3 or later
- Composer
- Node.js 20.19 or later and npm (for compiling the stylesheet)

## Run locally (Windows PowerShell)

```powershell
composer install
Copy-Item .env.example .env
php artisan key:generate
php artisan migrate
npm.cmd install
npm.cmd run dev
```

In another terminal, start Laravel:

```powershell
php artisan serve
```

Open the URL printed by `php artisan serve` (normally `http://127.0.0.1:8000`).

## Project structure

- `app/`, `bootstrap/`, `config/`, `database/`, and `routes/` — Laravel application
- `resources/views/` — Blade layout and pages
- `resources/css/` — web stylesheet compiled by Vite
- `screens/`, `components/`, `App.js`, and `config/firebase.js` — retained React Native source for the staged migration

The supplied requirements describe the intended forum features. They will be implemented incrementally after the Blade foundation.
