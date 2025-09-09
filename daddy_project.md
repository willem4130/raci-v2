# Project: RACI Matrix Pro

## Project Overview
**Type**: Web App
**Description**: A modern, real-time collaborative RACI (Responsible, Accountable, Consulted, Informed) matrix application that helps teams clearly define roles and responsibilities for project tasks with drag-and-drop interface, smart validation, and enterprise features
**Target Users**: Project managers, team leads, consultants, PMOs, and organizations managing complex projects with multiple stakeholders
**Success Criteria**: Users can create, edit, and share RACI matrices in real-time with automatic conflict detection, enforced RACI rules (one Accountable per task), multiple export formats (Excel, PDF, CSV), and full audit trail

## Technical Stack
**Languages**: TypeScript, JavaScript
**Frontend Framework**: Next.js 14 (React) with App Router, TanStack React Table, shadcn/ui components
**Backend Framework**: Next.js API Routes with Server Actions, tRPC for type-safe APIs
**Database**: PostgreSQL with Prisma ORM (type-safe database access)
**Deployment Target**: Vercel (optimized for Next.js) with preview deployments
**New/Unfamiliar Tech**: WebSockets via Socket.io for real-time collaboration, React DnD for drag-and-drop

## Core Features (Priority 1 - Must Have)
*These are essential features without which the project fails*
- [ ] **RACI Matrix Grid**: Interactive table where users can assign R/A/C/I roles to stakeholders for each task/deliverable. Click cell to select role, visual indicators for each role type
- [ ] **RACI Validation Engine**: Enforce core RACI rules - only ONE Accountable per task, at least one Responsible, warnings for tasks without Accountable, conflict detection
- [ ] **Stakeholder Management**: Add, edit, remove team members/roles. Define departments, teams, and individual contributors who will be assigned responsibilities
- [ ] **Task/Deliverable Management**: Create, edit, delete, and organize project tasks/activities/deliverables in the matrix. Support for task categories and grouping
- [ ] **Export Functionality**: Export matrix to Excel (formatted with colors), CSV (for data import), and PDF (presentation-ready reports)
- [ ] **Project Management**: Create multiple projects, each containing multiple RACI matrices, shared stakeholders across matrices, and project-wide settings
- [ ] **Bulk Operations**: Select multiple cells to update assignments in bulk, copy/paste support, fill down/across functionality for efficient matrix editing
- [ ] **Comments/Notes**: Add contextual notes to specific RACI assignments, view comment history per cell, markdown support for rich text formatting
- [ ] **SCEX Theme Colors**: Implement SCEX.nl brand colors - Cyan Blue (#0693e3), Purple (#9b51e0), gradient overlays (135deg), with high contrast for R/A/C/I role indicators

## Important Features (Priority 2 - Should Have)  
*Important features that enhance the project significantly*
- [ ] **Real-time Collaboration**: Multiple users can edit the same matrix simultaneously with WebSocket-based live updates, cursor presence, and conflict resolution
- [ ] **Drag-and-Drop Interface**: Drag roles between cells for easier assignment, drag to reorder tasks/stakeholders, visual feedback during drag operations
- [ ] **Templates Library**: Pre-built RACI templates for common project types (Software Development, Marketing Campaign, Product Launch, Change Management)
- [ ] **Audit Trail**: Track all changes with timestamps, user information, and ability to see who changed what and when. Change history per cell
- [ ] **Search and Filter**: Search tasks/stakeholders by name, filter matrix by role type, department, or custom tags

## Nice-to-Have Features (Priority 3)
*Polish features and enhancements for later*
- [ ] **User Authentication**: Secure login with NextAuth supporting OAuth (Google, GitHub) and email/password, role-based access (admin, editor, viewer)  
- [ ] **Email Notifications**: Notify stakeholders when assigned new responsibilities, daily/weekly digest emails, customizable notification preferences
- [ ] **Integration APIs**: REST API for external integrations, webhooks for changes, connect with Jira, Asana, Microsoft Project, Monday.com
- [ ] **Version History**: View and restore previous versions of the matrix, compare versions side-by-side, branching for scenario planning
- [ ] **Dashboard Analytics**: Visualize workload distribution, identify over-allocated resources, responsibility patterns, RACI compliance metrics
- [ ] **Mobile App**: Progressive Web App (PWA) for mobile, native mobile experience for iOS/Android, offline support with sync
- [ ] **Custom Branding**: White-label options for organizations, custom domains, branded exports with company logos
- [ ] **AI Suggestions**: Smart recommendations for role assignments based on past patterns, workload balancing suggestions
- [ ] **Approval Workflows**: Route matrices for approval, electronic signatures, compliance documentation

## External Integrations & APIs
*List any external services, APIs, or integrations needed*
- **NextAuth.js**: Authentication and session management with multiple providers
  - Documentation: https://next-auth.js.org/
  - Complexity: Medium
  - Auth Required: OAuth providers (Google, GitHub) and JWT sessions

- **Prisma**: Type-safe database ORM for PostgreSQL
  - Documentation: https://www.prisma.io/docs
  - Complexity: Simple
  - Auth Required: Database connection string

- **Socket.io**: Real-time WebSocket communication for live collaboration
  - Documentation: https://socket.io/docs/v4/
  - Complexity: Medium
  - Auth Required: Custom token-based authentication

- **ExcelJS**: Generate formatted Excel files with styling
  - Documentation: https://github.com/exceljs/exceljs
  - Complexity: Simple
  - Auth Required: No

- **jsPDF**: Generate PDF reports from matrices
  - Documentation: https://github.com/parallax/jsPDF
  - Complexity: Simple
  - Auth Required: No

## Constraints & Requirements
**Performance**: Matrix should handle 100+ tasks x 50+ stakeholders smoothly, sub-second response times, real-time updates within 100ms, support 50+ concurrent users per matrix
**Security**: Role-based access control (RBAC), encrypted data transmission (HTTPS), audit logging for compliance, GDPR compliant data handling, secure session management
**Platform**: Modern browsers (Chrome 90+, Firefox 88+, Safari 14+, Edge 90+), responsive design for tablets/mobile, Progressive Web App capabilities
**Integration**: Import/export compatibility with Excel, standard CSV format, API for external tools, webhook support for automation

## Design & User Experience
**Design References**: 
- Reference App: https://github.com/selcuksert/raci-app (to improve upon - uses outdated jQuery/Spring Boot)
- Meegle RACI Templates: https://www.meegle.com/en_us/topics/raci-matrix/raci-matrix-templates-for-github
- Style Guide: SCEX.nl inspired theme - Primary: Cyan Blue (#0693e3), Secondary: Purple (#9b51e0), gradient overlays (135deg cyan to purple), distinct high-contrast colors for R/A/C/I roles, modern clean interface using shadcn/ui components

**Key User Flows**: 
- Create Project → Add Stakeholders → Add Tasks → Assign RACI roles → Validate → Export/Share
- View Matrix → Filter/Search → Edit assignments → Real-time collaboration → Track changes → Generate reports
- Template Selection → Customize template → Import existing data → Bulk assign → Review and approve

**Accessibility**: WCAG 2.1 AA compliance, keyboard navigation for all features, screen reader support with ARIA labels, high contrast mode, internationalization (i18n) ready

## Architecture Preferences
**Database Schema**: Normalized PostgreSQL schema with tables for: organizations, projects, users, tasks, stakeholders, raci_assignments, audit_logs, templates, comments. Optimized indexes for matrix queries
**File Organization**: Next.js 14 App Router structure - /app for routes, /components for UI, /lib for utilities, /server for API logic, /prisma for database, feature-based organization
**Authentication**: Initially none (Priority 3 feature), will add NextAuth with OAuth providers later, public access for MVP with optional authentication in future phases
**Testing Strategy**: Unit tests for business logic (Vitest), integration tests for API routes, E2E tests for critical flows (Playwright), component tests (React Testing Library)
**Documentation Needed**: User guide for RACI matrix best practices, API documentation (OpenAPI/Swagger), developer setup guide, inline JSDoc comments for complex functions

## Competitive Advantages Over Reference App (selcuksert/raci-app)

**Technology Improvements**:
- **Modern Stack**: Next.js 14 + React + TypeScript vs outdated jQuery + Java Spring Boot
- **Real-time Collaboration**: WebSocket-based live editing vs static single-user experience
- **Type Safety**: Full TypeScript with Prisma ORM vs loose JavaScript typing
- **Component Library**: shadcn/ui for consistent, accessible UI vs basic Semantic UI
- **Performance**: Server-side rendering and optimized React vs client-side jQuery DOM manipulation

**Feature Improvements**:
- **Drag-and-Drop**: Intuitive role assignment vs click-only interaction
- **Bulk Operations**: Update multiple cells at once vs one-by-one editing
- **Rich Exports**: Formatted Excel with colors, PDF reports vs basic CSV only
- **Audit Trail**: Complete change history with rollback vs no versioning
- **Templates Library**: Pre-built matrices for common projects vs starting from scratch
- **Real-time Updates**: See changes as they happen vs manual refresh required
- **Mobile Support**: Fully responsive PWA vs desktop-only design
- **Smart Validation**: Automatic RACI rule enforcement vs manual checking

**User Experience Improvements**:
- **Modern UI**: Clean, professional interface with clear visual hierarchy
- **Keyboard Navigation**: Full accessibility support vs mouse-only
- **Search/Filter**: Find information quickly vs scrolling through entire matrix
- **Comments System**: Contextual discussions vs no collaboration features
- **Role Indicators**: Color-coded visual system vs text-only display

**Enterprise Features**:
- **Multi-project Support**: Manage multiple matrices vs single matrix only
- **Role-based Access**: Granular permissions vs all-or-nothing access
- **Integration Ready**: APIs and webhooks vs isolated application
- **Compliance Features**: Audit logs and approval workflows vs no governance

---

## How to Use This File

1. **Fill out every section** - the more detail you provide, the better tasks will be sequenced
2. **Be specific** - "User can log in" is vague, "User can log in with email/password, get JWT token, handle forgot password" is actionable  
3. **Prioritize ruthlessly** - Priority 1 features should be the absolute minimum viable product
4. **Flag unknowns** - If you're unsure about an API or technology, mark it as "Unknown" complexity
5. **Reference files clearly** - Put design files in `./screenshots/` or `./design/` and reference them exactly
6. **Think dependencies** - Features that depend on others should be clearly described

After completing this file, run `/new-project` to generate optimized task sequences!