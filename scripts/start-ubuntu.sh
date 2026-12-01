#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
cd "${ROOT_DIR}"

echo "=========================================="
echo " Sri-Care Microservices Launcher (Ubuntu)"
echo "=========================================="

# 1. Check Docker CLI
if ! command -v docker >/dev/null 2>&1; then
  echo "[ERROR] Docker is not installed. Please install Docker Engine first."
  exit 1
fi

# 2. Check Docker Compose v2
if ! docker compose version >/dev/null 2>&1; then
  echo "[ERROR] Docker Compose v2 is not available ('docker compose' failed)."
  exit 1
fi

# 3. Check Docker Daemon
if ! docker info >/dev/null 2>&1; then
  echo "[ERROR] Docker daemon is not running. Start it with: sudo systemctl start docker"
  exit 1
fi

# 4. Prepare .env if missing
if [ ! -f ".env" ] && [ -f ".env.example" ]; then
  cp .env.example .env
  echo "[INFO] Created .env from .env.example"
fi

# 5. Start all services
echo "[INFO] Building and starting all Sri-Care containers..."
docker compose up --build -d

echo ""
echo "[OK] Services started. Current container status:"
docker compose ps
echo ""
echo "Endpoints:"
echo "  - Web Portal:          http://localhost:5173"
echo "  - API Gateway:         http://localhost:8080/health"
echo "  - RabbitMQ Management: http://localhost:15672 (guest/guest)"
