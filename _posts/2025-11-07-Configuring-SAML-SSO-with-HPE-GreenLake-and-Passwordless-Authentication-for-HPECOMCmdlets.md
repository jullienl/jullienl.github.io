---
layout: post
title:  "Configuring SAML SSO Authentication with HPE GreenLake: A Guide for the Top 3 Identity Providers, with Passwordless and Password-Based Integration for HPECOMCmdlets"
home_title: "SAML SSO for HPE GreenLake: A practical guide"
categories: GreenLake
image: /assets/images/SAML-SSO/banner.jpg
reading_time: 75
excerpt: A comprehensive guide to configuring SAML SSO authentication with the three main identity providers for HPE GreenLake — Microsoft Entra ID, Okta, and Ping Identity — and integrating it with the HPECOMCmdlets PowerShell module using either passwordless (push/TOTP) or password-based (`-Credential`, v1.0.26+) sign-in. Also explains when to choose OpenID Connect (OIDC), the alternative federation protocol supported by HPE GreenLake and by HPECOMCmdlets v1.0.27+.
last_modified_at: 2026-11-13
tags: 
   - greenlake
   - saml
   - oidc
   - sso
   - idp
   - powershell
   - authentication
collapsible: true
collapsible_expanded: true
maxheader: 3
---
<a id="top"></a>

> Configuration steps verified with Okta, Microsoft Entra ID, and PingOne as of November 2025.

> **[SAML](#g-saml) 2.0 or [OIDC](#g-oidc)?** HPE GreenLake also supports **OpenID Connect (OIDC)** for [SSO](#g-sso) connections, and [HPECOMCmdlets](#g-hpecomcmdlets) supports OIDC-federated [workspaces](#g-workspace) since v1.0.27. This guide walks through SAML 2.0; see [SAML 2.0 or OIDC?](#saml-20-or-oidc) to decide which protocol fits your [organization](#g-organization), and my [OIDC SSO guide]({{ site.baseurl }}/Configuring-OIDC-SSO-with-HPE-GreenLake-for-HPECOMCmdlets/) for the step-by-step OIDC configuration.


In this comprehensive blog post, I will guide you through the process of configuring SAML Single Sign-On (SSO) authentication with [HPE GreenLake](https://www.hpe.com/us/en/greenlake.html) using the three most popular enterprise [identity providers](#g-idp), and show you how to set up [passwordless](#g-passwordless) authentication for seamless integration with the [HPECOMCmdlets](https://github.com/jullienl/HPE-COM-PowerShell-Library) PowerShell module.

> 💡 New to some of the terms used in this post? Underlined terms show a short definition when you point to them, and all of them are listed in the [Glossary](#glossary) at the end of this post.

# Introduction

As organizations increasingly adopt cloud-based infrastructure management solutions like HPE GreenLake, the need for robust, secure, and user-friendly authentication mechanisms becomes paramount. SAML (Security Assertion Markup Language) SSO provides a standardized way to enable single sign-on across multiple applications, reducing password fatigue and improving security posture.

This guide covers:
- Choosing between SAML 2.0 and OIDC
- Configuring SAML SSO with the three major identity providers:
  - Microsoft Entra ID
  - Okta
  - Ping Identity
- Setting up passwordless authentication for the HPECOMCmdlets PowerShell module
- Troubleshooting tips

**What You'll Learn:**
- Configure SAML SSO with Entra ID, Okta, or Ping Identity
- Set up passwordless authentication for PowerShell automation
- Test and troubleshoot your SSO implementation
- Enable seamless HPECOMCmdlets module integration

**Time Required:** 45-60 minutes per identity provider  
**Reading Time:** ~60-75 minutes (complete guide)  
**Skill Level:** Intermediate (identity management experience recommended)

# Why SAML SSO?

SAML SSO is a form of **[federated authentication](#g-federated)** (also called federated identity): HPE GreenLake (the *[service provider](#g-sp)*) trusts an external *identity provider* — Entra ID, Okta, or Ping Identity — to verify who you are, so your organization's existing credentials work across systems without HPE GreenLake ever storing your password.

> **Two concepts to keep distinct:** *authentication* (**[AuthN](#g-authn-authz)** — proving who a user is) and *authorization* (**AuthZ** — deciding what that user can do). SAML SSO always handles AuthN through your identity provider; AuthZ can be handled either in HPE GreenLake or by the identity provider, as explained later in the [Authorization mode](#3-configure-an-authentication-policy) step.

The motivation for implementing SAML SSO with HPE GreenLake is driven by several key factors:

- **Centralized identity management**: Integration with existing enterprise identity infrastructure creates a single source of truth for user authentication and authorization
- **Enhanced security**: Eliminates the need for multiple passwords across different systems, reducing the risk of credential compromise
- **Improved user experience**: Users authenticate once and gain seamless access to multiple applications
- **Simplified administration**: Centralized authentication through the identity provider, with the option to manage authorization either in HPE GreenLake or through IdP-based role assignments
- **Compliance**: Centralized authentication logging and audit trails support regulatory compliance requirements

## SAML 2.0 or OIDC?

HPE GreenLake supports two federation protocols for an SSO connection: **SAML 2.0** and **OpenID Connect (OIDC)**. You choose the protocol when you create the SSO connection. Everything else stays the same: domain claiming, authentication policies, and the passwordless setup for HPECOMCmdlets (Step 4 of each identity provider section).

<div class="table-wrapper" markdown="block">

| | SAML 2.0 | OIDC |
|:--|:--|:--|
| **Protocol** | XML assertions signed with an X.509 certificate | Built on OAuth 2.0, with JSON Web Tokens (JWT) |
| **Exchanged with the IdP** | Metadata (Entity ID, ACS URL, signing certificate) and attribute claims | An application with a client ID and client secret |
| **Credential to maintain** | IdP signing certificate: must be updated in HPE GreenLake when it rotates (no automatic metadata refresh yet) | Client secret: must be renewed before it expires (for example, after at most 2 years in Entra ID) |
| **Authorization mode** | Local role assignments or IdP-managed (`hpe_ccs_attribute`) | **Local role assignments only**: roles are assigned in HPE GreenLake (manually, by script, or with SCIM) |
| **HPECOMCmdlets support** | v1.0.18 and later | v1.0.27 and later |
| **Step-by-step guide** | ✅ This guide | ➡️ [Configuring OIDC SSO with HPE GreenLake]({{ site.baseurl }}/Configuring-OIDC-SSO-with-HPE-GreenLake-for-HPECOMCmdlets/) |
{: .col1-20}
</div>

**Which one should I choose?**
- **OIDC** is simpler to set up: there is no SAML [metadata](#g-metadata) to exchange and no signing certificate to rotate, which avoids the [certificate issues](#certificate-issues) that are a common cause of SAML outages.
- **SAML 2.0** is the right choice when your security policy requires it, when your identity provider already federates with SAML, or when you want your identity provider to manage authorization with `hpe_ccs_attribute` (OIDC connections only support local role assignments). It is also the protocol covered step by step in this guide.

> **HPECOMCmdlets detects the protocol automatically:** the same `Connect-HPEGL` call works whether a workspace uses SAML 2.0 or OIDC, so moving a workspace from one protocol to the other requires no script changes.

# Scope of This Guide: Organization Users (Internal SSO)

HPE GreenLake supports two distinct SSO configuration scenarios:

1. **Organization Users (Internal SSO)** - The focus of this guide
2. **External Users** - Brief overview provided below

[↑ Back to Top](#)


## What This Guide Covers: Internal SSO for Organization Users

This guide focuses exclusively on **configuring SSO for organization users**—employees and internal users whose email addresses belong to domains your organization owns and controls (e.g., `@yourcompany.com`).

**Configuration Requirements:**
- **Domain Claiming**: Prove ownership by adding a DNS TXT record to your domain
- **SSO Connection**: Configure SAML 2.0 (covered in this guide) or OIDC integration with your identity provider (Entra ID, Okta, or Ping Identity)
- **[Authentication Policy](#g-auth-policy)**: Link your [claimed domain](#g-claimed-domain) to the SSO connection

**Use Case Example**: Your employees with email addresses like `john@acme.com` and `sarah@acme.com` authenticate through your organization's IdP (Identity Provider) (Entra ID, Okta, or Ping Identity) to access your HPE GreenLake workspace.

## What This Guide Does NOT Cover: External SSO for Partner/Contractor Access

If you need to grant HPE GreenLake access to **external users** (partners, contractors, consultants from other organizations), the configuration process is different and simpler:

**External SSO Characteristics:**
- **No Domain Claiming Required**: You don't need to prove ownership of external domains
- **No SSO Connection Setup**: The external organization manages their own identity provider
- **Authentication Policy Only**: Simply create an authentication policy for the external domain

**Use Case Example**: A consultant from `partner-company.com` needs access to your workspace. They authenticate through their own company's identity provider (already configured in their own HPE GreenLake workspace), but access your workspace's resources with permissions you control.

> **Learn More About External SSO**: For detailed instructions on configuring SSO for external users, refer to the [HPE GreenLake User Guide - Configuring SSO using authentication policies](https://support.hpe.com/hpesc/public/docDisplay?docId=a00120892en_us&page=GUID-62D97D19-4476-4192-9BEA-1CE05576FB41.html#ariaid-title1).


[↑ Back to Top](#)

# Prerequisites

Before you begin, ensure you have:

**HPE GreenLake Requirements:**
- An active HPE GreenLake workspace with **Workspace Administrator** access
- A verified domain for SSO (you'll claim this during configuration)

**Identity Provider Requirements:**
Choose ONE of the following:
- **Microsoft Entra ID:** Global Administrator or Application Administrator role
- **Okta:** Super Administrator or Organization Administrator role  
- **Ping Identity:** Environment Administrator access to PingOne

**Optional (for HPECOMCmdlets):**
- PowerShell 7+
- HPECOMCmdlets module v1.0.18 or later (passwordless SSO); **v1.0.26 or later** for password-based SSO (`-Credential`); **v1.0.27 or later** for OIDC-federated workspaces
- Mobile device for authenticator app (Microsoft Authenticator, Okta Verify, or PingID)


# HPECOMCmdlets SSO Authentication Support

While configuring SAML SSO with an identity provider is a crucial step, the authentication methods you implement are equally critical, especially if you plan to use the [HPECOMCmdlets](https://github.com/jullienl/HPE-COM-PowerShell-Library) PowerShell module for HPE GreenLake automation and management.

> **Note**: SAML SSO authentication with identity providers is supported in HPECOMCmdlets module version 1.0.18 and later. **Password-based SSO** (`-Credential`) was added in version 1.0.26; earlier versions support passwordless SSO only. **OIDC-federated workspaces** are supported since version [1.0.27](https://github.com/jullienl/HPE-COM-PowerShell-Library/releases/tag/v1.0.27); earlier versions stop with an error saying the sign-in flow has changed.

<div class="table-wrapper" markdown="block">

| Identity provider | SAML 2.0 | OIDC (v1.0.27+) | Passwordless (`-PasswordlessSSOEmail`) | Password-based (`-Credential`) |
|:--|:--:|:--:|:--|:--|
| **Okta** (Identity Engine) | ✅ | ✅ | Okta Verify push or TOTP | Password only, or password + Okta Verify |
| **Microsoft Entra ID** | ✅ | ✅ | Microsoft Authenticator push (number matching) | Password only, or password + Authenticator push or TOTP |
| **Ping Identity** (PingOne SSO) | ✅ | ✅ | PingID push or OTP | Password only, or password + PingID |
{: .col1-20}
</div>

The HPECOMCmdlets module supports **two authentication modes** for SSO-enabled workspaces, whether they use SAML 2.0 or OIDC:  **passwordless authentication** (push notifications or [TOTP](#g-totp) from an authenticator app — no password) and, since v1.0.26, **password-based authentication** (your federated password, with an optional [MFA](#g-mfa) step-up). Passwordless remains the recommended approach as it replaces traditional passwords with more secure and user-friendly alternatives, but password-based sign-in is available when your identity provider policy requires a password.

[↑ Back to Top](#)


## Passwordless and Password-Based Authentication

When you run `Connect-HPEGL -PasswordlessSSOEmail user@company.com`, the HPECOMCmdlets module authenticates **without a password**, using push notifications or TOTP codes from your authenticator app. This passwordless approach aligns with modern security frameworks from Microsoft, NIST, and the FIDO Alliance, which advocate eliminating traditional passwords in favor of cryptographic authentication methods. Since v1.0.26, the module **also** supports password-based SSO via `Connect-HPEGL -Credential user@company.com` for identity provider policies that require a password.

> **Parameter rename (v1.0.26):** The `-SSOEmail` parameter was renamed to `-PasswordlessSSOEmail` to make its passwordless intent explicit. The `-SSOEmail` alias remains fully functional for backward compatibility, so existing scripts continue to work unchanged.

**Key Benefits:**
- **Enhanced Security**: Eliminates attack vectors including phishing, credential stuffing, and password reuse
- **Streamlined Experience**: Provides faster, more convenient authentication for both interactive sessions and automated workflows
- **Compliance**: Meets modern security standards and regulatory requirements

This guide, after walking you through SAML SSO configuration with your identity provider, demonstrates how to enable compatible passwordless authentication methods that work seamlessly with the HPECOMCmdlets module while maintaining enterprise-grade security.

## Compatible Authentication Methods

Not all passwordless methods work with PowerShell automation. The following table identifies which authentication methods are compatible with the HPECOMCmdlets module:

<div class="table-wrapper" markdown="block">

| Authentication Method | Browser Support | PowerShell Support | Technical Implementation | User Experience |
|:---------------------|:---------------:|:------------------:|:-------------------------|:----------------|
| **Push Notifications** | ✅ Yes | ✅ Yes | Mobile authenticator apps send approval requests to registered devices | Tap to approve notification on mobile device |
| **TOTP (Time-based codes)** | ✅ Yes | ✅ Yes | RFC 6238-compliant authenticator apps generate rotating codes | Enter 6-digit time-sensitive code |
| **FIDO2 Security Keys** | ✅ Yes | ❌ No | Hardware tokens (YubiKey, Titan Security Key) using WebAuthn protocol | Insert key and tap physical button |
| **Platform Authenticators** | ✅ Yes | ❌ No | Windows Hello, Touch ID, Face ID using device biometrics | Biometric scan or device PIN |
| **Passkeys** | ✅ Yes | ❌ No | FIDO2-based credentials (device-bound or cloud-synced) | Touch/scan device or approve on synced device |
{: .col1-20}
</div>

**Key:**
- ✅ **Supported** - Works with HPECOMCmdlets PowerShell module
- ❌ **Not Supported** - Browser only, incompatible with PowerShell automation

> **Technical Limitation Explained:**: FIDO2, biometric, and passkey methods rely on browser-native WebAuthn APIs that PowerShell cannot access. PowerShell operates in a non-interactive context without access to:
>    - Hardware security module integration
>    - Browser authentication frameworks
>    - Device biometric sensors
>    - Platform credential managers

For successful PowerShell automation with HPECOMCmdlets, ensure that either **push notifications** or **TOTP** (Time-based One-Time Password) is enabled as an available authentication method.

> **New in v1.0.26 — two authentication modes:** The HPECOMCmdlets module supports **both** passwordless and password-based SSO. Use `Connect-HPEGL -PasswordlessSSOEmail <email>` when your IdP account is configured for passwordless sign-in (push/TOTP, no password), or `Connect-HPEGL -Credential <email>` when your IdP policy requires a password (the password is submitted to the IdP and, if a second factor is required, a push or TOTP challenge fires automatically). The two modes are mutually exclusive per account: `-PasswordlessSSOEmail` against a password-protected account returns a clear error — it never prompts interactively, so automation scripts do not hang — and `-Credential` against a passwordless-only account ignores the password and proceeds with push/TOTP. This guide focuses on configuring passwordless sign-in; for password-based sign-in, a standard password + MFA policy in your IdP is sufficient (the password-disabling policy steps below are not required).

> **Note on TOTP with Microsoft Entra ID:** TOTP codes are accepted **only in the password-based flow** (`-Credential`, as a step-up second factor). Entra ID's **passwordless** flow (`-PasswordlessSSOEmail`) uses Microsoft Authenticator push with mandatory [number matching](#g-number-matching) only — TOTP is not available there. Okta and PingIdentity support TOTP in both flows.

> **Configuration Guidance**: Step 4 in each identity provider section of this guide covers the detailed verification and configuration of these supported passwordless authentication methods. These identity provider policies do not depend on the federation protocol, so they apply unchanged to OIDC SSO connections.

[↑ Back to Top](#)


# Part 1: Configuring SAML SSO with Microsoft Entra ID

Microsoft Entra ID (formerly Azure Active Directory) is Microsoft's cloud-based identity and access management service that helps organizations manage user identities and secure access to applications. As one of the most widely adopted enterprise identity platforms, Entra ID provides robust SAML 2.0 support for single sign-on integration with thousands of SaaS applications, including HPE GreenLake.

Key capabilities relevant to HPE GreenLake integration include:
- **[Enterprise application](#g-enterprise-app) gallery**: Pre-configured and custom SAML application templates
- **[Conditional Access](#g-conditional-access) policies**: Granular control over authentication requirements and security policies
- **Multi-factor authentication**: Support for various authentication methods including passwordless options
- **Group-based access control**: Simplified user management through security groups

The following steps will guide you through creating a custom SAML 2.0 application integration in Entra ID, configuring the required SAML attributes for seamless integration with HPE GreenLake, and establishing passwordless authentication policies. While HPE GreenLake itself supports standard password-based SAML authentication, this guide will also demonstrate how to configure passwordless authentication methods that are essential for users who plan to leverage the HPECOMCmdlets PowerShell module for automation and management tasks.

## Quick Start Checklist

For experienced administrators familiar with Entra ID and SAML configuration, here's the high-level workflow:

**Entra ID Configuration:**
- ☐ Create security group: `HPE GreenLake`
- ☐ Create enterprise application (non-gallery)
- ☐ Configure SAML: [Entity ID](#g-entity-id), [ACS URL](#g-acs-url), [RelayState](#g-relaystate)
- ☐ Configure claims: [NameId](#g-nameid), FirstName, LastName, (optional) [hpe_ccs_attribute](#g-hpe-ccs-attribute)
- ☐ Copy Federation Metadata URL

**HPE GreenLake Configuration:**
- ☐ Claim and verify domain (DNS TXT record)
- ☐ Create SSO connection (use metadata URL)
- ☐ Create authentication policy (link domain to SSO connection)
- ☐ Test SP (Service Provider)-initiated and IdP (Identity Provider)-initiated flows

**Passwordless Setup (for HPECOMCmdlets):**
- ☐ Enable Microsoft Authenticator authentication method
- ☐ Create enrollment tracking group: `HPE-GreenLake-Enrollment`
- ☐ Create two Conditional Access policies (grace period + enforcement)
- ☐ Enroll users via https://aka.ms/mysecurityinfo

**Estimated Time**: 45-60 minutes for initial setup

> **Note**: Detailed step-by-step instructions with screenshots follow below.

[↑ Back to Top](#)

## Step 1: Register HPE GreenLake in Entra ID

Before configuring the HPE GreenLake enterprise application in Entra ID, it's essential to create a security group that will control which users can access the HPE GreenLake application. This group will be used for authentication purposes and can optionally be leveraged for role-based access control (RBAC) through SAML attributes, allowing you to map Entra ID groups to specific HPE GreenLake roles and permissions. Alternatively, if you prefer to manage user authorization directly within the HPE GreenLake platform, you can configure your SAML domain to use **Local role assignments** — the mode HPE's architecture guidance calls **Authentication-Only SSO** (the IdP authenticates, HPE GreenLake authorizes) — instead of **SSO role assignments**, the mode HPE calls **SSO Authorization Mode** (the IdP authenticates and supplies authorization through the `hpe_ccs_attribute`).

### 1. Create a security group 

- Go to **Groups** → **Overview** → **New group**

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-1.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-1.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

- Create a **Security** group for the HPE GreenLake application. Name it `HPE GreenLake` and add the members who will be granted access to the application. 

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-2.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-2.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin} 


### 2. Create a new SAML Enterprise Application

With the security group created, you can now proceed to register the HPE GreenLake application in Entra ID. This involves creating a custom SAML 2.0 enterprise application that will serve as the connection point between Entra ID and HPE GreenLake.

- Go to **Applications** → **Enterprise Applications** → **New Application** 

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-3.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-3.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

- Click **Create your own Application**

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-4.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-4.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

- Enter the name of your application (e.g. *HPE GreenLake*)
    
    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-5.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-5.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

- Select **Integrate any other application you don't find in the gallery (Non-gallery)** then click **Create**.

- From **1: Assign users and groups**, click on **Assign users and groups**

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-6.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-6.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

- Click on **Add user/group**

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-7.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-7.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

- Add a group using the **None Selected** link then select the **HPE GreenLake** group

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-8.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-8.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

- Then click **Select** then **Assign**

- To make the app visible to users to enable IDP-Initiated SSO logins, go to **Properties**, and make sure **Visible to Users** is enabled

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-9.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-9.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

    - This setting controls whether the HPE GreenLake application appears in users' MyApps portal (https://myapps.microsoft.com)
    - If set to **No**, users won't see the app tile and can only use SP-initiated SSO (starting from HPE GreenLake login page)

    > **Tip**: For better visual integration, consider uploading the HPE logo to make the application easily identifiable in your users' app launchers.
 
- To configure SSO, go to **Single sign-on** 

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-10.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-10.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

- By default the SSO method is disabled. Select **SAML**

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-11.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-11.png){:class="img-800"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

- Under Basic SAML Configuration, click **Edit**

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-12.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-12.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

- Then enter:

    | Field | Value |
    |-------|-------|
    | **Identifier (Entity ID)** | `https://sso.common.cloud.hpe.com` |
    | **Reply URL (Assertion Consumer Service URL)** | `https://sso.common.cloud.hpe.com/sp/ACS.saml2` |
    | **Relay State** | `https://common.cloud.hpe.com` |

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-13.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-13.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

    These fields are critical for establishing the SAML connection between your identity provider and HPE GreenLake. Each serves a specific purpose in the authentication flow:

    - **Identifier (Entity ID)**: Uniquely identifies HPE GreenLake as the service provider in the SAML federation
    - **Reply URL (Assertion Consumer Service URL)**: The endpoint where your identity provider sends SAML authentication responses
    - **Relay State**: Defines the destination URL where users land after successful authentication. This parameter enables Identity Provider initiated SSO (IdP-Initiated), allowing users to launch HPE GreenLake directly from your identity provider's application portal without first navigating to the HPE GreenLake login page.

        > **Important**: The Relay State parameter is required for IdP-Initiated SSO functionality. Without this value configured, users attempting to access HPE GreenLake from your identity provider will encounter the error: "Please Specify Target - No Single Sign-On Target Specified"

- Then click **Save** and close (**X**):

- Under **Attributes & Claims**, click **Edit**:

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-14.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-14.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

    > **Important**: Entra ID creates default SAML claims when you add a new enterprise application. Before configuring the required attributes, you must **remove all default claims** except for the **Unique User Identifier (Name ID)**. These typically include claims with URIs like `http://schemas.xmlsoap.org/ws/2005/05/identity/claims/givenname`, `emailaddress`, `name`, etc. Click the **...** menu next to each unwanted claim and select **Delete** to remove them.
    >
    >{: .small-space}
    >
    > [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-14a.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-14a.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

   For the HPE GreenLake integration, the following SAML attributes must be defined:

    | Name | Value |
    |------|-------|
    | **Unique User Identifier (Name ID)** | `user.mail` |
    | **FirstName** | `user.givenname` |
    | **LastName** | `user.surname` |
    | **hpe_ccs_attribute** | See configuration below |

    > **Important**: Attribute names (FirstName, LastName, hpe_ccs_attribute) are case-sensitive and must match exactly as shown. The **Unique User Identifier (Name ID)** should already be configured with `user.mail` by default - verify this setting but do not modify it.

    These SAML attributes define how user identity information is transmitted from Entra ID to HPE GreenLake during authentication:

    - **Unique User Identifier (Name ID)**: Maps the user's email address to the SAML NameID, serving as the primary identifier for authentication
    - **FirstName**: Provides the user's given name for profile information
    - **LastName**: Provides the user's family name for profile information
    - **hpe_ccs_attribute**: (Optional) Enables role-based access control when configured

-  Click on the **Unique User Identifier (Name ID)** claim. Verify that **Source attribute** is set to `user.mail`. If it shows a different value, update it to `user.mail` and click **Save**.

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-15.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-15.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin}

-  Add a claim named **FirstName** (case-sensitive) with **Source attribute** set to `user.givenname`, then click **Save**

     [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-18.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-18.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin}

-  Add a claim named **LastName** (case-sensitive) with **Source attribute** set to `user.surname`, then click **Save**

     [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-19.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-19.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    > **Verification**: At this point, your **Attributes & Claims** section should contain only the **Unique User Identifier (Name ID)**, **FirstName**, and **LastName** claims. If you see any other default claims (such as those with `http://schemas.xmlsoap.org/` URIs), delete them now before proceeding.
    >
    >{: .small-space}
    >
    > [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-15.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-15.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}

-  <a id="hpe_ccs_settings"></a>Add a claim named **hpe_ccs_attribute** (case-sensitive). This attribute enables role-based access control (RBAC) by mapping your Entra ID group to specific HPE GreenLake roles and permissions. 

    **Note**: <u>This claim is optional</u>. If you prefer to manage user authorization directly within the HPE GreenLake platform instead of through SAML attributes, you can skip this step.

    Configure the claim with the following settings:
    
    - **Name**: `hpe_ccs_attribute`
    - In the **Claim conditions** section, enter:
       - **User type**: `Any`
       - **Scoped Groups**: Select the security group created earlier (i.e. *HPE GreenLake*)
       - **Source**: `Attribute`
       - **Value**: Enter your constructed attribute value (see below)

    The `hpe_ccs_attribute` value follows a specific format that defines workspace access, application permissions, and user roles. For detailed instructions on constructing this attribute value, including the required syntax and examples, refer to [HPE GreenLake cloud SAML attribute for session-based authentication](https://support.hpe.com/hpesc/public/docDisplay?docId=a00120892en_us&page=GUID-237A2D36-D5D3-4514-915F-42B2ACDF825C.html#ariaid-title1).

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-20.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-20.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    The `hpe_ccs_attribute` value follows this format:

    **Single Workspace:**
   ```yaml
   version_1#<workspace_id>:<app_id_1>:<role_1>:ALL_SCOPES:<app_id_2>:<role_2>:ALL_SCOPES
   ```

    **Multiple Workspaces:**
   ```yaml
   version_1#<workspace_id_1>:<app_id_1>:<role_1>:ALL_SCOPES:<app_id_2>:<role_2>:ALL_SCOPES#<workspace_id_2>:<app_id_1>:<role_1>:ALL_SCOPES:<app_id_2>:<role_2>:ALL_SCOPES
   ```

    - **Example 1** (single workspace, single service):

      ```yaml
      version_1#40aab0a48e5811f0bc31ca04dee87a18:00000000-0000-0000-0000-000000000000:Workspace Observer:ALL_SCOPES
      ```

      This example grants:
      - Observer access to the HPE GreenLake workspace

    - **Example2** (single workspace, two services: HPE GreenLake and COM):

      ```yaml 
      version_1#40aab0a48e5811f0bc31ca04dee87a18:00000000-0000-0000-0000-000000000000:Workspace Administrator:ALL_SCOPES:b394fa01-8858-4d73-8818-eadaf12eaf37:Compute Ops Management administrator:ALL_SCOPES
      ```

      This example grants:
      - Administrator access to the HPE GreenLake workspace
      - Administrator access to Compute Ops Management 

    - **Example3** (two workspaces, two services: HPE GreenLake and COM):

      ```yaml 
      version_1#248aa396805c11ed88e216588ab64ce9:00000000-0000-0000-0000-000000000000:Workspace Observer:ALL_SCOPES:b394fa01-8858-4d73-8818-eadaf12eaf37:Compute Ops Management administrator:ALL_SCOPES#34652ff0317711ec9bc096872580fd6d:00000000-0000-0000-0000-000000000000:Workspace Observer:ALL_SCOPES:b394fa01-8858-4d73-8818-eadaf12eaf37:Compute Ops Management administrator:ALL_SCOPES
      ```

      This example grants:
      - Observer access to the HPE GreenLake workspaces
      - Administrator access to Compute Ops Management 

      To construct the `hpe_ccs_attribute` value, you need to gather three key pieces of information from your HPE GreenLake workspace:
      1. **Workspace ID**: The unique identifier for your HPE GreenLake workspace
      2. **Service ID**: The unique identifier for each service you want to grant access to
      3. **Role**: The permission level to assign for each service

      **How to Find These Values:**

      1. **Locate Your Workspace ID**:
        - Log in to HPE GreenLake at [https://common.cloud.hpe.com/](https://common.cloud.hpe.com/)
        - Navigate to **Manage Workspace**
        - The Workspace ID is displayed on the workspace card.

             [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-20a.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-20a.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

      2. **Find Service IDs**:
          - Navigate to **Services** → **Catalog** in HPE GreenLake
          - Select the service you want to grant access to
          - In the **Details** section, locate and copy the **Service ID**

            [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-20b.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-20b.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}    
          
          **Common Application IDs:**
          - HPE GreenLake Platform: `00000000-0000-0000-0000-000000000000`
          - Compute Ops Management: `b394fa01-8858-4d73-8818-eadaf12eaf37`
    
      3. **Identify Available Roles**:
          - Navigate to **Manage Workspace** → **Identity & access management** → **Roles & permissions**
          - Review the available roles for each application
     
            [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-20c.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-20c.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}    
     
            > **Note**: Role names are case-sensitive and must match exactly as displayed in the HPE GreenLake console. Always verify role names before adding them to your SAML attribute configuration.
            >
            >{: .small-space}
            >
            > **Common Roles:**
            > - `Workspace Administrator`: Full administrative access to the workspace
            > - `Workspace Observer`: Read-only access to workspace resources
            > - `Compute Ops Management administrator`: Full access to COM features
            > - `Compute Ops Management viewer`: Read-only access to COM features

- Once completed, your final claims configuration should include only:

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-21.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-21.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}

- The SAML SSO configuration is now complete, you can close the **Attributes & Claims** page. To proceed with the HPE GreenLake integration, you need to obtain the Federation Metadata. Navigate to the **SAML Certificates** tile and locate the **App Federation Metadata Url**. Click **Copy** to copy the metadata URL to your clipboard.

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-21a.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-21a.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    > **RECOMMENDATION: Use Metadata URL (Not Manual XML Upload)**
    >
    >{: .small-space}
    > 
    > **Why?** Identity providers rotate SAML certificates every 2-3 years. When certificates expire:
    > - ❌ **Manual XML:** Users cannot authenticate until you manually upload new certificate
    > - ✅ **Metadata URL:** Positions you for potential future automatic updates (feature under consideration)
    >
    >{: .small-space}
    > 
    > **Current State (Nov 2025):** HPE GreenLake retrieves metadata at configuration time but doesn't auto-refresh. However, configuring the URL today positions you for seamless updates when this feature launches.
    >
    >{: .small-space}
    > 
    > **What to do:** Always configure the metadata URL in HPE GreenLake, even though manual updates are still required today.


This completes the Entra ID application configuration for HPE GreenLake. You can now proceed to Step 2 to register Entra ID as your identity provider in the HPE GreenLake platform.

[↑ Back to Top](#)


## Step 2: Register Entra ID in HPE GreenLake

With your Entra ID application now configured, the next step is to register Entra ID as a trusted identity provider within the HPE GreenLake platform. This process establishes the trust relationship that enables single sign-on and involves three key activities: claiming and verifying your organization's domain, creating an SSO connection using the metadata from Entra ID, and defining an authentication policy to link the domain to the SSO connection.

> **Official Documentation**: For detailed instructions on configuring SSO in HPE GreenLake, refer to the [HPE GreenLake User Guide - Configuring SSO for organization users](https://support.hpe.com/hpesc/public/docDisplay?docId=a00120892en_us&page=GUID-544F02F7-E97D-4D60-852C-38DD654F7C81.html#ariaid-title1).

To complete the registration in HPE GreenLake, your account must be assigned one of the following roles:

- **Workspace Administrator**: A comprehensive role with full administrative access.
- **Identity domain and SSO administrator**: A specific role designed for managing SSO and domain configurations.

> **Note**: While a Workspace Administrator can perform these actions, the **Identity domain and SSO administrator** role is purpose-built for this task and follows the principle of least privilege.

**<u>IMPORTANT</u>: Enhanced IAM Workspaces Only**

The SSO configuration steps in this guide apply exclusively to HPE GreenLake workspaces with **enhanced Identity and Access Management (IAM)**. This guide is not compatible with legacy IAM workspaces.

- For **legacy IAM workspaces**, do not use this guide. Instead, refer to the [legacy SAML SSO configuration guide](https://support.hpe.com/hpesc/public/docDisplay?docId=a00120892en_us&page=GUID-F86AA0D3-D2D7-4B10-A041-6496E97D0633.html#ariaid-title1).

    > ⚠️ **Warning**: If your workspace uses legacy IAM, the HPE GreenLake interface will show different menus and navigation paths. The configuration steps in this guide will not match your interface. Always verify your workspace type first to ensure you follow the correct procedure for your environment.
    
    **How to Verify Your Workspace Type:**

    Navigate to **Manage Workspace** and look for one of these indicators:

    1. **New workspace (not yet activated)**: If you see **Enable enterprise capabilities**, your workspace uses enhanced IAM but hasn't been activated yet:

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-21d.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-21d.png){:class="img-500"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    2. **Activated workspace**: If you see **SSO configuration** and **Domains** tiles, your workspace uses enhanced IAM and is ready for SSO configuration:

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-21b.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-21b.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    If you don't see any of these elements, your workspace uses legacy IAM and requires a different configuration procedure.


[↑ Back to Top](#)


### 1. Claim and verify a domain

The first step is to claim and verify the domain you will use for single sign-on. To prove ownership, you must add a unique TXT record, provided by HPE GreenLake, to your domain's DNS settings. Once the record is published, HPE GreenLake verifies it, enabling the domain for SSO configuration.

- Log in to HPE GreenLake at [https://common.cloud.hpe.com/](https://common.cloud.hpe.com/)

- Navigate to **Manage Workspace**   

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-22.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-22.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}
    
- Navigate to **Manage Workspace** → **SSO configuration**.

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-26c.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-26c.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}      

   > **Important note**: If you don't see the **SSO configuration** tile, you must first enable enterprise capabilities for your workspace:
   >{: .small-space}
   > 1. Click **Enable enterprise capabilities** to unlock single sign-on functionality
   >    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-21c.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-21c.png){:class="img-500"}{: data-lightbox="gallery"}{: .bordered-image-thin}
   > 
   > 2. **Organization setup (recommended for multiple workspaces)**: If you manage multiple standalone workspaces, follow these best practices:
   >    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-21e.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-21e.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}
   >
   >   - Create an organization from your primary workspace (this becomes the organization management workspace)
   >   - Join other workspaces to this organization as member tenants
   >   - **Benefits**: 
   >        - Centralized SSO management across all workspaces
   >        - Organization-wide user governance
   >        - Simplified administration and consistent security policies
   >        - **Shared domain claiming**: A domain can only be claimed once globally. By creating an organization, you claim the domain in the organization management workspace and automatically enable SSO for all member workspaces—eliminating the need to claim the domain separately for each workspace.
   >
   > **Note for MSP Workspaces**: If you're managing an MSP (Managed Service Provider) workspace, enterprise capabilities are automatically enabled, and you won't see the "Enable enterprise capabilities" card. Each MSP tenant workspace is created as a separate organization with its own directory. SSO configuration works the same way—simply proceed to the domain claiming step below.
   >
   >{: .small-space}
   >
   > To learn more, see [Enterprise capabilities in workspaces with enhanced IAM](https://support.hpe.com/hpesc/public/docDisplay?docId=a00120892en_us&page=GUID-A34FB7D7-F0D4-4FD9-87F6-DB15B1F2600D.html#ariaid-title1)



- Click **Add Domain** to begin the SAML domain setup.

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-26d.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-26d.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin}

- Enter your domain name (e.g., `your-company.com`) and click **Claim domain**.

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-27.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-27.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    > **Important**: A domain can only be claimed by one HPE GreenLake workspace globally. This one-to-one mapping prevents configuration conflicts and ensures your domain is uniquely associated with a single workspace.

- Follow the on-screen instructions to verify domain ownership by adding the provided TXT record to your domain's DNS settings.

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-27a.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-27a.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}

- Click **Close**. On the **Domains** page, the domain is listed with a claim status of **Pending**. 

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-27b.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-27b.png){:class="img-800"}{: data-lightbox="gallery"}{: .bordered-image-thin}

- Click on **...** and select the **Verify domain now** option. 

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-27b1.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-27b1.png){:class="img-800"}{: data-lightbox="gallery"}{: .bordered-image-thin}
    
- The claim status will update to **Verified**. If it remains **Pending**, this is typically due to DNS propagation delays. Wait a few minutes before trying to verify again.

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-27b2.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-27b2.png){:class="img-800"}{: data-lightbox="gallery"}{: .bordered-image-thin}

[↑ Back to Top](#)

### 2. Create a SSO connection between the platform and the IdP

- Once the domain claim is complete, navigate back to **Manage Workspace** → **SSO configuration** and click **Create SSO connection**.

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-27c.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-27c.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin}

- On the **Create SSO connection** page, enter a descriptive **SSO connection name** (e.g., `Entra ID SSO`). Ensure **SAML 2.0** is selected as the authentication protocol, then click **Next**.

    > **Using OIDC instead?** Select **OpenID Connect (OIDC)** and follow the [OIDC SSO guide]({{ site.baseurl }}/Configuring-OIDC-SSO-with-HPE-GreenLake-for-HPECOMCmdlets/) from here.

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-27d.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-27d.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin}

- On the **Map SAML attributes** page, review the default configuration. These mappings must correspond to the claims configured in Entra ID during Step 1. 

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-27e.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-27e.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    The default mappings should align with the claims configured in Entra ID. Verify that the following attributes are correctly mapped, then click **Next**:

    - **NameId**: The unique user identifier.
    - **FirstName**: The user's first name.
    - **LastName**: The user's last name.
    - **hpe_ccs_attribute**: (Optional) For role-based access control.
<br>
 
   > **Note**: These mappings are critical for user identification and authorization. Incorrect values will cause authentication failures or permission errors.

- On the **Configure your identity provider for HPE GreenLake** page, review the HPE GreenLake `Entity ID`, `ACS URL` and `Default relay state`. These are the same values you used to configure the SAML application in your identity provider. Click **Next**.     

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-27f.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-27f.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin}

- On the next page, you will configure the connection to your identity provider. Select **Specify a metadata URL**.

- Paste the **App Federation Metadata Url** copied from your identity provider in Step 1. Click **Validate URL** to automatically populate the configuration details.

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-29a.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-29a.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    > **Note**: Using the metadata URL future-proofs your configuration. Although HPE GreenLake does not yet auto-refresh certificates (as of Nov 2025), this method positions you for seamless updates when the feature becomes available, preventing future authentication outages caused by certificate rotation. The **Upload a metadata XML file** method requires you to manually re-upload the file every time your identity provider's signing certificate rotates, risking authentication downtime. The **Manual entry of configuration details** method is error-prone and carries the same risk of authentication failure during certificate rotation as the XML upload method.

- On the **Session timeout** page, enter the desired session duration (e.g., 30 minutes) and click **Next**.

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-29c.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-29c.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin}

- On the **Review and create** page, verify your settings and click **Create SSO connection**.

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-29d.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-29d.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin}

- The SSO connection is now created and listed on the **SSO configuration** page.

   [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-29e.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-29e.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin}

[↑ Back to Top](#)


### 3. Configure an authentication policy

With the SSO connection established, the final step is to create an authentication policy. This policy links your verified domain to the SSO connection, activating single sign-on for your users.

During this step you will choose an **Authorization mode**, which determines whether HPE GreenLake or your identity provider decides what each user can access. HPE's [identity governance guidance](https://developer.greenlake.hpe.com/docs/greenlake/guides/public/well-architected/workspaces/identity-governance) describes these as two operating modes. The table below maps them to the labels you see in the HPE GreenLake UI:

<div class="table-wrapper" markdown="block">

| HPE GreenLake UI label | HPE architecture term | How authorization works |
|:--|:--|:--|
| **Local role assignments** | **Authentication-Only SSO** | The IdP authenticates the user; **HPE GreenLake authorizes** by having administrators assign roles in-platform. |
| **SSO role assignments** | **SSO Authorization Mode** | The IdP authenticates the user **and** supplies authorization, sending roles with each session through the `hpe_ccs_attribute` SAML claim. |
{: .col1-20 .col2-20}

</div>

> **Note**: Both modes rely on your IdP for authentication (AuthN — proving who the user is). They differ only in *authorization* (AuthZ — deciding what the user can do). **Authentication-Only SSO** (Local role assignments) keeps authorization in HPE GreenLake and is the simpler, recommended choice for most organizations. **SSO Authorization Mode** (SSO role assignments) centralizes authorization in the IdP and is typically used by MSPs or large teams that manage `hpe_ccs_attribute` claims at scale.

- Return to the **SSO configuration** page and click **Create authentication policy**.

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-30.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-30.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin}

- On the **General** step 1 page, configure the following settings:
    - **Domain type**: Select **Verified domain**. This option is for internal organization users whose email addresses belong to a domain you own and have verified.
    - **Domain**: Choose your claimed domain from the dropdown menu.
    - **SSO connection**: Select the SSO connection you created in the previous step.

      [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-30a.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-30a.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin}

      > **Note**: Do not select **External domain**. That option is used to grant access to external partners or contractors and is outside the scope of this guide.

- In the **Authorization mode** section, select how user permissions are managed. Your choice depends on whether you configured the `hpe_ccs_attribute` in your identity provider (Step 1):     

    - **If you configured `hpe_ccs_attribute` in Step 1**:

        - Select **SSO role assignments** (**SSO Authorization Mode**).

            [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-31.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-31.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}

            This option enables dynamic role-based access control (RBAC) by leveraging the `hpe_ccs_attribute` from your [SAML response](#g-saml-assertion). User permissions are assigned in real-time during each SSO session, ensuring that access to workspaces and roles is always up-to-date based on your identity provider's configuration.

    - **If you did not configure `hpe_ccs_attribute` in Step 1**:
        
        - Select **Local role assignments** (**Authentication-Only SSO**). 
        
           [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-32.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-32.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}

        **Local role assignments**

        This option decouples authentication from authorization. Users authenticate through your identity provider, while their workspace access, roles, and permissions continue to be managed directly within HPE GreenLake.

        If users already exist in the HPE GreenLake workspace and have roles assigned, enabling SSO does not normally require recreating those users or reassigning their roles.

        > **Critical — the IdP identity must match the existing HPE GreenLake user identity:** With **Authentication-Only SSO** (Local role assignments), HPE GreenLake does **not** create users from the SAML assertion. It matches the incoming user to an existing account using the identity your IdP sends in the SAML **NameID** — which, per Step 1, is mapped to the user's email address (`user.mail`, typically the UPN). This value must be **identical** (case-insensitive) to the email address of the existing HPE GreenLake user.
        >
        >{: .small-space}
        >
        > **Example:** If your claimed SSO domain is `acme.com` and the IdP sends `NameID = john.doe@acme.com`, then a user with the email `john.doe@acme.com` must already exist in the HPE GreenLake workspace with roles assigned. A mismatch — such as the IdP sending `jdoe@acme.com` (an alias) or `john.doe@acme.co.uk` (a different domain) while the GreenLake user is `john.doe@acme.com` — authenticates successfully at the IdP but fails to resolve to a workspace user, so the sign-in is rejected. Ensure your IdP's NameID/email claim emits the **exact** primary email address used in HPE GreenLake.

        For new users who do not yet exist in the workspace, an administrator must add or invite the users and assign the appropriate roles in HPE GreenLake.

        With this model:

        * **Identity Provider:** authenticates the user
        * **HPE GreenLake:** controls workspace access, roles, and permissions

        This model is referred to in current HPE GreenLake architecture guidance as **Authentication-Only SSO**.

        **How It Works:**     
        1. Navigate to **Manage Workspace** → **Identity & access management**.
            
        2. Click **Add Users**, select **New user**, and enter the user's email address.
            
           > **Important**: The user's email address **must** belong to the SSO-claimed domain (e.g., `user@your-sso-domain.com`).
            
        3. Use the **Assign role** button to grant the necessary permissions.
            
        4. The user will receive an invitation and can then log in via SSO. Their access will be determined by the roles assigned in HPE GreenLake.     
        
- On the **Recovery account** page, enable **Create a recovery account** to prevent lockout if SSO authentication fails.

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-27d1.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-27d1.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    A [recovery user](#g-recovery-user) account is strongly recommended when configuring SSO to prevent lockout in the event that the configuration does not work. This account provides emergency "break-glass" access when normal SSO authentication is unavailable.
    
    > **Configuration Details:**
    > - **Recovery account user name**: This username is auto-generated and cannot be changed. Copy this value (e.g., `ik6v84e081mkgbldmq35c4h1syn86wsv@recovery.auth.greenlake.hpe.com`) immediately and store it securely.
    > - **Recovery account contact email**: Enter a shared team email alias (e.g., `admin-team@company.com`) rather than a personal address. This email will be used to regain access to the recovery account if its password is forgotten or expires. It is recommended to use an email alias that is not dependent on any one person so that this point of contact is not dependent on any one person.
    > - **Recovery account password**: Must be at least 8 characters and include upper-case, lower-case, number, and symbol.
    >
    >{: .small-space}
    >
    > **When to Use**: Access this recovery account if SSO fails due to identity provider misconfiguration, certificate expiration, network issues, or policy errors.
    >
    >{: .small-space}
    >
    > **Post-Deployment**: Once the authentication policy creation and testing is successful, the recovery user account may be deleted or retained at your discretion. Retaining a recovery user account even when not making further changes within GreenLake is useful in the event that something changes outside of GreenLake (e.g. on the IDP) and disrupts the ability to SSO.
    >
    >{: .small-space}
    >
    > **Security Best Practice**: Store the recovery account credentials in your organization's password vault or break-glass procedure documentation with appropriate access controls.

- On the **Review and create** page, carefully verify all your settings then click **Create authentication policy** to finalize the setup.

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-27d2.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-27d2.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin}

- The authentication policy is now created and listed on the **SSO configuration** page. Initially, it will show a **Configuring** status.

   [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-32a.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-32a.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

- After a few moments, the status updates to **Active**, confirming that SSO is now enabled for your domain.

   [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-33.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-33.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}     

[↑ Back to Top](#)

## Step 3: Testing SAML SSO Authentication

Once the SAML SSO configuration is complete, it's important to verify that authentication is working correctly before rolling it out to all users.

### Test the SSO SP-Initiated login flow (User starts at HPE GreenLake)

Service Provider (SP) initiated SSO is the authentication flow that begins when users access HPE GreenLake directly by navigating to the login page. This is the most common authentication method where users enter their email address on the HPE GreenLake login page, and the system redirects them to your configured identity provider for authentication.

**Authentication Flow**: User → HPE GreenLake → Entra ID → Back to HPE GreenLake

1. To ensure a clean test without cached credentials, open a new private browser window (e.g., Incognito, InPrivate) and navigate to the HPE GreenLake login page: [https://common.cloud.hpe.com/](https://common.cloud.hpe.com/)

2. Click on the **Sign in with SSO** button

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-34a.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-34a.png){:class="img-400"}{: data-lightbox="gallery"}{: .bordered-image-thin}

3. Enter your verified email address from the SSO-claimed domain (e.g., `lionel@hpelabs.ddnsfree.com`) and click **Continue**

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-34.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-34.png){:class="img-400"}{: data-lightbox="gallery"}{: .bordered-image-thin}

4. You will be redirected to your Entra ID login page. Authenticate using your organizational credentials

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-36.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-36.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    > **Note**: If prompted for authentication, complete the required authentication method (such as push notification approval) configured in your Conditional Access policy.

5. After successful authentication, you should be redirected back to HPE GreenLake and automatically logged in

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-37.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-37.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

[↑ Back to Top](#)

### Verify the authentication

- **Confirm User Profile and Access**:
    - Verify that your user profile information (name, email) is displayed correctly in the HPE GreenLake console.

       [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-36a.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-36a.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    - Ensure you have access to the expected workspaces and resources.
<br>

- **Verify Role-Based Permissions (if applicable)**:

    - If you configured the `hpe_ccs_attribute` for **SSO role assignments** (**SSO Authorization Mode**), confirm that the correct roles have been applied:

        1. Navigate to **Manage workspace** → **Identity & access management** → **Users**.

        2. Locate your user account, which should be identified with an **SSO** authorization source.

            [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-37c.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-37c.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

        3. Select your user and verify that the assigned roles match the permissions defined in your `hpe_ccs_attribute`.

            [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-37d.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-37d.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

[↑ Back to Top](#)

### Test the SSO IdP-Initiated login flow (User starts at Entra ID portal)

Identity Provider initiated SSO (IdP-Initiated) provides users with direct access to HPE GreenLake from their identity provider's application portal, eliminating the need to first navigate to the HPE GreenLake login page. This streamlined approach offers a single-click authentication experience.

**Authentication Flow**: User → Entra ID Portal → HPE GreenLake Application → HPE GreenLake Console

1. Navigate to your Entra ID MyApps portal at [https://myapps.microsoft.com](https://myapps.microsoft.com)

2. Locate and click the **HPE GreenLake** application tile in your application dashboard

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-37a.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-37a.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

3. You should be automatically redirected to HPE GreenLake and logged in without additional authentication prompts

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-37a1.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-37a1.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

4. Verify successful authentication by confirming your user profile and workspace access are displayed correctly in the HPE GreenLake console



### Troubleshooting

If authentication fails, use the following diagnostic approaches:
 - **Identity provider logs**: Check the authentication logs in Entra ID Portal → **Monitoring & health** → **Sign-in logs** for detailed error messages and failure reasons
 - **HPE GreenLake audit logs**: While HPE GreenLake's audit logs currently provide limited troubleshooting information for authentication failures, they can help confirm whether authentication requests are reaching the platform. Go to **Manage Workspace** → **Audit Log**.
 - **Browser developer tools**: Review the SAML response in your browser's developer tools (Network tab) to identify assertion errors or attribute mismatches
 
Common authentication failures include misconfigured SAML attributes, certificate mismatches, or incorrect RelayState values.

[↑ Back to Top](#)

## Step 4: Entra ID Configuration Guide for HPECOMCmdlets SSO Integration

**Purpose**: Configure Entra ID to support passwordless SSO authentication for the [HPECOMCmdlets](https://github.com/jullienl/HPE-COM-PowerShell-Library) PowerShell module when connecting to HPE GreenLake.

**Use Case**: Enable `Connect-HPEGL -PasswordlessSSOEmail user@company.com` to authenticate via Microsoft Authenticator push notification without requiring password entry. (For password-based sign-in instead, use `Connect-HPEGL -Credential user@company.com` — no passwordless policy required.)

To support HPECOMCmdlets SSO functionality, Entra ID must be configured to enable MFA (Multi-Factor Authentication) with passwordless methods:

- ✅ Allow user enrollment during first authentication
- ✅ Support push notifications to mobile devices
- ✅ Enable passwordless authentication flow (no password prompt)
- ✅ Provide SMS/Email fallback for device issues (optional but recommended)

**Configuration Overview:**

The following sections guide you through verifying and configuring each requirement:

1. **Authentication Method Policies** (Section 1): Enables Microsoft Authenticator with push notifications and configures optional SMS/Email fallback methods
2. **Conditional Access Policies** (Section 2): Enforces passwordless authentication for the HPE GreenLake application

> **Note**: User enrollment occurs automatically during the first authentication attempt when users are prompted to set up Microsoft Authenticator. No additional configuration is required to enable first-time enrollment. OTP (One-Time Password/Passcode) methods like TOTP are also supported as fallback options.

> **Learn more**: For detailed guidance on passwordless authentication methods and best practices, see [Microsoft's passwordless authentication recommendations](https://learn.microsoft.com/en-us/entra/identity/authentication/concept-authentication-methods).

> **Note**: As of November 2025, number matching cannot be disabled for Microsoft Authenticator push notifications in Microsoft Entra ID. Microsoft enforced it globally starting May 8, 2023, to combat MFA fatigue and phishing attacks.

[↑ Back to Top](#)


### 1. Verify authentication method prerequisites

Before implementing the two-phase enrollment strategy, verify that your Entra ID tenant has the required authentication methods enabled:

**Quick Prerequisites Check:**

1. Navigate to **Authentication methods** → **Policies**

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-38.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-38.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

2. Verify **Microsoft Authenticator** is enabled:
    - Status should show **Enabled**
    - Target should include your HPE GreenLake users (either **All users** or the **HPE GreenLake** group)
    - **Authentication mode** should be set to **Any** or **Push**

    > **If Microsoft Authenticator is not enabled:**
    > - Click **Microsoft Authenticator** → Set **Enable** to **Yes**
    > - Configure target users and authentication mode as described above
    > - Click **Save**

3. Navigate to **Authentication methods** → **Authentication strengths**

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-39.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-39.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

4. Verify the built-in **Passwordless MFA** authentication strength exists:
    - This is a built-in strength that includes Microsoft Authenticator push notifications and TOTP
    - You'll reference this strength when creating Conditional Access policies in the next section

      [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-40.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-40.png){:class="img-400"}{: data-lightbox="gallery"}{: .bordered-image-thin}

> **Optional - SMS/Email Fallback Methods:** If you want to provide recovery options when users can't access their mobile device, you can enable SMS and Email OTP authentication methods. These are useful for browser-based recovery but are NOT compatible with the HPECOMCmdlets PowerShell module. Enable them at **Authentication methods** → **Policies** → **SMS** or **Email OTP**.

[↑ Back to Top](#)

### 2. Conditional access policies and passwordless enrollment strategy

Conditional Access policies determine when and how multi-factor authentication (MFA) or passwordless authentication is required for your organization. To support the HPECOMCmdlets module while maintaining security best practices, you need to implement a two-phase enrollment strategy that allows users to set up passwordless authentication before enforcing it.

> **Passwordless vs. password-based:** The Conditional Access policies below enforce passwordless-only authentication, which is required for the **passwordless** flow (`Connect-HPEGL -PasswordlessSSOEmail`). If you intend to use **password-based** sign-in (`Connect-HPEGL -Credential`, v1.0.26+), you do **not** need the passwordless-enforcement policy (Policy 2) — a standard "Multifactor authentication" Conditional Access policy (password + MFA, like the grace-period Policy 1 below) works as-is. Configure the full two-phase strategy only if you want password-free sign-in.

#### Understanding the Two-Phase Enrollment Strategy

**Why Two Phases Are Necessary:**

If you immediately enforce passwordless-only authentication for all users, those who haven't yet enrolled in passwordless methods will encounter an authentication loop: they'll be required to use a passwordless method they don't have configured, preventing them from accessing the system to complete enrollment.

**The Solution: Hybrid Enrollment with Grace Period**

This strategy uses two Conditional Access policies and an enrollment tracking group to enable a smooth transition:

1. **Phase 1 - Enrollment Grace Period**: New users authenticate with password + MFA while setting up passwordless methods
2. **Phase 2 - Passwordless Enforcement**: After enrollment verification, users must use passwordless authentication only

**How It Works:**

1. Admin adds user to both **HPE GreenLake** (access) and **HPE-GreenLake-Enrollment** (grace period) groups
2. User signs in with password + push notification, receives automated prompt to set up passwordless
3. User completes passwordless enrollment in Microsoft Authenticator app
4. Admin verifies enrollment and removes user from enrollment group
5. User now authenticates passwordless-only on future sign-ins

> **Key Advantage**: Each user gets their own individual enrollment window. Whether you're onboarding your first user or adding someone 6 months later, the process is identical. This solves the "new user problem" where time-based approaches lock out users added after the initial rollout.

**Benefits:**
- ✅ Works for initial rollout AND ongoing user additions
- ✅ Individual grace periods (not time-based)
- ✅ Manual enrollment via secure Microsoft portal
- ✅ ~2 minutes of admin effort per user

#### Implementation Steps

> **How Policies Work Together**: Entra ID evaluates Conditional Access policies independently. 
> Users in the enrollment group will match Policy 1 (grace period) because they're excluded 
> from Policy 2, even though they're members of the HPE GreenLake group. Exclusions always take precedence.

**Step 1: Create the Enrollment Tracking Group**

First, create a security group to track users who are in the enrollment phase:

- Navigate to **Groups** → **Overview** → **New group**
- Create a **Security** group named `HPE-GreenLake-Enrollment`
- **Do not add any members yet** - this group will be populated as new users need enrollment
- Click **Create**

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-39a.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-39a.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    > **Purpose**: This group identifies users who are still setting up passwordless authentication and need the grace period policy.


**Step 2: Create Policy 1 - Enrollment Grace Period**

This policy applies to users in the enrollment group, allowing them to authenticate with password + push while setting up passwordless:

- Navigate to **Conditional Access** → **Policies** → **New policy**

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-41.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-41.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

- Configure the policy with the following settings:

    **Policy name**: `HPE GreenLake - Enrollment Grace Period`

    **Assignments**:
    - **Users**: 
        - Include: Select the **HPE-GreenLake-Enrollment** group

          [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-39c.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-39c.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin}

        - Exclude: At least one administrator account (not in HPE GreenLake group) to prevent accidental lockout
        - Exclude: Emergency access (break-glass) accounts

    - **Target resources**: 
        - Select **Resources (formerly cloud apps)** → **Select resources**
        - Choose the **HPE GreenLake** application created in Step 1

            [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-39d.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-39d.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    **Access controls**:
    - **Grant**: 
        - Select **Grant access**
        - Check **Require authentication strength**
        - From the dropdown, select **Multifactor authentication**

            [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-39e.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-39e.png){:class="img-300"}{: data-lightbox="gallery"}{: .bordered-image-thin}

            > **Important**: Use "Multifactor authentication" (NOT "Passwordless MFA") for the enrollment policy. This allows password + push notifications during the enrollment phase.
    
    - **Session**: (Optional) Configure **Sign-in frequency** to control how often users must re-authenticate

- Set **Enable policy** to **On**
- Click **Create** to activate the policy

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-39g.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-39g.png){:class="img-800"}{: data-lightbox="gallery"}{: .bordered-image-thin}

**Step 3: Create Policy 2 - Passwordless Enforcement**

This policy applies to users who have completed passwordless enrollment, enforcing passwordless-only authentication:

- Navigate to **Conditional Access** → **Policies** → **New policy**

- Configure the policy with the following settings:

    **Policy name**: `HPE GreenLake - Passwordless Authentication Required`

    **Assignments**:
    - **Users**: 
        - Include: Select the **HPE GreenLake** group
        - Exclude: Select the **HPE-GreenLake-Enrollment** group
        - Exclude: At least one administrator account (not in HPE GreenLake group) to prevent accidental lockout
        - Exclude: Emergency access (break-glass) accounts

            [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-39h.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-39h.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin}

            > **Key Configuration**: By including the main group but excluding the enrollment group, this policy only applies to users who have completed passwordless setup.

    - **Target resources**: 
        - Select **Resources (formerly cloud apps)** → **Select resources**
        - Choose the **HPE GreenLake** application created in Step 1

            [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-39i.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-39i.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    **Access controls**:
    - **Grant**: 
        - Select **Grant access**
        - Check **Require authentication strength**
        - From the dropdown, select **Passwordless MFA**

            [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-39j.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-39j.png){:class="img-300"}{: data-lightbox="gallery"}{: .bordered-image-thin}

            > **Note**: The "Passwordless MFA" authentication strength ensures only compatible passwordless methods (Microsoft Authenticator push notifications and TOTP) are accepted, while excluding FIDO2 and platform authenticators that are incompatible with PowerShell automation.
    
    - **Session**: (Optional) Configure **Sign-in frequency** to control how often users must re-authenticate

- Set **Enable policy** to **On**

- Click **Create** to activate the policy

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-39f.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-39f.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

[↑ Back to Top](#)

#### Operational Procedures

**Adding a New User to HPE GreenLake:**

When you need to grant HPE GreenLake access to a new user, follow this process:

1. **Grant Access and Enrollment Period**:
    - Navigate to **Groups** → **All groups**
    - Open the **HPE GreenLake** group → Click **Members** → **Add members**
    - Select the new user → Click **Select**
    - Open the **HPE-GreenLake-Enrollment** group → Click **Members** → **Add members**
    - Select the same user → Click **Select**

        > **Result**: The user now has HPE GreenLake access AND can authenticate with password + push during enrollment.

2. **User Completes Passwordless Setup**:
    - Direct the user to visit [https://aka.ms/mysecurityinfo](https://aka.ms/mysecurityinfo) to set up passwordless authentication
    - User follows the enrollment wizard (detailed steps in next section)
    - User notifies you when setup is complete

    > **Note**: Detailed step-by-step instructions are provided in the **User Enrollment Experience** section below.

3. **Verify Passwordless Enrollment**:
    - Navigate to **Users** → **All users** → Select the user
    - Click **Authentication methods**
    - Verify **Microsoft Authenticator** is listed under **Usable authentication methods**

       [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-39n.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-39n.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

        > **IMPORTANT: How to Verify Passwordless is Actually Enabled** 
        >
        >{: .small-space}
        >
        > The Entra ID admin portal does NOT clearly distinguish between password+push MFA and true passwordless in the authentication methods view. Both show as "Microsoft Authenticator" with device details.
        >
        >{: .small-space}
        >
        > **To confirm passwordless is truly enabled**, ask the user to:
        > 1. Visit [https://aka.ms/mysecurityinfo](https://aka.ms/mysecurityinfo)
        > 2. Verify they see **"Passwordless sign-in"** listed as a method (with a key icon 🔑)  
        >
        > **OR** verify directly in the Microsoft Authenticator app:
        > - Open the app → Tap the account → Verify **"Passwordless sign-in requests"** is shown as an available option
        >
        >{: .small-space}
        >
        > ✅ **ACCEPTABLE**: User portal shows "Passwordless sign-in" (confirms correct setup)  
        > ❌ **NOT ACCEPTABLE**: User only sees "Phone" or "Push notification" methods (passwordless not enabled)
        >
        >{: .small-space}
        >
        > More instructions are provided in the **User Enrollment Experience** section below.

4. **Graduate to Passwordless Enforcement**:
    - Navigate to **Groups** → **All groups**
    - Open the **HPE-GreenLake-Enrollment** group → Click **Members**
    - Select the user → Click **Remove members**

        > **Result**: Policy 2 now applies to this user, enforcing passwordless-only authentication.

**Time Estimate**: 2 minutes per user

[↑ Back to Top](#)

#### User Enrollment Experience

1. **Initial Sign-In**:
    - Navigate to [https://common.cloud.hpe.com/newlogin](https://common.cloud.hpe.com/newlogin) and enter your email address

       [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-40a.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-40a.png){:class="img-400"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    - Select **Sign in with SSO**

       [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-40b.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-40b.png){:class="img-400"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    - The Microsoft sign-in page appears. Enter your username

       [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-40c.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-40c.png){:class="img-400"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    - Enter your password

       [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-40d.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-40d.png){:class="img-400"}{: data-lightbox="gallery"}{: .bordered-image-thin}
    
    - After successful authentication, a prompt appears: "Let's keep your account secure"
    
       [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-40e.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-40e.png){:class="img-400"}{: data-lightbox="gallery"}{: .bordered-image-thin}

2. **Passwordless Setup Wizard** (click **Next** to begin):
    
    - **Step 1 - Install Authenticator**: "Install Microsoft Authenticator on your mobile device" → Click **Next**

       [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-44e.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-44e.png){:class="img-300"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    - **Step 2 - Scan QR Code**: A QR code appears. Open Microsoft Authenticator on your mobile device and scan the code to pair your device

       [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-44f.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-44f.png){:class="img-300"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    - **Step 3 - Test Notification**: A test notification is sent to your device. Approve the notification, then tap **Yes**

       [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-40g.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-40g.png){:class="img-300"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    - **Step 4 - Completion**: "Microsoft Authenticator is now ready to approve sign-ins" → Click **Done**

       [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-40h.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-40h.png){:class="img-300"}{: data-lightbox="gallery"}{: .bordered-image-thin}

3. **Enable Passwordless Sign-In** (**CRITICAL STEP**):
    
    > 🔴 **CRITICAL: THIS IS THE MOST COMMONLY MISSED STEP**
    >
    > Completing the enrollment wizard only sets up traditional MFA (password + push). 
    > You MUST manually enable "Passwordless sign-in requests" in the Authenticator app.
    > Without this step, the HPECOMCmdlets module will <u>NOT</u> work.

    - Open Microsoft Authenticator on your mobile device
    - Tap the newly added account for your organization
    - Tap **Set up passwordless sign-in requests** 

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-39k.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-39k.png){:class="img-300"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    - Complete the authentication request when prompted
    - Set up device biometrics (fingerprint, face recognition, or PIN) if requested     
    - Verify that **Passwordless sign-in requests** now appears as an available method in your account settings

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-39l.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-39l.png){:class="img-300"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    - To confirm successful enrollment, visit [https://aka.ms/mysecurityinfo](https://aka.ms/mysecurityinfo)
    
        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-39m.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-39m.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

        The page should display: **Microsoft Authenticator - Passwordless sign-in** (with a key icon 🔑)

        > **Verification Checkpoint**: You must see the "Passwordless sign-in" method listed. If you see "Push multi-factor authentication (MFA)" (with a lock icon 🔒), passwordless authentication is not enabled and the HPECOMCmdlets module will <u>NOT</u> work.
        >
        >{: .small-space}
        >
        > [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-40j.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-40j.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}


4. **Notify Administrator**:
    - User sends email/message to administrator: "Passwordless setup complete for HPE GreenLake"
    - Administrator removes user from enrollment group

       [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-40i.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-40i.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}



[↑ Back to Top](#)

### 3. Test SSO Authentication with Browser

To verify that your passwordless authentication configuration is working correctly with the HPE GreenLake application, test the complete authentication flow using a web browser:

1. Open a web browser and navigate to [https://common.cloud.hpe.com/newlogin](https://common.cloud.hpe.com/newlogin)

2. **Initial Sign-In**:
    - Enter your email address on the HPE GreenLake login page

       [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-40a.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-40a.png){:class="img-400"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    - Click **Sign in with SSO**

       [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-40b.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-40b.png){:class="img-400"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    - The Microsoft sign-in page appears. Enter your username

       [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-40c.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-40c.png){:class="img-400"}{: data-lightbox="gallery"}{: .bordered-image-thin}

3. **Passwordless Authentication Prompt**:
    - If prompted for a password, click **Use an app instead** to proceed with passwordless authentication

       [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-40k.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-40k.png){:class="img-400"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    > **Note**: If Microsoft Authenticator is already configured as your default sign-in method, you will bypass the password prompt and proceed directly to the push notification authentication step.
    
    - The browser displays an **Approve sign-in request** page, confirming that a push notification has been sent to your registered mobile device. A challenge number appears on the screen (e.g., "80")

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-45c.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-45c.png){:class="img-400"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

    - Open **Microsoft Authenticator** on your mobile device
    - A push notification appears requesting authentication approval
    - **Enter the matching number**: Type the challenge number displayed in your browser (e.g., "80") into the authenticator app to approve the request
            
        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-45d.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-45d.png){:class="img-300"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

    - Complete biometric authentication (fingerprint, face recognition, or PIN) if configured on your device

    - **Authentication Completion**:
        - After successful approval, the browser automatically completes the authentication flow
        - You are redirected to the HPE GreenLake console with your assigned permissions and workspace access

> **Troubleshooting**: If you don't receive a push notification, verify that:
> - The Microsoft Authenticator app is installed and properly configured
> - Push notifications are enabled in your device settings
> - Your device has an active internet connection

[↑ Back to Top](#)

### 4. Test SSO Authentication with HPECOMCmdlets

After confirming browser-based authentication works correctly, verify that the HPECOMCmdlets PowerShell module can successfully authenticate using the passwordless flow:

**PowerShell Test Script:**

```powershell
# Import the HPECOMCmdlets module
Import-Module HPECOMCmdlets

# Passwordless SSO (push/TOTP) — for IdP accounts configured for passwordless sign-in
# Note: -SSOEmail was renamed to -PasswordlessSSOEmail in v1.0.26 (the -SSOEmail alias still works)
Connect-HPEGL -PasswordlessSSOEmail "test.user@company.com"

# Password-based SSO (federated password + optional MFA step-up) — new in v1.0.26
Connect-HPEGL -Credential (Get-Credential -UserName "test.user@company.com")
```

**Expected Authentication Flow:**

1. **Command Execution**:
    - The `Connect-HPEGL` cmdlet initiates the SAML SSO authentication flow

2. **Push Notification Delivery**:
    - A push notification is immediately sent to your registered mobile device

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-45e1.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-45e1.png){:class="img-300"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

    - The PowerShell console displays a progress indicator

3. **Authentication Approval** (behavior depends on your Conditional Access policy configuration):
    - **With Number Matching** (enhanced security):
        * The PowerShell progress bar displays a challenge number (e.g., "Respond '26' to the Microsoft Authenticator notification")

            [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-45e.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-45e.png){:class="post-image-post"}{: data-lightbox="gallery"}{: .bordered-image-thin} 
        
        * Open Microsoft Authenticator on your mobile device
        * Enter the challenge number displayed in the PowerShell progress bar into the app to approve the authentication request, then press **Yes**
        
           [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-45f.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-45f.png){:class="img-400"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

        * Complete biometric authentication if enabled

    - **Without Number Matching** (standard approval):
        - The PowerShell progress bar displays: "Check your Microsoft Authenticator Push notification from HPE GreenLake..."
        - Open Microsoft Authenticator on your mobile device
        - Review the authentication request details
        - Tap **Approve** to confirm the request
        - Complete biometric authentication if enabled

4. **Authentication Completion**:
    - After successful approval, the `Connect-HPEGL` cmdlet completes authentication
    - Connection details containing your authentication context and connection details are displayed in the PowerShell console

      [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-100.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-100.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}


> **Important**: The authentication flow must complete within the timeout period configured in your Conditional Access policy (typically 60-90 seconds). If the timeout expires before approval, the connection attempt will fail and you'll need to retry the `Connect-HPEGL` command.
>
> {: .small-space}
>
> If authentication fails, consult the [HPECOMCmdlets documentation](https://github.com/jullienl/HPE-COM-PowerShell-Library/blob/main/README.md) or review the authentication logs in Entra ID Portal under **Monitoring & health** → **Sign-in logs**.


[↑ Back to Top](#)

# Part 2: Configuring SAML SSO with Okta

Okta is a leading cloud-based identity and access management (IAM) platform that provides comprehensive enterprise authentication and authorization services. As one of the most widely adopted identity-as-a-service (IDaaS) solutions, Okta delivers robust SAML 2.0 support for seamless single sign-on integration with thousands of cloud applications, including HPE GreenLake.

> **Important: Okta Identity Engine Required**
>
> This guide is written for **Okta Identity Engine (OIE)**, which is the current standard for all Okta organizations created since 2021. Identity Engine provides enhanced authentication capabilities and improved passwordless authentication support.
>
> **How to verify your Okta version:**
> - **Identity Engine**: Navigate to **Security** → **Authentications** (note the 's')
> - **Classic Engine (Legacy)**: Navigate to **Security** → **Authenticators**
>
> If your organization is still using Classic Engine, Okta is actively migrating all customers to Identity Engine. Contact your Okta administrator or Okta support to upgrade your organization, as Classic Engine is being phased out.

Key capabilities relevant to HPE GreenLake integration include:
- **Universal Directory**: Centralized user management with support for custom attributes and group-based access control
- **Adaptive authentication**: Context-aware authentication policies based on user behavior, location, and device security posture
- **Lifecycle Management**: Automated user provisioning and deprovisioning workflows
- **Multi-factor authentication**: Extensive support for passwordless authentication methods including Okta Verify with push notifications
- **API-first architecture**: Comprehensive REST APIs for automation and custom integrations
- **Application catalog**: Pre-configured and custom SAML application templates for simplified integration

The following steps will guide you through creating a custom SAML 2.0 application integration in Okta, configuring the required SAML attributes for seamless integration with HPE GreenLake, and establishing passwordless authentication policies. While HPE GreenLake itself supports standard password-based SAML authentication, this guide will also demonstrate how to configure passwordless authentication methods that are essential for users who plan to leverage the HPECOMCmdlets PowerShell module for automation and management tasks.

[↑ Back to Top](#)

## Step 1: Register HPE GreenLake in Okta

Before configuring the HPE GreenLake enterprise application in Okta, it's essential to create a group that will control which users can access the HPE GreenLake application. This group will be used for authentication purposes and can optionally be leveraged for role-based access control (RBAC) through SAML attributes, allowing you to map Okta groups to specific HPE GreenLake roles and permissions. Alternatively, if you prefer to manage user authorization directly within the HPE GreenLake platform, you can configure your SAML domain to use **Local role assignments** (**Authentication-Only SSO** in HPE's architecture guidance) instead of **SSO role assignments** (**SSO Authorization Mode**).


### 1. Create a group 

- Go to **Directory** → **Groups** → **Add group**

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-46.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-46.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

- Create a group for the HPE GreenLake application. Name it `HPE GreenLake` and add the members who will be granted access to the application. 

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-47.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-47.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin} 


### 2. Create a new SAML 2.0 Application Integration  

With the security group created, you can now proceed to register the HPE GreenLake application in Okta. This involves creating a custom SAML 2.0 application integration that will serve as the connection point between Okta and HPE GreenLake.

- Go to **Applications** → **Applications** → **Create App Integration** 

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-48.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-48.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

- Select **SAML 2.0** as the sign-in method

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-49.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-49.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

- On the **General Settings** page: 
    - Enter an App name, e.g., `HPE GreenLake`
    - Optionally, upload an HPE logo for the app

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-50.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-50.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

- On the **Configure SAML** page, enter:

    | Field | Value |
    |-------|-------|
    | **Single sign-on URL** | `https://sso.common.cloud.hpe.com/sp/ACS.saml2` |
    | **Audience URI (SP Entity ID)** | `https://sso.common.cloud.hpe.com` |
    | **Default RelayState** | `https://common.cloud.hpe.com` |
    | **Name ID format** | `EmailAddress` |
    | **Application username** | `Email` |

    These fields are critical for establishing the SAML connection between your identity provider and HPE GreenLake. Each serves a specific purpose in the authentication flow:

    - **Single sign-on URL**: The endpoint where Okta sends SAML authentication responses after successful user authentication
    - **Audience URI (SP Entity ID)**: Uniquely identifies HPE GreenLake as the service provider in the SAML federation
    - **Default RelayState**: Defines the destination URL where users land after successful authentication, enabling Identity Provider initiated SSO (IdP-Initiated) for direct access from the Okta dashboard
    - **Name ID format**: Specifies that the user's email address will be used as the unique identifier in SAML assertions
    - **Application username**: Maps the Okta user's email address to the SAML NameID attribute sent to HPE GreenLake

        > **Important**: The Relay State parameter is required for IdP-Initiated SSO functionality. Without this value configured, users attempting to access HPE GreenLake from your identity provider will encounter the error: "Please Specify Target - No Single Sign-On Target Specified"

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-51.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-51.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin} 


    
- Scroll down to **Attribute Statements** and configure the following SAML attributes by clicking **Add Another** for each entry:

   | Name | Name format | Value |
   |------|-------------|-------|
   | **NameId** | `Unspecified` | `user.email` |
   | **FirstName** | `Unspecified` | `user.firstName` |
   | **LastName** | `Unspecified` | `user.lastName` |
   | **hpe_ccs_attribute** | `Unspecified` | See configuration below |
   
    > **Note**: These SAML attributes define how user identity information is transmitted from Okta to HPE GreenLake during authentication. Proper configuration ensures users are correctly identified and authorized when accessing the platform.

   [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-52.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-52.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

    > **Note**: The `hpe_ccs_attribute` name is case-sensitive and must match exactly as shown above. Other attribute names (FirstName, LastName, NameId) are also case-sensitive.

    - **Configure the hpe_ccs_attribute (Optional)**

        The `hpe_ccs_attribute` enables role-based access control (RBAC) by mapping your Okta group memberships to specific HPE GreenLake workspace roles and application permissions.

        **Note**: This attribute is optional. If you prefer to manage user authorization directly within the HPE GreenLake platform instead of through SAML attributes, you can skip this configuration.

        **To configure this attribute:**

        The `hpe_ccs_attribute` value follows a specific format that defines workspace access, application permissions, and user roles. For detailed instructions on constructing this attribute value, including the required syntax and examples, refer to the [HPE GreenLake cloud SAML attribute for session-based authentication](https://support.hpe.com/hpesc/public/docDisplay?docId=a00120892en_us&page=GUID-237A2D36-D5D3-4514-915F-42B2ACDF825C.html#ariaid-title1) documentation.

        For comprehensive guidance on building and formatting the `hpe_ccs_attribute` value, including workspace IDs, service IDs, and role assignments, see the detailed configuration instructions in the [Entra ID hpe_ccs_attribute settings section](#hpe_ccs_settings).

- Click **Next** to proceed to the feedback page

- On the **Feedback** page, select the appropriate options for Okta's integration survey, then click **Finish** to complete the application setup


- The SAML SSO configuration is now complete. To proceed with the HPE GreenLake integration, you need to obtain the Federation Metadata. Navigate to the **Sign On** tab and locate the **Metadata URL** in the **SAML 2.0** section. Click **Copy** to copy the metadata URL to your clipboard.

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-53.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-53.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

    > **RECOMMENDATION: Use Metadata URL (Not Manual XML Upload)**
    >
    >{: .small-space}
    > 
    > **Why?** Identity providers rotate SAML certificates every 2-3 years. When certificates expire:
    > - ❌ **Manual XML:** Users cannot authenticate until you manually upload new certificate
    > - ✅ **Metadata URL:** Positions you for potential future automatic updates (feature under consideration)
    >
    >{: .small-space}
    > 
    > **Current State (Nov 2025):** HPE GreenLake retrieves metadata at configuration time but doesn't auto-refresh. However, configuring the URL today positions you for seamless updates when this feature launches.
    >
    >{: .small-space}
    > 
    > **What to do:** Always configure the metadata URL in HPE GreenLake, even though manual updates are still required today.


- Before proceeding to Step 2, assign the HPE GreenLake application to the security group created earlier. Navigate to the **Assignments** tab and click **Assign** → **Assign to Groups**

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-54.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-54.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin}

- Select the **HPE GreenLake** group and click **Assign**

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-55.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-55.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin}

- Click **Done** to complete the group assignment

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-56.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-56.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin}

This completes the Okta application configuration for HPE GreenLake. You can now proceed to Step 2 to register Okta as your identity provider in the HPE GreenLake platform.

[↑ Back to Top](#)

## Step 2: Register Okta in HPE GreenLake

To complete the SAML SSO configuration, you need to register your Okta identity provider in HPE GreenLake. The registration process is identical across all supported identity providers.

Follow the detailed instructions in [Step 2: Register Entra ID in HPE GreenLake](#step-2-register-entra-id-in-hpe-greenlake), using your Okta metadata URL in the same way as described for Entra ID.

> **Note**: When configuring the metadata in HPE GreenLake, paste the Okta Metadata URL copied in Step 1, just as you would with the Entra ID App Federation Metadata URL.

> [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-57.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-57.png){:class="img-800"}{: data-lightbox="gallery"}{: .bordered-image-thin}

[↑ Back to Top](#)

## Step 3: Testing SAML SSO Authentication

Once the SAML SSO configuration is complete, it's important to verify that authentication is working correctly before rolling it out to all users.

### Test the SSO SP-Initiated login flow (User starts at HPE GreenLake)

Service Provider (SP) initiated SSO is the authentication flow that begins when users access HPE GreenLake directly by navigating to the login page. This is the most common authentication method where users enter their email address on the HPE GreenLake login page, and the system redirects them to your configured identity provider for authentication.

**Authentication Flow**: User → HPE GreenLake → Okta → Back to HPE GreenLake

1. To ensure a clean test without cached credentials, open a new private browser window (e.g., Incognito, InPrivate) and navigate to the HPE GreenLake login page: [https://common.cloud.hpe.com/](https://common.cloud.hpe.com/)

2. Click on the **Sign in with SSO** button

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-34a.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-34a.png){:class="img-400"}{: data-lightbox="gallery"}{: .bordered-image-thin}

3. Enter your verified email address from the SSO-claimed domain (e.g., `lionel@hpelabs.ddnsfree.com`) and click **Continue**

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-34.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-34.png){:class="img-400"}{: data-lightbox="gallery"}{: .bordered-image-thin}

4. You will be redirected to your Okta login page. Authenticate using your organizational credentials

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-58.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-58.png){:class="img-400"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    > **Note**: If prompted for authentication, complete the required authentication method (such as push notification approval) configured in your Okta app sign-in policy.

5. After successful authentication, you should be redirected back to HPE GreenLake and automatically logged in

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-37.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-37.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

### Verify the authentication

- **Confirm User Profile and Access**:
    - Verify that your user profile information (name, email) is displayed correctly in the HPE GreenLake console.

       [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-36a.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-36a.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    - Ensure you have access to the expected workspaces and resources.
<br>

- **Verify Role-Based Permissions (if applicable)**:

    - If you configured the `hpe_ccs_attribute` for **SSO role assignments** (**SSO Authorization Mode**), confirm that the correct roles have been applied:

        1. Navigate to **Manage workspace** → **Identity & access management** → **Users**.

        2. Locate your user account, which should be identified with an **SSO** authorization source.

            [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-37c.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-37c.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

        3. Select your user and verify that the assigned roles match the permissions defined in your `hpe_ccs_attribute`.

            [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-37d.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-37d.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

[↑ Back to Top](#)


### Test the SSO IdP-Initiated login flow (User starts at Okta portal)

Identity Provider initiated SSO (IdP-Initiated) enables users to access HPE GreenLake directly from their Okta dashboard with a single click, bypassing the HPE GreenLake login page entirely. This streamlined authentication flow provides the most efficient user experience for frequently accessed applications.

**Authentication Flow**: User → Okta Dashboard → HPE GreenLake Application → HPE GreenLake Console

1. Navigate to your Okta End-User Dashboard at your organization's Okta URL (typically `https://<your-domain>.okta.com`)

2. Locate and click the **HPE GreenLake** application tile in your application dashboard

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-37b.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-37b.png){:class="img-800"}{: data-lightbox="gallery"}{: .bordered-image-thin}

3. You should be automatically redirected to HPE GreenLake and logged in without additional authentication prompts (assuming you've already authenticated to Okta)

4. Verify successful authentication by confirming your user profile and workspace access are displayed correctly in the HPE GreenLake console

### Troubleshooting

If authentication fails, use the following diagnostic approaches:
 - **Identity provider logs**: Check the authentication logs in Okta Admin Console → **Reports** → **System Log** for detailed error messages and failure reasons
 - **HPE GreenLake audit logs**: While HPE GreenLake's audit logs currently provide limited troubleshooting information for authentication failures, they can help confirm whether authentication requests are reaching the platform. Go to **Manage Workspace** → **Audit Log**.
 - **Browser developer tools**: Review the SAML response in your browser's developer tools (Network tab) to identify assertion errors or attribute mismatches
 
Common authentication failures include misconfigured SAML attributes, certificate mismatches, or incorrect RelayState values.


[↑ Back to Top](#)

## Step 4: Okta Configuration Guide for HPECOMCmdlets SSO Integration

**Purpose**: Configure Okta to support passwordless SSO authentication for the [HPECOMCmdlets](https://github.com/jullienl/HPE-COM-PowerShell-Library) PowerShell module when connecting to HPE GreenLake.

**Use Case**: Enable `Connect-HPEGL -PasswordlessSSOEmail user@company.com` to authenticate via Okta Verify push notification without requiring password entry. (For password-based sign-in instead, use `Connect-HPEGL -Credential user@company.com` — no passwordless policy required.)

To support HPECOMCmdlets SSO functionality, Okta must be configured to:

- ✅ Allow user enrollment during first authentication
- ✅ Support push notifications to mobile devices
- ✅ Enable passwordless authentication flow (no password prompt)
- ✅ Provide SMS/Email fallback for device issues (optional but recommended)

**Configuration Overview:**

The following sections guide you through verifying and configuring each requirement:

1. **Authenticator Configuration** (Section 1): Verifies compatible authentication methods for PowerShell automation
2. **Okta Verify Setup** (Section 2): Enables push notifications and configures enrollment policies
3. **SMS/Email Fallback** (Section 2): Configures optional backup authentication methods for device recovery scenarios
4. **Authentication Policy** (Section 2): Creates and applies passwordless authentication policy to HPE GreenLake application

> **Note**: User enrollment occurs automatically during the first authentication attempt when users are prompted to set up Okta Verify. No additional configuration is required to enable first-time enrollment.

> **Learn more**: For comprehensive guidance on passwordless authentication in Okta, refer to the official documentation: [Set up a passwordless sign-in experience](https://help.okta.com/oie/en-us/content/topics/identity-engine/password-optional/password-optional-disabled.htm).

[↑ Back to Top](#)

### 1. Verify authentication method compatibility

Before implementing passwordless authentication for the HPECOMCmdlets module, ensure your Okta tenant supports the required authentication methods. As outlined earlier in this guide, only push notifications and TOTP-based authenticators are compatible with PowerShell automation scenarios. FIDO2 security keys and biometric platform authenticators (Touch ID, Face ID, Windows Hello) cannot be used due to WebAuthn API limitations in PowerShell.

**Compatible passwordless methods for HPECOMCmdlets:**
- **Okta Verify with push notifications**: Standard push approval or number matching challenge
- **Okta Verify with TOTP**: Time-based one-time password verification

The following sections demonstrate how to configure Okta Verify with push notifications, which provides the most streamlined authentication experience while maintaining robust security standards compatible with the HPECOMCmdlets module.

[↑ Back to Top](#)

### 2. Configure Okta Verify for push notification

- **Enable push notification**

    Before creating the authentication policy, ensure that Okta Verify is properly configured to support push notifications. This authenticator will serve as the primary passwordless authentication method for HPE GreenLake access.

    To configure Okta Verify for push notifications:   

    1. In the Admin Console, go to **Security** → **Authenticators**.

    2. On the **Setup** tab, click **Add Authenticator**.

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-59.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-59.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

        If Okta Verify is already added to your tenant, you cannot create a duplicate instance with application-specific settings. Instead, you'll need to modify the existing Okta Verify authenticator to ensure it supports push notifications. Locate **Okta Verify** in the list of configured authenticators and click **Edit** to verify or enable the push notification settings. 

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-59a.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-59a.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}      
    
        > **Note**: Changes to the existing Okta Verify authenticator will apply globally to all applications using it in your tenant. If this is a concern, coordinate with your Okta administrators to ensure the configuration meets all organizational requirements.
        
        If Okta Verify is not yet added to your tenant, select **Okta Verify** from the list of available authenticators and click **Add**.

    4. In the **Verification options** section, enable the **Push notification (Android and iOS only)** option.

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-60.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-60.png){: data-lightbox="gallery"}{: .bordered-image-thin}

    5. To enhance security, navigate to the **Push notification: number challenge** section and configure your preferred option. The number challenge provides an additional layer of verification by requiring users to enter a displayed number when approving push notifications. While enabling this feature is strongly recommended for enhanced security, both push notification methods (with and without number challenge) are fully supported by the HPECOMCmdlets module.

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-61.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-61.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    6. Save your configuration.

- **Create an authenticator enrollment policy for Okta Verify**

    After configuring Okta Verify for push notifications, you need to create an authenticator enrollment policy that requires users in the HPE GreenLake group to enroll with Okta Verify. This policy ensures that all HPE GreenLake users have the necessary passwordless authentication method configured before they can access the application.

    1. Navigate to the **Enrollment** tab and click **Add a Policy** to create a new authenticator enrollment policy.     
    
        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-67.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-67.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    2. Provide a descriptive policy name (e.g., `HPE GreenLake - Passwordless Enrollment`) and assign it to the **HPE GreenLake** group. In the **Authenticators** section, configure Okta Verify as either **Optional** or **Required** based on your organization's security requirements. Click **Create rule** to save your configuration.

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-68.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-68.png){:class="img-400"}{: data-lightbox="gallery"}{: .bordered-image-thin}
    
    3. In the **Add rule** page, configure the enrollment rule to ensure users accessing HPE GreenLake are required to enroll with Okta Verify:
          - Provide a descriptive rule name (e.g., `Require Okta Verify for HPE GreenLake users`)
          - Under **User is accessing**, enable the **Applications** option and select your HPE GreenLake application from the list. This ensures the enrollment requirement applies specifically to HPE GreenLake users.
          - Keep all other default parameters unchanged unless your organization has specific security requirements.
          - Review your configuration to ensure accuracy, then click **Create rule** to save your enrollment policy.
          
            [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-69.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-69.png){:class="img-800"}{: data-lightbox="gallery"}{: .bordered-image-thin}

          > **Note**: This enrollment rule ensures that when users first access the HPE GreenLake application, they will be prompted to enroll in Okta Verify if they haven't already done so. This is a critical step for enabling passwordless authentication with the HPECOMCmdlets module.     

- **Configure SMS and Email fallback methods (Optional)**

    While Okta Verify provides the primary passwordless authentication experience, enabling SMS and Email authentication methods offers users alternative verification options when they cannot access their mobile device (e.g., device lost, out of battery, or temporarily unavailable).

    > **Important Limitation**: While SMS and Email fallback methods provide recovery options for **browser-based authentication**, they are **not compatible with the HPECOMCmdlets PowerShell module** due to manual code entry requirements. Users leveraging HPECOMCmdlets for automation should ensure they maintain access to their primary authenticator (Okta Verify) for push notification approval. If a user loses access to their primary authenticator device, they will need to re-enroll before using the module for PowerShell automation.

    > **Security Note**: Phone and Email are less secure than push notifications and should only be used as fallback methods for browser-based access. Okta recommends limiting their use to recovery scenarios rather than primary authentication.

    To enable Phone authentication:
    
    1. In the Admin Console, go to **Security** → **Authenticators**

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-69a.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-69a.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}
    
    2. On the **Setup** tab, locate **Phone** in the authenticator list
        - If **Phone** is not listed in your authenticators, you'll need to add it:
           - Click **Add authenticator**
           - Select **Phone** from the available authenticators
           - Click **Add**
           
           > **Note**: For detailed configuration instructions, refer to Okta's official documentation: [Configure the phone authenticator](https://help.okta.com/oie/en-us/content/topics/identity-engine/authenticators/configure-phone.htm)
    
    3. Click **Actions** → **Edit**

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-69b.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-69b.png){:class="img-800"}{: data-lightbox="gallery"}{: .bordered-image-thin}
    
    4. In the **User can verify with** field, select **Voice call**, **SMS**, or both depending on your organization's security requirements and user preferences
    
    5. Set **This authenticator can be used for** to **Authentication and recovery**

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-69c.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-69c.png){:class="img-500"}{: data-lightbox="gallery"}{: .bordered-image-thin}

        > **Note**: This setting enables Phone as both a primary authentication method and a recovery option for **browser-based authentication** scenarios. However, SMS/Voice call verification is **not supported by the HPECOMCmdlets PowerShell module** and will only provide fallback capability for manual web browser access.
    
    6. Click **Save** to save your configuration
  
    To enable Email authentication:
    
    1. In the Admin Console, go to **Security** → **Authenticators**
    2. On the **Setup** tab, locate **Email** in the authenticator list
    3. If not already enabled, click **Actions** → **Edit**

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-69d.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-69d.png){:class="img-800"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    4. Set **This authenticator can be used for** to **Recovery in password policy rules**

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-69e.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-69e.png){:class="img-500"}{: data-lightbox="gallery"}{: .bordered-image-thin}

        > **Note**: Unlike Phone authentication which is set to "Authentication and recovery", Email is configured for "Recovery in password policy rules" only. This more restrictive setting is recommended because email-based verification codes are more vulnerable to interception and phishing attacks. Limiting email to password recovery scenarios (rather than allowing it as a primary MFA method) maintains stronger security posture while still providing users with account recovery options when needed.

    5. Click **Save** to save your configuration

    > **Summary**: These SMS and Email fallback methods provide recovery options for **browser-based authentication only**. They will be available to users when enrolling in MFA or when they cannot access their primary authentication method for web access, but they cannot be used with the HPECOMCmdlets PowerShell module automation. The authentication policy you'll configure next will still enforce multi-factor authentication requirements.
    
- **Configure an authentication policy**

    Now that Okta Verify is configured for push notifications and users are enrolled, you need to create a dedicated authentication policy for the HPE GreenLake application. This policy will enforce passwordless authentication by requiring users to authenticate with Okta Verify push notifications instead of passwords.

    > **Passwordless vs. password-based:** The policy below disables password authentication, which is required only for the **passwordless** flow (`Connect-HPEGL -PasswordlessSSOEmail`). If you intend to use **password-based** sign-in (`Connect-HPEGL -Credential`, v1.0.26+), you do **not** need these password-disabling steps — a standard Okta password + MFA policy works as-is. Configure this passwordless policy only if you want password-free sign-in.

    1. In the Admin Console, go to **Security** → **Authentication Policies** → **App sign-in**.     
    
        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-62.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-62.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    2. Click **Create policy**.

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-63.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-63.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    3. Enter a policy name (e.g., `HPE GreenLake - Passwordless MFA`) and description, then click **Create policy**.

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-64.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-64.png){:class="img-400"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    4. Using the **Actions** menu on the Catch-all Rule, select **Edit**

       [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-65.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-65.png){: data-lightbox="gallery"}{: .bordered-image-thin}

    5. Under **User must authenticate with**, select **Any 1 factor type**

       [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-66.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-66.png){: data-lightbox="gallery"}{: .bordered-image-thin}

        > **Important**: Select **Any 1 factor type** (not "Any 2 factor types"). Requiring 2 factors forces Okta to use a password as the first factor during SP-Initiated SSO (when users start from the HPE GreenLake login page), because no active Okta session exists yet. With 1 factor type, a single Okta Verify push notification is sufficient for both SP-Initiated and IdP-Initiated flows — no password prompt.

    6. In the **Possession factor constraints** section:
       - Check **Require user interaction**
       - Select **Any interaction** (this includes responding to an approval prompt in Okta Verify or touching a Yubikey to activate)
       
          [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-70.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-70.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

       This configuration ensures users authenticate using interactive methods like Okta Verify push notifications, enforcing passwordless authentication.

        > **Note**: The "Any interaction" option supports Okta Verify push notifications (with or without number challenge) and hardware tokens like FIDO2 keys, all of which are passwordless methods compatible with the HPECOMCmdlets module.

    7. In the **Authentication methods** section, select **Disallow specific authentication methods** to prevent password-based authentication:
       - In the dropdown list, type **Password** to exclude it from allowed authentication methods
       - Verify that other password-based methods are also excluded if they appear in your configuration
       - Only passwordless methods should remain available (e.g., Okta Verify push notification, Okta Verify - TOTP, Okta Verify - FastPass)
       
            [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-71.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-71.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

        > **Note**: 
       This configuration prevents users from authenticating with passwords and ensures compliance with passwordless requirements for the HPECOMCmdlets module.


    8. Review all settings carefully to ensure accuracy, then click **Save** to apply the authentication policy.

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-72.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-72.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

- **Assign the authentication policy to the HPE GreenLake application**

    With the authentication policy created and configured for passwordless authentication, the final step is to apply this policy to the HPE GreenLake application. This ensures that all authentication attempts to HPE GreenLake will be governed by the passwordless MFA requirements you've defined.

    1. Navigate to **Applications** → **Applications** and select your HPE GreenLake application.

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-73.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-73.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    2. Go to the **Sign On** tab and scroll down to the **User authentication** section.

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-74.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-74.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    3. Click **Edit**. 

    4. Select the authentication policy you created earlier (e.g., `HPE GreenLake - Passwordless MFA`).

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-75.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-75.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    4. Click **Save** to apply the policy to your HPE GreenLake application.

- **Configure the Global Session Policy**

    The Global Session Policy controls how Okta establishes the initial user session and is evaluated **before** your app authentication policy. If it requires a password to establish the session, Okta will prompt for a password regardless of what your app policy says — breaking SP-Initiated passwordless SSO.

    You must update the Global Session Policy rule that applies to your HPE GreenLake users to allow the session to be established using the authentication method defined by the app policy (i.e., the push notification).

    1. In the Admin Console, go to **Security** → **Global Session Policy**.

    2. Locate the policy that applies to your HPE GreenLake users (e.g., `Enforce MFA for HPE GreenLake users`). If no dedicated policy exists, edit the **Default Policy**.

    3. Click the **pencil/edit icon** on the applicable rule (e.g., `Require Okta Verify`).

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-74a.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-74a.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    4. In the **Establish the session with** field, change the value from **A password** to **Any factor used to meet the Authentication Policy requirements**

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-74b.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-74b.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    5. Click **Save**.

    > **Why this is required**: With the default setting, Okta requires a password to bootstrap the global session when no active session exists — which is always the case for SP-Initiated SSO (user starts at the HPE GreenLake login page). Changing this setting tells Okta that a push notification satisfying the app authentication policy is sufficient to establish the session, removing the password prompt entirely for SP-Initiated flows.

    > **SP-Initiated vs IdP-Initiated behavior**: Without this change, IdP-Initiated SSO (clicking the app tile in the Okta Dashboard) appears to work without a password because an Okta session already exists from the Dashboard login. SP-Initiated SSO always starts with no session, exposing the Global Session Policy requirement.

This completes the passwordless authentication configuration for Okta. Users in the HPE GreenLake group will now be required to authenticate using Okta Verify with push notification when accessing the HPE GreenLake application — both from the Okta Dashboard (IdP-Initiated) and directly from the HPE GreenLake login page (SP-Initiated).
  
[↑ Back to Top](#)

### 3. Test SSO Authentication with Browser

> ⚠️ **CRITICAL: First-Time User Enrollment Requirement**
>
> {: .small-space}
>
> Because the HPE GreenLake application uses a **passwordless authentication policy** (disallowing password authentication method), users **MUST** complete their initial Okta Verify device enrollment through the **Okta End-User Dashboard** - NOT by attempting to log in directly to HPE GreenLake.
>
> {: .small-space}
>
> **Why this matters:**
> - The passwordless policy (`HPE GreenLake - Passwordless MFA`) **never prompts for a password** during authentication
> - Without a password authentication step, Okta cannot trigger the self-enrollment flow
> - If a user without a registered device tries to access HPE GreenLake directly, they will encounter authentication errors or be unable to complete enrollment
> - This creates a chicken-and-egg problem: the user needs a device to authenticate, but cannot enroll a device without authenticating
>
> {: .small-space}
>
> **Correct enrollment workflow:**
> 1. **First-time users**: Log in to Okta Dashboard (using standard Okta authentication) → Click HPE GreenLake app tile → Complete device enrollment with QR code
> 2. **Subsequent logins**: Users can access HPE GreenLake directly via SP-Initiated SSO using passwordless authentication
>
> {: .small-space}
>
> **Important**: If you need users to enroll when accessing HPE GreenLake directly (SP-Initiated), you must modify the authentication policy to allow password authentication as a fallback method, which contradicts the pure passwordless design. For pure passwordless deployments, initial enrollment via the Okta Dashboard is required.

To verify that your passwordless authentication configuration is working correctly with the HPE GreenLake application, test the complete authentication flow using a web browser:

1. Open a web browser and navigate to your Okta End-User Dashboard at your organization's Okta URL (typically `https://<your-domain>.okta.com/app/UserHome`) and click on the `HPE GreenLake` application

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-72aa.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-72aa.png){:class="img-800"}{: data-lightbox="gallery"}{: .bordered-image-thin}

2. **Expected Authentication Flow:**

    - **Initial Login Screen**: The Okta sign-in screen appears. Enter your password:
    
        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-72a.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-72a.png){:class="img-300"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    - **First-Time Okta Verify Setup** (if applicable):
        - A "Set up security methods" screen appears displaying a **Set up** button
       
          [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-75a.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-75a.png){:class="img-300"}{: data-lightbox="gallery"}{: .bordered-image-thin}

        - Click **Set up** to display a QR code for device pairing   

          [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-75b.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-75b.png){:class="img-300"}{: data-lightbox="gallery"}{: .bordered-image-thin}

        - Open the Okta Verify app on your mobile device
        - Tap the **+** icon to add an account
        - Select **Other** for the account type

          [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-75c.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-75c.png){:class="img-300"}{: data-lightbox="gallery"}{: .bordered-image-thin}

        - Scan the QR code displayed on the screen to complete device pairing
        - Once paired, the system automatically proceeds to push notification authentication
    
    - **Push Notification Authentication**:

        > **Note**: If Okta Verify is already configured on your device, you will skip the first-time device pairing process above and proceed directly to the push notification authentication step below.     

        - The Okta authentication page displays in your browser, showing multiple authentication options
        - Select **Get a push notification**
            
            [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-72b.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-72b.png){:class="img-400"}{: data-lightbox="gallery"}{: .bordered-image-thin}

            > **Note**: Multiple authentication options may appear including **Enter a code** (Okta Verify TOTP), **Get a push notification** (Okta Verify), and **Password**. For passwordless authentication compatible with HPECOMCmdlets automation, always select **Get a push notification**. While Password is shown as an option, using it will require password entry and does not provide the streamlined passwordless experience. If you configured optional fallback methods (Phone/Email) earlier in this guide, those may also appear as additional options for browser-based recovery scenarios.        
            
    - **Push Notification Approval** (behavior depends on your Okta authentication policy configuration):
            
        - **With Number Matching** (enhanced security):
            * A challenge number appears on the browser screen (e.g., "74")

                [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-72c.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-72c.png){:class="img-300"}{: data-lightbox="gallery"}{: .bordered-image-thin}

            * Open Okta Verify on your mobile device
            * Locate and tap the matching challenge number displayed in your browser

                [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-72d.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-72d.png){:class="img-300"}{: data-lightbox="gallery"}{: .bordered-image-thin}

            * Complete biometric authentication if enabled
    
        - **Without Number Matching** (standard approval):
           * Open Okta Verify on your mobile device
           * Review the authentication request details
           * Tap **Approve** to confirm the request
           * Complete biometric authentication if enabled

    - **Authentication Completion**:
        - The browser automatically completes the authentication process
        - You are redirected to the Okta End-User Dashboard with full access

> **Troubleshooting**: If you don't receive a push notification, verify that:
> - The Okta Verify app is installed and properly configured
> - Push notifications are enabled in your device settings
> - Your device has an active internet connection

[↑ Back to Top](#)

### 4. Test SSO Authentication with HPECOMCmdlets

After confirming browser-based authentication works correctly, verify that the HPECOMCmdlets PowerShell module can successfully authenticate using the passwordless flow:

**PowerShell Test Script:**

```powershell
# Import the HPECOMCmdlets module
Import-Module HPECOMCmdlets

# Passwordless SSO (push/TOTP) — for IdP accounts configured for passwordless sign-in
# Note: -SSOEmail was renamed to -PasswordlessSSOEmail in v1.0.26 (the -SSOEmail alias still works)
Connect-HPEGL -PasswordlessSSOEmail "test.user@company.com"

# Password-based SSO (federated password + optional MFA step-up) — new in v1.0.26
Connect-HPEGL -Credential (Get-Credential -UserName "test.user@company.com")
```

**Expected Authentication Flow:**

1. **Command Execution**:
    - The `Connect-HPEGL` cmdlet initiates the SAML SSO authentication flow

2. **Push Notification Delivery**:
    - A push notification is immediately sent to your registered mobile device

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-72e1.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-72e1.png){:class="img-300"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    - The PowerShell console displays a progress indicator

3. **Authentication Approval** (behavior depends on your Okta authentication policy configuration):
    - **With Number Matching** (enhanced security):
        * The PowerShell progress bar displays a challenge number (e.g., "Respond '53' to the Okta Verify notification")   

            [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-72e.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-72e.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

        * Open Okta Verify on your mobile device
        * Locate and tap the matching number displayed in the PowerShell console

            [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-72f.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-72f.png){:class="img-300"}{: data-lightbox="gallery"}{: .bordered-image-thin}

        * Complete biometric authentication if enabled

    - **Without Number Matching** (standard approval):
        - The PowerShell progress bar displays: "Approve the Okta Verify Push notification"

            [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-72g.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-72g.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

        - Open Okta Verify on your mobile device
        - Review the authentication request details
        - Tap **Yes, it's Me** to confirm the request from HPE GreenLake

            [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-72h.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-72h.png){:class="img-300"}{: data-lightbox="gallery"}{: .bordered-image-thin}

        - Complete biometric authentication if enabled

4. **Authentication Completion**:
    - After successful approval, the `Connect-HPEGL` cmdlet completes authentication
    - Connection details containing your authentication context and connection details are displayed in the PowerShell console

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-72i.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-72i.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}


> **Important**: The authentication flow must complete within the timeout period configured in your Okta authentication policy (typically 60-90 seconds). If the timeout expires before approval, the connection attempt will fail and you'll need to retry the `Connect-HPEGL` command.
>
> {: .small-space}
>
> If authentication fails, consult the [HPECOMCmdlets documentation](https://github.com/jullienl/HPE-COM-PowerShell-Library/blob/main/README.md) or review the authentication logs in Okta Admin Console under **Reports** → **System Log**.


[↑ Back to Top](#)

# Part 3: Configuring SAML SSO with Ping Identity

Ping Identity is a comprehensive enterprise identity security platform that delivers robust authentication, authorization, and identity management capabilities. As a leader in the identity and access management space, Ping Identity provides extensive SAML 2.0 support for seamless single sign-on integration with cloud and on-premises applications, including HPE GreenLake.

Key capabilities relevant to HPE GreenLake integration include:
- **PingOne for Enterprise**: Cloud-native identity-as-a-service platform with pre-built application integrations
- **Adaptive authentication**: Risk-based authentication policies leveraging AI and machine learning
- **PingID multi-factor authentication**: Comprehensive passwordless authentication support including mobile push notifications
- **Directory services**: Flexible user management with support for hierarchical organizations and custom attributes
- **API-driven architecture**: Extensive REST APIs enabling automation and custom integrations
- **Zero Trust security model**: Continuous authentication and authorization based on user context and behavior

The following steps will guide you through creating a custom SAML 2.0 application integration in Ping Identity, configuring the required SAML attributes for seamless integration with HPE GreenLake, and establishing passwordless authentication policies. While HPE GreenLake itself supports standard password-based SAML authentication, this guide will also demonstrate how to configure passwordless authentication methods that are essential for users who plan to leverage the HPECOMCmdlets PowerShell module for automation and management tasks.

[↑ Back to Top](#)

## Step 1: Register HPE GreenLake in Ping Identity

Before configuring the HPE GreenLake application in Ping Identity, it's essential to create a group that will control which users can access the HPE GreenLake application. This group will be used for authentication purposes and can optionally be leveraged for role-based access control (RBAC) through SAML attributes, allowing you to map Ping Identity groups to specific HPE GreenLake roles and permissions. Alternatively, if you prefer to manage user authorization directly within the HPE GreenLake platform, you can configure your SAML domain to use **Local role assignments** (**Authentication-Only SSO** in HPE's architecture guidance) instead of **SSO role assignments** (**SSO Authorization Mode**).

[↑ Back to Top](#)


### 1. Create a group

- Navigate to **Directory** → **Groups** → **Add Group**
    
    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-76.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-76.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

- Create a group for the HPE GreenLake application. Name it `HPE GreenLake`

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-77.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-77.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}

- Click **Save** to create the group

- From the **Users** tab, add the members who will be granted access to the application
   
    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-78.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-78.png){:class="img-800"}{: data-lightbox="gallery"}{: .bordered-image-thin}


[↑ Back to Top](#)

### 2. Create a new SAML Application Connection

With the security group created, you can now proceed to register the HPE GreenLake application in Ping Identity. This involves creating a custom SAML 2.0 application connection that will serve as the integration point between Ping Identity and HPE GreenLake.

- Go to **Applications** → **Applications** → Click on the plus icon

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-79.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-79.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}

- Enter an Application Name, e.g., `HPE GreenLake` and select **SAML Application** as the application type

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-80.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-80.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}

- Optionally, upload an HPE logo for visual identification and click **Configure**

- On the **SAML Configuration** page, select the **Manually Enter** option and configure the following settings:

    | Field | Value |
    |-------|-------|
    | **ACS URLs** | `https://sso.common.cloud.hpe.com/sp/ACS.saml2` |
    | **Entity ID** | `https://sso.common.cloud.hpe.com` |

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-81.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-81.png){:class="img-500"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    These fields establish the SAML connection between Ping Identity and HPE GreenLake:

    - **ACS URLs (Assertion Consumer Service)**: The endpoint where Ping Identity sends SAML authentication responses after successful authentication
    - **Entity ID**: Uniquely identifies HPE GreenLake as the service provider in the SAML federation

- Click **Save** to proceed

- On the **Attribute Mapping** tab, click the **Edit** button (pencil icon) at the top of the page

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-82.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-82.png){:class="post-image-post"}{: data-lightbox="gallery"}{: .bordered-image-thin}

- Configure the required SAML attributes by clicking **+ Add** for each entry. Mark all attributes as **Required**:

    | HPE GreenLake Attribute | Outgoing Value (Ping Attribute) |
    |----------------------|----------------------------------|
    | **saml_subject** | Email Address |
    | **FirstName** | Given Name |
    | **LastName** | Family Name |
    | **hpe_ccs_attribute** | (Optional - see configuration below) |

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-83.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-83.png){:class="post-image-post"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    > **Note**: These SAML attributes define how user identity information is transmitted from Ping Identity to HPE GreenLake during authentication. The attribute names are case-sensitive and must match exactly as shown. All attributes should be marked as **Required** to ensure proper user identification.


    - **Configure the hpe_ccs_attribute (Optional)**

        The `hpe_ccs_attribute` enables role-based access control (RBAC) by mapping your Ping Identity group memberships to specific HPE GreenLake workspace roles and application permissions.

        **Note**: This attribute is optional. If you prefer to manage user authorization directly within the HPE GreenLake platform instead of through SAML attributes, you can skip this configuration.

        **To configure this attribute:**

        The `hpe_ccs_attribute` value follows a specific format that defines workspace access, application permissions, and user roles. For detailed instructions on constructing this attribute value, including the required syntax and examples, refer to [HPE GreenLake cloud SAML attribute for session-based authentication](https://support.hpe.com/hpesc/public/docDisplay?docId=a00120892en_us&page=GUID-237A2D36-D5D3-4514-915F-42B2ACDF825C.html#ariaid-title1).

        For comprehensive guidance on building and formatting the `hpe_ccs_attribute` value, including workspace IDs, service IDs, and role assignments, see the detailed configuration instructions in the [Entra ID hpe_ccs_attribute settings section](#hpe_ccs_settings).

        **Steps to add this attribute in Ping Identity:**

        1. Click **+ Add** to create a new attribute mapping

        2. Enter the attribute name: `hpe_ccs_attribute` (case-sensitive)

        3. Click the **Advanced Expression** editor icon (gear icon) next to the mapping value field

            [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-84.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-84.png){:class="post-image-post"}{: data-lightbox="gallery"}{: .bordered-image-thin}

        4. In the expression editor, enter your constructed attribute value enclosed in double quotes, then click **Save**

            [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-85.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-85.png){:class="post-image-post"}{: data-lightbox="gallery"}{: .bordered-image-thin}

        5. Ensure the attribute is marked as **Required**     
        
            [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-86.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-86.png){:class="post-image-post"}{: data-lightbox="gallery"}{: .bordered-image-thin}

- Review all SAML attribute mappings for accuracy, ensuring that each attribute is properly configured and marked as **Required**, then click **Save**

- On the **Access** tab, configure user access by clicking the **Edit** button (pencil icon)

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-87.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-87.png){:class="post-image-post"}{: data-lightbox="gallery"}{: .bordered-image-thin}

- Select the **HPE GreenLake** group created earlier to grant application access to the appropriate users and ensure the **Display this application in the Application Portal** option is enabled to allow Identity Provider initiated SSO (IdP-Initiated). When enabled, users can launch HPE GreenLake directly from their Ping Identity application portal with a single click

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-88.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-88.png){:class="post-image-post"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    > **Note**: This group assignment determines which users can authenticate to HPE GreenLake through Ping Identity. Only members of the selected group will have access to the application.

- Click **Save** to apply the access configuration

- To enable IdP-Initiated, configure the **Target Application URL**:

    - In the application **Configuration** tab, click the **Edit** button

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-88a.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-88a.png){:class="post-image-post"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    - Locate the **Target Application URL** field and enter: `https://common.cloud.hpe.com`

        This URL defines the destination where users will be redirected after successful authentication when launching HPE GreenLake from the Ping Identity application portal. Without this configuration, IdP-Initiated SSO will not function properly.     
        
        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-90.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-90.png){:class="post-image-post"}{: data-lightbox="gallery"}{: .bordered-image-thin}

        > **Important**: The Target Application URL is required for IdP-Initiated SSO functionality. Without this value configured, users attempting to access HPE GreenLake from Ping Identity will encounter authentication errors.

- Review all configuration settings carefully to ensure accuracy, then click **Save** to apply your changes

- Enable the application by clicking the toggle button at the top of the page to make it active and accessible to users

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-90a.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-90a.png){:class="post-image-post"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    > **Important**: The application must be enabled for users to authenticate. A disabled application will prevent all authentication attempts, even if all other configuration settings are correct.

- After creating the application, you need to obtain the Federation Metadata for HPE GreenLake integration:
    - Navigate to the **Overview** tab of your HPE GreenLake application
    - Locate the **IDP Metadata URL**. Click **Copy** to copy the metadata URL to your clipboard. 
    
        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-89.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-89.png){:class="post-image-post"}{: data-lightbox="gallery"}{: .bordered-image-thin}
    
    > **RECOMMENDATION: Use Metadata URL (Not Manual XML Upload)**
    >
    >{: .small-space}
    > 
    > **Why?** Identity providers rotate SAML certificates every 2-3 years. When certificates expire:
    > - ❌ **Manual XML:** Users cannot authenticate until you manually upload new certificate
    > - ✅ **Metadata URL:** Positions you for potential future automatic updates (feature under consideration)
    >
    >{: .small-space}
    > 
    > **Current State (Nov 2025):** HPE GreenLake retrieves metadata at configuration time but doesn't auto-refresh. However, configuring the URL today positions you for seamless updates when this feature launches.
    >
    >{: .small-space}
    > 
    > **What to do:** Always configure the metadata URL in HPE GreenLake, even though manual updates are still required today.


This completes the Ping Identity application configuration for HPE GreenLake. You can now proceed to Step 2 to register Ping Identity as your identity provider in the HPE GreenLake platform.

[↑ Back to Top](#)

## Step 2: Register Ping Identity in HPE GreenLake

To complete the SAML SSO configuration, you need to register your Ping Identity identity provider in HPE GreenLake. The registration process is identical across all supported identity providers.

Follow the detailed instructions in [Step 2: Register Entra ID in HPE GreenLake](#step-2-register-entra-id-in-hpe-greenlake), using your Ping Identity metadata URL in the same way as described for Entra ID.

> **Note**: When configuring the metadata in HPE GreenLake, paste the IDP Metadata URL copied in Step 1, just as you would with the Entra ID App Federation Metadata URL.
>
> {: .small-space}
>
> [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-91.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-91.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}

[↑ Back to Top](#)

## Step 3: Testing SAML SSO Authentication

Once the SAML SSO configuration is complete, it's important to verify that authentication is working correctly before rolling it out to all users.

### Test the SSO SP-Initiated login flow (User starts at HPE GreenLake)

Service Provider (SP) initiated SSO is the authentication flow that begins when users access HPE GreenLake directly by navigating to the login page. This is the most common authentication method where users enter their email address on the HPE GreenLake login page, and the system redirects them to your configured identity provider for authentication.

**Authentication Flow**: User → HPE GreenLake → Ping Identity → Back to HPE GreenLake

1. To ensure a clean test without cached credentials, open a new private browser window (e.g., Incognito, InPrivate) and navigate to the HPE GreenLake login page: [https://common.cloud.hpe.com/](https://common.cloud.hpe.com/)

2. Click on the **Sign in with SSO** button

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-34a.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-34a.png){:class="img-400"}{: data-lightbox="gallery"}{: .bordered-image-thin}

3. Enter your verified email address from the SSO-claimed domain (e.g., `lionel@hpelabs.ddnsfree.com`) and click **Continue**

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-34.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-34.png){:class="img-400"}{: data-lightbox="gallery"}{: .bordered-image-thin}

4. You will be redirected to your Ping Identity login page. Authenticate using your organizational credentials

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-34b.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-34b.png){:class="img-400"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    > **Note**: If prompted for multi-factor authentication, complete the required authentication method (such as push notification approval or TOTP code) configured in your Ping Identity policy.

5. After successful authentication, you should be redirected back to HPE GreenLake and automatically logged in

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-37.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-37.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

[↑ Back to Top](#)

### Verify the authentication

- **Confirm User Profile and Access**:
    - Verify that your user profile information (name, email) is displayed correctly in the HPE GreenLake console.

       [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-36a.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-36a.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    - Ensure you have access to the expected workspaces and resources.
<br>

- **Verify Role-Based Permissions (if applicable)**:

    - If you configured the `hpe_ccs_attribute` for **SSO role assignments** (**SSO Authorization Mode**), confirm that the correct roles have been applied:

        1. Navigate to **Manage workspace** → **Identity & access management** → **Users**.

        2. Locate your user account, which should be identified with an **SSO** authorization source.

            [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-37c.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-37c.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

        3. Select your user and verify that the assigned roles match the permissions defined in your `hpe_ccs_attribute`.

            [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-37d.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-37d.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}


[↑ Back to Top](#)

### Test the SSO IdP-Initiated login flow (User starts at PingOne Apps portal)

Identity Provider initiated SSO (IdP-Initiated) provides users with direct access to HPE GreenLake from their Ping Identity application portal, eliminating the need to first navigate to the HPE GreenLake login page. This streamlined approach offers a single-click authentication experience.

**Authentication Flow**: User → PingOne Portal → HPE GreenLake Application → HPE GreenLake Console

1. Navigate to your PingOne application portal at your organization's URL (typically provided by your administrator)

2. Locate and click the **HPE GreenLake** application tile in your application dashboard

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-92.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-92.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

3. You should be automatically redirected to HPE GreenLake and logged in without additional authentication prompts (assuming you've already authenticated to Ping Identity)

4. Verify successful authentication by confirming your user profile and workspace access are displayed correctly in the HPE GreenLake console


[↑ Back to Top](#)

### Troubleshooting

If authentication fails, use the following diagnostic approaches:

- **Identity provider logs**: Check the authentication logs in Ping Identity Admin Console → **Monitoring** → **Audit** for detailed error messages and failure reasons
- **HPE GreenLake audit logs**: While HPE GreenLake's audit logs currently provide limited troubleshooting information for authentication failures, they can help confirm whether authentication requests are reaching the platform. Go to **Manage Workspace** → **Audit Log**.
- **Browser developer tools**: Review the SAML response in your browser's developer tools (Network tab) to identify assertion errors or attribute mismatches

Common authentication failures include misconfigured SAML attributes, certificate mismatches, or incorrect Target Application URL values.


[↑ Back to Top](#)

## Step 4: PingID Configuration Guide for HPECOMCmdlets SSO Integration

**Purpose**: Configure PingID to support passwordless SSO authentication for the [HPECOMCmdlets](https://github.com/jullienl/HPE-COM-PowerShell-Library) PowerShell module when connecting to HPE GreenLake.

**Use Case**: Enable `Connect-HPEGL -PasswordlessSSOEmail user@company.com` to authenticate via PingID push notification without requiring password entry. (For password-based sign-in instead, use `Connect-HPEGL -Credential user@company.com` — no passwordless policy required.)

To support HPECOMCmdlets SSO functionality, PingID must be configured to:

- ✅ Allow user enrollment during first authentication
- ✅ Support push notifications to mobile devices
- ✅ Enable passwordless authentication flow (no password prompt)
- ✅ Provide SMS/Email fallback for device issues (optional but recommended)

**Configuration Overview:**

The following sections guide you through verifying and configuring each requirement:

1. **Authenticator Configuration** (Section 1): Verifies compatible authentication methods for PowerShell automation
2. **PingID Setup** (Section 2): Enables push notifications and configures enrollment policies
3. **SMS/Email Fallback** (Section 2): Configures optional backup authentication methods for device recovery scenarios
4. **Authentication Policy** (Section 2): Creates and applies passwordless authentication policy to HPE GreenLake application

> **Note**: User enrollment occurs automatically during the first authentication attempt when users are prompted to set up PingID. No additional configuration is required to enable first-time enrollment.

> **Learn more**: For comprehensive guidance on passwordless authentication in Ping Identity, refer to the official documentation: [Configure a basic passwordless login experience using PingOne and PingOne MFA](https://docs.pingidentity.com/pingone/pingone_tutorials/p1_tutorial_passwordless_overview.html).

### 1. Verify authentication method compatibility

Before implementing passwordless authentication for the HPECOMCmdlets module, ensure your Ping Identity tenant supports the required authentication methods. As outlined earlier in this guide, only push notifications and TOTP-based authenticators are compatible with PowerShell automation scenarios. FIDO2 security keys and biometric platform authenticators (Touch ID, Face ID, Windows Hello) cannot be used due to WebAuthn API limitations in PowerShell.

**Compatible passwordless methods for HPECOMCmdlets:**
- **PingID mobile app with push notifications**: Standard push approval or swipe-to-approve authentication
- **PingID mobile app with TOTP**: Time-based one-time password verification

The following sections demonstrate how to configure PingID with push notifications, which provides the most streamlined authentication experience while maintaining robust security standards compatible with the HPECOMCmdlets module.

[↑ Back to Top](#)


### 2. Configure PingID for push notification 

- **Enable push notification**

    Before creating the authentication policy, ensure that PingID is properly configured to support push notifications. This authenticator will serve as the primary passwordless authentication method for HPE GreenLake access.

    To configure PingID for push notifications:   

    1. Navigate to **Authentication** → **MFA**

    2. On the **MFA Policies** page, click on the default MFA Policy and click the **Edit** button (pencil icon) at the top of the page

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-101.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-101.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

        > **Note**: Alternatively, you can create a dedicated policy for HPE GreenLake by clicking the **+** icon to add a new MFA policy. A dedicated policy allows for more granular control over authentication requirements specific to your HPE GreenLake application.

    3. In the **Add Applications** section, verify that **PingID Mobile** is available and enabled

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-97.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-97.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    4. In the **Allow Authentication By** section, enable the **Push Notification** and **Number Matching**     
        
        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-97a.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-97a.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin}

        > **Note**: The number challenge provides an additional layer of verification by requiring users to enter a displayed number when approving push notifications. While enabling this feature is strongly recommended for enhanced security, both push notification methods (with and without number challenge) are fully supported by the HPECOMCmdlets module.

        > **Additional Verification Methods**: PingID also supports **Biometrics** (fingerprint or face recognition) and **One-Time Passcode** (TOTP) as verification methods. Both are compatible with the HPECOMCmdlets module and can be configured based on your organization's security requirements.

    5. Save your configuration.

- **Create an authentication policy for passwordless login**

    The next step is to create an authentication policy that enforces passwordless authentication for HPE GreenLake users. This policy will require users to authenticate using PingID push notifications or TOTP codes instead of passwords.

    > **Passwordless vs. password-based:** The policy below removes the password step, which is required only for the **passwordless** flow (`Connect-HPEGL -PasswordlessSSOEmail`). If you intend to use **password-based** sign-in (`Connect-HPEGL -Credential`, v1.0.26+), you do **not** need this passwordless policy — a standard PingOne password + PingID MFA policy works as-is. Configure this passwordless policy only if you want password-free sign-in.

    1. Navigate to **Authentication** → **Authentication** → **Policies** and click **Add Policy**

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-93.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-93.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    2. Provide a descriptive policy name (e.g., `HPEGreenLake_PingID_Passwordless`) and select **PingID Authentication** from the **Step Type** dropdown

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-94.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-94.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    3. Click **Save** to create the authentication policy then click on the **Edit** icon

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-94a.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-94a.png){:class="img-800"}{: data-lightbox="gallery"}{: .bordered-image-thin}
        
        This configuration establishes a streamlined one-step authentication flow where users authenticate exclusively through PingID using either push notifications (or TOTP codes if enabled) —  no password required.

    4. A warning message will appear indicating additional configuration is needed. Click **Configure now** to access the PingID authentication settings

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-95.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-95.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    5. In the PingID configuration screen, locate the **ENROLLMENT** section and verify the following settings:

       - Ensure **SELF-ENROLLMENT DURING AUTHENTICATION** is **Enabled**
       
           > **Note**: This setting allows users to pair their mobile device with PingID during their first login attempt, eliminating the need for a separate enrollment process. This streamlines the initial setup experience while maintaining security.

       - Verify the **Enforce Policy evaluation after new device registration** checkbox is **UNCHECKED**
       
           > **Important**: This option must be **disabled** to allow new users to complete device enrollment successfully. When enabled, PingID immediately re-evaluates all authentication policy requirements after a device is registered. This can cause enrollment failures because:
           >
           > {: .small-space}
           >
           > - The newly registered device may not yet be fully activated in the system
           > - Additional policy requirements (like device trust level) might not be immediately satisfied
           > - This creates a timing issue where the device exists but isn't yet "usable" according to policy evaluation
           >
           > {: .small-space}
           >
           > By leaving this option **unchecked**, the enrollment process completes fully before policy enforcement occurs, ensuring a smooth first-time user experience. After initial deployment and all users have enrolled their devices, you may optionally enable this setting if you require immediate policy validation after device registration.

            [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-96.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-96.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    6. Locate the **MOBILE APP AUTHENTICATION** section:
    
       - Scroll to the **ONE-TIME PASSCODE FALLBACK** sub-section, select **Enable** to allow users to enter TOTP codes as a backup method if push notification delivery fails
                
          > **Note**: This fallback option provides continuity when push notifications are unavailable due to network issues or device connectivity problems, while maintaining passwordless authentication compatibility with the HPECOMCmdlets module.     

       - Scroll to the **DIRECT PASSCODE USAGE** sub-section, select **Disable** to enforce push notification as the primary authentication method (prevents users from bypassing push notifications by entering OTP codes directly)
       
       - Select **Enable** to allow users to enter OTP codes without attempting push notification first
            
            [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-98.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-98.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin}

            > **Recommendation**: Disable this option to prioritize push notifications while maintaining TOTP as a fallback method. This configuration ensures a consistent passwordless experience while preserving backup authentication capability.

        - Scroll to the bottom of the page and click **Save** to save the configuration

        - Scroll back to the **OTP PUSH NOTIFICATION** section and click **Go to PingID Mobile App** link     
            
            [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-98a.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-98a.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    7. In the **PingID Mobile** App, select the **Configuration** tab and click the **Edit** button

         [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-99.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-99.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}


    8. Navigate to the **Mobile App authentication** section and verify the following settings:

        - **Mobile Biometrics**: Set to **Preferred** (allows but doesn't require biometric authentication) or **Required** (enforces biometric authentication for enhanced security)
        - **Enable Face ID Consent on iOS**: Check this option to enable Face ID biometric authentication on iOS devices
        - **Number Matching Options**: Set to **Select Number** to enable number challenge during push notification approval (enhanced security)
        - **Enable OTP Push Notification**: Leave this option **UNCHECKED** to prevent OTP codes from being displayed in push notifications (maintains stronger security posture)
        - **Display Authentication Information map**: Check this option to show authentication context information to users during approval
        
        These settings control the mobile app authentication behavior and should align with your organization's security requirements.

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-99a.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-99a.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}

        > **Note**: The **Number Matching Options** setting here should match the number matching configuration you enabled in your MFA policy earlier. Setting it to "Select Number" provides enhanced security by requiring users to select the displayed challenge number from their mobile device.

    9. Scroll down to the **Mobile Management** section and verify:
        
        - **Allow users to unpair or change device from the PingID mobile app**: Checked (allows users to manage their own device pairing)
        - **Allow authentication from lock screen for legacy Android devices**: Checked (provides better user experience on older Android devices)
        
          [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-99b.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-99b.png){:class="img-500"}{: data-lightbox="gallery"}{: .bordered-image-thin}

          These settings provide users with flexibility to manage their authentication devices while maintaining security.

    10. Click **Save** at the bottom of the page to preserve your PingID Mobile app configuration

    11. Return to your authentication policy page. This completes the configuration of your passwordless authentication policy, which is now ready to be assigned to the HPE GreenLake application.

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-99c.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-99c.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}
    
- **Assign the authentication policy to the HPE GreenLake application**

    With the passwordless authentication policy created, the final step is to apply this policy to your HPE GreenLake application. This ensures that all authentication attempts to HPE GreenLake will be governed by the passwordless MFA requirements you've defined.

    1. Navigate to **Applications** → **Applications** and select your **HPE GreenLake** application

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-102.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-102.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    2. Go to the **Policies** tab

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-103.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-103.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    3. Click **Edit** to modify the policy assignment

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-104.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-104.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    4. Select the passwordless policy you created earlier (e.g., `HPEGreenLake_PingID_Passwordless`)

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-105.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-105.png){:class="img-700"}{: data-lightbox="gallery"}{: .bordered-image-thin}

    5. Click **Save** to apply the authentication policy to your HPE GreenLake application

This completes the passwordless authentication configuration for Ping Identity. Users accessing the HPE GreenLake application will now be required to authenticate using PingID with push notifications or TOTP codes, eliminating password-based authentication while maintaining compatibility with the HPECOMCmdlets PowerShell module.

[↑ Back to Top](#)

### 3. Test SSO Authentication with Browser

> ⚠️ **CRITICAL: First-Time User Enrollment Requirement**
>
> {: .small-space}
>
> Because the HPE GreenLake application uses a **passwordless authentication policy** (PingID Authentication only, no password step), users **MUST** complete their initial PingID device enrollment through the **PingOne application portal** - NOT by attempting to log in directly to HPE GreenLake.
>
> {: .small-space}
>
> **Why this matters:**
> - The passwordless policy (`HPEGreenLake_PingID_Passwordless`) **never prompts for a password** during authentication
> - Without a password authentication step, PingID cannot trigger the self-enrollment flow
> - If a user without a registered device tries to access HPE GreenLake directly, they will encounter the error: **"Blocked - User has no usable devices"**
> - This creates a chicken-and-egg problem: the user needs a device to authenticate, but cannot enroll a device without authenticating
>
> {: .small-space}
>
> **Correct enrollment workflow:**
> 1. **First-time users**: Log in to PingOne portal → Click HPE GreenLake app tile → Complete device enrollment with QR code
> 2. **Subsequent logins**: Users can access HPE GreenLake directly via SP-Initiated SSO using passwordless authentication
>
> {: .small-space}
>
> **Important**: If you need users to enroll when accessing HPE GreenLake directly (SP-Initiated), you must modify the authentication policy to include a password authentication step BEFORE the PingID step, which contradicts the passwordless design. For pure passwordless deployments, initial enrollment via the PingOne portal is required.

To verify that your passwordless authentication configuration is working correctly, test the complete authentication flow using a web browser:

**Authentication Flow**: User **→** PingOne Portal (standard login) **→** HPE GreenLake Application **→** PingID Passwordless Authentication → HPE GreenLake Console

1. Open a web browser and navigate to your PingOne application portal at your organization's URL (typically provided by your administrator)

2. Log in to the PingOne portal using your standard credentials (username and password, as the portal uses its own authentication policy)

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-106.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-106.png){:class="img-400"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

3. Once logged in, locate and click the **HPE GreenLake** application tile in your application dashboard

    [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-92.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-92.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}

4. **Expected Authentication Flow:**

    - **First-Time Device Pairing** (if applicable):

        If this is your first time using PingID for MFA, you'll be prompted to configure it:     
        
        - A "Welcome to PingID" screen appears displaying a **START** button

            [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-107.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-107.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

        - Click **START** to display a QR code for device pairing    
        
            [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-108.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-108.png){:class="img-600"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

        - Open the PingID mobile app on your device
        - Tap the **+** icon or **Scan** option
        - Scan the QR code displayed on the screen to complete device pairing
        - Once paired, the system automatically proceeds to push notification authentication
    
    - **Push Notification Authentication**:

        > **Note**: If PingID is already configured on your device, you will skip the first-time device pairing process above and proceed directly to the push notification authentication step below.     
        
        - The PingOne notification displays in your mobile device, confirming a push notification has been sent to your registered mobile device

            [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-109.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-109.png){:class="img-300"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

        - Open the PingID mobile app on your device
        - A push notification appears requesting authentication approval
        
    - **Push Notification Approval**:
            
        * A challenge number appears on the browser screen (e.g., "28")

            [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-110.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-110.png){:class="img-400"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

        * In the PingID app, tap the matching number displayed in your browser to approve the authentication request

            [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-111.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-111.png){:class="img-300"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

        * Complete biometric authentication if enabled on your device
    

    - **Authentication Completion**:
        - After successful push notification approval, the browser automatically completes the authentication process
        - You are redirected to HPE GreenLake and logged in with passwordless authentication

5. Verify successful authentication by confirming your user profile and workspace access are displayed correctly in the HPE GreenLake console

> **Note**: This test confirms that the passwordless authentication policy is correctly applied to the HPE GreenLake application. The initial portal login using username/password is expected and does not affect the passwordless experience when accessing HPE GreenLake.

> **Troubleshooting**: If you don't receive a push notification when accessing HPE GreenLake, verify that:
> - The PingID mobile app is installed and properly configured
> - Push notifications are enabled in your device settings
> - Your device has an active internet connection
> - The passwordless authentication policy is correctly assigned to the HPE GreenLake application

[↑ Back to Top](#)

### 4. Test SSO Authentication with HPECOMCmdlets

After confirming browser-based authentication works correctly, verify that the HPECOMCmdlets PowerShell module can successfully authenticate using the passwordless flow:

**PowerShell Test Script:**

```powershell
# Import the HPECOMCmdlets module
Import-Module HPECOMCmdlets

# Passwordless SSO (push/TOTP) — for IdP accounts configured for passwordless sign-in
# Note: -SSOEmail was renamed to -PasswordlessSSOEmail in v1.0.26 (the -SSOEmail alias still works)
Connect-HPEGL -PasswordlessSSOEmail "test.user@company.com"

# Password-based SSO (federated password + optional MFA step-up) — new in v1.0.26
Connect-HPEGL -Credential (Get-Credential -UserName "test.user@company.com")
```

**Expected Authentication Flow:**

1. **Command Execution**:
   - The `Connect-HPEGL` cmdlet initiates the SAML SSO authentication flow

2. **Push Notification Delivery**:
   - A push notification is immediately sent to your registered mobile device

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-112.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-112.png){:class="img-300"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

   - The PowerShell console displays a progress indicator

3. **Authentication Approval** (behavior depends on your PingID policy configuration):
   - **With Number Challenge** (enhanced security):
     * The PowerShell progress bar displays a challenge number (e.g., "Respond '59' to the PingID notification")
        
        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-113.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-113.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

     * Open the PingID app on your mobile device
     * Locate and tap the correct challenge number matching the displayed value

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-114.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-114.png){:class="img-300"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

     * Complete biometric authentication if enabled
   - **Without Number Challenge** (standard approval):
     - The PowerShell progress bar displays: "Check your PingID enabled device Push notification from HPE GreenLake..."

        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-115.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-115.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

     - Open the PingID app on your mobile device
     - Review the authentication request details
     - Tap **Yes** to approve the authentication request     
    
        [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-116.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-116.png){:class="img-300"}{: data-lightbox="gallery"}{: .bordered-image-thin} 

     - Complete biometric authentication if enabled

4. **Authentication Completion**:
   - After successful approval, the `Connect-HPEGL` cmdlet completes authentication
   - Connection details containing your authentication context and connection details are displayed in the PowerShell console

      [![]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-100.png)]( {{ site.baseurl }}/assets/images/SAML-SSO/SAML-SSO-100.png){:class="img-900"}{: data-lightbox="gallery"}{: .bordered-image-thin}


> **Important**: The authentication flow must complete within the timeout period configured in your PingID policy (typically 60-90 seconds). If the timeout expires before approval, the connection attempt will fail and you'll need to retry the `Connect-HPEGL` command.
>
> {: .small-space}
>
> If authentication fails, consult the [HPECOMCmdlets documentation](https://github.com/jullienl/HPE-COM-PowerShell-Library/blob/main/README.md) or review the authentication logs in your PingOne Admin Console under **Monitoring** → **Audit**.

[↑ Back to Top](#)

# Troubleshooting Common Issues

## SAML Attribute Errors

If users cannot authenticate or are missing permissions, verify the following:

- **SAML attribute mapping**: Confirm that all required SAML attributes (NameID, FirstName, LastName, and optionally hpe_ccs_attribute) are correctly configured in your identity provider and match the expected format
- **hpe_ccs_attribute format**: If using role-based access control through SAML, validate that the `hpe_ccs_attribute` value follows the correct syntax as described in the [Building hpe_ccs_attribute value](https://jullienl.github.io/Configuring-HPE-GreenLake-SSO-SAML-Authentication-with-ADFS/#building-hpe_ccs_attribute-value) documentation
- **Group membership**: Verify that users are assigned to the correct security group in your identity provider that grants access to the HPE GreenLake application

For additional troubleshooting guidance, refer to the [Troubleshooting SAML connectivity errors](https://jullienl.github.io/Configuring-HPE-GreenLake-SSO-SAML-Authentication-with-ADFS/#troubleshooting-saml-connectivity-errors) section.


## Certificate Issues

Certificate mismatches are a common cause of SAML authentication failures. OIDC SSO connections do not use signing certificates, so this section applies to SAML 2.0 only. To resolve certificate-related issues:

- **Validate certificate expiration**: Verify that the SAML signing certificate configured in your HPE GreenLake workspace has not expired. Expired certificates will cause all authentication attempts to fail
- **Verify certificate matching**: Confirm that the certificate thumbprint in HPE GreenLake matches exactly with the certificate published by your identity provider. Even minor discrepancies will prevent successful SAML authentication
- **Check certificate renewal**: If your identity provider automatically rotates SAML signing certificates, ensure you update the certificate in HPE GreenLake before the old certificate expires to prevent service interruption
- **Review metadata updates**: To future-proof your HPE GreenLake SAML setup against certificate rotations, configure the federation metadata URL upfront. Although automatic retrieval isn't supported yet (as of November 2025—feature under consideration), this enables seamless updates once available, avoiding manual uploads and downtime. HPE GreenLake fetches metadata statically at config time without auto-refreshing certificates currently. If authentication fails post-rotation, verify the URL is reachable and includes the latest `<X509Certificate>` in `<KeyDescriptor use="signing">` (check via browser or curl), then temporarily upload the updated XML file to test SSO. 

> **Best Practice: Proactive Certificate Management**
>   
> Prevent outages with these habits:
> - **Enable expiration alerts**: Configure notifications in your identity provider to receive advance warning (typically 30-60 days) before certificate expiration
> - **Build a renewal workflow**: Document the process for updating certificates in HPE GreenLake before they expire to ensure seamless authentication continuity

- **Automate certificate updates**: Leverage the HPECOMCmdlets PowerShell module for scripted renewals:
  
  This automation allows you to programmatically renew and update SAML certificates before they expire to ensure continuous SSO availability without manual intervention.

  ```powershell
  # Extract the new certificate from your identity provider's metadata
  $certificate = "MIIE5DCC....xkUqNXSHY=" # Base64-encoded X.509 cert
   
  # Update the certificate in HPE GreenLake
  Set-HPEGLWorkspaceSAMLSSODomain -DomainName "example.com" -X509Certificate $certificate
  ```
[↑ Back to Top](#)


## OIDC Issues

If your workspace uses an OIDC SSO connection instead of SAML 2.0 (see the [OIDC SSO guide]({{ site.baseurl }}/Configuring-OIDC-SSO-with-HPE-GreenLake-for-HPECOMCmdlets/#troubleshooting) for more):

- **Error `HPE_GL_IDENTITY_OIDC_REQUEST_INVALID_4606` with Ping Identity**: Set the PingOne application's **Token Endpoint Authentication Method** to **Client Secret Post**. With another method, HPE GreenLake can reject the sign-in, even in a browser
- **Client secret expiration**: OIDC replaces certificate rotation with client secret expiration. Track the expiry date of the client secret in your identity provider and update it in HPE GreenLake before it expires
- **HPECOMCmdlets version**: OIDC-federated workspaces require HPECOMCmdlets v1.0.27 or later. Earlier versions stop with an error saying the sign-in flow has changed

[↑ Back to Top](#)


## PowerShell Module Authentication

If you encounter authentication issues when using the HPECOMCmdlets PowerShell module with SSO:

- **Check the module version**: Run `Get-Module HPECOMCmdlets -ListAvailable` and make sure you use v1.0.26 or later for password-based SSO, and v1.0.27 or later if your workspace uses OIDC

- **Review the Common Issues and Solutions section**: Consult the [README.md](https://github.com/jullienl/HPE-COM-PowerShell-Library/blob/main/README.md) file of the HPECOMCmdlets module for detailed troubleshooting guidance
- **Verify passwordless authentication configuration**: Ensure your identity provider is properly configured to support passwordless authentication methods as outlined in Step 4 of the relevant IdP section
- **Validate SAML attributes**: Confirm that the required SAML attributes (NameID, FirstName, LastName) are being passed correctly in the authentication response
- **Review authentication logs**: Check the authentication logs in both your identity provider and HPE GreenLake for specific error messages or failed authentication attempts

# Conclusion

Implementing SAML SSO authentication with HPE GreenLake enhances security, simplifies user management, and provides a seamless authentication experience for your organization. Combined with passwordless authentication for the HPECOMCmdlets PowerShell module, you can build secure, automated workflows that integrate seamlessly with your existing identity infrastructure. And if you prefer OIDC to avoid managing SAML signing certificates, follow my [OIDC SSO guide]({{ site.baseurl }}/Configuring-OIDC-SSO-with-HPE-GreenLake-for-HPECOMCmdlets/): the same scripts keep working since HPECOMCmdlets v1.0.27.

Whether you choose Entra ID, Okta, or Ping Identity as your identity provider, the configuration steps are straightforward, and the benefits are immediate. By following the guidelines in this post, you'll be well on your way to a more secure and efficient HPE GreenLake environment.

I hope you find this guide useful. 

Drop a comment below with your setup wins!

# Glossary

| Term | Meaning |
|---|---|
| <span id="g-acs-url"></span>**ACS URL** | Assertion Consumer Service URL. The HPE GreenLake address where the identity provider posts the SAML assertion after sign-in. |
| <span id="g-auth-policy"></span>**Authentication policy** | The HPE GreenLake setting that links a claimed domain to an SSO connection, and defines whether authorization is handled in HPE GreenLake or by the identity provider. |
| <span id="g-authn-authz"></span>**AuthN / AuthZ** | Authentication (AuthN) proves who a user is. Authorization (AuthZ) decides what that user is allowed to do. |
| <span id="g-claimed-domain"></span>**Claimed domain** | An email domain, such as `example.com`, whose ownership you prove to HPE GreenLake with a DNS TXT record. Only claimed domains can use SSO. |
| <span id="g-conditional-access"></span>**Conditional Access** | Microsoft Entra ID policies that decide when users need MFA or are blocked, based on conditions such as location, device or risk. |
| <span id="g-enterprise-app"></span>**Enterprise application** | In Microsoft Entra ID, the object that represents an application, here HPE GreenLake, with its SSO settings and the users allowed to use it. |
| <span id="g-entity-id"></span>**Entity ID** | The unique identifier of the service provider or identity provider in a SAML configuration. Both sides must use the same value. |
| <span id="g-federated"></span>**Federated authentication** | An arrangement in which one system, the service provider, trusts another, the identity provider, to authenticate users. Also called federated identity. |
| <span id="g-hpe-ccs-attribute"></span>**hpe_ccs_attribute** | The SAML attribute that tells HPE GreenLake which workspace, applications and roles a user gets, when authorization is handled by the identity provider. |
| <span id="g-hpecomcmdlets"></span>**HPECOMCmdlets** | The PowerShell module for HPE GreenLake and Compute Ops Management. Its `Connect-HPEGL` cmdlet supports SAML and OIDC SSO. |
| <span id="g-idp"></span>**Identity provider (IdP)** | The service that authenticates users and vouches for their identity to HPE GreenLake. In this post: Microsoft Entra ID, Okta or Ping Identity. |
| <span id="g-metadata"></span>**Metadata** | An XML document that describes a SAML service provider or identity provider: its Entity ID, URLs and signing certificate. Importing it sets up the trust between both sides. |
| <span id="g-mfa"></span>**MFA** | Multi-factor authentication. A second proof of identity, such as a push notification or a one-time code, in addition to the password. |
| <span id="g-nameid"></span>**NameID** | The element of a SAML assertion that identifies the user. HPE GreenLake expects the user's email address in it. |
| <span id="g-number-matching"></span>**Number matching** | A push notification protection: the user types in the authenticator app a number shown on the sign-in screen, which blocks accidental approvals. HPECOMCmdlets shows the number in the terminal. |
| <span id="g-oidc"></span>**OIDC** | OpenID Connect. A modern SSO standard, based on OAuth 2.0, in which the identity provider sends the user's identity as a signed JSON token. HPE GreenLake supports it as an alternative to SAML. |
| <span id="g-organization"></span>**Organization** | In HPE GreenLake, a container above workspaces that centralizes users, groups and SSO settings for several workspaces. |
| <span id="g-passwordless"></span>**Passwordless** | A sign-in that uses a push notification or a TOTP code instead of a password. HPECOMCmdlets needs one of these methods when it signs in through an identity provider. |
| <span id="g-recovery-user"></span>**Recovery user** | A local HPE GreenLake account that can still sign in if SSO fails, so that you are never locked out of the workspace. |
| <span id="g-relaystate"></span>**RelayState** | A SAML parameter that carries the address the user should land on after sign-in. |
| <span id="g-saml"></span>**SAML** | Security Assertion Markup Language. An XML-based SSO standard in which the identity provider sends signed assertions about the user to the service provider. |
| <span id="g-saml-assertion"></span>**SAML assertion** | The signed XML message that the identity provider sends to HPE GreenLake after sign-in. It contains the user's identity and attributes. |
| <span id="g-sp"></span>**Service provider (SP)** | The application that users sign in to, and that trusts the identity provider to authenticate them. In this post, HPE GreenLake is the service provider. |
| <span id="g-sso"></span>**SSO** | Single sign-on. Users sign in once with their company account, at their identity provider, and get access to HPE GreenLake without a separate password. |
| <span id="g-totp"></span>**TOTP** | Time-based One-Time Password. A six-digit code, generated by an authenticator app, that changes every 30 seconds. |
| <span id="g-workspace"></span>**Workspace** | The HPE GreenLake container for your devices, users, subscriptions and services. An organization can group several workspaces. |
{: .col1-25}

[↑ Back to Top](#)

# Additional Resources

- [HPE GreenLake SAML SSO Documentation](https://support.hpe.com/hpesc/public/docDisplay?docId=a00120892en_us)
- [HPECOMCmdlets PowerShell Module](https://github.com/jullienl/HPE-COM-PowerShell-Library)
- [Configuring OIDC SSO Authentication with HPE GreenLake]({{ site.baseurl }}/Configuring-OIDC-SSO-with-HPE-GreenLake-for-HPECOMCmdlets/)
- [HPECOMCmdlets v1.0.27 release notes (OIDC support)](https://github.com/jullienl/HPE-COM-PowerShell-Library/releases/tag/v1.0.27)
- [SAML 2.0 Specification](http://docs.oasis-open.org/security/saml/Post2.0/sstc-saml-tech-overview-2.0.html)
- [OpenID Connect Core 1.0 Specification](https://openid.net/specs/openid-connect-core-1_0.html)




[↑ Back to Top](#)
