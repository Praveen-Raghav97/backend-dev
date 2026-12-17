<!-- @format -->

PulseOps Backend A TypeScript-based Express API starter for PulseOps, a developer-focused incident monitoring and troubleshooting platform. This repository currently contains the backend foundation and a health-check endpoint. Authentication, projects, event ingestion, issue grouping, incident
management, and database integration are planned for later phases and are not implemented yet. Tech Stack Technology Purpose Node.js JavaScript runtime Express.js HTTP server and routing TypeScript Type safety and maintainable application code tsx TypeScript development server with watch mode Zod
Schema and input validation (available for upcoming modules) Helmet Common HTTP security headers CORS Cross-origin request configuration dotenv Load local environment variables Pino / pino-http Structured application and HTTP request logging

Current scope: Express application setup, middleware, a health endpoint, a 404 response, and development/build scripts. Requirements

- Node.js (an actively supported LTS release is recommended)
- npm
- Git (recommended) Check your local versions: node --version npm --version Getting Started

1. Clone the repository If the project is already open in VS Code, skip this step. Otherwise, clone your repository and enter its directory: git clone <your-repository-url> cd pulseops-backend Replace <your-repository-url> with your Git repository URL.
2. Install dependencies npm install
3. Configure environment variables Create a .env file in the project root: NODE_ENV=development PORT=4000 CORS_ORIGIN=http://localhost:3000 LOG_LEVEL=debug Keep .env out of version control. Share the variable names in .env.example, not real credentials.
4. Start the development server npm run dev The API should start at: http://localhost:4000 The development command uses tsx watch to restart the server when source files change. Available Scripts Command Description npm run dev Run the API in development with watch mode npm run typecheck Check
   TypeScript types without emitting build files npm run build Compile TypeScript into dist/ npm start Run the compiled server from dist/

Run a type check and production build before starting the compiled server: npm run typecheck npm run build npm start API Endpoint GET /health Returns a simple response indicating that the API process is running.

Example request curl http://localhost:4000/health Example response { "status": "ok", "service": "pulseops-api", "timestamp": "2026-10-27T12:00:00.000Z" } The timestamp is generated at request time, so your response will have a different value. Unknown routes Requests to undefined routes return HTTP
404 with a JSON response: { "success": false, "message": "Route not found" } Project Structure pulseops-backend/ ├── src/ │ ├── app.ts # Express app and middleware configuration │ ├── server.ts # Starts the HTTP listener │ └── modules/ │ └── health/ │ ├── health.routes.ts # Health route definition │
├── health.controller.ts# HTTP request/response handling │ └── health.service.ts # Health-check response logic ├── .env # Local environment variables (do not commit) ├── .gitignore ├── package.json ├── tsconfig.json └── README.md Feature-based architecture New backend capabilities should be added
under src/modules/<feature>/. As a feature grows, use the files it actually needs, for example: src/modules/projects/ ├── projects.routes.ts ├── projects.controller.ts ├── projects.service.ts ├── projects.repository.ts ├── projects.schema.ts └── projects.types.ts

- Routes map HTTP methods and paths to handlers.
- Controllers translate HTTP requests and responses.
- Services contain application/business logic.
- Repositories isolate database access when a feature needs it.
- Schemas validate untrusted input.
- Types define feature-specific TypeScript types. Avoid creating empty files for features that have not started. Keep the architecture modular without adding unnecessary layers. Middleware and Configuration The current application configures:
- Helmet security headers
- CORS using CORS_ORIGIN
- JSON request parsing with a 1 MB body limit
- HTTP request logging through pino-http
- A JSON 404 response for undefined routes The .env file currently defines NODE_ENV, PORT, CORS_ORIGIN, and LOG_LEVEL. Centralized environment validation and a consistent production error handler are part of the foundation work still to be completed. Roadmap Planned backend phases for PulseOps
  include:

1. Foundation hardening: validated environment configuration, centralized errors, request IDs, and tests.
2. Database foundation: PostgreSQL and Prisma schema/migrations, plus a database readiness endpoint.
3. Authentication and organizations: users, organization membership, and access control.
4. Projects and environments: project management and ingestion-key lifecycle.
5. Event ingestion: validated and sanitized diagnostic events.
6. Issue grouping: event fingerprinting and deduplication.
7. Incident engine: alert rules, incident lifecycle, assignment, and timeline.
8. Background processing and notifications: introduce Redis/BullMQ when required; evaluate Kafka for higher-throughput event streaming later.
9. Production readiness: tests, metrics, deployment, security, and operational documentation. These are roadmap items, not claims about functionality currently available in this starter. Security Notes

- Never commit .env files, API keys, passwords, or other secrets.
- Keep CORS origins explicit; configure production origins separately from local development.
- Validate external input before using it in application logic.
- Do not expose stack traces, SQL details, or secret values in production error responses or logs.
- Before accepting real diagnostic events, add ingestion authentication, rate limiting, data redaction, and payload validation. Development Guidelines
- Use TypeScript and ES module imports.
- Keep HTTP handling in controllers and business logic in services.
- Add feature code under src/modules/.
- Add tests alongside the feature work as the project develops.
- Run npm run typecheck and npm run build before opening a pull request. Project Status Status: Phase 1 — backend starter setup.

The current API is a development foundation, not yet a production-ready monitoring service. PostgreSQL/Prisma, authentication, event ingestion, and automated tests should be added and verified before relying on it for real workloads.
