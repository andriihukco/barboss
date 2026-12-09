// Settings of the game service, in both environments. A deploy does not read this file:
// `railway config plan` shows what differs, `railway config apply` writes it to Railway (see DEPLOY.md).
import { defineRailway, github, project, service } from "railway/iac";

// This file owns only the game service. Without this line, apply DELETES everything the file does not list: the databases and umami.
export const partial = "barboss";

export default defineRailway((ctx) => {
  const production = ctx.environment === "production";
  const barboss = service("barboss", {
    // As connected in Railway today. Leaving this out would disconnect the repository. Releases are uploads (scripts/deploy.sh).
    source: github("barboss-bar/barboss", { branch: "main", checkSuites: production }),
    build: { builder: "RAILPACK", buildEnvironment: "V3", buildCommand: "npm run build" },
    preDeploy: ["node scripts/check-env.mjs"],
    start: "npm start",
    deploy: { restartPolicyType: "ON_FAILURE", restartPolicyMaxRetries: 5 },
    // Halls live in the memory of one process: never more than one copy.
    replicas: { "europe-west4-drams3a": 1 },
    // Staging answers 401 to anyone without its password, the health check included, so only production has one.
    ...(production ? { healthcheck: "/api/health", healthcheckTimeout: 60 } : {}),
  });

  return project("barboss", { variables: { managed: false }, resources: [barboss] });
});
