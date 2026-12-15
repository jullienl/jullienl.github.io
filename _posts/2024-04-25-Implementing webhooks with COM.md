---
layout: post
title: "Automating IT Operations with Compute Ops Management Webhooks"
categories: ["Compute Ops Management"]
image: /assets/images/COM-Webhooks/banner.jpg
excerpt: Discover how HPE GreenLake Compute Ops Management webhooks can transform your IT operations by automating workflows, triggering real-time alerts, and integrating with tools like Make, Slack, and Notion—turning routine server management tasks into seamless, hands-free processes.
tags: 
  - greenlake
  - com  
mermaid: true
last_modified_at: 2026-09-03
collapsible: true
collapsible_expanded: true
---


In today's fast-paced digital landscape, operational efficiency isn't just nice to have; it's a cornerstone of success. But what if I told you there's a secret weapon that can turbocharge your operational processes? Enter [webhooks](#g-webhook)—an incredibly powerful tool when integrated with HPE GreenLake for Compute Ops Management ([COM](#g-com)).

Imagine having a high-powered alert system not just sounding alarms, but also triggering actions in real-time. That's exactly what webhooks do! They're like digital workhorses, tirelessly communicating between applications and kicking off automated workflows with precision.

Now, let's peel back the layers to discover how this impacts organizations like yours.


# What are webhooks?

At their core, webhooks are automated messages sent from apps when something happens. They're a way for apps to communicate and pass information along instantly, setting off a chain reaction of tasks without the need for manual intervention.


# The magic of automation

With Compute Ops Management, webhooks offer a seamless avenue for triggering events across your systems. When a specific event occurs—be it an outage, a new alert raised or a new server connection—webhooks spring into action, notifying your other tools and services, and initiating predefined operations tasks.

This integration translates to fewer hours lost to manual monitoring and more time reclaimed for innovation and strategy. It’s about letting technology take the wheel when it comes to routine, yet critical, tasks.

Take a common webhook use case: If a server unexpectedly goes offline—whether due to manual intervention or an automated script—a webhook can react immediately by dispatching an email notification to the relevant personnel and concurrently logging an incident in a designated database. This proactive approach ensures that teams are promptly alerted, allowing for swift action and minimizing potential downtime or disruptions.

In a webhook scenario, there is typically a source application (i.e., Compute Ops Management) that sends event notifications to a [webhook endpoint](#g-endpoint) (the destination URL) which is set up to receive and process these events.
 
<div class="mermaid">
graph LR;
    A["`**Compute Ops Management**
    [Source application]`"]
    B["`**Destination Application**
    [Webhook endpoint]`"];
    A--Webhook<br>(resource data)-->B
</div>   
<br/>
   
Here's a simple sequence diagram that illustrates a webhook process with COM:   
<br/>

<div class="mermaid">
sequenceDiagram
    autonumber
    actor User as User
    participant SourceApp as Compute Ops Management
    participant WebhookURL as Destination application<br>[Webhook endpoint]
    participant Handler as Event Handler

    User->>SourceApp: Perform action
    Note over SourceApp: Trigger event
    SourceApp->>WebhookURL: POST /event
    WebhookURL->>Handler: Invoke handler
    Handler->>WebhookURL: Process event
</div>
<br/>

Description of the different steps:

1. **Initiating the Process**   
A user starts interacting with Compute Ops Management or a specific state change occurs within the application, this is the point at which a webhook journey starts.

2. **The Trigger Event**   
As soon as a user performs an action or a specific state change occurs within the application, an event is triggered within Compute Ops Management. This event could be any number of activities pre-defined by the administrator as noteworthy—ranging from the deletion of a server group to the completion of a server firmware update, the addition of a new server, or the occurrence of unplanned events such as a server failure or an alert.

3. **Sending the Notification**   
The next step is crucial. Once an event occurs, Compute Ops Management—the source application—formulates an HTTP POST request. This request contains information about the event, essentially providing the most recent representation of the resource associated with that event. This POST request is directed towards a specific URL—the webhook URL—which is pre-configured to listen for such calls.

4. **Processing the Event**   
Upon receiving the POST request, the destination application at the webhook URL kicks into action. An event handler takes over, which is essentially a piece of code designed to process the incoming data. This handler might update a database, send out notification emails, or trigger other workflows as required.

5. **Completing the Loop**   
After the event has been processed according to the instructions laid out in the event handler, the loop comes to a close. The workflow ends until a new event is triggered, and the process starts all over again.


[↑ Back to Top](#)


# Available resources in Compute Ops Management

The concept of available resources in the context of webhooks refers to the different types of events or actions within an application or service that a webhook can be configured to listen for. With Compute Ops Management, you can set up webhooks to monitor a large range of event resources such as servers, alerts, groups, server settings, jobs, compliance checks, and firmware bundles. 

  > The process of creating webhooks in Compute Ops Management and the various resource types that are available are documented in the [API documentation](https://developer.greenlake.hpe.com/docs/greenlake/services/compute-ops-mgmt/webhooks/overview/). 


For each resource, certain specific properties are capable of initiating the dispatch of a webhook. These triggers are detailed in the table below:


| Resource Type | API Documentation | Monitorable Properties |
|---|---|---|
| `compute-ops/server` | [Get v1 server by ID](https://developer.greenlake.hpe.com/docs/greenlake/services/compute-ops-mgmt/public/openapi/compute-ops-mgmt-latest/operation/get_v1_server_by_id/) | `hardware`, `state`, `firmwareInventory`, `softwareInventory`, `lastFirmwareUpdate`, `tags`, `autoIloFwUpdate` |
| `compute-ops/alert` | [Get v1 server alerts](https://developer.greenlake.hpe.com/docs/greenlake/services/compute-ops-mgmt/public/openapi/compute-ops-mgmt-latest/operation/get_v1_server_alerts/) | N/A - no specific properties can be monitored. Will only send `Created` and `Deleted` events |
| `compute-ops/group` | [Get v1beta2 group by ID](https://developer.greenlake.hpe.com/docs/greenlake/services/compute-ops-mgmt/public/openapi/compute-ops-mgmt-latest/operation/get_v1beta2_group_by_id/) | `name`, `autoFwUpdateOnAdd`, `groupComplianceStatus`, `serverSettingsUris`, `devices`, `serverPolicies`, `autoAddServerTags` |
| `compute-ops/server-setting` | [Get v1beta1 server settings by ID](https://developer.greenlake.hpe.com/docs/greenlake/services/compute-ops-mgmt/public/openapi/compute-ops-mgmt-latest/operation/get_v1beta1_server_settings_by_id/) | `name`, `settings` |
| `compute-ops/job` | [Get v1beta3 job by ID](https://developer.greenlake.hpe.com/docs/greenlake/services/compute-ops-mgmt/public/openapi/compute-ops-mgmt-latest/operation/get_v1beta3_job_by_id/) | `state` |
| `compute-ops/group/compliance` | [Get v1beta2 compliance by compliance ID](https://developer.greenlake.hpe.com/docs/greenlake/services/compute-ops-mgmt/public/openapi/compute-ops-mgmt-latest/operation/get_v1beta2_compliance_by_compliance_id/#!c=200&path=id&t=response) | `complianceStatus` |
| `compute-ops/firmware-bundle` | [Get v1beta2 firmware bundle by id](https://developer.greenlake.hpe.com/docs/greenlake/services/compute-ops-mgmt/public/openapi/compute-ops-mgmt-latest/operation/get_v1beta2_firmware_bundle_by_id/) | `advistories`, `isActive` |


 > More information about these monitorable properties can be found in the related [API](#g-api) documentation which is linked in this table.

[↑ Back to Top](#)


# Filtering options

When setting up webhooks in Compute Ops Management, it is mandatory to specify [filters](#g-event-filter) using the `eventFilter` property. These filters determine which event payloads the webhook will transmit to its designated endpoint. The webhook operates on an opt-in basis, meaning that only events that align with the criteria defined in the `eventFilter` are dispatched to the receiving URL.

The following example illustrates a typical `POST` request [payload](#g-payload) that includes five mandatory attributes required to define a webhook via the COM API:
```json
{
  "name": "Webhook for any server events whose health summary transitions out of an OK state",
  "destination": "https://webhook-test.com/baea2fa0f8be4d546445c98253392058",
  "state": "ENABLED",
  "eventFilter": "type eq 'compute-ops/server' and old/hardware/health/summary eq 'OK' and changed/hardware/health/summary eq True",
  "headers": {
  }
}
```

Filters defined by the `eventFilter` property can be based on various attributes such as:

- **Event types**: Using expressions like `type eq` to match on the resource type.
- **Event operations**: Specifying the operation with `operation eq Created`, `Deleted`, or `Updated`.
- **Event changes**: Indicating modifications with `new`, `old`, and `changed` which relate to custom fields in the API's payload structure.

The specifics of these filter attributes are described in the following table:


<table>
<thead>
<tr>
<th>Property</th>
<th>Description</th>
<th>Example Values</th>
<th>Example <em>eventFilter</em></th>
<th>Result</th>
</tr>
</thead>
<tbody>
<tr>
<td><code class="language-text">type</code></td>
<td>Allows matching on <a href="https://developer.greenlake.hpe.com/docs/greenlake/services/compute-ops-mgmt/webhooks/resources/#resource-types">resource types</a></td>
<td><code class="language-text">compute-ops/job</code>, <code class="language-text">compute-ops/server</code></td>
<td><code class="language-text">type eq 'compute-ops/job'</code></td>
<td>Match all events related to jobs</td>
</tr>
<tr>
<td><code class="language-text">operation</code></td>
<td>Allows matching on different operations</td>
<td><code class="language-text">Created</code>, <code class="language-text">Deleted</code>, <code class="language-text">Updated</code></td>
<td><code class="language-text">type eq 'compute-ops/alert' and operation eq 'Created'</code></td>
<td>Match all events related to created alerts</td>
</tr>
<tr>
<td><code class="language-text">changed</code></td>
<td>Allows matching on <a href="https://developer.greenlake.hpe.com/docs/greenlake/services/compute-ops-mgmt/webhooks/resources/#resource-types">monitorable properties</a> if the value has changed</td>
<td><code class="language-text">changed/name</code>, <code class="language-text">changed/state</code></td>
<td><code class="language-text">type eq 'compute-ops/group' and changed/name eq True</code></td>
<td>Match any events related to groups whose <code class="language-text">name</code> property changed</td>
</tr>
<tr>
<td><code class="language-text">new</code></td>
<td>Allows matching on <a href="https://developer.greenlake.hpe.com/docs/greenlake/services/compute-ops-mgmt/webhooks/resources/#resource-types">monitorable properties</a> of the current state of the resource</td>
<td><code class="language-text">new/complianceStatus</code>, <code class="language-text">new/isActive</code></td>
<td><code class="language-text">type eq 'compute-ops/group' and new/groupComplianceStatus ne 'Compliant'</code></td>
<td>Match any events related to groups whose <code class="language-text">groupComplianceStatus</code> is not currently <code class="language-text">Compliant</code></td>
</tr>
<tr>
<td><code class="language-text">old</code></td>
<td>Allows matching on <a href="https://developer.greenlake.hpe.com/docs/greenlake/services/compute-ops-mgmt/webhooks/resources/#resource-types">monitorable properties</a> of the previous state of the resource</td>
<td><code class="language-text">old/devices</code>, <code class="language-text">old/settings</code></td>
<td><code class="language-text">type eq 'compute-ops/group' and old/name eq 'Group Name'</code></td>
<td>Match any events related to a group whose previous <code class="language-text">name</code> was "Group Name" until the group's name is changed again</td>
</tr>
<tr>
<td><code class="language-text">name</code></td>
<td>Alias for <code class="language-text">new/name</code></td>
<td></td>
<td><code class="language-text">type eq 'compute-ops/group' and name ne 'New Group'</code></td>
<td>Match any events related to groups whose current <code class="language-text">name</code> is not "New Group"</td>
</tr>
</tbody>
</table>


## New and Old

`new` and `old` can be employed to determine when to trigger webhooks based on changes in data. These filters can be used to monitor for specific updates or modifications that occur.

When an event occurs that modifies data, the system can look at the `new` state (the updated data) and the `old` state (the data before it was updated). Using these two snapshots, you can apply filters to decide whether to fire a webhook.

Suppose a group named "Group1" is created at the initial stage (referred to as event 0) and then, after a sequence of n events, its name is altered to "Group2". Using a filter with criteria such as `type eq 'compute-ops/group'` combined with `new/name eq 'Group1'`, you would capture all events from the start (event 0) up to but not including the event where the change occurs (event n-1). In contrast, if the filter is set to `old/name`, it targets a different set of events, in this case from event 1 through to the event where the update happens (event n).


## OData style filters

Filters use [OData](#g-odata) style filters as described in the [HPE GreenLake specification](https://developer.greenlake.hpe.com/docs/greenlake/services/compute-ops-mgmt/public/guide/#filtering).

The general syntax for an OData filter looks like `property op value` with:
- `property` refers to the field or property to filter on in the entity.
- `op` is the operator, such as `eq` (equals), `ne` (not equal), `gt` (greater than), `ge` (greater or equal), `lt` (less than), `le` (less or equal), etc.
- `value` is the value to compare against the property.

Logical Operators can also be used to combine conditions using `and`, `or`, and `not`. The nesting separator to specify a nested resource is `/` (e.g. `property eq 'compute-ops/group'`).


## Filter examples

Filtering with OData allows for both simple and complex querying possibilities, here are some examples:


- **To receive webhooks for all servers that transition to an unhealthy status** ([raise](#g-raise-clear)):

  ```txt
  type eq 'compute-ops/server' and old/hardware/health/summary eq 'OK' and changed/hardware/health/summary eq True
  ```

  => Match any server events whose health summary transitions out of an `OK` state


- **To receive webhooks for all servers that recover to a healthy status** (clear):

  ```txt
  type eq 'compute-ops/server' and new/hardware/health/summary eq 'OK' and changed/hardware/health/summary eq True
  ```

  => Match any server events whose health summary transitions back **into** an `OK` state

  **Note**: This is the mirror image of the previous filter. The raise filter keys off `old/...summary eq 'OK'` (the server *was* healthy and just left that state), whereas the clear filter keys off `new/...summary eq 'OK'` (the server *is now* healthy again after having been degraded). Together they capture both edges of the health transition. See [Pairing raise and clear webhooks for ticketing systems](#pairing-raise-and-clear-webhooks-for-ticketing-systems) below for how these two are typically used together.



- **To receive webhooks for all servers that are shut down** (raise):   
 
  ```txt
  type eq 'compute-ops/server' and old/hardware/powerState eq 'ON' and changed/hardware/powerState eq True
  ```
  => Match any server events whose power state transitions from `ON` to `OFF`

  **Note**: Make sure that the Boolean value `True` is used without quotes, as it represents a logical Boolean change (`True` or `False`) for the `powerState` property. `old` specifies the previous state of the `powerState` property (`ON`).


- **To receive webhooks for all servers that are powered back on** (clear):

  ```txt
  type eq 'compute-ops/server' and new/hardware/powerState eq 'ON' and changed/hardware/powerState eq True
  ```

  => Match any server events whose power state transitions back to `ON`

  **Note**: This is the mirror of the previous filter — the raise keys off `old/...powerState eq 'ON'` (the server *was* on and just went off), whereas the clear keys off `new/...powerState eq 'ON'` (the server *is now* back on). See [Pairing raise and clear webhooks for ticketing systems](#pairing-raise-and-clear-webhooks-for-ticketing-systems).


- **To receive webhooks for all servers that get disconnect from Compute Ops Management** (raise):   
  
  ```txt
  type eq 'compute-ops/server' and old/state/connected eq True and changed/state/connected eq True
  ```

  => Match any server events whose connected state transitions from `True` to `False`

  **Note**: The `connected` property of the servers API is a Boolean as indicated in the [API reference](https://developer.greenlake.hpe.com/docs/greenlake/services/compute-ops-mgmt/public/openapi/compute-ops-mgmt-latest/operation/get_v1beta2_server_by_id/#tag/servers-v1beta2/operation/get_v1beta2_server_by_id!c=200&path=state&t=response), therefore ensure you use the Boolean value `True` without enclosing it in quotation marks as they represent Boolean literals for both expressions because quotation marks would indicate a string type rather than a Boolean type:

  [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-1.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-1.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}


- **To receive webhooks for all servers that reconnect to Compute Ops Management** (clear):

  ```txt
  type eq 'compute-ops/server' and old/state/connected eq False and changed/state/connected eq True
  ```

  => Match any server events whose connected state transitions out of a `false` state, which occurs after the iLO establishes (or re-establishes) a connection with COM

  **Note**: This is the mirror of the disconnect filter above and closes the loop: the disconnect filter (`old/state/connected eq True`) is the *raise*, and this one (`old/state/connected eq False`) is the *clear*. The same filter also matches a brand-new server connecting to COM for the first time. See [Pairing raise and clear webhooks for ticketing systems](#pairing-raise-and-clear-webhooks-for-ticketing-systems).


- **To receive webhooks for all jobs that run a server firmware update**:

  ```txt
  type eq 'compute-ops/job' and contains(name, 'FirmwareUpdate.New') and new/state eq 'RUNNING'
  ```

  => Match any firmware update job events that have a new `state` set to `RUNNING`


- **To receive webhooks for all events within a specified group**:

  ```txt
  type eq 'compute-ops/group' and contains(name, 'Production')
  ```

  => Match all group events that have a `name` containing "Production"


- **To receive webhooks for all new firmware bundles that are available**:

  ```txt
  type eq 'compute-ops/firmware-bundle' and operation eq 'Created'
  ```

  => Match all events related to created firmware bundles

- **To receive webhooks for all servers added to COM that require activation**:

  ```txt
  type eq 'compute-ops/server' and operation eq 'Created'
  ```

  => Match any events related to servers that are assigned to a COM instance but with iLOs not connected to COM

[↑ Back to Top](#)


## Pairing raise and clear webhooks for ticketing systems

When you integrate COM webhooks with a ticketing or event-management system (ServiceNow, Jira, PagerDuty, an [ITSM](#g-itsm) tool, etc.), you rarely want to be notified of a problem only. You also want the case that was opened for that problem to be **closed automatically** once the condition clears, so that operators are not left manually reconciling stale tickets.

This is where a key characteristic of COM webhooks matters: a webhook is **opt-in and single-directional**. Its `eventFilter` describes **one** transition, and COM only sends the events that match it. A single filter such as `old/hardware/health/summary eq 'OK' and changed/hardware/health/summary eq True` captures the moment a server *leaves* the healthy state, but it will **never** fire when the server recovers. There is no "both directions" operator.

The common pattern is therefore to create **two webhooks that point to the same destination URL**, one for the *raise* transition and one for the *clear* transition:

| Purpose | Ticketing action | `eventFilter` |
|---|---|---|
| **Raise** (fault appears) | Open / create the ticket | `type eq 'compute-ops/server' and old/hardware/health/summary eq 'OK' and changed/hardware/health/summary eq True` |
| **Clear** (fault resolved) | Resolve / close the ticket | `type eq 'compute-ops/server' and new/hardware/health/summary eq 'OK' and changed/hardware/health/summary eq True` |

<br>

<div class="mermaid">
sequenceDiagram
    autonumber
    participant COM as Compute Ops Management
    participant EP as Destination (same endpoint)
    participant ITSM as Ticketing system

    Note over COM: Server health leaves OK
    COM->>EP: Raise webhook (old health OK)
    EP->>ITSM: Open ticket
    Note over COM: Server health returns to OK
    COM->>EP: Clear webhook (new health OK)
    EP->>ITSM: Close matching ticket
</div>
<br>

A few practical points when implementing this pattern:

- **Correlate the two events.** Your receiver needs to match the clear against the ticket opened by the raise. Use a stable identifier from the payload (for example the server's `id`/serial, and ideally the affected component) as the ticket's correlation/deduplication key, so the clear closes the *right* ticket.
- **The same idea applies to any monitorable transition**, not just health. You can pair power state (`powerState` `ON`↔`OFF`), connectivity (`state/connected` `True`↔`False`), or group compliance (`groupComplianceStatus` `Compliant`↔not compliant) the same way — one webhook per direction.
- **Alerts are a different model.** The `compute-ops/alert` resource only emits `Created` and `Deleted` events (no property transitions). If you prefer to drive tickets from alerts rather than from health transitions, map `operation eq 'Created'` to *open* and `operation eq 'Deleted'` to *close* instead.
- **Both webhooks share the destination, but are independent objects** — each has its own `id`, its own [handshake](#g-handshake), and its own status in COM. Enable, disable, or rotate the [shared secret](#securing-webhook-events-with-a-shared-secret) on each one individually.

[↑ Back to Top](#)


# Secure handshake mechanism

Compute Ops Management uses webhook verification through challenges in [headers](#g-header). This is a common security measure used by providers to verify the receiver's endpoint authenticity before starting to send webhook data.

Here's an overview of typical API request interactions that take place between Compute Ops Management and a webhook endpoint when a user initiates webhook creation:
<br>

<div class="mermaid">
sequenceDiagram
    autonumber
    actor User 
    participant SourceApp as Compute Ops Management
    participant WebhookURL as Destination<br>(webhook receiver's endpoint)

    User->>SourceApp: POST /webhooks
    Note right of User: Webhook creation<br>with among others<br>destination and filter <br>in json payload
    SourceApp->>User: 201 Created
    Note left of SourceApp: Acknowledge creation response<br>Returns webhook id<br>and webhook status as `PENDING`
    SourceApp->>WebhookURL: Verification GET Request (Challenge)
    Note right of SourceApp : Send request with a verification header:<br> x-compute-ops-mgmt-verification-challenge:&lt;token&gt;
    WebhookURL->>SourceApp: Challenge response
    Note left of WebhookURL : Response must return:<br>verification:&lt;token&gt;<br>content-type: application/json<br>status code: 200
    User->>SourceApp: GET /webhooks/&lt;id&gt;
    Note right of User: Retrieve webhook &lt;id&gt; information 
    SourceApp->>User: webhook data response
    Note left of SourceApp: Returns webhook status as `ACTIVE`
</div>
<br>


Description of the different requests:

- **Stage 1**: Webhook creation ([API Reference](https://developer.greenlake.hpe.com/docs/greenlake/services/compute-ops-mgmt/public/openapi/compute-ops-mgmt-latest/operation/post_v1beta1_webhooks/))

    - `POST` **Request**: Compute Ops Management offers an API that lets you register your webhook endpoint by sending a POST request containing the URL of your webhook listener, the events you wish to subscribe to, a name, a state and a header:

      
      ```
      POST /compute-ops-mgmt/v1beta1/webhooks
      Content-Type: application/json
      ```
      ```json
        {
            "name": "Webhook event for servers that get unhealthy",
            "destination": "https://hook.eu2.make.com/4wt8t3dswckl1s7hm98jilgv5fg6p",
            "state": "ENABLED",
            "eventFilter": "type eq 'compute-ops/server' and old/hardware/health/summary eq 'OK' and changed/hardware/health/summary eq True",
            "headers": {
            }
        }
      ```

      > When creating a webhook, five attributes are mandatory however it is not necessary to include extra headers so the `headers` field can be defined as an empty object `{}` at the time of creation.

- **Stage 2**: Creation confirmation response

    - Compute Ops Management acknowledges the creation and sends back a confirmation response. This response includes a `"status": "PENDING"` and an `id` associated with the webhook creation.

      ```http
      HTTP/1.1 201 Created
      ```
      ```json
        {
            "name": "Webhook event for servers that get unhealthy",
            "destination": "https://hook.eu2.make.com/4wt8t3dswckl1s7hm98jilgv5fg6p",
            "state": "ENABLED",
            "eventFilter": "type eq 'compute-ops/server' and old/hardware/health/summary eq 'OK' and changed/hardware/health/summary eq True",
            "type": "compute-ops-mgmt/webhook",
            "id": "200039ff-0c27-4d1f-aa7b-791d40dc4348",
            "generation": 1,
            "createdAt": "2024-04-16T15:22:58.205785Z",
            "updatedAt": "2024-04-16T15:22:58.245366Z",
            "status": "PENDING",
            "statusReason": "User enabled the webhook.",
            "resourceUri": "/compute-ops-mgmt/v1beta1/webhooks/200039ff-0c27-4d1f-aa7b-791d40dc4348",
            "deliveriesUri": "/compute-ops-mgmt/v1beta1/webhooks/200039ff-0c27-4d1f-aa7b-791d40dc4348/deliveries"
        }
      ```

- **Stage 3**: Verification Challenge

    - `GET` **Request** / **Challenge-Response**: Compute Ops Management sends a verification challenge to ensure the endpoint is valid before sending actual event data. The challenge involves the webhook endpoint responding with a specific body that includes the challenge string.

       ```
       GET https://hook.eu2.make.com/4wt8t3dswckl1s7hm98jilgv5fg6p
       Header: x-compute-ops-mgmt-verification-challenge: <verification_value>
       ```

- **Stage 4**: Challenge response

    - The webhook endpoint responds to the verification challenge by returning the challenge parameter received in the GET request. This confirms to Compute Ops Management that the endpoint is prepared to receive events.

      ```http
      HTTP/1.1 200 OK
      Content-Type: application/json
      ```
       ```json
        {
            "verification": "<verification_value>"
        }
       ```

       >  If the endpoint fails to respond with a response body containing the verification key and the corresponding string from the header, the webhook handshake will fail, leaving the webhook disabled.

- **Stage 5**: Webhook verification 

    - `GET` **Request**: The user retrieves webhook details using `id`, the webhook identifier associated with webhook creation.

       ```
       GET /compute-ops-mgmt/v1beta1/webhooks/200039ff-0c27-4d1f-aa7b-791d40dc4348
       ```

- **Stage 6**: Webhook data response
   
   - After a successful handshake, the Compute Ops Management response to the webhook GET request is:

     ```http
     HTTP/1.1 200 OK
     ```
     ```json
       {
           "name": "Webhook event for servers that get unhealthy",
            "destination": "https://hook.eu2.make.com/4wt8t3dswckl1s7hm98jilgv5fg6p",
            "state": "ENABLED",
            "eventFilter": "type eq 'compute-ops/server' and old/hardware/health/summary eq 'OK' and changed/hardware/health/summary eq True",
            "type": "compute-ops-mgmt/webhook",
            "id": "200039ff-0c27-4d1f-aa7b-791d40dc4348",
            "generation": 1,
            "createdAt": "2024-04-16T15:22:58.205785Z",
            "updatedAt": "2024-04-16T15:22:58.245366Z",
            "status": "ACTIVE",
            "statusReason": "Webhook handshake accepted.",
            "resourceUri": "/compute-ops-mgmt/v1beta1/webhooks/200039ff-0c27-4d1f-aa7b-791d40dc4348",
            "deliveriesUri": "/compute-ops-mgmt/v1beta1/webhooks/200039ff-0c27-4d1f-aa7b-791d40dc4348/deliveries"
        }
       ```

       > The webhook transitions to a `state` of `ENABLED` and a `status` of `ACTIVE` when the endpoint successfully responds with the expected verification body and returns a `200` status code.
         In addition, `statusReason` indicates `Webhook handshake accepted.`


    - After an unsuccessful handshake, the response is:

      ```http
      HTTP/1.1 200 OK
      ```
      ```json
      {
           "name": "Webhook event for servers that get unhealthy",
            "destination": "https://hook.eu2.make.com/4wt8t3dswckl1s7hm98jilgv5fg6p",
            "state": "DISABLED",
            "eventFilter": "type eq 'compute-ops/server' and old/hardware/health/summary eq 'OK' and changed/hardware/health/summary eq True",
            "type": "compute-ops-mgmt/webhook",
            "id": "200039ff-0c27-4d1f-aa7b-791d40dc4348",
            "generation": 1,
            "createdAt": "2024-04-16T15:22:58.205785Z",
            "updatedAt": "2024-04-16T15:22:58.245366Z",
            "status": "WARNING",
            "statusReason": "Incorrect handshake response.",
            "resourceUri": "/compute-ops-mgmt/v1beta1/webhooks/200039ff-0c27-4d1f-aa7b-791d40dc4348",
            "deliveriesUri": "/compute-ops-mgmt/v1beta1/webhooks/200039ff-0c27-4d1f-aa7b-791d40dc4348/deliveries"
        }
      ```

        > The webhook transitions to a `state` of `DISABLED` and a `status` of `WARNING` when the endpoint fails to respond with the expected body or when it returns a non-200 status code. 
          In addition, `statusReason` indicates `Incorrect handshake response.`

[↑ Back to Top](#)


# Securing webhook events with a shared secret

The handshake mechanism described above validates your endpoint to COM, but it does not solve the reverse problem: **how does your endpoint know that an incoming request genuinely comes from COM?**

By design, a webhook destination must be publicly reachable so that COM can post events to it. Unfortunately, "publicly reachable" also means that anyone on the internet who discovers your destination URL can send `POST` requests to it. Without an additional check, a malicious caller could inject **forged events** into your pipeline, resulting in bogus notifications, false tickets, or even a denial-of-service flood.

This is where the `headers` property of the webhook definition becomes useful. So far in this article the `headers` field has been left empty (`{}`), but it is designed precisely for this purpose: **any key/value pair you define there, COM attaches to every webhook request it sends** to your destination. By placing a secret token in this field, you create a **[shared secret](#g-shared-secret)** that only COM and your receiver know.


## Defining the shared secret at webhook creation

When creating (or updating) the webhook, add a custom header containing a long, random, unguessable value:

```json
{
  "name": "Webhook event for servers that get unhealthy",
  "destination": "https://example.com/webhookDestination",
  "state": "ENABLED",
  "eventFilter": "type eq 'compute-ops/server' and old/hardware/health/summary eq 'OK' and changed/hardware/health/summary eq True",
  "headers": {
    "X-Webhook-Secret": "s3cr3t-long-random-value-only-COM-and-your-endpoint-know"
  }
}
```

From now on, **every** event COM delivers to your destination will carry the header `X-Webhook-Secret: s3cr3t-...`.

  > Treat the webhook creation payload as sensitive, since it contains your secret. You can pick any header name you like (e.g. `X-Webhook-Secret`, `X-Api-Key`), as long as your receiver checks for the same one.


## Validating the shared secret at the receiver

Your event handler must then inspect this header on **every** incoming `POST` request, before processing the payload:

```python
EXPECTED_SECRET = get_secret("webhook-shared-secret")  # from a vault / secrets manager

def handle_webhook(request):
    received = request.headers.get("X-Webhook-Secret")

    # Constant-time comparison to avoid timing attacks
    if not received or not hmac.compare_digest(received, EXPECTED_SECRET):
        return Response(status=401)   # Reject: not from COM

    process_event(request.body)       # Accept: genuine COM event
    return Response(status=200)
```

- If the header **matches**, the caller knows the secret, so the request came from your COM webhook and is processed.
- If the header is **missing or incorrect**, the request is rejected (`401`/`403`) and dropped, so forged events from anonymous callers never enter your workflow.

This is the same shared-secret model used by providers such as GitHub and Stripe to authenticate their webhook calls.

The following diagram illustrates the decision the receiver makes on each incoming request:
<br>

<div class="mermaid">
flowchart TD
    A["Incoming POST<br>to webhook destination"] --> B{"Is the shared<br>secret header<br>present?"}
    B -- No --> R["Reject<br>HTTP 401 / 403"]
    B -- Yes --> C{"Does it match the<br>expected secret?<br>(constant-time compare)"}
    C -- No --> R
    C -- Yes --> P["Accept<br>Process the event<br>HTTP 200"]
    R --> Z["Event dropped<br>(never enters workflow)"]
</div>
<br>


## Security considerations

A few important points to keep in mind when relying on this mechanism:

| Consideration | Detail |
|---|---|
| **Always use HTTPS** | The header is transmitted in clear text inside the request. TLS is what prevents it from being intercepted in transit, so your destination must be an `https://` endpoint. |
| **Shared secret, not a signature** | COM sends a *static* header value (a bearer-style secret), not an HMAC signature computed over the payload. It proves the caller knows the secret, but does not, on its own, guarantee that the body was not altered. Over HTTPS this is generally sufficient. |
| **Constant-time comparison** | Compare the header using a constant-time function (e.g. `hmac.compare_digest`) to avoid leaking information through timing attacks. |
| **Store secrets securely** | Never hard-code the secret. Keep it in a secrets manager (e.g. HashiCorp Vault, Azure Key Vault, AWS Secrets Manager) on the receiver side. |
| **Rotate periodically** | To rotate the secret, `PATCH` the webhook `headers` with the new value and update your receiver's stored secret accordingly. |

  > Combining the handshake (which authenticates your endpoint to COM) with a shared secret header (which authenticates COM to your endpoint) gives you mutual assurance: COM knows it is talking to the right receiver, and your receiver knows it is processing genuine COM events.

[↑ Back to Top](#)


# Integrating COM webhooks with automation tools

To manage webhook events, you can use any programming language—such as Node.js, Python, or PHP—to set up a server that listens for webhook events. Alternatively, you can use tools like Zapier or Make (formerly known as Integromat), which have become very popular in the no-code/low-code arena. There are also solutions available from major providers like Google Cloud, Amazon Web Services (AWS), and Microsoft Azure.

Typical scenarios involving these tools include responding to server lifecycle events (e.g., startup, shutdown), auto-provisioning actions based on new server connections, handling maintenance notifications (such as when new firmware bundles are released), and deploying server updates. These tools help automate responses to webhooks for operational efficiency and provide real-time updates within the IT infrastructure.

When an event occurs—for instance, a server shutdown—Compute Ops Management sends a webhook to the configured endpoint with details. The receiver can then:

- Log the event in a third-party application like a CSV file, Google Sheets, Notion database, Airtable, etc.
- Send alerts via email, SMS, or chat applications such as Slack
- Trigger backup procedures
- Scale down operations in a load balancer
- Create a record in ServiceNow

And more - there are numerous potential applications!

## A step-by-step workflow creation guide with Make

To illustrate this, let's explore how to create a typical workflow using [Make](#g-make) (formerly known as Integromat).

Make is a powerful no-code/low-code automation tool that greatly enhances Compute Ops Management's webhook capabilities to streamline and automate workflows without requiring extensive coding knowledge. With its intuitive visual interface, complex integrations between various online services become much simpler, significantly reducing the time spent on manual tasks.

[![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-5.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-5.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}  


> Despite being no-code friendly, Make doesn't compromise on complexity. It supports multi-step integrations, enabling users to craft detailed processes that perform several actions across different platforms seamlessly.

The multifaceted automated workflow must handle the initial validation challenge issued during the setup of the COM webhook but also execute several actions each time a webhook is triggered by a server shutdown event. The workflow will include the following actions:
- Dispatch an email notification containing information about the impacted server to a designated inbox.
- Post an update to a specified Slack channel, detailing the shutdown server.
- Create a new record in a Notion database, cataloguing particulars of the affected server.

The following steps describe how to implement this [scenario](#g-scenario) in Make:

  1. [Setup your Make account](#1-setup-your-make-account)
  2. [Create a new scenario](#2-create-a-new-scenario)
  3. [Search and add the webhooks module](#3-search-and-add-the-webhooks-module)
  4. [Configure the webhook trigger](#4-configure-the-webhook-trigger)
  5. [Run the webhooks module once](#5-run-the-webhooks-module-once)
  6. [Create the webhook using the COM API](#6-create-the-webhook-using-the-com-api)
  7. [Create a variable to capture the verification challenge sent by COM](#7-create-a-variable-to-capture-the-verification-challenge-sent-by-com)
  8. [Renegotiate the webhook handshake to set the variable](#8-renegociate-the-webhook-handshake-to-set-the-variable)
  9. [Use the verification challenge in the webhook response](#9-use-the-verification-challenge-in-the-webhook-response)
  10. [Renegotiate the webhook handshake to generate the response](#10-renegociate-the-webhook-handshake-to-generate-the-response)
  11. [Check the webhook status in COM (optional)](#11-check-the-webhook-status-in-com-optional)
  12. [Enable header capture and validate the shared secret in Make](#12-enable-header-capture-and-validate-the-shared-secret-in-make)
  13. [Configure a variable to store the server tags](#13-configure-a-variable-to-store-the-server-tags)
  14. [Configure the event handlers](#14-Configure-the-event-handlers)
  15. [Scheduling and Activation](#15-scheduling-and-activation)
  16. [Trigger a webhook to test the full flow](#16-trigger-a-webhook-to-test-the-full-flow)

<a name="1-setup-your-make-account"></a>
   <br>
      
1. **Setup your Make account**
   
   - Sign in to your Make account.
   
   - If you don’t have an account, create one from [https://www.make.com/en](https://www.make.com/en).   

     > Make offers a free plan that includes 1,000 operations per month. This can be a good option if you're looking to test your COM webhooks. The operations quota can comfortably accommodate testing your COM webhook setup to see how the integration works and ensure that your workflow is correctly configured.  If your testing phase or ongoing usage consumes more than the allotted operations, you may need to consider upgrading to a higher-tier plan.
   <br>
<a name="2-create-a-new-scenario"></a>

2. **Create a new scenario**
  
   - Go to the Scenarios section and click on **Create a new scenario**.   
   <br>
<a name="3-search-and-add-the-webhooks-module"></a>

3. **Search and add the webhooks module**
   
   - Search for the Webhooks module then select **Custom webhook** and add it to the scenario.
      
     [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-3.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-3.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}  
 <br> 
<a name="4-configure-the-webhook-trigger"></a>

4. **Configure the webhook trigger**

   - Click on **Create a webhook** in the Webhooks module.

     [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-4.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-4.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}  

   - Set up the webhook by giving it a name and click on **Show advanced settings** and turn the **Get request headers** to **Yes**.
    
     [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-6.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-6.png){:class="img-400"}{: data-lightbox="gallery"}{: .bordered-image-thin}  

   - Save it to get the unique URL then copy the webhook URL by clicking on **Copy address to clipboard** then click **OK**.
    
     [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-7.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-7.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}  
   <br>
<a name="5-run-the-webhooks-module-once"></a>

5. **Run the webhooks module once**

    - Click on the **Run once** button. This action is necessary to capture the data structure that will be transmitted by COM when you create the webhook in the following step.  
      
      [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-12.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-12.png){:class="img-500"}{: data-lightbox="gallery"}{: .bordered-image-thin}  
  <br>
<a name="6-create-the-webhook-using-the-com-api"></a>

6. **Create the webhook using the COM API**

    - While the module in Make awaits incoming data, proceed with the following steps using your preferred tool or programming language:

        1. Construct a COM API request.
        2. Use the webhook URL you copied in step 4 as the destination attribute.
        3. Apply the proper filter for server shutdown events. This filter should include:
           - The server resource type.
           - The state change of the powerState property.

       The request should use: 

        ```
        POST /compute-ops-mgmt/v1beta1/webhooks
        Content-Type: application/json
        ```
        ```json
          {
              "name": "Webhook event for server shutdown",
              "destination": "<PASTE THE WEBHOOK URL COPIED EARLIER IM MAKE>",
              "state": "ENABLED",
              "eventFilter": "type eq 'compute-ops/server' and old/hardware/powerState eq 'ON' and changed/hardware/powerState eq True",
              "headers": {
                  "X-Webhook-Secret": "s3cr3t-long-random-value-only-COM-and-your-scenario-know"
              }
          }
        ```

    
        > For this step, you can refer to my Postman public collection for Compute Ops Managment. In the [Webhooks](https://www.postman.com/jullienl/workspace/lionel-jullien-s-public-workspace/folder/991177-71b32a6f-361a-4ac5-88fc-27975cad01f9) folder, you'll find several examples of webhook creation requests including the webhook for server shutdown events.

        >   [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-11.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-11.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}  

        > These examples should assist you in creating your own webhooks successfully.

        > **Adding a shared secret header (recommended)**: In the payload above, the `headers` field includes a custom `X-Webhook-Secret` header, as described in the [Securing webhook events with a shared secret](#securing-webhook-events-with-a-shared-secret) section. COM will attach this header to every event it sends to your Make endpoint, allowing your scenario to reject any request that does not carry the correct secret. Since a Make webhook URL is publicly reachable, this is strongly recommended to prevent anyone who discovers the URL from injecting forged events into your scenario. The steps below explain how to validate it in Make.

   

    - Send the request to create the webhook. Verify that the COM API responds with a `201 Created` status code, indicating successful creation. The response body should indicate a status of `PENDING`.
      
      [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-8.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-8.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}   

    - Ensure you record the Webhook ID returned by the webhook creation request. You will need this ID later to update the webhook in order to renegotiate the handshake.
    
        [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-20.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-20.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}  
      
        > **Note**: If you run a `GET /compute-ops-mgmt/v1beta1/webhooks/<webhook-id>`, you should notice that the webhook status is set to `WARNING` with the reason being an `Incorrect handshake response`. This behavior is expected because Make has not responded with the verification challenge as COM anticipates. Steps 7 and 8 are designed to address this issue.

        >  [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-21.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-21.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}  


    - In Make, check that the Run once task has stopped and that the webhooks module has turned green, indicating that data has been received.

      [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-14.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-14.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin}  
  <br>
<a name="7-create-a-variable-to-capture-the-verification-challenge-sent-by-com"></a>

7. **Create a variable to capture the verification challenge sent by COM**

    - Click on **+** to add another module 

      [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-9.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-9.png){:class="img-400"}{: data-lightbox="gallery"}{: .bordered-image-thin}  

    - Search for the Tools module then select **Set variable**
    
      [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-10.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-10.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}  

    - Enter **verification** as the variable name and for the variable value, enter:
      
      \{\{get(toCollection(;&quot;name&quot;;&quot;value&quot;); &quot;x-compute-ops-mgmt-verification-challenge&quot;)\}\}

      > The `toCollection()` function is being called with arguments. This function converts the HTTP header object into a collection for easier access. The `get()` is used to retrieve the value of `x-compute-ops-mgmt-verification-challenge` available in the header collection.
      
        [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-15.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-15.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}  
    
    - Click just after `toCollection(`:
  
      [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-24.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-24.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}
          

    - Click on the `Headers[]` item from the Make mapping pane:

      [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-25.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-25.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}

      > The Make mapping pane allows users to connect data outputs from one module to inputs in another. It enables drag-and-drop functionality for easy mapping, and supports the use of functions and formulas to manipulate data as it moves between modules. This feature is central to creating workflows that automate tasks by integrating various apps and services within Make scenarios.

      > `Headers[]` represents the variable holding headers from the first module, the Webhooks module. This is where the verification challenge sent by COM is found.

    - Click on **OK**:

      [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-26.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-26.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}   
      
    - Click on **Run once** 

      [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-27.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-27.png){:class="img-500"}{: data-lightbox="gallery"}{: .bordered-image-thin} 
  <br>
<br>
<a name="8-renegociate-the-webhook-handshake-to-set-the-variable"></a>

8. **Renegotiate the webhook handshake to set the variable**

    - For the moment, the `verification` variable just set is not populated, and you need to ask COM to renegotiate the handshake again. To do so, you have to modify the existing webhook by sending a `PATCH` request with the previously used payload, targeting the webhook ID recorded earlier:

        ```
          PATCH /compute-ops-mgmt/v1beta1/webhooks/<webhook-id>
          Content-Type: application/merge-patch+json
        ```
        ```json
            {
              "name": "Webhook event for server shutdown",
              "destination": "<PASTE THE WEBHOOK URL COPIED EARLIER IM MAKE>",
              "state": "ENABLED",
              "eventFilter": "type eq 'compute-ops/server' and old/hardware/powerState eq 'ON' and changed/hardware/powerState eq True",
              "headers": {
                  "X-Webhook-Secret": "s3cr3t-long-random-value-only-COM-and-your-scenario-know"
              }
            }
        ```

        > **Note**: Since this is a `merge-patch` request, be sure to include the `X-Webhook-Secret` header again in the `headers` field. Sending an empty `headers: {}` would remove the shared secret you defined in step 6.
    
      [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-31.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-31.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    - Once the request has been sent, return to the Make interface and verify that the execution stopped and the status of all modules is green:
  
      [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-28.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-28.png){:class="img-500"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    - You can click on the output details and verify that the `verification` variable value is now populated:

      [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-29.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-29.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}  
  <br>
<a name="9-use-the-verification-challenge-in-the-webhook-response"></a>

9. **Use the verification challenge in the webhook response**

    - In the next step, you need to add another module that will generate the response expected by COM. From the Tools module, click on **+** and add the **Webhook response** module.

      [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-16.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-16.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    - Leave the status as **200**. Click on the body field, and enter:
    
        {&quot;verification&quot;: &quot;&quot;}
    
      [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-17.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-17.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

    - Then drag and drop `verification` from the Make mapping pane between the last two quotes:

      [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-30.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-30.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

    - Click on **Show advanced settings** then **Add item** then enter the following header: 
      - Key: `content-type` 
      - Value: `application/json`   
      <br>
      [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-18.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-18.png){:class="img-400"}{: data-lightbox="gallery"}{: .bordered-image-thin}   
    <br>
    - Click on **OK** then click on **Run once** 

      [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-22.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-22.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}
 <br>
<br>
<a name="10-renegociate-the-webhook-handshake-to-generate-the-response"></a>

10. **Renegotiate the webhook handshake to generate the response**

      - The Make scenario is now ready to return the verification challenge key to COM to enable the handshake mechanism. To force renegotiation, you can run the PATCH request again using the same payload content targeting the same webhook ID.

        [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-32.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-32.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}

      - Once the `PATCH` request has been executed, return to Make and verify that all modules are displaying a green status and that the response body now includes the verification token:

        [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-33.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-33.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}
 <br>
<br>
<a name="11-check-the-webhook-status-in-com-optional"></a>

11. **Check the webhook status in COM (optional)**

      - To verify that the webhook status is now `ACTIVE`, you can perform a `GET` request:

    
        ```
          GET /compute-ops-mgmt/v1beta1/webhooks/<webhook-id>
        ```

        [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-35.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-35.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}
 <br>
<br>
<a name="12-enable-header-capture-and-validate-the-shared-secret-in-make"></a>

12. **Enable header capture and validate the shared secret in Make**: 
    
      Because the Make Webhooks module was configured with **Get request headers** set to **Yes** in [step 4](#4-configure-the-webhook-trigger), the incoming `X-Webhook-Secret` header sent by COM is available in this scenario. To ensure only genuine COM events are processed, add a **filter** on the connection leaving the Webhooks module so that the flow only continues when the header matches your expected secret:
      
      1. Hover over the connection line just after the Webhooks module and click the **wrench (Set up a filter)** icon.

          [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-35a.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-35a.png){:class="img-500"}{: data-lightbox="gallery"}{: .bordered-image-thin}

      2. Give the filter a label such as `Valid shared secret`.
      3. In the first condition field, build the following expression to extract the header value from the incoming request:
      
          \{\{get(toCollection(Headers[]; &quot;name&quot;; &quot;value&quot;); &quot;x-webhook-secret&quot;)\}\}

          > **Important: Do not type** `Headers[]` **as plain text**: `Headers[]` is a mapped variable, not literal text. You must insert it by clicking the **`Headers[]`** item in the Make mapping pane (the output of the Webhooks module), exactly as you did in [step 7](#7-create-a-variable-to-capture-the-verification-challenge-sent-by-com). To build the expression, type `get(toCollection(`, then click the `Headers[]` item from the mapping pane to insert the real reference, and finish typing `; "name"; "value"); "x-webhook-secret")`. If you type the word `Headers[]` by hand instead of mapping it, `toCollection()` receives an invalid input, returns an empty value, and the filter blocks every request.
     
          > This reuses the same `toCollection()` / `get()` technique used earlier in [step 7](#7-create-a-variable-to-capture-the-verification-challenge-sent-by-com) to capture the verification challenge header, but this time it retrieves the `x-webhook-secret` header instead.

          > **Header name case**: use the header name in **lowercase** (`x-webhook-secret`), even though you defined it as `X-Webhook-Secret` in the webhook payload. Make normalizes all incoming HTTP header names to lowercase when it stores them in the `Headers[]` collection, and the `get()` function is case-sensitive. Looking up `X-Webhook-Secret` would return an empty value and your filter would block every request. This is the same reason the verification challenge header in step 7 is referenced in lowercase.
      
      4. Set the operator to **Text operators: Equal to**.
      5. In the second field, enter the exact secret value you defined in the webhook payload (e.g. `s3cr3t-long-random-value-only-COM-and-your-scenario-know`).

          [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-35b.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-35b.png){:class="img-500"}{: data-lightbox="gallery"}{: .bordered-image-thin}

      6. Click **Save**.
      
      With this filter in place, any request that does not carry the correct `X-Webhook-Secret` value is discarded and the downstream modules never run, so forged events from anonymous callers are ignored.
      
      > **Security tips**: store the secret in a Make [custom variable](https://www.make.com/en/help/scenarios/custom-variables) rather than hard-coding it inline, always keep your endpoint on HTTPS (the header travels in clear text inside the request), and rotate the secret periodically by updating both the COM webhook `headers` (via a `PATCH` request) and the value referenced in your scenario.
 <br>
<br>
<a name="13-configure-a-variable-to-store-the-server-tags"></a>

13. **Configure a variable to store the server tags**
      
      The webhook data that Make will receive from COM will include server resource data, including Tags information. 
      
      Server tags are a form of metadata used in COM to categorize and organize server resources. It serves an essential role in facilitating the search, filter, and management of resources according to various specified criteria, such as purpose, owner, environment, among others. The `tags` property is structured into key-value pairs as shown below:

      ```json
        "tags": {
                      "Location": "Houston",
                      "Owner": "James"
                }
      ```
      Given the importance of tags in facilitating server identification, it's clear that our Make scenario must include a mechanism to process tag information found within the server resource. 
      
       > Toward the end of this blog, I'll demonstrate an enhanced scenario utilizing tags.

      This process will involve converting the key-value pair structure into a human-readable text format, which might look like the following:

      ```text
      Tag1:Location/Houston
      Tag2:Owner/James
      ```     
      
      To do this, you need to add 3 modules:

      1. Transform the tags structure into an array: 
      
          - Add the module **Tools**: **Set variable**.

              [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-46.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-46.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}
          
          - For the variable name, enter `tagsArray` and for the value `{% raw %}{{toArray(1.tags)}}{% endraw %}`.

              [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-47.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-47.png){:class="img-500"}{: data-lightbox="gallery"}{: .bordered-image-thin}

      2. Split the array into individual elements: 
      
          - Add the module **Iterator**.

              [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-48.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-48.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}
          
          - In the Array field, drag and drop the `tagsArray` variable from module `4`:

              [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-49.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-49.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}

      3. Combine multiple tag items into a single text block: 
      
          - Add the module **Tools**: **Text aggregator**.

              [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-50.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-50.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}
          
          - For the source module, select `Iterator [5]` and for the text, enter: 
            
            `{% raw %}Tag:{{5.value}}/{{5.key}}{% endraw %}`  

              [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-51.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-51.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}

          - Then drag and drop the `Bundle order position` variable from module `5` between **Tag** and **:** 
          
              [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-52.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-52.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}

          - Click on **Show advanced settings**, then select **New row** for the **Row separator** option: 
          
              [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-53.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-53.png){:class="img-500"}{: data-lightbox="gallery"}{: .bordered-image-thin}

            This aggregator module will generate text in the format of `Tag1:Owner/James` when there is one tag. When there are two or more tags, the row separator option ensures that additional tags are displayed on new lines such as:
            ```
            Tag1:Location/Houston
            Tag2:Owner/James
            ```

       The initialization process has been successfully completed. 
        
       [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-54.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-54.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}
                
       You may now proceed to configure the event handlers, which will enable the triggering of specific actions.
 <br>
<br>
<a name="14-Configure-the-event-handlers"></a>

14. **Configure the event handlers**

      To configure the following actions: sending an email, posting on a Slack channel, and adding a record in a Notion database, a router module in Make is essential. The router module enables you to create multiple branches within your scenario, allowing different actions to take place either conditionally or in parallel. For this particular scenario, no conditions will be used since I want to trigger various actions from the same webhook event concurrently. The router effectively manages these simultaneous executions, ensuring that each action is processed without the need for any conditional logic.

      - From the Webhooks response module, click on **+** and add the **Router** module:

          [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-36.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-36.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}
        

      - Let's begin with the action to post a message on a Slack channel, click on the first **+** sign to add a new module, then select the **Slack**: **Create a message** module:

          [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-37.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-37.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}
        
      - Once you select the **Create a message** action, you will need to configure it with the necessary details: 

          - Connect to your Slack account if not already connected. Refer to the Make online help for more information.
          - Select the channel where the message will be posted.
          - Enter the message you want to send. As an example, you can use the following content in the block field:

            ```
            {% raw  %}{
                  "type": "home",	
                  "blocks":  [
                      {			
                        "type": "section",
                        "text": {
                              "type": "mrkdwn",
                              "text": ":warning: Server *{{1.name}}* has just been shut down ! "
                        }
                      },	
                      {
                        "type": "section",
                        "text": {
                          "type": "mrkdwn",
                          "text": " - *iLO*: {{1.hardware.bmc.ip}}"
                        }
                      },
                      {
                        "type": "section",
                        "text": {
                          "type": "mrkdwn",
                          "text": " - *S/N*: {{1.hardware.serialNumber}}"
                        }
                      },	
                      {
                        "type": "section",
                        "text": {
                          "type": "mrkdwn",
                          "text": " - *Model*: {{1.hardware.model}}"
                        }
                      },
                      {
                        "type": "section",			
                              "text": {
                          "type": "mrkdwn",
                          "text": " - {{replace(6.text; newline; space + "-" + space)}}"
                          }
                      }
                  ]
            }{% endraw %}
            ```

            > This example includes variable names defined with double curly braces, such as `{% raw %}{{1.hardware.model}}{% endraw %}`; this syntax is used to define variables in Make. The prefix `1.` specifies the first module, and `hardware.model` accesses the model attribute within the hardware property of the webhook data sent by COM. The goal is to display the server's model, serial number, tags, and iLO IP address in the Slack message to provide better insight into the system's details. The `replace()` function is used for tags, to remove newline characters contained in the text variable that was constructed earlier in module `6`.

            > To build an interactive block message, you can use [Block Kit Builder](https://app.slack.com/block-kit-builder/).

          - Once the block is set, click **OK**.

            [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-39.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-39.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}
          
          - Let's continue with the action to send a message to an email recipient, click on the second **+** sign to add another module, then select the **Email**: **Send an Email** module:

            [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-40.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-40.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}

          - Once you select the **Send an Email** action, you will need to configure it with the necessary details:

            - Create a connection to your email account if not already done. You can connect your email account to Make using different methods such as using a Gmail account, an IMAP, or a Microsoft SMTP/IMAP OAuth connection. Refer to the Make online help for more information.

            - In the **To** field, add a recipient email address and enter the subject you want to have.

            - Enter the message you want to send. As an example, you can use the following HTML in the content field:

              ```html
                {% raw  %}<!DOCTYPE html>
                <html lang="en">
                <head>
                    <meta charset="UTF-8">
                    <title>Server Notification</title>
                </head>
                <body>
                    <p>Server <strong>{{1.name}}</strong> has just been shut down!</p>

                    <ul>
                        <li><strong>Model:</strong> {{1.hardware.model}}</li>
                        <li><strong>iLO:</strong> {{1.hardware.bmc.ip}}</li>
                        <li><strong>SN:</strong> {{1.hardware.serialNumber}}</li>
                        <li>{{6.text}}</li>
                    </ul>
                </body>
                </html>{% endraw %}
              ```

            - Configure any additional options then click **OK**.

              [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-41.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-41.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin} 


      - For the final action in this scenario, I aim to create a record in a Notion database to capture historical activity. Click on the router module to add another module, and then select the **Notion**: **Create a Database Item** module:

          [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-42.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-42.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}

          - Connect to your Notion account if not already connected. Refer to the Make online help for more information.

              > Notion is an all-in-one workspace application that allows users to create, organize, and collaborate on notes, tasks, databases, and documents. It combines the functionalities of note-taking, project management, and database management into a single, flexible platform for personal use or team collaboration.

          - Select the database where the record will be created. Use the **Select from the list** option, then click on the **Search** button. You can press the **OK** button directly afterward, even without providing any query parameters:

            [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-44.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-44.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin}

          - Then select the database to record the shutdown events:

            [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-45.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-45.png){:class="img-400"}{: data-lightbox="gallery"}{: .bordered-image-thin}
        
            > To learn about Notion database and how to create one, see [Intro to databases](https://www.notion.so/help/intro-to-databases) and [Creating a database](https://www.notion.so/help/guides/creating-a-database). 

          - For this example, you need to create a database in Notion with the following properties:
            
            1. **Date**, Type: `Date`
            2. **Name**, Type: `Title`
            3. **Serial Number**, type: `Multi-select`
            4. **Model**, Type: `Text`
            5. **Health**, Type: `Status`- Show as: `Select` - To-do: `OK` (Green), `WARNING` (Orange), `CRITICAL` (Red), `NOT_PRESENT`, `READY`, `UNKNOWN`
            6. **iLO**, Type: `URL`
            7. **Fixed?**, Type: `Checkbox`
            8. **Tags**, Type: `Text`   
            <br>

            > The `Fixed?` property is used as a Boolean flag to indicate the resolution status of a server shutdown problem.
            
            [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-43.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-43.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}  
              
              
          - For the Notion module in Make, configure the following options:

            - **Name**: `{% raw %}{{1.name}}{% endraw %}`  
            - **Tags**: `{% raw %}{{6.text}}{% endraw %}`  
            - **Serial Number**: `{% raw %}{{1.hardware.serialNumber}}{% endraw %}`  
            - **Start Time**: `{% raw %}{{1.updatedAt}}{% endraw %}`  
            - **iLO**: `{% raw %}https://{{1.hardware.bmc.ip}}{% endraw %}`  
            - **Health**: `{% raw %}{{1.hardware.health.summary}}{% endraw %}`  
            - **Model**: `{% raw %}{{1.hardware.model}}{% endraw %}`  
            <br>

            [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-55.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-55.png){:class="img-400"}{: data-lightbox="gallery"}{: .bordered-image-thin}  
<br>
<a name="15-scheduling-and-activation"></a>

15. **Scheduling and Activation**   

      - To ensure the scenario runs automatically every time webhook data is received from COM, click on the **Scheduling** button and make sure the **Immediately as data arrives** option is selected:

        [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-57.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-57.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}  

      - Finally, save your scenario by clicking on the **Save** button:

        [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-56.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-56.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}  
  <br>  

      This completes the configuration of the scenario. You are ready to test the full flow. 
  <br>  
<a name="16-trigger-a-webhook-to-test-the-full-flow"></a>

16. **Trigger a webhook to test the full flow**

      The last step will be the testing phase where you'll verify that everything operates as expected. Exit the editor to monitor the scenario and check logs for any issues:

      [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-59.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-59.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}  

      To trigger a webhook, you can choose from two options:

      1. Shut down a server for real in COM using the GUI to test the entire flow:

          - Navigate to the control panel within your COM user interface.
          - Identify the server you want to stop.
          - Use the server options to initiate a shut down.

            [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-58.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-58.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}  
            <br>
      2. Simulate a webhook using a POST request:

          - Prepare a POST request with the necessary payload data.
          - Send this request to your Make endpoint URL.
        
            Example of a webhook test sending server data:

            ```
              POST https://your.make.endpoint.url/webhook
              Content-Type: application/json
            ```
            ```json
                {
                    "id": "878970-B21+XM1234567KC",
                  "host": {
                      "osName": "VMware ESXi",
                      "osType": 25,
                      "hostname": "ESX-1.handsonlab.local",
                      "osVersion": "8.0.2 Build-22380479 Update 2",
                      "osDescription": "VMkernel ESX-1.handsonlab.local 8.0.2 #1 SMP Release build-22380479 Sep  4 2023 15:00:49 x86_64 x86_64 x86_64 ESXi"
                  },
                  "name": "ESX-1.handsonlab.local",
                  "tags": {
                      "Location": "Houston",
                      "Application": "Hypervisor"

                  },
                  "type": "compute-ops/server",
                  ...
                }
            ```

            Replace `https://your.make.endpoint.url/webhook` with your actual Make endpoint URL and adjust the [JSON](#g-json) payload as required for your scenario. A webhook test example can be found on [my Postman collection](https://www.postman.com/jullienl/workspace/lionel-jullien-s-public-workspace/request/991177-dac32650-76cb-49de-9f4f-8a3be34cde2b?tab=body).
            
            > The advantage of this method is that you can easily send numerous webhook tests without relying on COM. This significantly streamlines the troubleshooting process and is particularly useful for populating the module variable mappings of your scenario. However, it's critical to understand that this approach will not test or validate your webhook configurations and filter operations within COM.

            [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-66.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-66.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}  


      In Make, monitor the scenario. Ensure that the webhook is received and that it triggers the corresponding actions. Check the [Make history](https://www.make.com/en/help/scenarios/scenario-execution-history) for any issues. All modules should turn green, indicating success, with no errors displayed:

      [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-60.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-60.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}  
    
      You should receive the following message template in Slack:

      [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-61.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-61.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}  
      
      You should receive the following message template in your mailbox:

      [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-62.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-62.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}  

      You should have a new record in your Notion database:

      [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-63.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-63.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}  
  <br>  

[↑ Back to Top](#)


# Using the Make On-premise agent

In this Make scenario with COM, you've learned how to create actions using public resources, such as Slack, Email, Notion. But what happens when someone wants to interact with local files, databases, and services?

Good news, Make offers an [On-premise agent](#g-make-agent) designed to bridge the gap between Make's cloud-based integration platform and an organization's private, on-premises resources. This software component enables users to securely automate workflows that require local network access. For instance, if you want to create an action on iLOs, such as restarting a server that was accidentally shutdown, the On-premise agent makes this possible by allowing your Make scenarios to communicate with and control local systems.

To learn more, see [Using the On-premise agent](https://www.make.com/en/help/connections/using-an-on-premise-agent).

> According to the Make website as of April 2024, the On-premise agent is still in beta and is exclusively available with their Enterprise plan.

[↑ Back to Top](#)


# Taking automation a step further?

An enhanced scenario could incorporate more sophisticated actions, such as sending HTTP requests to Compute Ops Management to execute tasks informed by data received from a webhook. For example, expanding on the initial scenario, I could introduce an additional action to automatically restart a server. This enhancement would necessitate the integration of several modules:

[![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-64.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-64.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}  

Moreover, using filters, offers another layer of automation. Consider a webhook that activates upon the integration of new servers into the HPE GreenLake platform. In this case, it's feasible to automate diverse operations within Make. For instance, servers can be automatically added to specific groups utilizing filters based on their tag values — such as location or application type — to apply particular configurations and firmware levels:

[![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-65.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-65.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}  


Details about the different modules to use in Make to interact with COM:

- To create a COM session, you can use the HTTP: **Make a request** module with the following configuration:

  [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-68.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-68.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}  

- To capture the COM access token, use:

  [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-69.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-69.png){:class="img-500"}{: data-lightbox="gallery"}{: .bordered-image-thin}  

- To create a **GET** request, use:  

  [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-70.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-70.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}  

- To capture the **GET** response into a variable: 

  [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-71.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-71.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}  

- To create a **POST** request with a particular payload, use:

  [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-72.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-72.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}  

  > Note that you must remove all spaces in the JSON payload for the COM API to accept the request.

 - [Filters](https://www.make.com/en/help/scenarios/filtering) used to detect the application name in the Tag values, must be configured with the `text` variable where the server tags have been stored from module `6` and must use the `Contains()` operator with the string value that you want to filter:  

   [![]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-67.png)]( {{ site.baseurl }}/assets/images/COM-Webhooks/COM-webhooks-67.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}  


[↑ Back to Top](#)


# A production-ready reference implementation

The Make scenario above is perfect for prototyping and no-code automation, but if you need to forward COM events into an enterprise tool — an **event/monitoring system** (HPE OpsRamp, OBM), an **ITSM/ticketing system** (ServiceNow), or a **SIEM** (Splunk) — in a robust, self-hosted way, I've put together an open-source set of reference implementations:

  > **[HPE-COM-Event-Integrations](https://github.com/jullienl/HPE-COM-Event-Integrations)** — reference receivers that take COM webhook events and forward them to OBM, ServiceNow, Splunk, or any generic webhook target.

It implements, in real code, everything this article describes — the [verification handshake](#secure-handshake-mechanism), [shared-secret validation](#securing-webhook-events-with-a-shared-secret), and the [raise/clear ticketing pattern](#pairing-raise-and-clear-webhooks-for-ticketing-systems) — plus event normalisation, de-duplication, and retry, so you don't have to build those from scratch. It comes in two deployment shapes depending on your constraints:

- **Cloud relay + on-prem shim** — a managed public receiver (Azure Container Apps / AWS App Runner) enqueues events, and an outbound-only shim running next to your target drains the queue. No inbound ports on-prem.
- **Single on-prem box** — one container that receives, transforms, and forwards in a single process with a local disk spool for durability, for when no cloud service can be used.

  > If you already run **HPE OpsRamp** or **ServiceNow**, note that both have a **native COM integration**, so you may not need a custom receiver at all — the repo's README explains when to use which.

[↑ Back to Top](#)


# Wrapping up

To wrap things up, I'm genuinely excited about the opportunities here! The combination of COM webhooks with some nifty tools opens up a world of possibilities for automating all sorts of things in HPE GreenLake. Imagine having complicated tasks just flow smoothly on their own—less manual work for us humans, and you get a server management system that's agile and super responsive. By tapping into the magic of webhooks through Compute Ops Management, you're looking at a real game-changer for boosting how you handle IT operations and making everything run like a well-oiled machine. It's pretty awesome what you can achieve with this tech! 🚀


[↑ Back to Top](#)

# Glossary

| Term | Meaning |
|---|---|
| <span id="g-api"></span>**API** | Application Programming Interface. In this post, the COM REST API, which you call to create, list and update webhooks. |
| <span id="g-com"></span>**COM** | HPE Compute Ops Management. The HPE GreenLake cloud service that manages HPE servers and sends the webhook events described in this post. |
| <span id="g-event-filter"></span>**Event filter** | The webhook setting that selects which events COM sends, for example only servers whose health becomes critical. It uses an OData-style syntax. |
| <span id="g-handshake"></span>**Handshake** | The verification that COM runs when you create a webhook: it sends a challenge to your endpoint, and the webhook becomes active only if the endpoint returns the expected answer. |
| <span id="g-header"></span>**Header** | Extra fields of an HTTP request, outside the body. COM can add custom headers, such as the shared secret, to every webhook request. |
| <span id="g-itsm"></span>**ITSM** | IT Service Management. The processes and tools, such as ServiceNow or Jira, that teams use to track incidents as tickets. |
| <span id="g-json"></span>**JSON** | JavaScript Object Notation. The text format used by the COM API and by webhook payloads. |
| <span id="g-make"></span>**Make** | A no-code automation platform, formerly Integromat. You build scenarios that receive the COM webhooks and trigger actions in other applications. |
| <span id="g-make-agent"></span>**Make On-premise agent** | A Make component installed in your own network so that Make scenarios can reach applications that are not exposed to the internet. |
| <span id="g-odata"></span>**OData** | Open Data Protocol. A standard query syntax, such as `eq` or `and`, that COM uses for webhook event filters. |
| <span id="g-payload"></span>**Payload** | The body of an HTTP request, in JSON. A COM webhook payload contains the resource that changed, such as a server, and what changed. |
| <span id="g-raise-clear"></span>**Raise / Clear** | A pair of webhooks for the same condition: the raise webhook reports the problem, and the clear webhook reports its recovery, so a ticket can be opened and closed automatically. |
| <span id="g-scenario"></span>**Scenario** | In Make, an automated workflow made of modules, such as a webhook trigger followed by Slack or Notion actions. |
| <span id="g-shared-secret"></span>**Shared secret** | A value known only by COM and your receiver. COM sends it in a header with every event, so the receiver can reject requests that do not come from your webhook. |
| <span id="g-webhook"></span>**Webhook** | An HTTPS request that a service sends automatically when something happens. COM sends a webhook to your endpoint each time an event matches your filter. |
| <span id="g-endpoint"></span>**Webhook endpoint** | The public HTTPS URL, also called the destination, where COM sends the webhook requests. It is served by your receiver, such as a Make scenario or your own application. |
{: .col1-25}

[↑ Back to Top](#)

> 💡 New to some of the terms used in this post? Underlined terms show a short definition when you point to them, and all of them are listed in the [Glossary](#glossary) at the end of this post.
