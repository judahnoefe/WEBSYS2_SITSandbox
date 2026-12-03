# SIT Sandbox

**Theme:** Department bulletin board (proposed theme)
**Built with:** Laravel 13, Blade, SQLite, Tailwind CSS 4

SIT Sandbox is a public forum for the University of Baguio School of Information Technology.
Students and educators sign up with their university email, post questions and feedback,
comment, and vote posts up or down. Students can post anonymously. Educators and admins
can pin announcements to the top of the board. Admins approve student posts, handle
reports, and suspend or ban accounts.

It is a Laravel web version of the original React Native and Firebase mobile app.

![Public board](docs/screenshots/01-public-board.png)

## Database

![Entity relationship diagram](docs/erd.png)

| Type | Relationship | Details |
|---|---|---|
| One-to-many | `programs` → `users` | `users.program_id`, **restrictOnDelete**: a program with members cannot be deleted |
| One-to-many | `users` → `posts` | `posts.user_id`, **cascadeOnDelete** |
| One-to-many | `posts` → `comments` | `comments.post_id`, **cascadeOnDelete** |
| One-to-many | `posts` → `reports` | `reports.post_id`, **cascadeOnDelete** |
| One-to-many | `users` → `admin_actions` | `admin_actions.admin_id`, **nullOnDelete**: the audit log is kept if an admin account is removed |
| Many-to-many | `users` ↔ `posts` through **`votes`** | Pivot column `type` (upvote / downvote); unique `(post_id, user_id)` so one vote per user per post |
| Many-to-many | `posts` ↔ `tags` through **`post_tag`** | Pivot columns `added_by` (who tagged it) and timestamps (when); unique `(post_id, tag_id)` |
| Has-many-through | `programs` → `users` → `posts` | `Program::posts()`, used on the program page (`/programs/{id}`) |

Other details:

- Posts are **soft-deleted**, so moderated content is kept for the audit trail.
- `notifications` is Laravel's standard database-notifications table.
- Accessors and mutators:
  - `User::full_name` and `User::role_label` are accessors.
  - `User::email` is a mutator that lowercases the address.
  - `Post::author_name` is an accessor that shows "Anonymous" for anonymous posts.
  - `Post::net_votes` is an accessor.
  - `Post::title` is a mutator that collapses extra spaces.

## Features by type of user

| | Guest | Logged-in user | Owner of a post or comment | Educator | Admin |
|---|---|---|---|---|---|
| Browse the board, search, filter by tag, sort by newest or top | ✅ | ✅ | ✅ | ✅ | ✅ |
| Read posts and comments, program pages, public profiles | ✅ | ✅ | ✅ | ✅ | ✅ |
| Register, log in, reset a forgotten password | ✅ | | | | |
| Create posts, comment, vote, report (needs a verified email) | | ✅ | ✅ | ✅ | ✅ |
| Post anonymously | | Students only | | | |
| Edit or delete the post | | | ✅ | | ✅ (any post) |
| Edit the comment | | | ✅ | | |
| Delete the comment | | | ✅ | | ✅ (any comment) |
| Change the post's tags (pivot `sync`) | | | ✅ | | ✅ |
| Pin a post as an announcement (everyone is notified) | | | | ✅ | ✅ |
| Profile page, edit profile, notifications | | ✅ | | ✅ | ✅ |
| Approve student posts | | | | | ✅ |
| Handle reports (dismiss or remove the post) | | | | | ✅ |
| Suspend, ban and reinstate users | | | | | ✅ |
| Manage lookup records (programs, tags) | | | | | ✅ |
| See the author of an anonymous post | | | | | ✅ |
| See the moderation audit log | | | | | ✅ |

### Rules enforced on the server

- **Registration:**
  - Only `@s.ubaguio.edu` (student) and `@e.ubaguio.edu` (educator) emails are accepted, using the custom rule `App\Rules\InstitutionalEmail`.
  - The role always comes from the email domain, never from the form.
- **Post ownership:**
  - The author always comes from `$request->user()`.
  - Only the owner or an admin can edit or delete; anyone else gets 403.
  - These checks are in the controllers.
- **Approval:** student posts stay pending until an admin approves them. Until then, only the author and admins can open them.
- **Votes and reports:**
  - You can't vote on your own post.
  - You can report a post only once.
  - A reported post stays visible until an admin acts on it.
- **Middleware:**
  - `admin` (`EnsureUserIsAdmin`) protects the admin area.
  - `EnsureAccountIsActive` signs out a user who gets suspended or banned while logged in.
  - Laravel's `verified` middleware blocks posting until the email is verified.
- **Rate limits:** login allows 5 failed attempts per minute. Password-reset and verification emails are throttled too.

## Setup

Requirements: PHP 8.3+, Composer, Node.js 20.19+ and npm.

```bash
composer install
npm install
cp .env.example .env          # Windows PowerShell: Copy-Item .env.example .env
php artisan key:generate
php artisan migrate:fresh --seed
npm run build
composer run dev
```

Open <http://localhost:8000>. The database is SQLite (`database/database.sqlite`). If the file
doesn't exist yet, `migrate` will offer to create it.

**Emails:** `MAIL_MAILER=log` writes verification and password-reset emails to
`storage/logs/laravel.log` instead of sending them. In local development, the
"Verify your email" page also shows the verification link directly.

**Query count:** with `APP_DEBUG=true`, the footer of every page shows how many database
queries it ran. `Model::preventLazyLoading()` is on outside production, so any N+1 query
throws an error.

## Demo accounts

All demo accounts use the password **`Password1!`**.

| Role | Email |
|---|---|
| Admin | `admin@e.ubaguio.edu` |
| Educator | `educator@e.ubaguio.edu` |
| Student | `student@s.ubaguio.edu` |

The seeder also creates the following:

- 5 programs.
- 12 more users. One of them is suspended.
- 16 posts. Some are pending, anonymous, or pinned.
- 18 tags.
- Comments and votes.
- 10 reports: 3 open on a spam post, 7 already dismissed.
- Notifications and audit-log entries.

## Screenshots

| | |
|---|---|
| **Post with tags (pivot data: when and by whom)**<br>![Post details](docs/screenshots/02-post-tags-pivot.png) | **Program page (has-many-through)**<br>![Program page](docs/screenshots/03-program-has-many-through.png) |
| **Create post (tags, pin as announcement)**<br>![Create post](docs/screenshots/04-create-post-form.png) | **Admin dashboard**<br>![Admin dashboard](docs/screenshots/05-admin-dashboard.png) |
| **Reports**<br>![Reports](docs/screenshots/06-admin-reports.png) | **Manage a user**<br>![User detail](docs/screenshots/07-admin-user-detail.png) |
| **Profile**<br>![Profile](docs/screenshots/08-profile.png) | **Notifications**<br>![Notifications](docs/screenshots/09-notifications.png) |
| **Phone width: board**<br>![Mobile board](docs/screenshots/11-mobile-board.png) | **Phone width: post**<br>![Mobile post](docs/screenshots/12-mobile-post.png) |

## CSS

**Tailwind CSS 4**, through the `@tailwindcss/vite` plugin that ships with new Laravel
projects. A few shared component classes (`.btn`, `.card`, `.form-input`, `.form-error`) are
defined with `@apply` in `resources/css/app.css`. Every page is laid out for phone widths
as well as desktop.

## Tests

The feature tests are in `tests/Feature/`. The completed test log is in [docs/test-log.md](docs/test-log.md).

```bash
php artisan test
```

## Project map

| Area | Location |
|---|---|
| Routes, grouped by `guest`, `auth`, `auth` + `verified` and `auth` + `admin` | `routes/web.php` |
| Controllers (admin area in `Admin/`) | `app/Http/Controllers` |
| Form Requests | `app/Http/Requests` |
| Custom rules: `InstitutionalEmail`, `TagList` | `app/Rules` |
| Middleware: `EnsureUserIsAdmin` (alias `admin`), `EnsureAccountIsActive` | `app/Http/Middleware` |
| Gates for `@can` in views (`admin`, `manage-post`, `delete-comment`) and the view composer for the unread-notification count | `app/Providers/AppServiceProvider.php` |
| Shared layout (`<x-layout>`) and components (`<x-post-card>`, `<x-vote-buttons>`, …) | `resources/views/components` |
| Form partials shared by create and edit | `resources/views/posts/_form.blade.php`, `resources/views/programs/_form.blade.php` |
