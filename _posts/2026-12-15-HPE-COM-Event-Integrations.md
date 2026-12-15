---
layout: post
title: "HPE COM Event Integrations: From HPE GreenLake and COM Events to AI-Assisted Investigation"
categories: ["Compute Ops Management"]
image: /assets/images/COM-Event-Integrations/banner.jpg
excerpt: Discover HPE COM Event Integrations, an open-source project that delivers HPE GreenLake platform and HPE Compute Ops Management webhook events to your ITSM, SIEM, ChatOps and monitoring tools, with durable delivery, de-duplication, raise/clear correlation, no inbound port into your network, and optional AI-assisted investigation of COM incidents from iLO evidence and HPE Customer Advisories.
tags:
  - greenlake
  - com
  - webhooks
  - AI
collapsible: true
collapsible_expanded: true
---

HPE GreenLake and HPE Compute Ops Management (COM) can both tell you the moment something happens. COM reports server changes: a server powers off, its health turns critical, or it loses its connection. The HPE GreenLake platform reports platform activity: a user signs in, a setting changes in the audit log, or a subscription is about to expire. Turning those signals into a message in your team's chat tool, a ticket in your ITSM tool, an entry in your SIEM, and a first diagnosis is a different matter.

In this post, I introduce [HPE COM Event Integrations](https://github.com/jullienl/HPE-COM-Event-Integrations), an open-source project I developed that receives HPE GreenLake and COM [webhooks](#g-webhook) and delivers them reliably to the tools your teams already use. For COM server incidents, it can also add an AI-assisted investigation before the event reaches them.

> 💡 New to some of the terms used in this post? Underlined terms show a short definition when you point to them, and all of them are listed in the [Glossary](#glossary) at the end of this post.

If you are new to COM webhooks, start with my article [Automating IT Operations with Compute Ops Management Webhooks]({{ site.baseurl }}/Implementing-webhooks-with-COM/). It explains how to create a COM webhook, write an event filter, and handle the verification handshake and the shared secret. For HPE GreenLake webhooks, see [Register a webhook in HPE GreenLake](https://github.com/jullienl/HPE-COM-Event-Integrations/blob/main/com-event-relay/README.md#register-a-webhook-in-hpe-greenlake) in the project documentation. This post builds on those basics and does not repeat them.

[↑ Back to Top](#)

# Why a dedicated integration layer?

HPE GreenLake and COM deliver each event as an HTTPS `POST` to one public endpoint. In theory, any tool that accepts webhooks could receive it directly. In practice, an enterprise integration quickly needs more:

- **Reachability**: HPE GreenLake and COM are [SaaS](#g-saas) services, so they can only call a public HTTPS endpoint. Your [ITSM](#g-itsm), [SIEM](#g-siem) or chat tool is usually private, and opening an inbound port into your network is rarely acceptable.
- **Reliability**: COM sends each event once and does not retry a failed delivery. HPE GreenLake retries for a while, but disables the webhook as soon as the endpoint returns certain errors. Either way, a slow or unavailable target can lose events or break the webhook.
- **Compatibility**: each source has its own security contract. COM expects its verification handshake and [shared secret](#g-shared-secret), and HPE GreenLake signs every event with an [HMAC](#g-hmac) signature and negotiates a delivery rate. Most targets support neither, and each target expects its own payload format.
- **Noise**: the same problem can be reported several times. Without [de-duplication](#g-de-duplication), every report becomes a new ticket.
- **Lifecycle**: a ticket opened when a server fails should close when it recovers. That needs the problem and its recovery to be linked.
- **Context**: an event such as `Server health CRITICAL` says that something is wrong, but not what, why, or what to do next.

HPE COM Event Integrations addresses all of these in one pipeline, for both sources, so you do not have to build them for each tool.

[↑ Back to Top](#)

# Two event sources, one pipeline

The project receives events from both HPE GreenLake and COM. Each source has its own webhook path and its own contract, and after authentication both feed the same normalization, de-duplication and delivery pipeline:

| | HPE Compute Ops Management | HPE GreenLake platform |
|---|---|---|
| Typical events | Server health, power, connection and subscription changes, COM alerts | Audit logs, expiring subscriptions and other platform events |
| Webhook path | `/com/webhook` | `/glp/webhook` |
| Payload | A full server snapshot or an alert | A [CloudEvent](#g-cloudevents) (`id`, `type`, `source`, `data`) |
| Activation | Verification handshake: the receiver echoes a challenge token | Verification CloudEvent: the receiver answers with an HMAC of the challenge |
| Event authentication | Shared secret in a header | HMAC-SHA256 signature of the body, with a second signature during secret rotation |
| Event lifecycle | Raise and clear: a recovery closes the matching ticket | Informational: no recovery event |
| AI-assisted investigation | Available | Not applicable: no server to diagnose |
{: .col1-20}

You can enable COM, HPE GreenLake or both on the same deployment, each with its own secret, and send both to the same targets. For example, COM server incidents can open tickets in ServiceNow while HPE GreenLake audit logs flow to Splunk, and both post to a Microsoft Teams channel.

[↑ Back to Top](#)

# What the project provides

- **HPE GreenLake and COM events**: both sources, each with its own contract, handled by the same pipeline and the same targets.
- **18 target adapters**: ServiceNow, Jira, Slack, Microsoft Teams, PagerDuty, Splunk, GitHub Issues and more, plus a generic webhook adapter for any other HTTP endpoint. You select them with one setting, `TARGETS`.
- **Multi-target delivery**: one event can be sent to several targets at once, for example a chat notification and a ticket.
- **Durable delivery**: a [queue](#g-queue) keeps every event until it is delivered. A failed delivery is retried, and an event that keeps failing is set aside instead of blocking the others.
- **De-duplication** and **raise/clear [correlation](#g-correlation)**: a repeated event does not open a second ticket, and for COM, the recovery closes the ticket that the problem opened.
- **No inbound port**: in the Relay + Shim model, your network only makes outbound connections.
- **Optional AI-assisted investigation** of COM incidents: [enrichers](#g-enricher) collect evidence from the server's [iLO](#g-ilo) and the matching [HPE Customer Advisories](#g-hpe-customer-advisory), and an AI agent turns them into an incident report.
- **Containers and runbooks**: every component is a container image, with end-to-end deployment runbooks for Azure, AWS and on-premises.

[↑ Back to Top](#)

# Architecture

The recommended deployment splits the work in two parts and puts a durable queue between them:

[![]( {{ site.baseurl }}/assets/images/COM-Event-Integrations/architecture.png)]( {{ site.baseurl }}/assets/images/COM-Event-Integrations/architecture.png){:class="img-800"}{: data-lightbox="gallery"}{: .bordered-image-thin}

- **[Relay](#g-relay)** (in Azure or AWS): the public HTTPS endpoint that HPE GreenLake and COM call, on one path per source. It runs the activation check of each source, verifies the COM shared secret or the HPE GreenLake signature, puts each valid event on the queue, and answers immediately. It does one job, so both sources always see a healthy endpoint.
- **Queue** (Azure Service Bus or Amazon SQS): the durable buffer. Events wait here if the next component is stopped or a target is down.
- **[Shim](#g-shim)** (on premises, in a container): pulls events from the queue over an outbound connection, then processes and delivers them. In software, a shim is a thin layer between two components that lets them work together without changing either of them.
- **Targets**: the tools that receive the events, through one [adapter](#g-target-adapter) per tool.

Inside the Shim, each event goes through the same stages:

[![]( {{ site.baseurl }}/assets/images/COM-Event-Integrations/shim-pipeline.png)]( {{ site.baseurl }}/assets/images/COM-Event-Integrations/shim-pipeline.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

1. **Normalize**: the two sources use different formats. A COM server event is a full snapshot of the server, not a description of what changed, and an HPE GreenLake event is a CloudEvent. The Shim turns both into the same neutral event, with a title, a severity and the resource it concerns, so the adapters never depend on the source format.
2. **Correlate** (COM): a problem and its recovery get the same correlation key, such as `server:<serial>:power`, with the action `raise` for the problem and `clear` for the recovery. HPE GreenLake events are informational and have no recovery.
3. **De-duplicate**: the Shim remembers what it delivered to each target for a limited time, one hour by default, and skips repeats. HPE GreenLake events are recognized by their unique CloudEvent ID.
4. **Enrich** (optional, COM): add iLO evidence, an AI analysis and HPE Customer Advisories.
5. **Deliver**: each adapter turns the neutral event into the call its target expects. If a target fails, the event goes back to the queue, and the targets that already succeeded are not repeated.

[↑ Back to Top](#)

# Choose a deployment model

The project offers two deployment models that share the same processing code:

[![]( {{ site.baseurl }}/assets/images/COM-Event-Integrations/deployment-models.png)]( {{ site.baseurl }}/assets/images/COM-Event-Integrations/deployment-models.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

| | Relay + Shim | Bridge |
|---|---|---|
| Public HTTPS endpoint | Managed by Azure or AWS | You host it, with public DNS and a CA-signed certificate |
| Inbound port into your network | None | HTTPS is required |
| Durable buffer | Cloud queue (Azure Service Bus or Amazon SQS) | Optional on-disk spool |
| Components to deploy | Two: the Relay and the Shim | One container |
| Best when | The target is in a restricted or private network, or you want no inbound path | You can expose an HTTPS endpoint and want the smallest footprint |
{: .col1-25}

The README has a decision tree, [Which deployment should I choose?](https://github.com/jullienl/HPE-COM-Event-Integrations#which-deployment-should-i-choose), to help you decide.

[↑ Back to Top](#)

# Worked examples

## A COM server incident, from event to ticket

Here is what happens when a server is powered off, with two targets enabled, Mattermost for chat and GitHub Issues as a stand-in for an ITSM tool:

```text
   Server powered off
        -> COM detects the change and checks the webhook filter
        -> COM sends one HTTPS POST to the Relay
        -> Relay checks the secret, writes the event to the queue, answers 202
        -> Shim pulls the event, normalizes it, checks de-duplication
        -> Mattermost and GitHub adapters deliver it
        -> Shim confirms the event to the queue
```
{: .no-copy}

The chat channel receives a notification with the severity, the action and the server identity:

[![]( {{ site.baseurl }}/assets/images/COM-Event-Integrations/mattermost-raise.png)]( {{ site.baseurl }}/assets/images/COM-Event-Integrations/mattermost-raise.png){:class="img-800"}{: data-lightbox="gallery"}{: .bordered-image-thin}

At the same time, an issue is opened. Its label is the correlation key:

[![]( {{ site.baseurl }}/assets/images/COM-Event-Integrations/github-issue.png)]( {{ site.baseurl }}/assets/images/COM-Event-Integrations/github-issue.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

Now consider what happens next:

- **The same problem is reported again**: both targets skip it. There is no second message and no second ticket.
- **The server is powered back on**: a second webhook, with a filter for the opposite transition, reports the recovery. The Shim marks it as a `clear` with the same correlation key. The GitHub adapter finds the issue it opened and closes it, and the chat posts a `Resolved` message:

[![]( {{ site.baseurl }}/assets/images/COM-Event-Integrations/mattermost-resolved.png)]( {{ site.baseurl }}/assets/images/COM-Event-Integrations/mattermost-resolved.png){:class="img-800"}{: data-lightbox="gallery"}{: .bordered-image-thin}

> **Note**: COM must send both the problem and the recovery. A webhook that only matches the problem opens tickets that never close. The [raise and clear pattern]({{ site.baseurl }}/Implementing-webhooks-with-COM/#pairing-raise-and-clear-webhooks-for-ticketing-systems) in my webhooks article explains how to write the two filters.

## An HPE GreenLake platform event, from event to SIEM

HPE GreenLake events follow the same pipeline, with a different contract at the Relay and no recovery event. Here is what happens when an audit log event is generated, for example after a user changes a setting in the workspace, with Splunk and a chat channel as targets:

```text
   Audit log event in HPE GreenLake
        -> HPE GreenLake signs the CloudEvent with the webhook secret and sends it to /glp/webhook
        -> Relay verifies the HMAC signature, writes the event to the queue, answers immediately
        -> Shim pulls the event, normalizes it, checks de-duplication on the CloudEvent ID
        -> Splunk and chat adapters deliver it
        -> Shim confirms the event to the queue
```
{: .no-copy}

The Relay also answers the HPE GreenLake verification challenge when you create the webhook, and its rate-limit preflight before events are delivered. HPE GreenLake disables a webhook as soon as the endpoint returns certain errors, so a Relay that answers immediately and delivers asynchronously through the queue protects the webhook as well as the events.

Typical uses for HPE GreenLake events include sending audit logs to a SIEM for security monitoring and compliance, and notifying a team channel or opening a ticket before a subscription expires.

## Adding or changing a target

Adding a target is a configuration change: you add its name to `TARGETS` and provide its credentials. Nothing else in the pipeline changes, for either source.

[↑ Back to Top](#)

# AI-assisted incident investigation of COM events

The COM worked example above had an obvious cause, because the server was powered off on purpose. A real incident rarely looks like that. When an event says `Server health CRITICAL`, an engineer usually has to sign in to the iLO, read its logs, check the memory, fans, power supplies and storage, look for a matching HPE Customer Advisory, and only then write the ticket. This takes time and expertise, while the incident is already in progress.

The Shim can do this first investigation before it delivers the event, with two optional enrichers selected by one setting, `ENRICHERS`:

[![]( {{ site.baseurl }}/assets/images/COM-Event-Integrations/enrichers.png)]( {{ site.baseurl }}/assets/images/COM-Event-Integrations/enrichers.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

| Setting | What it adds |
|---|---|
| Not set | Nothing. The normalized event is delivered as is. |
| `hpe_advisories` | The HPE Customer Advisories of the firmware bundle that applies to the server, read from the COM API. |
| `ilo_ai` | Evidence read from the server's iLO through [Redfish](#g-redfish), analyzed by an AI agent. |
| `hpe_advisories,ilo_ai` | Both: the AI agent receives the event, the iLO evidence and the advisories. |
{: .col1-25}

## What the Shim reads from the iLO

The event only says that the health is critical. The iLO knows which component is at fault. When a problem event arrives, the `ilo_ai` enricher collects a small, focused set of evidence: the overall health and its subsystems, temperatures, fans and power supplies, memory, storage controllers and drives, and the Integrated Management Log (IML).

The evidence is kept small on purpose. Only unhealthy components are kept, with a count of the healthy ones, and only log entries that are not `OK`. A full sensor list or a complete log would mostly be noise, and could be too large for the AI to use.

## The AI Gateway

The Shim does not call an AI model itself. It sends the evidence to the **[AI Gateway](#g-ai-gateway)**, a separate open-source project I developped, [ai-gateway](https://github.com/jullienl/ai-gateway), that provides the `com-rca` [AI agent](#g-ai-agent) for [root cause analysis](#g-rca) of a COM incident:

[![]( {{ site.baseurl }}/assets/images/COM-Event-Integrations/ai-gateway.png)]( {{ site.baseurl }}/assets/images/COM-Event-Integrations/ai-gateway.png){:class="img-800"}{: data-lightbox="gallery"}{: .bordered-image-thin}

The AI Gateway can use a [large language model](#g-llm) from GitHub Copilot, OpenAI, Anthropic, or an on-premises OpenAI-compatible service. The two projects each own one side of the exchange: the AI Gateway owns the prompt and the connection to the model, and HPE COM Event Integrations owns the contract, the input it sends and the report it expects back. Any service that implements this contract can replace the AI Gateway.

## The incident report

The report is added to the event, so every target receives the same analysis. It contains a summary, the evidence the agent relied on, the likely root cause, a confidence level and recommended actions:

[![]( {{ site.baseurl }}/assets/images/COM-Event-Integrations/ai-report-mattermost.png)]( {{ site.baseurl }}/assets/images/COM-Event-Integrations/ai-report-mattermost.png){:class="img-800"}{: data-lightbox="gallery"}{: .bordered-image-thin}

With `hpe_advisories` enabled as well, the agent can cite a matching HPE Customer Advisory, with its link, when its title and component match the symptoms and the iLO evidence:

[![]( {{ site.baseurl }}/assets/images/COM-Event-Integrations/ai-report-advisories.png)]( {{ site.baseurl }}/assets/images/COM-Event-Integrations/ai-report-advisories.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

A few design choices matter here:

- **Guidance, not a verdict**: the report separates what was observed from what is only a hypothesis, and states its confidence. An engineer still verifies the hardware.
- **Fails safe**: if the iLO or the AI service cannot be reached, the event is still delivered, without the analysis.
- **Read-only**: the Shim uses a read-only iLO account and issues only `GET` requests.
- **Once per incident**: the analysis runs for a problem, never for a recovery, and the result is kept so a delivery retry does not pay for a second analysis.
- **COM events only**: HPE GreenLake events, such as audit logs, carry no server to diagnose, so they are always delivered without analysis.

[↑ Back to Top](#)

# Security by design

- **No inbound port**: in the Relay + Shim model, the Shim only makes outbound connections to the queue, the iLO and the targets.
- **Authenticated events, per source**: the Relay rejects any COM request without the shared secret, and any HPE GreenLake event whose HMAC-SHA256 signature does not match. HPE GreenLake secrets can be rotated without downtime, because the Relay accepts either of two signatures during the rotation.
- **Separate secrets**: each source is enabled by its own secret, so you can enable COM, HPE GreenLake or both.
- **Least privilege on the queue**: the Relay holds a key that can only send, and the Shim a key that can only listen.
- **Secrets in files**: passwords and keys are mounted as read-only files, not passed as container environment variables.
- **AI under your control**: with an on-premises OpenAI-compatible model, the evidence never leaves your environment, which helps with data residency and privacy requirements.

[↑ Back to Top](#)

# When to use a native COM integration instead

COM already offers native integrations with ServiceNow and HPE OpsRamp. If one of them meets your needs, it is normally the simplest option. Consider HPE COM Event Integrations when you need something the native integration does not provide:

- no inbound port into your network
- durable buffering and retry
- de-duplication and raise/clear correlation
- delivery to several targets at once
- a target without a native COM integration
- custom transformation or enrichment, such as the AI analysis
- one integration architecture for several products

Even with ServiceNow or OpsRamp, the Relay + Shim model is useful when the internal endpoint must stay private, or when you also want HPE GreenLake platform events in the same tools.

[↑ Back to Top](#)

# Get started

1. Read the [project README](https://github.com/jullienl/HPE-COM-Event-Integrations) to choose a deployment model and your targets.
2. Follow an end-to-end runbook:
    - [Azure Relay + on-premises Shim](https://github.com/jullienl/HPE-COM-Event-Integrations/blob/main/com-event-relay/docs/Deploy-End-to-End-to-Azure.md)
    - [AWS Relay + on-premises Shim](https://github.com/jullienl/HPE-COM-Event-Integrations/blob/main/com-event-relay/docs/Deploy-End-to-End-to-AWS.md)
    - [Bridge, single on-premises container](https://github.com/jullienl/HPE-COM-Event-Integrations/blob/main/com-event-bridge/docs/Deploy-End-to-End-On-Prem.md)
3. Register your webhooks and point them to the Relay:
    - For COM, see [Register the webhook in COM](https://github.com/jullienl/HPE-COM-Event-Integrations/blob/main/com-event-relay/README.md#register-the-webhook-in-com) and the [COM webhook filters](https://github.com/jullienl/HPE-COM-Event-Integrations/blob/main/com-event-core/README.md#com-webhook-filters-and-raise--clear-lifecycle) for health, power, connection, subscription and alerts.
    - For HPE GreenLake, see [Register a webhook in HPE GreenLake](https://github.com/jullienl/HPE-COM-Event-Integrations/blob/main/com-event-relay/README.md#register-a-webhook-in-hpe-greenlake).
4. Start with one target, then add others with `TARGETS`.
5. To try the AI analysis of COM incidents, deploy the [AI Gateway](https://github.com/jullienl/ai-gateway) with the model of your choice, following its [Operator Guide](https://github.com/jullienl/ai-gateway/blob/main/GUIDE.md), and enable `ENRICHERS`.

The container images are published on GitHub Container Registry: `ghcr.io/jullienl/com-event-relay`, `ghcr.io/jullienl/com-event-shim` and `ghcr.io/jullienl/com-event-bridge`.

> **Note**: Every adapter is fully implemented against its target's API. GitHub, Slack, Mattermost, Teams and Jira have been validated end to end against live targets. Validate the other adapters in your own environment before production use, and share your results.

HPE staff and partners can also follow the hands-on lab [From HPE COM Events to AIOps](https://hpelabs.github.io/COM-Events-to-AI-Investigation/), which walks through the whole pipeline with a real server, from COM webhook creation to the AI-assisted investigation. The lab covers COM events only.

This project is open source under the MIT license, and it is not an officially supported HPE product. Feedback, ideas and new adapters are welcome through [GitHub issues](https://github.com/jullienl/HPE-COM-Event-Integrations/issues).

[↑ Back to Top](#)

# Glossary

| Term | Meaning |
|---|---|
| <span id="g-ai-agent"></span>**AI agent** | A program that uses an LLM with a defined role and instructions to perform a task. Here, the `com-rca` agent analyzes a COM incident and writes a report. |
| <span id="g-ai-gateway"></span>**AI Gateway** | A separate open-source service that receives analysis requests from the Shim, calls the LLM, and returns a structured report. |
| <span id="g-cloudevents"></span>**CloudEvent** | An event in the CloudEvents format, a CNCF standard with fields such as `id`, `type`, `source` and `data`. HPE GreenLake platform webhooks use this format. |
| <span id="g-correlation"></span>**Correlation (raise/clear)** | Linking a COM recovery event to the incident that the problem event opened, so the ticket can be closed automatically when the server recovers. The link uses a correlation key, such as `server:<serial>:power`. |
| <span id="g-de-duplication"></span>**De-duplication** | Recognizing that an event was already delivered, so that a repeated event does not create a second message or ticket. |
| <span id="g-enricher"></span>**Enricher** | A stage of the Shim that adds information to a COM event before delivery, such as iLO evidence, an AI analysis or HPE Customer Advisories. You select enrichers with the `ENRICHERS` setting. |
| <span id="g-hmac"></span>**HMAC** | Hash-based Message Authentication Code. A signature computed from the message and a secret. HPE GreenLake signs each webhook event with HMAC-SHA256, so the receiver can check that the event is authentic and unchanged. |
| <span id="g-hpe-customer-advisory"></span>**HPE Customer Advisory** | A notice published by HPE about a known issue, its affected products and firmware, and the recommended fix. |
| <span id="g-ilo"></span>**iLO** | HPE Integrated Lights-Out. The management processor of HPE ProLiant servers. It exposes the hardware state, logs and settings through the Redfish API. |
| <span id="g-itsm"></span>**ITSM** | IT Service Management. The processes and tools, such as ServiceNow, Jira Service Management or Halo, that teams use to track incidents, problems and changes as tickets. |
| <span id="g-llm"></span>**LLM** | Large Language Model. The AI model, such as GPT or Claude, that reads the evidence and writes the analysis. |
| <span id="g-queue"></span>**Queue** | A durable buffer, such as Azure Service Bus or Amazon SQS, that keeps each event until the Shim confirms it processed it. Events that fail too many times move to a dead-letter queue for investigation. |
| <span id="g-rca"></span>**RCA** | Root Cause Analysis. The investigation that identifies why an incident happened, not only what happened. |
| <span id="g-redfish"></span>**Redfish** | The DMTF standard REST API for server management. The Shim uses it to read evidence from the iLO. |
| <span id="g-relay"></span>**Relay** | The public HTTPS endpoint of the project, hosted in Azure or AWS. It receives HPE GreenLake and COM webhooks, authenticates them, and puts each event on the queue. |
| <span id="g-saas"></span>**SaaS** | Software as a Service. Software hosted and operated by the provider, such as HPE GreenLake and COM, that you use over the internet. |
| <span id="g-shared-secret"></span>**Shared secret** | A value known only by COM and the Relay. COM sends it in a header with every event, so the Relay can reject requests that do not come from your webhook. |
| <span id="g-shim"></span>**Shim** | The component that runs in your network. It pulls events from the queue, then normalizes, de-duplicates, enriches and delivers them to your targets. |
| <span id="g-siem"></span>**SIEM** | Security Information and Event Management. A platform, such as Splunk or Microsoft Sentinel, that collects and analyzes events and logs, such as HPE GreenLake audit logs, to detect security threats and support audits. |
| <span id="g-target-adapter"></span>**Target adapter** | The part of the Shim that sends an event to one destination, such as ServiceNow, Slack or GitHub Issues. You select adapters with the `TARGETS` setting. |
| <span id="g-webhook"></span>**Webhook** | An HTTPS request that a service sends automatically when something happens. HPE GreenLake and COM send a webhook to the Relay each time an event matches your subscription or filter. |
{: .col1-25}

[↑ Back to Top](#)
