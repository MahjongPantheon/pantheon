# SKADI-111: native login choices and forms

Open Skadi without an authenticated or automatically resumed guest identity.

- The first screen has five native radio choices and a Continue button.
- Continue opens email/password login, visible passphrase login, or username
  registration for the corresponding choice. Back returns to the choices.
- Email, password, passphrase and username drafts survive Back/Continue.
- Native radio keyboard navigation and Enter work without canvas text controls.
- Pantheon account registration opens the ordinary Forseti sign-up page in a new
  tab without an opener or leaving the chooser.
- Anonymous play uses its radio choice and Continue, with no separate button.
- Passphrases remain readable as pasted text on desktop and mobile.
- The chooser shows all five choices and Continue without scrolling at landscape
  sizes 640×360, 568×320 and 1024×300.
- Issued phrases remain protected from navigation until the user saves them.
- Iframe startup stays behind its loading indicator; forged readiness messages
  do not reveal the form.

Automated coverage: skadi-login-tabs.spec.ts, skadi-mobile.spec.ts and
skadi-accounts.spec.ts. The unit suite in Forseti covers validation, pending
states, authentication, and nonce/origin checks.
