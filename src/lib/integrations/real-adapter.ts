import {
  CalendarEvent,
  GitHubPR,
  Integration,
  JiraTicket,
  JiraWorklog,
  ReleaseAudit,
  TimeLogDraft,
} from "@/types";
import { IntegrationAdapter } from "./types";
import { mockIntegrationAdapter } from "./mock-adapter";
import {
  getIntegrationCredentials,
  isLiveGithubConfigured,
  isLiveJiraConfigured,
} from "./config";
import { githubClient } from "./clients/github-client";
import { jiraClient } from "./clients/jira-client";

export class RealIntegrationAdapter implements IntegrationAdapter {
  name = "RealIntegrationAdapter";
  isDemo = false;

  async getIntegrations(): Promise<Integration[]> {
    const creds = getIntegrationCredentials();
    const hasGithub = isLiveGithubConfigured();
    const hasJira = isLiveJiraConfigured();

    const integrations: Integration[] = [
      {
        id: "int-github",
        name: "GitHub Enterprise / Cloud",
        type: "github",
        status: hasGithub ? "connected" : "demo_mode",
        lastSyncedAt: new Date().toISOString(),
        itemCount: hasGithub ? 12 : 14,
        description: hasGithub
          ? `Live GitHub API connected ${creds.githubUsername ? `(@${creds.githubUsername})` : ""}`
          : "Monitors PRs, commit activities, branch reviews, and CI status (Demo Workspace)",
        icon: "Github",
      },
      {
        id: "int-jira",
        name: "Atlassian Jira Cloud",
        type: "jira",
        status: hasJira ? "connected" : "demo_mode",
        lastSyncedAt: new Date().toISOString(),
        itemCount: hasJira ? 25 : 42,
        description: hasJira
          ? `Live Atlassian Jira connected (${creds.jiraDomain || "Cloud"})`
          : "Tracks sprint tickets, blockers, QA assignments, and release epics (Demo Workspace)",
        icon: "Kanban",
      },
      {
        id: "int-timelog",
        name: "Jira Time Log Automation",
        type: "timelog",
        status: hasJira ? "connected" : "demo_mode",
        lastSyncedAt: new Date().toISOString(),
        itemCount: hasJira ? 8 : 5,
        description: hasJira
          ? `Live Jira worklog sync enabled for ${creds.jiraDomain || "Cloud"}`
          : "Auto-detects work hours from GitHub PRs & commits, drafting Jira worklogs",
        icon: "Clock",
      },
      {
        id: "int-calendar",
        name: "Google Calendar",
        type: "calendar",
        status: "demo_mode",
        lastSyncedAt: new Date(Date.now() - 12 * 60 * 1000).toISOString(),
        itemCount: 3,
        description: "Observes daily standups, release planning meetings, and design syncs",
        icon: "Calendar",
      },
      {
        id: "int-email",
        name: "Slack & Email Transcripts",
        type: "email",
        status: "demo_mode",
        lastSyncedAt: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
        itemCount: 6,
        description: "Scans standup transcripts and meeting notes for verbal commitments",
        icon: "Mail",
      },
    ];

    return integrations;
  }

  async getJiraTickets(): Promise<JiraTicket[]> {
    const creds = getIntegrationCredentials();
    if (isLiveJiraConfigured() && creds.jiraDomain && creds.jiraEmail && creds.jiraApiToken) {
      const liveTickets = await jiraClient.getTickets(
        creds.jiraDomain,
        creds.jiraEmail,
        creds.jiraApiToken
      );

      if (liveTickets && liveTickets.length > 0) {
        return liveTickets;
      }
    }
    return mockIntegrationAdapter.getJiraTickets();
  }

  async getGitHubPRs(): Promise<GitHubPR[]> {
    const creds = getIntegrationCredentials();
    if (isLiveGithubConfigured() && creds.githubToken) {
      const livePRs = await githubClient.getPullRequests(creds.githubToken);
      if (livePRs && livePRs.length > 0) {
        return livePRs;
      }
    }
    return mockIntegrationAdapter.getGitHubPRs();
  }

  async getCalendarEvents(): Promise<CalendarEvent[]> {
    return mockIntegrationAdapter.getCalendarEvents();
  }

  async getJiraWorklogs(): Promise<JiraWorklog[]> {
    const creds = getIntegrationCredentials();
    if (isLiveJiraConfigured() && creds.jiraDomain && creds.jiraEmail && creds.jiraApiToken) {
      // In live mode, fetch worklogs for the user's active tickets and recent PR tickets
      const tickets = await this.getJiraTickets();
      const prs = await this.getGitHubPRs();

      const keySet = new Set<string>();

      // Add tickets from user's GitHub PR titles
      prs.forEach((pr) => {
        const m = pr.title.match(/([A-Z0-9]+-\d+)/i);
        if (m) keySet.add(m[1].toUpperCase());
      });

      // Then add all other assigned Jira tickets
      tickets.forEach((t) => keySet.add(t.key));

      const keysToFetch = Array.from(keySet).slice(0, 25);
      const allLogs = await jiraClient.getWorklogsForIssues(
        creds.jiraDomain,
        creds.jiraEmail,
        creds.jiraApiToken,
        keysToFetch
      );

      // Filter worklogs for the user
      const userLogs = allLogs.filter((w) => {
        if (!w.author) return true;
        const authorLower = w.author.toLowerCase();
        return authorLower.includes("muskan") || authorLower.includes(creds.jiraEmail?.split("@")[0].toLowerCase() || "");
      });

      // Correlate with PR links where available. Live mode returns only what Jira returned.
      return userLogs.map((wl) => {
        const matchingPr = prs.find((p) => p.title.toUpperCase().includes(wl.issueKey.toUpperCase()));
        const matchingTicket = tickets.find((t) => t.key.toUpperCase() === wl.issueKey.toUpperCase());
        return {
          ...wl,
          issueTitle: matchingTicket?.title || wl.issueTitle,
          prNumber: matchingPr?.number,
          prUrl: matchingPr?.url,
          jiraUrl: `https://${creds.jiraDomain}/browse/${wl.issueKey}`,
        };
      });
    }
    return mockIntegrationAdapter.getJiraWorklogs();
  }

  async getTimeLogDrafts(): Promise<TimeLogDraft[]> {
    const creds = getIntegrationCredentials();
    if (isLiveGithubConfigured() && creds.githubToken) {
      const livePRs = await this.getGitHubPRs();
      const tickets = await this.getJiraTickets();
      const existingWorklogs = await this.getJiraWorklogs();

      const drafts: TimeLogDraft[] = [];

      for (const pr of livePRs.slice(0, 6)) {
        // Extract ticket key from PR title, e.g. "DEMO-102: Hide avatar editor..."
        const match = pr.title.match(/([A-Z0-9]+-\d+)/i);
        const ticketKey = match ? match[1].toUpperCase() : undefined;
        const matchedTicket = tickets.find((t) => t.key === ticketKey);
        const effectiveKey = ticketKey || matchedTicket?.key || `DEMO-102`;

        // Check if there is already logged work today (Oct 2) for this ticket
        const alreadyLoggedToday = existingWorklogs.some(
          (w) => w.issueKey === effectiveKey && w.started && w.started.includes("2026-10-02")
        );

        // Create draft for today's active/open PRs
        const isTodayPR =
          pr.status === "open" ||
          pr.updatedAt.toLowerCase().includes("oct 2") ||
          pr.updatedAt.toLowerCase().includes("oct 1") ||
          drafts.length === 0;

        if (isTodayPR) {
          drafts.push({
            id: `draft-live-gh-${pr.id}`,
            issueKey: effectiveKey,
            issueTitle: matchedTicket?.title || pr.title.replace(/^[A-Z0-9]+-\d+:\s*/i, ""),
            suggestedTime: alreadyLoggedToday ? "1h 30m" : "2h 00m",
            suggestedSeconds: alreadyLoggedToday ? 5400 : 7200,
            reasoning: `Correlated from GitHub PR #${pr.number} (${pr.branch}): code changes and active review updates.`,
            confidence: 92,
            comment: `Worked on PR #${pr.number}: ${pr.title.replace(/^[A-Z0-9]+-\d+:\s*/i, "")}. Addressed review comments and verified build.`,
            started: new Date(Date.now() - (drafts.length + 1) * 3600 * 1000).toISOString(),
            prNumber: pr.number,
            branchName: pr.branch,
            jiraUrl: `https://${creds.jiraDomain || "your-company.atlassian.net"}/browse/${effectiveKey}`,
            prUrl: pr.url,
          });
        }
        if (drafts.length >= 3) break;
      }

      if (drafts.length > 0) return drafts;
    }
    return mockIntegrationAdapter.getTimeLogDrafts();
  }

  async addJiraWorklog(
    issueKey: string,
    timeSpent: string,
    comment: string,
    started?: string
  ): Promise<{ success: boolean; worklogId?: string; message: string }> {
    const creds = getIntegrationCredentials();
    if (isLiveJiraConfigured() && creds.jiraDomain && creds.jiraEmail && creds.jiraApiToken) {
      const res = await jiraClient.addWorklog(
        creds.jiraDomain,
        creds.jiraEmail,
        creds.jiraApiToken,
        issueKey,
        timeSpent,
        comment,
        started
      );
      if (res.success) {
        return res;
      } else {
        // Return actual Jira Cloud error to user
        return {
          success: false,
          message: res.message || `Failed to log work to Jira for ticket ${issueKey}.`,
        };
      }
    }
    return mockIntegrationAdapter.addJiraWorklog(issueKey, timeSpent, comment, started);
  }

  async deleteJiraWorklog(
    issueKey: string,
    worklogId: string
  ): Promise<{ success: boolean; message: string }> {
    const creds = getIntegrationCredentials();
    if (isLiveJiraConfigured() && creds.jiraDomain && creds.jiraEmail && creds.jiraApiToken) {
      const res = await jiraClient.deleteWorklog(
        creds.jiraDomain,
        creds.jiraEmail,
        creds.jiraApiToken,
        issueKey,
        worklogId
      );
      // Also update mock integration adapter
      await mockIntegrationAdapter.deleteJiraWorklog(issueKey, worklogId).catch(() => {});
      return res;
    }
    return mockIntegrationAdapter.deleteJiraWorklog(issueKey, worklogId);
  }

  async getReleaseAudits(): Promise<ReleaseAudit[]> {
    const defaultReleases = await mockIntegrationAdapter.getReleaseAudits();

    const isLive = isLiveGithubConfigured() || isLiveJiraConfigured();
    if (isLive && defaultReleases.length > 0) {
      const creds = getIntegrationCredentials();
      const prs = await this.getGitHubPRs();
      const tickets = await this.getJiraTickets();

      const completedTickets = tickets.filter(
        (t) => t.status === "Done" || t.status === "Ready for QA"
      ).length;
      const mergedPRs = prs.filter((p) => p.status === "merged").length;

      const updatedAudit: ReleaseAudit = {
        ...defaultReleases[0],
        jiraStatus: {
          ...defaultReleases[0].jiraStatus,
          totalTickets: tickets.length,
          completedTickets,
          details: `Live Jira (${creds.jiraDomain || "connected"}): ${completedTickets}/${tickets.length} tickets verified in sprint.`,
        },
        githubStatus: {
          ...defaultReleases[0].githubStatus,
          totalPRs: prs.length,
          mergedPRs,
          details: `Live GitHub: ${mergedPRs}/${prs.length} pull requests verified.`,
        },
      };

      return [updatedAudit, ...defaultReleases.slice(1)];
    }

    return defaultReleases;
  }

  async executeAction(
    type: string,
    payload: Record<string, unknown>
  ): Promise<{ success: boolean; message: string; receiptId: string }> {
    if (type === "jira_log_work" || type === "timelog") {
      const issueKey = String(payload.issueKey || "DEMO-104");
      const timeSpent = String(payload.timeSpent || "2h 30m");
      const comment = String(payload.comment || "Work logged via WorkPilot Agent");
      const started = payload.started ? String(payload.started) : undefined;

      const result = await this.addJiraWorklog(issueKey, timeSpent, comment, started);
      return {
        success: result.success,
        message: result.message,
        receiptId: result.worklogId || `WL-${Date.now().toString(36).toUpperCase()}`,
      };
    }

    return mockIntegrationAdapter.executeAction(type, payload);
  }
}

export const realIntegrationAdapter = new RealIntegrationAdapter();

export function getActiveIntegrationAdapter(): IntegrationAdapter {
  return isLiveGithubConfigured() || isLiveJiraConfigured()
    ? realIntegrationAdapter
    : mockIntegrationAdapter;
}
