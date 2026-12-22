# ADR 0012: GitHub invitations and a stronger product identity

Date: 2026-11-25 (Asia/Calcutta)
Status: implementation accepted; live OAuth and owner visual acceptance pending.

## Identity decision

The owner selected GitHub sign-in with invitation-only onboarding. Invitations bind an internal user to GitHub's immutable numeric account ID before sign-in. OAuth account ID resolves the internal user; an email match never creates or links an identity. A new nullable unique column preserves existing demo accounts and is added through a new migration.

The operator CLI creates candidates only, requires an active administrator actor ID, and records an audit event. An explicit bootstrap option creates the first administrator in an unseeded database; an advisory transaction lock serializes provisioning and closes bootstrap once any administrator exists. This CLI is a trusted database-operator tool, not a public endpoint. It sends no invitation email. Existing identity collisions are rejected, including case-insensitive email collisions; no automatic reassignment occurs.

Alternatives: email-based linking risks account collisions and trusts email changes; open registration contradicts the owner's invitation policy. Provider account IDs avoid both dependencies. Employer membership remains a separate administrator action. Live OAuth still needs configured credentials and an actual invited account.

## Visual decision

The owner rejected the subdued landing page and requested more color and optional characters. Refine ADR 0006 with a forest-green hero, pale green emphasis and CTA, warm paper report, a shorter headline, and an original lightweight SVG character showing the assessment activity. The illustration is layered vector artwork, not a 3D model. It has no external asset dependency and is decorative for assistive technology.

This supersedes the earlier blanket rejection of character illustrations and allows green as a large brand surface. Architectural corners, clear labels, honest sample data, and the existing typography remain. A full 3D runtime was not selected because the page needs a compact explanatory visual rather than an interactive scene. Owner visual acceptance remains open.
