// QA environment on Railway. How to use it: docs/deploy-railway-qa.md
import { defineRailway, github, postgres, project, redis, service, volume } from "railway/iac";

const source = github("fabiordrig/securo", { branch: "main" });
const backendBuild = {
  builder: "DOCKERFILE" as const,
  dockerfilePath: ".railway/backend.Dockerfile",
  watchPatterns: ["backend/**", ".railway/backend.Dockerfile"],
};
const publicUrl = "https://${{frontend.RAILWAY_PUBLIC_DOMAIN}}";

export default defineRailway(() => {
  const db = postgres("Postgres");
  const cache = redis("Redis");

  // No bank, AI, email or OIDC variable belongs here: those features stay off.
  // SECRET_KEY is left out too: the app generates one and keeps it in the database.
  const env = {
    DATABASE_URL: `postgresql+asyncpg://${db.env.PGUSER}:${db.env.PGPASSWORD}@${db.env.PGHOST}:${db.env.PGPORT}/${db.env.PGDATABASE}`,
    REDIS_URL: cache.env.REDIS_URL,
    FRONTEND_URL: publicUrl,
    REGISTRATION_ENABLED: "false",
    BACKUP_STORAGE_SHARED: "false", // a Railway volume belongs to one service
    TESOURO_DIRETO_ENABLED: "false",
    PERFORMANCE_BENCHMARKS_ENABLED: "false",
  };

  const data = volume("backend-data", { sizeMB: 1024 });
  const backend = service("backend", {
    source,
    build: backendBuild,
    preDeploy: "alembic upgrade head",
    healthcheck: "/api/health",
    volumeMounts: { "/app/data": data },
    env: {
      ...env,
      PORT: "8000",
      STORAGE_LOCAL_PATH: "/app/data/attachments",
      // Two proxies: Railway's edge (100.64.0.0/10), then the frontend's nginx.
      TRUSTED_PROXY_HOPS: "2",
      TRUSTED_PROXY_NETWORKS: "127.0.0.0/8,::1/128,10.0.0.0/8,172.16.0.0/12,192.168.0.0/16,fc00::/7,100.64.0.0/10",
      WEBAUTHN_RP_ID: "${{frontend.RAILWAY_PUBLIC_DOMAIN}}",
      WEBAUTHN_ORIGIN: publicUrl,
    },
  });

  const worker = service("worker", {
    source,
    build: backendBuild,
    // Waits for the backend's migration. -B runs beat inside the only worker.
    start: `sh -c "until alembic current --check-heads; do sleep 5; done; exec celery -A app.worker worker -B -s /tmp/celerybeat-schedule --loglevel=info --concurrency=1"`,
    env,
  });

  const frontend = service("frontend", {
    source: github("fabiordrig/securo", { branch: "main", rootDirectory: "frontend" }),
    build: { builder: "DOCKERFILE", watchPatterns: ["frontend/**"] },
    healthcheck: "/",
    env: { PORT: "8080", BACKEND_URL: `http://${backend.env.RAILWAY_PRIVATE_DOMAIN}:8000` },
  });

  return project("securo-qa", { resources: [db, cache, data, backend, worker, frontend] });
});
