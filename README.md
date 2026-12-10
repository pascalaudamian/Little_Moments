# STORYNORA
### Your Family. Your Stories. Forever.

**Every family has a story worth keeping.**

STORYNORA is a private, premium digital platform for creating, collecting, organizing and sharing meaningful family memories.

From a baby's first year and Advent calendars to weddings, birthdays, anniversaries and family photo collections, STORYNORA transforms special moments into beautiful digital experiences that families can revisit and preserve over time.

---

## Table of Contents

- [Overview](#overview)
- [Core Experiences](#core-experiences)
- [Memory Wall Themes](#memory-wall-themes)
- [Interactive Design & Experience](#interactive-design--experience)
- [Accounts & Collaboration](#accounts--collaboration)
- [Media Management](#media-management)
- [Privacy & Security](#privacy--security)
- [Technology Stack](#technology-stack)
- [Architecture](#architecture)
- [Local Development](#local-development)
- [Environment Configuration](#environment-configuration)
- [Database & Migrations](#database--migrations)
- [Storage Architecture](#storage-architecture)
- [Testing & Verification](#testing--verification)
- [Deployment Strategy](#deployment-strategy)
- [Project Roadmap](#project-roadmap)

---

## Overview

STORYNORA is designed as a multi-user digital family memories platform.

Each registered user has a personal workspace where they can create multiple memory experiences, manage collaborators, upload photographs and multimedia content, and control how individual memories are shared.

The platform combines:

- Elegant, customizable visual themes.
- Interactive memory experiences.
- Private family collaboration.
- Photo, video and audio preservation.
- Scheduled content and digital time capsules.
- Responsive desktop and mobile interfaces.
- Secure resource-level access management.

STORYNORA is intended to be more than a photo gallery. It is a digital home for the stories, milestones and memories that matter most.

---

## Core Experiences

STORYNORA brings together six main experience categories.

### 1. Advent Calendars

Create personalized digital Advent Calendars with 24 interactive doors.

Features include:

- 24 individually managed calendar days.
- Scheduled daily unlocking.
- Multiple content blocks per day.
- Photographs and video.
- Audio recordings and voice messages.
- Personalized messages.
- Quizzes, activities and surprises.
- External links and interactive content.
- Custom backgrounds and visual themes.
- Draft and scheduled content.
- Optional sound effects and celebration animations.
- Responsive calendar experience.

Each calendar can become a personalized countdown filled with memories, messages and family surprises.

### 2. Memory Walls

Create independent digital memory collections for any occasion.

Available presentation styles include:

- **Gallery** — Visual photo collections.
- **Timeline** — Memories organized chronologically.
- **Scrapbook** — Layered photographs and album-inspired layouts.

Features include:

- Multiple Memory Walls per user.
- Photo and video memories.
- Audio memories.
- Descriptions and captions.
- Tags and organization.
- Comments and reactions.
- Family contributions.
- Contribution approval workflows.
- Customizable visual themes.
- Private sharing and collaborator permissions.

### 3. Baby's First Year

Preserve the most important moments of a baby's first twelve months.

Features include:

- Twelve monthly chapters.
- Monthly photographs.
- Growth tracking.
- Weight and height records.
- Development milestones.
- Personalized family notes.
- Photo and multimedia memories.
- A chronological first-year experience.

### 4. Digital Time Capsules

Create digital messages and memories that remain sealed until a selected future date.

Features include:

- Private digital letters.
- Audio and recorded messages.
- Future reveal dates.
- Locked and unlocked states.
- Server-enforced access restrictions.
- Personalized capsule experiences.

Time Capsules are designed to preserve messages for future birthdays, anniversaries and meaningful family milestones.

### 5. Weddings & Pregnancy

Create dedicated experiences for major life events.

Examples include:

- Pregnancy journals.
- Trimester memories.
- Baby countdowns.
- Wedding memory collections.
- Ceremony photographs.
- Guest contributions.
- Private wedding sharing.
- QR-based guest access.
- Personalized digital tributes.

### 6. Birthdays & Anniversaries

Celebrate important dates with interactive digital experiences.

Features may include:

- Birthday countdowns.
- Anniversary collections.
- Video messages and toasts.
- Family photo galleries.
- Personalized celebration pages.
- Printable PDF memory books.

---

## Memory Wall Themes

STORYNORA supports occasion-specific visual themes designed to make each Memory Wall feel personal.

The theme system is intended to provide more than simple background color changes. Each theme can define its own visual identity, typography, decorative elements and motion behavior.

### Baby & Newborn

- Little Dreamer
- Little Princess
- Little Explorer
- Growing Up
- Pregnancy Journey
- First Birthday

### Wedding & Love

- Forever Together
- Golden Love
- Our Engagement
- Our Love Story

### Family & Everyday Memories

- Family Memories
- Timeless Memories
- Minimal Elegance
- Pet Memories

### Celebrations

- Celebration Time
- First Birthday
- Graduation Day

### Travel & Seasonal

- Summer Adventures
- Travel Diary
- Blooming Moments
- Golden Seasons
- Christmas-inspired themes

The collection can be expanded with additional themes without changing the underlying memory content.

### Theme Selection

The theme selection experience is designed to support:

- Visual theme previews.
- Occasion-based categories.
- Theme search and filtering.
- Live preview before applying.
- Clear selected-theme states.
- Responsive theme browsing.

### Interactive Theme Design

The design direction includes:

- Elegant editorial typography.
- Refined color palettes.
- Subtle gradients and textures.
- Layered photo compositions.
- Smooth transitions.
- Theme-specific decorative details.
- Responsive layouts.

Themes must remain independent from user content. Changing a theme must never modify or delete existing memories.

---

## Interactive Design & Experience

STORYNORA follows a premium, modern and emotional design direction.

The interface combines elegant editorial layouts with responsive interactions and carefully controlled motion.

### Motion Design

The design system can incorporate:

- Smooth page transitions.
- Staggered card entrances.
- Fade and translate reveals.
- Subtle image zoom.
- Animated timeline elements.
- Smooth Gallery, Timeline and Scrapbook transitions.
- Modal and photo viewer transitions.
- Button microinteractions.
- Optional celebration effects.

Animations should be lightweight and must not interfere with accessibility, photo loading or user interactions.

### Immersive Photo Viewing

The photo viewing experience is designed for both mobile and desktop.

The intended mobile experience includes:

- Fullscreen immersive viewing.
- Dynamic viewport and safe-area support.
- Original aspect-ratio preservation.
- High-resolution image selection.
- Pinch-to-zoom and double-tap zoom.
- Swipe navigation where appropriate.
- Reactions near the photograph.
- Expandable Family Notes.
- Smooth transitions between memories.

Desktop layouts retain a comfortable modal-based experience.

### Accessibility & Performance

- Responsive mobile-first layouts.
- Keyboard accessibility.
- Reduced-motion support.
- Touch-friendly interactions.
- Optimized image delivery.
- Lazy loading where appropriate.
- Avoidance of unnecessary layout shifts.
- No forced audio autoplay.

---

## Accounts & Collaboration

STORYNORA is designed for multiple users and independent personal workspaces.

### User Workspaces

Users can create and manage multiple memory resources, including Advent Calendars and Memory Walls.

### Resource-Level Permissions

Supported access roles include:

| Role | Intended permissions |
|---|---|
| Owner | Full resource management |
| Editor | Manage permitted resource content |
| Viewer | View shared content |

### Invitations

- Invitations scoped to individual resources.
- Configurable invitation access.
- Optional recipient names.
- Unlimited or limited invitation usage, depending on configuration.
- Revocable access.
- Guest contribution workflows where supported.

Authorization must be enforced by the backend, not only by frontend visibility controls.

### Collaboration

Available collaboration capabilities include:

- Comments.
- Reactions.
- Family contributions.
- Contribution approval.
- Notifications and preferences.
- Family Moments Calendar.

---

## Media Management

STORYNORA supports multimedia memories while prioritizing original media preservation and private delivery.

### Supported Media

Depending on the experience and upload workflow:

- Photographs.
- Videos.
- Audio recordings.
- Voice messages.
- Multimedia content blocks.

### Image Processing

The media architecture should preserve the original uploaded photograph as an immutable source.

Responsive derivatives can be generated for:

- Thumbnails.
- Mobile previews.
- Standard mobile displays.
- High-density mobile screens.
- Tablet and desktop layouts.
- Fullscreen viewing.

Processing requirements:

- Never overwrite the original with a compressed derivative.
- Never upscale beyond original dimensions.
- Generate derivatives from the original source.
- Avoid repeated lossy encoding.
- Preserve image orientation.
- Preserve color profiles where supported.
- Use appropriate modern image formats.
- Select high-resolution sources for fullscreen viewing.
- Keep secure media access intact.

The fullscreen viewer must not rely on a low-resolution thumbnail when a larger source is available.

### Video & Audio

The media pipeline includes validation and controlled streaming.

Security and processing considerations include:

- File type validation.
- Magic-byte validation.
- Upload size restrictions.
- Safe storage paths.
- HTTP Range support for media streaming.
- Private media access.

---

## Privacy & Security

Privacy is a core design principle.

STORYNORA is intended to protect personal photographs, family information and private memories.

### Authentication

The target application architecture uses native PostgreSQL-backed application authentication.

Authentication security includes:

- Secure password handling.
- Signed sessions.
- Session revocation.
- Anti-enumeration protections.
- Restricted role assignment.
- CSRF protection.
- Secure cookie configuration.

Legacy password-hash compatibility may be required during account migration.

### Authorization

- Resource-level ownership.
- Owner, Editor and Viewer permissions.
- Resource-scoped invitations.
- Backend authorization checks.
- Time Capsule reveal enforcement.
- Protection against cross-user data access.

### Private Media

- Private object storage.
- Short-lived signed media URLs.
- Server-side access verification.
- Upload validation.
- Protected media delivery.

### Public & Private Pages

Public landing pages must not expose private family information.

Private workspaces, invitation pages and protected resources must not be indexed by search engines.

Public marketing pages may be indexed when explicitly configured for production.

---

## Technology Stack

The project uses the following technologies, subject to verification against the current repository.

| Layer | Technology |
|---|---|
| Frontend | React 19 |
| Language | TypeScript |
| Styling | Tailwind CSS v4 |
| Motion | Motion |
| Icons | Lucide |
| Backend | Node.js |
| API | Express |
| Upload handling | Multer |
| Image processing | Sharp |
| Database | PostgreSQL |
| Primary hosting target | Railway |
| Primary media storage target | S3-compatible private object storage |
| Development tooling | npm / Bun, depending on lockfile and repository configuration |

### Infrastructure Principles

- GitHub is the source of truth.
- Railway hosts the application.
- Railway Managed PostgreSQL is the target relational database.
- S3-compatible private storage is the target primary production media store.
- Railway Persistent Volumes may be used as a controlled fallback.
- Staging and production environments must be isolated.

Supabase services are not intended to remain active runtime dependencies in the target architecture. Existing legacy integrations must be removed or migrated through a controlled compatibility process.

---

## Architecture

The application is designed around a single web application with a React frontend and Express backend.

### Application Components

**Frontend**
- Public landing page.
- Authentication and invitation gates.
- User workspace.
- Advent Calendar experiences.
- Memory Wall experiences.
- Theme selection and customization.
- Photo and multimedia viewers.
- PDF and QR experiences.

**Backend**
- Authentication and session management.
- Resource management.
- Role-based authorization.
- Invitation management.
- Calendar scheduling and unlocking.
- Memory Wall collaboration.
- Media uploads and delivery.
- Time Capsule enforcement.
- Notifications.
- PDF and QR workflows.

**Infrastructure**
- Railway Application Service.
- Railway Managed PostgreSQL.
- S3-compatible private object storage.
- Railway Persistent Volume fallback.
- GitHub-based deployment workflow.

### Data Integrity

Existing user accounts, passwords, resources, invitations and media must be preserved during infrastructure changes.

Database migrations must be deterministic, reviewed and tested against staging before production.

---

## Local Development

### Requirements

- Node.js 22 or compatible version defined by the project.
- npm or Bun, according to the repository lockfile.
- PostgreSQL for database-backed development.
- Appropriate environment configuration.

### Installation

Clone the repository:

```bash
git clone YOUR_REPOSITORY_URL
cd YOUR_PROJECT_DIRECTORY
```

Install dependencies using the package manager supported by the repository:

```bash
npm install
```

Or, when Bun is the configured package manager:

```bash
bun install --frozen-lockfile
```

Create the local environment file:

```bash
cp .env.example .env
```

Configure the required environment variables before starting the application.

Start the development server:

```bash
npm run dev
```

The development URL and port are determined by the current Vite and Express configuration.

---

## Environment Configuration

The following variables describe the target deployment configuration. Verify exact variable names and required values in the current `server/env.ts` and `.env.example` before deployment.

### Application

| Variable | Scope | Description |
|---|---|---|
| `NODE_ENV` | Server | Application environment |
| `PORT` | Server | Application listening port |
| `APP_URL` | Server | Canonical application URL |
| `SESSION_SECRET` | Server | Unique secret for signing sessions and tokens |

### Database

| Variable | Scope | Description |
|---|---|---|
| `DATABASE_URL` | Server | PostgreSQL connection URL |

### Object Storage

| Variable | Scope | Description |
|---|---|---|
| `S3_BUCKET` | Server | Private storage bucket |
| `S3_ENDPOINT` | Server | S3-compatible storage endpoint |
| `S3_REGION` | Server | Storage region |
| `S3_ACCESS_KEY_ID` | Server | Storage access key |
| `S3_SECRET_ACCESS_KEY` | Server | Storage secret key |

### Email

| Variable | Scope | Description |
|---|---|---|
| `RESEND_API_KEY` | Server | Email provider API key |
| `RESEND_FROM_EMAIL` | Server | Verified sender address |

### Optional AI Integration

| Variable | Scope | Description |
|---|---|---|
| `GEMINI_API_KEY` | Server | Optional Gemini AI integration |

### Security Notes

- Never commit `.env` files.
- Never expose server secrets through frontend variables.
- Use separate secrets for staging and production.
- Use a unique, high-entropy `SESSION_SECRET` per environment.
- Do not use production credentials in local development.

---

## Database & Migrations

The target database is PostgreSQL.

Database migrations are maintained in the repository under the migration directory.

Before running migrations:

1. Verify the target database.
2. Confirm the environment.
3. Review pending migration files.
4. Ensure a valid backup exists.
5. Apply migrations to staging first.

Available project commands, subject to the current package scripts:

```bash
npm run db:migrate
npm run db:verify
```

Storage verification:

```bash
npm run storage:verify
```

Do not assume migrations have been applied to a remote database merely because migration files exist in the repository.

Production database changes require an approved migration and rollback plan.

---

## Storage Architecture

The target production storage architecture uses private S3-compatible object storage.

### Primary Storage

S3-compatible storage is intended for:

- Original photographs.
- Responsive image derivatives.
- Videos.
- Audio recordings.
- Other private user media.

### Persistent Volume Fallback

Railway Persistent Volumes may be used as a controlled fallback, particularly for staging or limited single-replica deployments.

They should not automatically be treated as a replacement for a scalable production object-storage architecture.

### Backups

Database backups and media protection must be included in the operational backup strategy.

Backup and restore procedures must be tested against staging before being relied upon in production.

---

## Testing & Verification

The project includes automated test suites covering important platform functionality.

Previously reported test categories include:

- Multi-tenant authorization.
- Platform functionality.
- Public landing page privacy.
- Legacy migration compatibility.
- Database migration runner.
- Railway security.
- Wedding QR sharing.

Run the available project test commands after inspecting `package.json`.

Example:

```bash
npm run test:all
```

Build verification:

```bash
npm run build
```

TypeScript verification should use the repository's configured type-check command.

Additional staging verification should cover:

- Database connectivity.
- Migration status.
- Storage connectivity.
- Authentication.
- User isolation.
- Resource permissions.
- Media upload and retrieval.
- Photo resolution and responsive derivatives.
- Time Capsule restrictions.
- Mobile and desktop interfaces.
- Invitation and QR access.
- PDF generation.

A local test pass does not replace live staging verification.

---

## Deployment Strategy

Railway is the target hosting platform.

### Environments

Maintain two separate environments:

**Staging**
- Isolated database.
- Isolated storage.
- Separate session secret.
- Test accounts and synthetic data.
- Feature validation and browser testing.

**Production**
- Real user accounts and family memories.
- Production database.
- Production private media storage.
- Verified email configuration.
- Production domain and SSL.

### Deployment Workflow

1. Develop changes on a feature branch.
2. Run local tests and build checks.
3. Review database and storage changes.
4. Merge or promote changes through the approved GitHub workflow.
5. Deploy to staging.
6. Run migrations and verification.
7. Perform functional and security testing.
8. Obtain approval before production deployment.

Production data must never be used as a disposable testing dataset.

No production cutover should take place until the new environment, backups, authentication, media delivery and rollback procedures have been independently verified.

---

## Project Roadmap

The following are ongoing development priorities rather than a declaration that every item is already deployed.

### Product Experience

- Expand the Memory Wall theme collection.
- Introduce premium interactive theme previews.
- Improve mobile fullscreen photo viewing.
- Add smoother Gallery, Timeline and Scrapbook transitions.
- Improve family collaboration experiences.
- Expand printable memory books.
- Improve accessibility and reduced-motion behavior.

### Media

- Preserve original uploaded photographs.
- Generate responsive high-resolution derivatives.
- Improve fullscreen image selection.
- Optimize video and audio delivery.
- Validate storage migration and backup procedures.

### Infrastructure

- Complete isolated Railway staging provisioning.
- Verify PostgreSQL migrations remotely.
- Configure production S3-compatible storage.
- Complete email domain authentication.
- Test backup and restore.
- Complete production deployment readiness checks.

---

## Contributing

All changes should preserve the platform's multi-user architecture, privacy guarantees and existing user content.

Before submitting changes:

- Review the existing architecture.
- Avoid duplicate implementations.
- Add or update tests.
- Preserve backward compatibility.
- Avoid destructive migrations.
- Never expose private user content.
- Document new environment variables and operational requirements.

---

## Brand

**STORYNORA**

*Your Family. Your Stories. Forever.*

Every family has a story worth keeping.

A private digital home for the moments that deserve to last.
