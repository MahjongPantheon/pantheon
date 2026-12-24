# AUTH-006: Online nicknames

Runs against the development Frey, Forseti, Njord, and Skadi services with Frey's
`20261129-player-nickname` migration applied. Creates two ordinary test accounts.

1. Sign in to Forseti and open the profile page. Reject a nickname containing
   thirteen CJK characters, then save a unique twelve-character Unicode nickname.
2. Reload and verify that the nickname persists separately from the profile name.
3. Open Skadi with the shared sign-in cookies and start AI
   practice. Verify that the lobby header and table show the nickname rather than the
   account's full profile name.
4. Sign in as the other account in a separate context. Attempt to claim the same
   nickname with different capitalization and verify the field error. Reload to
   verify that the refused save did not change the account.
5. Open Skadi as the unnamed account. Verify `NoName` appears in the lobby header
   instead of its full profile name.

Implementation: `tests/nicknames.spec.ts`. Frey's integration suite additionally
checks concurrent claims, twelve Latin/Cyrillic/CJK/supplementary code points,
canonical Unicode normalization, shared NoName, clearing, and account deletion.
