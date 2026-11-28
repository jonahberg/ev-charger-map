"use client";

import { createAgent, registerTools, type AgentAction } from "@ui-sdk/react/agent";
import { useEffect } from "react";

type Agent = ReturnType<typeof createAgent>;

let agent: Agent | undefined;

/** The page's one UI SDK agent bridge, created in the browser the first time it's asked for. */
export function getAgent(): Agent {
  agent ??= createAgent();
  return agent;
}

/**
 * What a browser's agent may do through WebMCP: read the page (snapshot,
 * query) and operate every control on it, such as the filters, tabs,
 * drawers, the theme switch and the command palette. Nothing on this site
 * changes data or spends anything, so no step is refused, except one on a
 * control marked data-agent-confirm, which stays for the person to press.
 * There are no such controls today.
 */
const allow = (step: AgentAction) => !step.confirm;

/**
 * Mounted once in the root layout. Creates the bridge, exposes it as
 * `window.agent` so a console or an in-page assistant can call snapshot, act
 * and query, and registers those three tools with the browser through WebMCP
 * where `document.modelContext` exists. Elsewhere registration does nothing.
 */
export function AgentBridge() {
  useEffect(() => {
    const bridge = getAgent();
    Object.assign(window, { agent: bridge });
    return registerTools(bridge, { allow });
  }, []);
  return null;
}
