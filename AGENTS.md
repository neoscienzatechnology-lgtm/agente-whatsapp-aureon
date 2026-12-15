# Repository Guidelines

## Project Structure & Module Organization

This repository is currently empty aside from contributor documentation, so add implementation files deliberately and keep the layout predictable. Suggested structure for the WhatsApp agent:

- `src/`: application source code, split by feature rather than file type.
- `src/config/`: environment parsing and provider configuration.
- `src/services/`: WhatsApp, AI model, persistence, and notification integrations.
- `src/routes/` or `src/api/`: webhook and dashboard HTTP handlers.
- `tests/`: unit and integration tests that mirror `src/` paths.
- `scripts/`: local startup, health-check, migration, or deployment helpers.
- `public/` or `assets/`: static images, icons, and exported media.

## Build, Test, and Development Commands

No package manager files are present yet. After adding a Node project, prefer these conventional commands and document any changes in `package.json`:

- `npm.cmd install`: install dependencies on Windows PowerShell.
- `npm.cmd run dev`: start the local development server.
- `npm.cmd test`: run the automated test suite.
- `npm.cmd run build`: create a production build or type-checked output.
- `npm.cmd run lint`: run formatting and static checks.

Use `.cmd` wrappers on this Windows machine when PowerShell blocks `.ps1` shims.

## Coding Style & Naming Conventions

Use TypeScript for application code when possible. Prefer 2-space indentation, semicolons, and explicit return types on exported functions. Use `camelCase` for variables and functions, `PascalCase` for classes and React components, and `UPPER_SNAKE_CASE` for environment variables. Keep files focused: `whatsappClient.ts`, `webhookRoutes.ts`, and `messageClassifier.ts` are clearer than large generic modules.

## Testing Guidelines

Place tests in `tests/` or next to source files as `*.test.ts`. Cover webhook validation, message routing, configuration loading, and provider failure paths before changing production behavior. Include at least one integration-style test for inbound WhatsApp payload handling.

## Commit & Pull Request Guidelines

This folder is not currently a Git repository, so no local commit convention exists. Use short imperative commit messages such as `Add webhook config loader` or `Fix inbound message retry`. Pull requests should include a summary, test results, linked issue or task, screenshots for UI changes, and notes about any required environment variables.

## Security & Configuration Tips

Never commit `.env`, `.env.local`, access tokens, app secrets, phone number IDs, or webhook verify tokens. Provide `.env.example` with placeholder values and document required variables near the code that reads them. Log request IDs and high-level status, not full customer messages or credentials.
