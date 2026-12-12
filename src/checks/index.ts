import type { Ctx } from "@/lib/context";
import type { CheckResult } from "@/lib/types";
import * as deploy from "./deploy";
import * as site from "./site";
import * as vulnsHigh from "./vulns-high";
import * as ci from "./ci";
import * as domains from "./domains";
import * as link from "./link";
import * as deps from "./deps";
import * as node from "./node";
import * as vulnsLow from "./vulns-low";
import * as config from "./config";
import * as expiry from "./expiry";
import * as activity from "./activity";
import * as perf from "./perf";
import * as hygiene from "./hygiene";

export interface Check {
  id: string;
  run: (ctx: Ctx) => Promise<CheckResult[]>;
}

/** Aggiungere un controllo = aggiungere un file in src/checks e registrarlo qui. */
export const CHECKS: Check[] = [
  { id: "deploy", run: deploy.run },
  { id: "site", run: site.run },
  { id: "vulns-high", run: vulnsHigh.run },
  { id: "ci", run: ci.run },
  { id: "domains", run: domains.run },
  { id: "link", run: link.run },
  { id: "deps", run: deps.run },
  { id: "node", run: node.run },
  { id: "vulns-low", run: vulnsLow.run },
  { id: "config", run: config.run },
  { id: "expiry", run: expiry.run },
  { id: "activity", run: activity.run },
  { id: "perf", run: perf.run },
  { id: "hygiene", run: hygiene.run },
];
