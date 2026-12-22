SHELL := /usr/bin/env bash
.SHELLFLAGS := -euo pipefail -c

.DEFAULT_GOAL := help

.PHONY: help verify verify-lint verify-types verify-unit-app verify-unit-library e2e pre-commit install-tools

help:
	@echo "Targets disponibles:"
	@echo "  make install-tools   # nvm use (.nvmrc) y prepara pnpm via Corepack"
	@echo "  make verify          # lint, types and unit tests"
	@echo "  make e2e             # Playwright with mocks; SPEC=<folder or file> for a part"
	@echo "  make pre-commit      # lint + unit tests"

verify:
	@$(MAKE) --no-print-directory -j4 --output-sync=target verify-lint verify-types verify-unit-app verify-unit-library

verify-lint:
	pnpm lint

verify-types:
	pnpm typecheck

verify-unit-app:
	pnpm --filter ./ui/app test:unit:coverage

verify-unit-library:
	pnpm --filter ./ui/library test:unit:coverage

e2e:
	cd ui/app && pnpm exec playwright test --reporter=line $(SPEC)

pre-commit:
	@./scripts/lint.sh
	@./scripts/test-unit.sh

install-tools:
	@./scripts/setup-node.sh && ./scripts/setup-pnpm.sh
